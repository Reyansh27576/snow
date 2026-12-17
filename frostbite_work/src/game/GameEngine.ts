import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { synthAudio } from '../audio/synthAudio';
import { COMBO_TIERS, GAME_LEVELS, INITIAL_UPGRADES } from './constants';
import { ParticleSystem } from './ParticleSystem';
import { SnowGrid } from './SnowGrid';
import { SnowPlowVehicle } from './SnowPlowVehicle';
import { WorldBuilder } from './WorldBuilder';
import { WeatherManager } from './WeatherManager';
import { CameraViewMode, GameState, GameStats, LevelConfig, VehicleUpgrades } from '../types/game';

// Reusable math helpers to guarantee zero GC per frame
const _camTarget = new THREE.Vector3();
const _camIdealPos = new THREE.Vector3();

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean = false;
  private isDisposed: boolean = false;

  // Game Systems
  public vehicle: SnowPlowVehicle;
  public snowGrid: SnowGrid;
  public worldBuilder: WorldBuilder;
  public particleSystem: ParticleSystem;
  public weatherManager: WeatherManager;

  // Environment & Lights
  private dirLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;

  // Camera Settings
  public cameraMode: CameraViewMode = 'isometric';
  private cameraShake: number = 0;

  // Input Handling
  private heldKeys: Record<string, boolean> = {};
  private justPressedKeys: Record<string, boolean> = {};

  // Timing & Loop
  private clock: THREE.Clock;
  private animFrameId: number = 0;
  private hitstopTimer: number = 0;
  private exhaustTimer: number = 0;
  private chimneyTimer: number = 0;

  // Game State
  public state: GameState = 'title';
  public currentLevel: LevelConfig;
  public upgrades: VehicleUpgrades = { ...INITIAL_UPGRADES };

  // Stats
  public stats: GameStats;

  // State change callbacks for React HUD
  public onStatsUpdate?: (stats: GameStats) => void;
  public onStateChange?: (state: GameState) => void;
  public onLevelCleared?: (level: LevelConfig, stats: GameStats) => void;

  constructor(container: HTMLElement) {
    this.container = container;
    this.currentLevel = GAME_LEVELS[0];

    // 1. Detect Software WebGL
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    // 2. Setup Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(this.renderer.domElement);

    // 3. Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / container.clientHeight,
      0.5,
      300
    );

    // 4. Studio Environment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 5. Lighting
    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.7);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffedd5, 1.8);
    this.dirLight.position.set(35, 45, 25);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    this.dirLight.shadow.camera.near = 10;
    this.dirLight.shadow.camera.far = 130;
    const d = 42;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);

    // 6. Subsystems
    this.vehicle = new SnowPlowVehicle(this.upgrades);
    this.scene.add(this.vehicle.group);

    this.worldBuilder = new WorldBuilder();
    this.scene.add(this.worldBuilder.group);

    this.snowGrid = new SnowGrid(this.currentLevel);
    this.scene.add(this.snowGrid.groundMesh);
    this.scene.add(this.snowGrid.driftGroup);
    this.scene.add(this.snowGrid.giftGroup);

    this.particleSystem = new ParticleSystem();
    this.scene.add(this.particleSystem.group);

    this.weatherManager = new WeatherManager('gentle_flurry', 8.5);
    this.clock = new THREE.Clock();

    this.stats = {
      snowClearedSqMeters: 0,
      snowWeightClearedKg: 0,
      cozyCoins: 120, // Starting bonus
      currentCombo: 0,
      highestCombo: 0,
      comboTimer: 0,
      comboMultiplier: 1,
      percentCleared: 0,
      giftsFound: 0,
      timeElapsed: 0,
      isBoosting: false,
      boostFuel: 100,
      currentSpeed: 0,
      timeOfDay: this.weatherManager.getTimeOfDayState(),
      weather: this.weatherManager.currentWeather,
      weatherTimeRemaining: Math.round(this.weatherManager.weatherTimer),
    };

    // 7. Setup Level & Sky/Fog
    this.applyLevel(this.currentLevel);

    // 8. Event Listeners
    this.setupInputs();
    window.addEventListener('resize', this.onResize);

    // 9. Prewarm shaders
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 10. Start Loop
    this.tick = this.tick.bind(this);
    this.animFrameId = requestAnimationFrame(this.tick);
  }

  public applyLevel(level: LevelConfig) {
    this.currentLevel = level;

    // Set initial time of day and weather according to level theme
    switch (level.weather) {
      case 'morning_flurry':
        this.weatherManager.setTime(8.0);
        this.weatherManager.currentWeather = { ...this.weatherManager.currentWeather, type: 'gentle_flurry' };
        break;
      case 'golden_twilight':
        this.weatherManager.setTime(16.8);
        this.weatherManager.currentWeather = { ...this.weatherManager.currentWeather, type: 'cozy_snowfall' };
        break;
      case 'midnight_blizzard':
        this.weatherManager.setTime(22.0);
        this.weatherManager.currentWeather = { ...this.weatherManager.currentWeather, type: 'heavy_blizzard' };
        break;
      case 'aurora_borealis':
        this.weatherManager.setTime(23.5);
        this.weatherManager.currentWeather = { ...this.weatherManager.currentWeather, type: 'aurora_calm' };
        break;
    }

    this.scene.fog = new THREE.FogExp2(
      this.weatherManager.fogColor.getHex(),
      this.weatherManager.fogDensity
    );

    // Rebuild world and snow grid
    this.worldBuilder.buildLevel(level);

    this.scene.remove(this.snowGrid.groundMesh);
    this.scene.remove(this.snowGrid.driftGroup);
    this.scene.remove(this.snowGrid.giftGroup);
    this.snowGrid.dispose();

    this.snowGrid = new SnowGrid(level);
    this.scene.add(this.snowGrid.groundMesh);
    this.scene.add(this.snowGrid.driftGroup);
    this.scene.add(this.snowGrid.giftGroup);

    // Reset vehicle to center road position
    this.vehicle.reset(0, -6, 0);

    // Reset level stats
    this.stats.snowClearedSqMeters = 0;
    this.stats.snowWeightClearedKg = 0;
    this.stats.currentCombo = 0;
    this.stats.highestCombo = 0;
    this.stats.comboTimer = 0;
    this.stats.comboMultiplier = 1;
    this.stats.percentCleared = 0;
    this.stats.giftsFound = 0;
    this.stats.timeElapsed = 0;
    this.stats.boostFuel = 100;
  }

  public setGameState(newState: GameState) {
    this.state = newState;
    if (this.onStateChange) this.onStateChange(newState);
  }

  public setCameraMode(mode: CameraViewMode) {
    this.cameraMode = mode;
  }

  public buyUpgrade(category: keyof VehicleUpgrades, nextLevel: number, cost: number): boolean {
    if (this.stats.cozyCoins < cost) return false;
    this.stats.cozyCoins -= cost;
    this.upgrades[category] = nextLevel;
    this.vehicle.updateUpgrades(this.upgrades);
    synthAudio.playPurchase();
    if (this.onStatsUpdate) this.onStatsUpdate({ ...this.stats });
    return true;
  }

  private setupInputs() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (!this.heldKeys[code]) {
        this.justPressedKeys[code] = true;
      }
      this.heldKeys[code] = true;

      // Handle hotkeys
      if (code === 'KeyM') {
        synthAudio.toggleMute();
      } else if (code === 'KeyC' && this.state === 'playing') {
        // Toggle camera mode
        const modes: CameraViewMode[] = ['isometric', 'chase', 'topdown'];
        const nextIdx = (modes.indexOf(this.cameraMode) + 1) % modes.length;
        this.cameraMode = modes[nextIdx];
      } else if (code === 'Escape') {
        if (this.state === 'playing') {
          this.setGameState('paused');
        } else if (this.state === 'paused' || this.state === 'garage') {
          this.setGameState('playing');
        }
      } else if (code === 'KeyU') {
        if (this.state === 'playing') {
          this.setGameState('garage');
        } else if (this.state === 'garage') {
          this.setGameState('playing');
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.heldKeys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      this.heldKeys = {};
      this.justPressedKeys = {};
    });
  }

  private onResize = () => {
    if (!this.container || this.isDisposed) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  /**
   * Main 60fps tick
   */
  private tick() {
    if (this.isDisposed) return;

    const rawDt = this.clock.getDelta();
    // Clamp delta time to avoid simulation explosion
    const dt = Math.min(rawDt, 0.05);

    // Hitstop freeze
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
    } else {
      this.updateSimulation(dt);
    }

    // Render frame
    this.renderer.render(this.scene, this.camera);

    // Software WebGL pacing guard
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.isDisposed) {
          this.animFrameId = requestAnimationFrame(this.tick);
        }
      });
    } else {
      this.animFrameId = requestAnimationFrame(this.tick);
    }

    // Clear edge-triggered keys
    this.justPressedKeys = {};
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        window.setTimeout(cb, 60);
      }
    };
    window.setTimeout(poll, 5);
  }

  private updateSimulation(dt: number) {
    // Update dynamic time-of-day progression and weather cycle
    this.weatherManager.update(dt);

    // Apply smooth interpolated lighting to scene
    this.dirLight.position.copy(this.weatherManager.dirLightPosition);
    this.dirLight.color.copy(this.weatherManager.dirLightColor);
    this.dirLight.intensity = this.weatherManager.dirLightIntensity;
    this.hemiLight.color.copy(this.weatherManager.hemiSkyColor);
    this.hemiLight.groundColor.copy(this.weatherManager.hemiGroundColor);
    this.hemiLight.intensity = this.weatherManager.hemiIntensity;
    this.renderer.setClearColor(this.weatherManager.skyColor);

    if (this.scene.fog && (this.scene.fog as THREE.FogExp2).isFogExp2) {
      (this.scene.fog as THREE.FogExp2).color.copy(this.weatherManager.fogColor);
      (this.scene.fog as THREE.FogExp2).density = this.weatherManager.fogDensity;
    }

    // Street lamps and cabin porch lights illuminate at dusk and night
    this.worldBuilder.setLampIntensity(this.weatherManager.lampGlowIntensity);

    // Vehicle headlights boost automatically during twilight/night and blizzards
    const baseHeadlight = this.upgrades.lightsLevel === 1 ? 3.5 : this.upgrades.lightsLevel === 2 ? 5.5 : 7.0;
    this.vehicle.headlightSpot.intensity = baseHeadlight * (0.8 + this.weatherManager.lampGlowIntensity * 0.9 + (this.weatherManager.currentWeather.type === 'heavy_blizzard' ? 0.7 : 0));

    if (this.state === 'title') {
      // Atmospheric live-world camera pan over the snowy village centerpiece
      const t = performance.now() * 0.00035;
      const radius = 28;
      this.camera.position.set(Math.cos(t) * radius, 18, Math.sin(t) * radius);
      this.camera.lookAt(0, 2.5, 0);

      // Keep particles alive with current weather
      this.particleSystem.update(
        dt,
        this.vehicle.position,
        this.weatherManager.currentWeather.snowDensity,
        this.weatherManager.currentWeather.windSpeed,
        this.weatherManager.currentWeather.type
      );
      this.snowGrid.updateVisuals();
      return;
    }

    if (this.state !== 'playing') {
      return;
    }

    this.stats.timeElapsed += dt;

    // Read Input
    let throttle = 0;
    let steer = 0;
    if (this.heldKeys['KeyW'] || this.heldKeys['ArrowUp']) throttle += 1;
    if (this.heldKeys['KeyS'] || this.heldKeys['ArrowDown']) throttle -= 1;
    if (this.heldKeys['KeyA'] || this.heldKeys['ArrowLeft']) steer += 1;
    if (this.heldKeys['KeyD'] || this.heldKeys['ArrowRight']) steer -= 1;

    // Overdrive Booster
    const wantsBoost = (this.heldKeys['Space'] || this.heldKeys['ShiftLeft']) && this.upgrades.boostLevel > 0;
    let isBoosting = false;
    if (wantsBoost && this.stats.boostFuel > 5) {
      isBoosting = true;
      this.stats.boostFuel = Math.max(0, this.stats.boostFuel - 32 * dt);
      if (this.justPressedKeys['Space']) {
        synthAudio.playBoostWhoosh();
        this.triggerCameraShake(0.3);
      }
    } else {
      // Boost fuel recharge
      const rechargeRate = 14 * (1 + this.upgrades.boostLevel * 0.3);
      this.stats.boostFuel = Math.min(100, this.stats.boostFuel + rechargeRate * dt);
    }
    this.stats.isBoosting = isBoosting;

    // Check Ice cell and weather squalls (ice squall glazes roads unless salter is equipped)
    const isIcyWeather = this.weatherManager.currentWeather.isIcyRoads && this.upgrades.salterLevel === 0;
    const isIce = isIcyWeather || this.snowGrid.isCellIce(this.vehicle.position.x, this.vehicle.position.z);

    // Update vehicle
    this.vehicle.update(dt, throttle, steer, isBoosting, isIce);
    this.stats.currentSpeed = Math.round(Math.abs(this.vehicle.speed) * 3.6);

    // Obstacle Collision
    const collision = this.worldBuilder.checkCollision(
      this.vehicle.position.x,
      this.vehicle.position.z,
      1.4
    );

    if (collision.collided) {
      // Bounce off obstacle
      this.vehicle.position.x += collision.pushX;
      this.vehicle.position.z += collision.pushZ;
      this.vehicle.speed *= -0.35; // bounce back
      this.triggerCameraShake(0.4);
      this.hitstopTimer = 0.05; // 50ms juicy hitstop
      synthAudio.playBump();

      // Break combo on crash
      if (this.stats.currentCombo > 5) {
        this.bankCombo();
      }
    }

    // Snow Plowing Action
    const bladeCenter = this.vehicle.getPlowBladeCenter();
    const bladeW = this.vehicle.getBladeWidth();
    const salterRad = this.vehicle.getSalterRadius();
    const speedRatio = Math.abs(this.vehicle.speed) / this.vehicle.getMaxSpeed(false);

    const plowResult = this.snowGrid.plow(
      bladeCenter.x,
      bladeCenter.z,
      this.vehicle.headingAngle,
      bladeW,
      salterRad,
      speedRatio
    );

    this.snowGrid.updateVisuals();

    // Plowing SFX & Particles
    if (plowResult.isPlowing && Math.abs(this.vehicle.speed) > 0.5) {
      const halfW = bladeW / 2;
      const perp = this.vehicle.headingAngle + Math.PI / 2;
      const bx1 = bladeCenter.x - Math.cos(perp) * halfW;
      const bz1 = bladeCenter.z - Math.sin(perp) * halfW;
      const bx2 = bladeCenter.x + Math.cos(perp) * halfW;
      const bz2 = bladeCenter.z + Math.sin(perp) * halfW;

      this.particleSystem.emitSnowSpray(
        bx1,
        bz1,
        bx2,
        bz2,
        this.vehicle.headingAngle,
        Math.abs(this.vehicle.speed),
        plowResult.clearedCountThisFrame
      );

      // Accumulate score with dynamic weather multiplier (e.g. +30% during blizzards)
      const weatherBonus = this.weatherManager.currentWeather.comboBonusMultiplier;
      this.stats.snowWeightClearedKg += plowResult.weightClearedKg;
      this.stats.snowClearedSqMeters += plowResult.clearedCountThisFrame * 0.8;
      this.stats.currentCombo += Math.round(plowResult.clearedCountThisFrame * weatherBonus);
      this.stats.comboTimer = 3.2 + (this.upgrades.salterLevel >= 3 ? 1.5 : 0);

      // Update highest combo
      if (this.stats.currentCombo > this.stats.highestCombo) {
        this.stats.highestCombo = this.stats.currentCombo;
      }

      // Update combo tier multiplier & chime
      this.updateComboTier();

      // Audio crunch
      synthAudio.updateSnowPlowing(Math.min(1, speedRatio * 1.2));
    } else {
      synthAudio.updateSnowPlowing(0);

      // Combo cooldown decay
      if (this.stats.comboTimer > 0) {
        this.stats.comboTimer -= dt;
        if (this.stats.comboTimer <= 0) {
          this.bankCombo();
        }
      }
    }

    // Engine Audio & Wind Ambiance
    synthAudio.updateEngine(speedRatio, plowResult.isPlowing, isBoosting);
    synthAudio.updateWind(this.weatherManager.currentWeather.windSpeed);

    // Check Big Drift Hits
    if (plowResult.hitDrift) {
      this.triggerCameraShake(0.35);
      synthAudio.playBump();
    }

    // Buried Gifts Collection
    if (plowResult.giftsCollected.length > 0) {
      for (const gift of plowResult.giftsCollected) {
        this.stats.giftsFound++;
        const multiplier = (this.upgrades.lightsLevel >= 3 ? 2.5 : 1.0) * (this.weatherManager.currentWeather.type === 'aurora_calm' ? 2.0 : 1.0);
        const reward = Math.round(150 * multiplier);
        this.stats.cozyCoins += reward;
        synthAudio.playGiftCollect();
        this.particleSystem.emitGiftSparkles(gift.x, gift.z, 28);
      }
    }

    // Exhaust & Chimney smoke particles
    this.exhaustTimer += dt;
    if (this.exhaustTimer > 0.18) {
      this.exhaustTimer = 0;
      this.particleSystem.emitSmokePuff(this.vehicle.exhaustPosition, true);
    }

    this.chimneyTimer += dt;
    if (this.chimneyTimer > 0.5) {
      this.chimneyTimer = 0;
      for (const chim of this.worldBuilder.chimneys) {
        this.particleSystem.emitSmokePuff(chim, false);
      }
    }

    // Update Particles with dynamic weather density & wind drift
    this.particleSystem.update(
      dt,
      this.vehicle.position,
      this.weatherManager.currentWeather.snowDensity,
      this.weatherManager.currentWeather.windSpeed,
      this.weatherManager.currentWeather.type
    );

    // Update percent cleared
    this.stats.percentCleared = this.snowGrid.getPercentCleared();

    // Check Victory Condition
    if (this.stats.percentCleared >= this.currentLevel.targetCleanPercent && this.state === 'playing') {
      this.triggerVictory();
    }

    // Update Camera
    this.updateCamera(dt);

    // Sync Stats with dynamic weather and time of day
    this.stats.timeOfDay = this.weatherManager.getTimeOfDayState();
    this.stats.weather = this.weatherManager.currentWeather;
    this.stats.weatherTimeRemaining = Math.max(0, Math.round(this.weatherManager.weatherTimer));
    this.stats.incomingWeatherName = this.weatherManager.weatherTimer <= 10 ? this.weatherManager.nextWeather.name : undefined;

    // Notify React HUD
    if (this.onStatsUpdate) {
      this.onStatsUpdate({ ...this.stats });
    }
  }

  private updateComboTier() {
    let currentTier = COMBO_TIERS[0];
    for (let i = COMBO_TIERS.length - 1; i >= 0; i--) {
      if (this.stats.currentCombo >= COMBO_TIERS[i].threshold) {
        currentTier = COMBO_TIERS[i];
        break;
      }
    }

    if (currentTier.multiplier !== this.stats.comboMultiplier) {
      this.stats.comboMultiplier = currentTier.multiplier;
      synthAudio.playComboChime(currentTier.multiplier);
    }
  }

  private bankCombo() {
    if (this.stats.currentCombo > 0) {
      const earnedCoins = Math.round(this.stats.currentCombo * 0.3 * this.stats.comboMultiplier);
      this.stats.cozyCoins += earnedCoins;
    }
    this.stats.currentCombo = 0;
    this.stats.comboMultiplier = 1;
    this.stats.comboTimer = 0;
  }

  private triggerVictory() {
    this.bankCombo();
    // Bonus victory reward
    this.stats.cozyCoins += 300;
    synthAudio.playVictory();
    this.setGameState('victory');
    if (this.onLevelCleared) {
      this.onLevelCleared(this.currentLevel, this.stats);
    }
  }

  public triggerCameraShake(intensity: number) {
    this.cameraShake = Math.max(this.cameraShake, intensity);
  }

  private updateCamera(dt: number) {
    const px = this.vehicle.position.x;
    const pz = this.vehicle.position.z;

    // Decay camera shake
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);
    const shakeX = (Math.random() - 0.5) * this.cameraShake * 1.5;
    const shakeZ = (Math.random() - 0.5) * this.cameraShake * 1.5;

    if (this.cameraMode === 'isometric') {
      // Classic cozy 45-degree isometric diorama
      _camIdealPos.set(px - 18 + shakeX, 22, pz - 18 + shakeZ);
      _camTarget.set(px, 1.2, pz);
    } else if (this.cameraMode === 'chase') {
      // Third-person vehicle chase cam
      const fwdX = Math.sin(this.vehicle.headingAngle);
      const fwdZ = Math.cos(this.vehicle.headingAngle);
      _camIdealPos.set(
        px - fwdX * 9 + shakeX,
        5.2,
        pz - fwdZ * 9 + shakeZ
      );
      _camTarget.set(px + fwdX * 4, 1.5, pz + fwdZ * 4);
    } else {
      // Tactical top-down view
      _camIdealPos.set(px + shakeX, 36, pz + shakeZ);
      _camTarget.set(px, 0, pz);
    }

    // Smooth exponential damping
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camIdealPos.x, 8, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camIdealPos.y, 8, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camIdealPos.z, 8, dt);
    this.camera.lookAt(_camTarget);
  }

  public dispose() {
    this.isDisposed = true;
    cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('resize', this.onResize);

    this.snowGrid.dispose();
    this.particleSystem.dispose();
    this.renderer.dispose();
    if (this.container && this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
