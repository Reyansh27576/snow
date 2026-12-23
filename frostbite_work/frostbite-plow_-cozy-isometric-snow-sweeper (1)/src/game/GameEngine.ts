import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { synthAudio } from '../audio/synthAudio';
import { COMBO_TIERS, GAME_LEVELS, INITIAL_UPGRADES } from './constants';
import { DailyMissionManager } from './DailyMissions';
import { ParticleSystem } from './ParticleSystem';
import { SnowGrid } from './SnowGrid';
import { SnowPlowVehicle } from './SnowPlowVehicle';
import { WEATHER_PRESETS, WeatherManager } from './WeatherManager';
import { WorldBuilder } from './WorldBuilder';
import {
  CameraViewMode,
  DailyMission,
  GameState,
  GameStats,
  LevelConfig,
  VehicleUpgrades,
} from '../types/game';

// Reusable math helpers to guarantee zero GC per frame
const _camTarget = new THREE.Vector3();
const _camIdealPos = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private resizeObserver: ResizeObserver | null = null;
  private isSoftwareGl: boolean = false;
  private isDisposed: boolean = false;

  // Game Systems
  public vehicle: SnowPlowVehicle;
  public snowGrid: SnowGrid;
  public worldBuilder: WorldBuilder;
  public particleSystem: ParticleSystem;
  public weatherManager: WeatherManager;
  public missionManager: DailyMissionManager;

  // Environment & Lights
  private dirLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;

  // Camera Settings
  public cameraMode: CameraViewMode = 'isometric';
  private cameraShake: number = 0;

  // Input Handling (Keyboard + Touch Joystick)
  private heldKeys: Record<string, boolean> = {};
  private justPressedKeys: Record<string, boolean> = {};
  private touchStickX: number = 0;
  private touchStickY: number = 0;
  private touchStickActive: boolean = false;
  private touchBoostHeld: boolean = false;
  private touchBoostJustPressed: boolean = false;

  // Timing & Loop
  private clock: THREE.Clock;
  private animFrameId: number = 0;
  private hitstopTimer: number = 0;
  private exhaustTimer: number = 0;
  private chimneyTimer: number = 0;
  private statsEmitTimer: number = 0;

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
  public onMissionsUpdate?: (missions: DailyMission[]) => void;

  // Bound event listeners for clean disposal
  private handleKeyDown: (e: KeyboardEvent) => void;
  private handleKeyUp: (e: KeyboardEvent) => void;
  private handleBlur: () => void;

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
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const initW = Math.max(1, container.clientWidth);
    const initH = Math.max(1, container.clientHeight);
    this.renderer.setSize(initW, initH);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 3. Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, initW / initH, 0.5, 300);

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
    this.dirLight.shadow.camera.far = 140;
    const d = 44;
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
    this.scene.add(this.snowGrid.trailGroup);
    this.scene.add(this.snowGrid.driftGroup);
    this.scene.add(this.snowGrid.giftGroup);

    this.particleSystem = new ParticleSystem();
    this.scene.add(this.particleSystem.group);

    this.weatherManager = new WeatherManager('gentle_flurry', 8.5);
    this.missionManager = new DailyMissionManager();
    this.clock = new THREE.Clock();

    this.stats = {
      snowClearedSqMeters: 0,
      snowWeightClearedKg: 0,
      cozyCoins: 120,
      currentCombo: 0,
      highestCombo: 0,
      comboTimer: 0,
      comboMultiplier: 1,
      percentCleared: 0,
      livePercentCleared: 0,
      giftsFound: 0,
      driftsCleared: 0,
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
    this.handleKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) && this.state === 'playing') {
        e.preventDefault();
      }
      if (!this.heldKeys[code]) {
        this.justPressedKeys[code] = true;
      }
      this.heldKeys[code] = true;

      if (code === 'KeyM') {
        synthAudio.toggleMute();
      } else if (code === 'KeyC' && this.state === 'playing') {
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
    };

    this.handleKeyUp = (e: KeyboardEvent) => {
      this.heldKeys[e.code] = false;
    };

    this.handleBlur = () => {
      this.heldKeys = {};
      this.justPressedKeys = {};
      this.touchStickActive = false;
      this.touchStickX = 0;
      this.touchStickY = 0;
      this.touchBoostHeld = false;
    };

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onResize);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(container);
    }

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

    // Set initial time of day and weather preset matching map theme
    switch (level.weather) {
      case 'morning_flurry':
        this.weatherManager.setTime(8.0);
        this.weatherManager.currentWeather = { ...WEATHER_PRESETS.gentle_flurry };
        break;
      case 'golden_twilight':
        this.weatherManager.setTime(16.8);
        this.weatherManager.currentWeather = { ...WEATHER_PRESETS.cozy_snowfall };
        break;
      case 'midnight_blizzard':
        this.weatherManager.setTime(22.0);
        this.weatherManager.currentWeather = { ...WEATHER_PRESETS.heavy_blizzard };
        break;
      case 'aurora_borealis':
        this.weatherManager.setTime(23.5);
        this.weatherManager.currentWeather = { ...WEATHER_PRESETS.aurora_calm };
        break;
    }

    this.scene.fog = new THREE.FogExp2(
      this.weatherManager.fogColor.getHex(),
      this.weatherManager.fogDensity
    );

    // Rebuild SnowGrid FIRST so WorldBuilder knows every road cell for this layout
    this.scene.remove(this.snowGrid.groundMesh);
    this.scene.remove(this.snowGrid.trailGroup);
    this.scene.remove(this.snowGrid.driftGroup);
    this.scene.remove(this.snowGrid.giftGroup);
    this.snowGrid.dispose();

    this.snowGrid = new SnowGrid(level);
    this.scene.add(this.snowGrid.groundMesh);
    this.scene.add(this.snowGrid.trailGroup);
    this.scene.add(this.snowGrid.driftGroup);
    this.scene.add(this.snowGrid.giftGroup);

    // Rebuild world props around clear non-road areas
    this.worldBuilder.buildLevel(level, (wx, wz) => this.snowGrid.isCellRoad(wx, wz));

    // Place vehicle on a guaranteed-open road cell
    const spawn = this.snowGrid.getSafeSpawnPoint();
    this.vehicle.reset(spawn.x, spawn.z, spawn.heading);

    // Reset level stats (preserving coins)
    this.stats.snowClearedSqMeters = 0;
    this.stats.snowWeightClearedKg = 0;
    this.stats.currentCombo = 0;
    this.stats.highestCombo = 0;
    this.stats.comboTimer = 0;
    this.stats.comboMultiplier = 1;
    this.stats.percentCleared = 0;
    this.stats.livePercentCleared = 0;
    this.stats.giftsFound = 0;
    this.stats.driftsCleared = 0;
    this.stats.timeElapsed = 0;
    this.stats.boostFuel = 100;
    this.stats.weather = this.weatherManager.currentWeather;
    this.stats.timeOfDay = this.weatherManager.getTimeOfDayState();
    this.stats.weatherTimeRemaining = Math.round(this.weatherManager.weatherTimer);

    if (this.onStatsUpdate) this.onStatsUpdate({ ...this.stats });
  }

  public setGameState(newState: GameState) {
    this.state = newState;
    if (newState !== 'playing') {
      this.touchStickActive = false;
      this.touchStickX = 0;
      this.touchStickY = 0;
      this.touchBoostHeld = false;
      synthAudio.updateSnowPlowing(0);
    }
    if (this.onStateChange) this.onStateChange(newState);
  }

  public setCameraMode(mode: CameraViewMode) {
    this.cameraMode = mode;
  }

  /**
   * Mobile / iPad virtual joystick input (x, y in [-1, 1]; y=-1 is up on screen)
   */
  public setTouchJoystick(x: number, y: number, active: boolean) {
    this.touchStickX = Math.max(-1, Math.min(1, x));
    this.touchStickY = Math.max(-1, Math.min(1, y));
    this.touchStickActive = active;
  }

  public setTouchBoost(held: boolean) {
    if (held && !this.touchBoostHeld) {
      this.touchBoostJustPressed = true;
    }
    this.touchBoostHeld = held;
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

  public claimDailyMission(missionId: string): number {
    const reward = this.missionManager.claimMission(missionId);
    if (reward > 0) {
      this.stats.cozyCoins += reward;
      synthAudio.playPurchase();
      if (this.onMissionsUpdate) this.onMissionsUpdate(this.missionManager.getSnapshot());
      if (this.onStatsUpdate) this.onStatsUpdate({ ...this.stats });
    }
    return reward;
  }

  public getDailyMissions(): DailyMission[] {
    if (this.missionManager.ensureFreshDay() && this.onMissionsUpdate) {
      this.onMissionsUpdate(this.missionManager.getSnapshot());
    }
    return this.missionManager.getSnapshot();
  }

  private onResize = () => {
    if (!this.container || this.isDisposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    // Slightly widen FOV on narrow portrait phones so the snowplow & nearby roads stay easy to see
    this.camera.fov = w / h < 0.85 ? 54 : 42;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private tick() {
    if (this.isDisposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
    } else {
      this.updateSimulation(dt);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.isDisposed) {
          this.animFrameId = requestAnimationFrame(this.tick);
        }
      });
    } else {
      this.animFrameId = requestAnimationFrame(this.tick);
    }

    this.justPressedKeys = {};
    this.touchBoostJustPressed = false;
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

    this.worldBuilder.setLampIntensity(this.weatherManager.lampGlowIntensity);

    const baseHeadlight =
      this.upgrades.lightsLevel === 1 ? 3.5 : this.upgrades.lightsLevel === 2 ? 5.5 : 7.0;
    this.vehicle.headlightSpot.intensity =
      baseHeadlight *
      (0.8 +
        this.weatherManager.lampGlowIntensity * 0.9 +
        (this.weatherManager.currentWeather.type === 'heavy_blizzard' ? 0.7 : 0));

    if (this.state === 'title') {
      const t = performance.now() * 0.00032;
      const distScale = this.camera.aspect < 0.85 ? 1.32 : 1.0;
      const radius = 28 * distScale;
      this.camera.position.set(Math.cos(t) * radius, 18 * distScale, Math.sin(t) * radius);
      this.camera.lookAt(0, 2.2, 0);

      this.particleSystem.update(
        dt,
        this.vehicle.position,
        this.weatherManager.currentWeather.snowDensity,
        this.weatherManager.currentWeather.windSpeed,
        this.weatherManager.currentWeather.type
      );
      this.snowGrid.update(dt, this.weatherManager.currentWeather.snowDensity);
      this.snowGrid.updateVisuals();
      return;
    }

    if (this.state !== 'playing') {
      return;
    }

    this.stats.timeElapsed += dt;

    // 1. Read Keyboard OR Screen-Relative Virtual Joystick Input
    let throttle = 0;
    let steer = 0;

    if (this.heldKeys['KeyW'] || this.heldKeys['ArrowUp']) throttle += 1;
    if (this.heldKeys['KeyS'] || this.heldKeys['ArrowDown']) throttle -= 1;
    if (this.heldKeys['KeyA'] || this.heldKeys['ArrowLeft']) steer += 1;
    if (this.heldKeys['KeyD'] || this.heldKeys['ArrowRight']) steer -= 1;

    if (this.touchStickActive && throttle === 0 && steer === 0) {
      const mag = Math.hypot(this.touchStickX, this.touchStickY);
      if (mag > 0.14) {
        // Compute camera-relative horizontal basis so pushing UP drives UP on screen!
        this.camera.getWorldDirection(_camForward);
        _camForward.y = 0;
        if (_camForward.lengthSq() > 0.0001) _camForward.normalize();
        else _camForward.set(1, 0, 1).normalize();

        _camRight.crossVectors(_camForward, _worldUp).normalize();

        const worldDirX = _camRight.x * this.touchStickX - _camForward.x * this.touchStickY;
        const worldDirZ = _camRight.z * this.touchStickX - _camForward.z * this.touchStickY;
        const targetHeading = Math.atan2(worldDirX, worldDirZ);
        const angleDiff = normalizeAngle(targetHeading - this.vehicle.headingAngle);

        // Smoothly steer toward the stick's direction
        steer = Math.max(-1, Math.min(1, angleDiff * 2.2));
        // Keep forward throttle proportional to stick deflection (even while turning)
        throttle = Math.min(1, mag * 1.15);
      }
    }

    // 2. Overdrive Booster (Keyboard Space/Shift OR Touch Boost Button)
    const wantsBoost =
      (this.heldKeys['Space'] || this.heldKeys['ShiftLeft'] || this.touchBoostHeld) &&
      this.upgrades.boostLevel > 0;
    let isBoosting = false;
    if (wantsBoost && this.stats.boostFuel > 5) {
      isBoosting = true;
      this.stats.boostFuel = Math.max(0, this.stats.boostFuel - 32 * dt);
      if (this.justPressedKeys['Space'] || this.touchBoostJustPressed) {
        synthAudio.playBoostWhoosh();
        this.triggerCameraShake(0.3);
      }
    } else {
      const rechargeRate = 14 * (1 + this.upgrades.boostLevel * 0.3);
      this.stats.boostFuel = Math.min(100, this.stats.boostFuel + rechargeRate * dt);
    }
    this.stats.isBoosting = isBoosting;

    // 3. Vehicle Kinematics & Physics
    const isIcyWeather =
      this.weatherManager.currentWeather.isIcyRoads && this.upgrades.salterLevel === 0;
    const isIce =
      isIcyWeather || this.snowGrid.isCellIce(this.vehicle.position.x, this.vehicle.position.z);

    this.vehicle.update(dt, throttle, steer, isBoosting, isIce);
    this.stats.currentSpeed = Math.round(Math.abs(this.vehicle.speed) * 3.6);

    // Keep inside world bounds
    const maxCoord = this.currentLevel.worldSize * 0.5 - 3.5;
    if (Math.abs(this.vehicle.position.x) > maxCoord) {
      this.vehicle.position.x = Math.sign(this.vehicle.position.x) * maxCoord;
      this.vehicle.speed *= 0.2;
    }
    if (Math.abs(this.vehicle.position.z) > maxCoord) {
      this.vehicle.position.z = Math.sign(this.vehicle.position.z) * maxCoord;
      this.vehicle.speed *= 0.2;
    }

    // 4. Obstacle Collision
    const collision = this.worldBuilder.checkCollision(
      this.vehicle.position.x,
      this.vehicle.position.z,
      1.4
    );

    if (collision.collided) {
      this.vehicle.position.x += collision.pushX;
      this.vehicle.position.z += collision.pushZ;
      this.vehicle.speed *= -0.35;
      this.triggerCameraShake(0.4);
      this.hitstopTimer = 0.05;
      synthAudio.playBump();

      if (this.stats.currentCombo > 5) {
        this.bankCombo();
      }
    }

    // 5. Snow Plowing & 10-Second Snow Regrowth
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

    // Advance 10s snow regrowth & fading cleared trail decals
    this.snowGrid.update(dt, this.weatherManager.currentWeather.snowDensity);
    this.snowGrid.updateVisuals();

    let missionsDirty = false;

    // 6. Plowing SFX, Particles, Combos & Mission Progress
    if (plowResult.isPlowing && Math.abs(this.vehicle.speed) > 0.35) {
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

      const weatherBonus = this.weatherManager.currentWeather.comboBonusMultiplier;
      const sqmDelta = plowResult.clearedCountThisFrame * 0.8;
      this.stats.snowWeightClearedKg += plowResult.weightClearedKg;
      this.stats.snowClearedSqMeters += sqmDelta;
      this.stats.currentCombo += Math.round(plowResult.clearedCountThisFrame * weatherBonus);
      this.stats.comboTimer = 3.2 + (this.upgrades.salterLevel >= 3 ? 1.5 : 0);

      if (this.stats.currentCombo > this.stats.highestCombo) {
        this.stats.highestCombo = this.stats.currentCombo;
      }

      this.updateComboTier();

      // Update Daily Missions
      missionsDirty = this.missionManager.addProgress('clear_sqm', sqmDelta) || missionsDirty;
      missionsDirty = this.missionManager.addProgress('plow_weight_kg', plowResult.weightClearedKg) || missionsDirty;
      missionsDirty = this.missionManager.setMaxProgress('reach_combo_mult', this.stats.comboMultiplier) || missionsDirty;

      if (
        this.weatherManager.currentWeather.type === 'heavy_blizzard' ||
        this.weatherManager.currentWeather.type === 'ice_squall'
      ) {
        missionsDirty = this.missionManager.addProgress('plow_storm_sqm', sqmDelta) || missionsDirty;
      }

      synthAudio.updateSnowPlowing(Math.min(1, speedRatio * 1.2));
    } else {
      synthAudio.updateSnowPlowing(0);

      if (this.stats.comboTimer > 0) {
        this.stats.comboTimer -= dt;
        if (this.stats.comboTimer <= 0) {
          this.bankCombo();
        }
      }
    }

    // Engine & Wind Audio
    synthAudio.updateEngine(speedRatio, plowResult.isPlowing, isBoosting);
    synthAudio.updateWind(this.weatherManager.currentWeather.windSpeed);

    // Big Drift Clears
    if (plowResult.hitDrift) {
      this.triggerCameraShake(0.35);
      synthAudio.playBump();
    }
    if (plowResult.driftsClearedThisFrame > 0) {
      this.stats.driftsCleared += plowResult.driftsClearedThisFrame;
      missionsDirty = this.missionManager.addProgress('clear_drifts', plowResult.driftsClearedThisFrame) || missionsDirty;
    }

    // Buried Gifts
    if (plowResult.giftsCollected.length > 0) {
      for (const gift of plowResult.giftsCollected) {
        this.stats.giftsFound++;
        const multiplier =
          (this.upgrades.lightsLevel >= 3 ? 2.5 : 1.0) *
          (this.weatherManager.currentWeather.type === 'aurora_calm' ? 2.0 : 1.0);
        const reward = Math.round(150 * multiplier);
        this.stats.cozyCoins += reward;
        missionsDirty = this.missionManager.addProgress('find_gifts', 1) || missionsDirty;
        missionsDirty = this.missionManager.addProgress('earn_coins', reward) || missionsDirty;
        synthAudio.playGiftCollect();
        this.particleSystem.emitGiftSparkles(gift.x, gift.z, 28);
      }
    }

    // Exhaust & Chimney smoke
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

    // Particles
    this.particleSystem.update(
      dt,
      this.vehicle.position,
      this.weatherManager.currentWeather.snowDensity,
      this.weatherManager.currentWeather.windSpeed,
      this.weatherManager.currentWeather.type
    );

    // Update percentages
    this.stats.percentCleared = this.snowGrid.getPercentCleared();
    this.stats.livePercentCleared = this.snowGrid.getLivePercentCleared();

    // Victory check
    if (this.stats.percentCleared >= this.currentLevel.targetCleanPercent && this.state === 'playing') {
      this.triggerVictory();
    }

    // Camera
    this.updateCamera(dt);

    // Sync stats & throttle React re-renders nicely (~15 Hz for buttery mobile performance)
    this.stats.timeOfDay = this.weatherManager.getTimeOfDayState();
    this.stats.weather = this.weatherManager.currentWeather;
    this.stats.weatherTimeRemaining = Math.max(0, Math.round(this.weatherManager.weatherTimer));
    this.stats.incomingWeatherName =
      this.weatherManager.weatherTimer <= 10 ? this.weatherManager.nextWeather.name : undefined;

    if (missionsDirty && this.onMissionsUpdate) {
      this.onMissionsUpdate(this.missionManager.getSnapshot());
    }

    this.statsEmitTimer += dt;
    if (this.statsEmitTimer >= 0.065) {
      this.statsEmitTimer = 0;
      if (this.onStatsUpdate) {
        this.onStatsUpdate({ ...this.stats });
      }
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
      if (earnedCoins > 0) {
        const changed = this.missionManager.addProgress('earn_coins', earnedCoins);
        if (changed && this.onMissionsUpdate) {
          this.onMissionsUpdate(this.missionManager.getSnapshot());
        }
      }
    }
    this.stats.currentCombo = 0;
    this.stats.comboMultiplier = 1;
    this.stats.comboTimer = 0;
  }

  private triggerVictory() {
    this.bankCombo();
    this.stats.cozyCoins += 300;
    const changed = this.missionManager.addProgress('earn_coins', 300);
    if (changed && this.onMissionsUpdate) {
      this.onMissionsUpdate(this.missionManager.getSnapshot());
    }
    synthAudio.playVictory();
    this.setGameState('victory');
    if (this.onLevelCleared) {
      this.onLevelCleared(this.currentLevel, { ...this.stats });
    }
  }

  public triggerCameraShake(intensity: number) {
    this.cameraShake = Math.max(this.cameraShake, intensity);
  }

  private updateCamera(dt: number) {
    const px = this.vehicle.position.x;
    const pz = this.vehicle.position.z;

    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);
    const shakeX = (Math.random() - 0.5) * this.cameraShake * 1.5;
    const shakeZ = (Math.random() - 0.5) * this.cameraShake * 1.5;

    const portraitScale = this.camera.aspect < 0.85 ? 1.25 : 1.0;

    if (this.cameraMode === 'isometric') {
      _camIdealPos.set(px - 18 * portraitScale + shakeX, 22 * portraitScale, pz - 18 * portraitScale + shakeZ);
      _camTarget.set(px, 1.2, pz);
    } else if (this.cameraMode === 'chase') {
      const fwdX = Math.sin(this.vehicle.headingAngle);
      const fwdZ = Math.cos(this.vehicle.headingAngle);
      _camIdealPos.set(px - fwdX * 9 + shakeX, 5.2, pz - fwdZ * 9 + shakeZ);
      _camTarget.set(px + fwdX * 4, 1.5, pz + fwdZ * 4);
    } else {
      _camIdealPos.set(px + shakeX, 36 * portraitScale, pz + shakeZ);
      _camTarget.set(px, 0, pz);
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camIdealPos.x, 8, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camIdealPos.y, 8, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camIdealPos.z, 8, dt);
    this.camera.lookAt(_camTarget);
  }

  public dispose() {
    this.isDisposed = true;
    cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onResize);
    this.resizeObserver?.disconnect();

    this.snowGrid.dispose();
    this.particleSystem.dispose();
    this.renderer.dispose();
    if (this.container && this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
