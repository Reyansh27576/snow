import * as THREE from 'three';
import { VehicleUpgrades } from '../types/game';

export class SnowPlowVehicle {
  public group: THREE.Group;
  public chassisGroup: THREE.Group;

  // Parts
  private wheels: THREE.Mesh[] = [];
  private bladeGroup: THREE.Group;
  private currentBladeMesh: THREE.Mesh | THREE.Group | null = null;
  private beaconLight!: THREE.PointLight;
  private beaconMesh!: THREE.Mesh;
  private salterDrumMesh: THREE.Mesh | null = null;
  public headlightSpot!: THREE.SpotLight;
  public headlightTarget!: THREE.Object3D;

  // Exhaust emitter anchor
  public exhaustPosition: THREE.Vector3 = new THREE.Vector3();

  // Physics & Kinematics state
  public position: THREE.Vector3 = new THREE.Vector3(0, 0, 0);
  public headingAngle: number = 0; // radians
  public speed: number = 0; // current linear speed
  public steerAngle: number = 0;
  public pitch: number = 0;
  public roll: number = 0;
  private wheelRotation: number = 0;

  // Upgrades
  public upgrades: VehicleUpgrades;

  constructor(initialUpgrades: VehicleUpgrades) {
    this.upgrades = { ...initialUpgrades };
    this.group = new THREE.Group();
    this.chassisGroup = new THREE.Group();
    this.group.add(this.chassisGroup);

    this.bladeGroup = new THREE.Group();
    this.chassisGroup.add(this.bladeGroup);

    // Build the 3-12 part procedural cozy snowplow
    this.buildVehicle();
    this.updateUpgrades(this.upgrades);
  }

  private buildVehicle() {
    // 1. CHASSIS / LOWER FRAME (Dark heavy industrial steel)
    const chassisGeo = new THREE.BoxGeometry(1.8, 0.45, 3.4);
    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x22262c,
      roughness: 0.8,
      metalness: 0.7,
    });
    const chassisMesh = new THREE.Mesh(chassisGeo, chassisMat);
    chassisMesh.position.y = 0.55;
    chassisMesh.castShadow = true;
    chassisMesh.receiveShadow = true;
    this.chassisGroup.add(chassisMesh);

    // 2. MAIN CABIN (Bright cozy orange / winter rescue yellow with chamfered look)
    const cabGeo = new THREE.BoxGeometry(1.6, 1.25, 1.8);
    const cabMat = new THREE.MeshStandardMaterial({
      color: 0xf97316, // Cozy rescue orange
      roughness: 0.35,
      metalness: 0.25,
    });
    const cabMesh = new THREE.Mesh(cabGeo, cabMat);
    cabMesh.position.set(0, 1.35, -0.2);
    cabMesh.castShadow = true;
    this.chassisGroup.add(cabMesh);

    // 3. ENGINE HOOD (Sloped front hood)
    const hoodGeo = new THREE.BoxGeometry(1.5, 0.65, 1.2);
    const hoodMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.4,
      metalness: 0.2,
    });
    const hoodMesh = new THREE.Mesh(hoodGeo, hoodMat);
    hoodMesh.position.set(0, 0.95, 1.15);
    hoodMesh.castShadow = true;
    this.chassisGroup.add(hoodMesh);

    // 4. CABIN WINDOWS (Tinted warm glass reflecting twilight)
    const frontWindshieldGeo = new THREE.BoxGeometry(1.45, 0.6, 0.05);
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.1,
      metalness: 0.9,
    });
    const frontWindshield = new THREE.Mesh(frontWindshieldGeo, windowMat);
    frontWindshield.position.set(0, 1.55, 0.72);
    this.chassisGroup.add(frontWindshield);

    // Side windows
    const sideWindowGeo = new THREE.BoxGeometry(0.05, 0.55, 1.2);
    const leftWindow = new THREE.Mesh(sideWindowGeo, windowMat);
    leftWindow.position.set(-0.81, 1.55, -0.2);
    const rightWindow = leftWindow.clone();
    rightWindow.position.set(0.81, 1.55, -0.2);
    this.chassisGroup.add(leftWindow);
    this.chassisGroup.add(rightWindow);

    // 5. SNOW ROOF CAP (A thin layer of snow on top of the cab for cozy winter vibe)
    const roofSnowGeo = new THREE.BoxGeometry(1.7, 0.12, 1.9);
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.0,
    });
    const roofSnow = new THREE.Mesh(roofSnowGeo, snowMat);
    roofSnow.position.set(0, 2.02, -0.2);
    this.chassisGroup.add(roofSnow);

    // 6. 4 HEAVY CHUNKY TIRES WITH RIMS
    const tireGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.42, 16);
    tireGeo.rotateZ(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.9,
      metalness: 0.1,
    });
    const rimGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.44, 12);
    rimGeo.rotateZ(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xe4e4e7,
      roughness: 0.3,
      metalness: 0.8,
    });

    const wheelPositions = [
      [-1.02, 0.5, 1.1],  // Front Left
      [1.02, 0.5, 1.1],   // Front Right
      [-1.02, 0.5, -1.0], // Rear Left
      [1.02, 0.5, -1.0],  // Rear Right
    ];

    wheelPositions.forEach(([x, y, z]) => {
      const wheelGroup = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      wheelGroup.add(tire);
      wheelGroup.add(rim);
      wheelGroup.position.set(x, y, z);
      this.chassisGroup.add(wheelGroup);
      this.wheels.push(wheelGroup as unknown as THREE.Mesh);
    });

    // 7. ROOFTOP ROTATING AMBER BEACON
    const beaconBaseGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.12, 8);
    const beaconBaseMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.2 });
    const beaconBase = new THREE.Mesh(beaconBaseGeo, beaconBaseMat);
    beaconBase.position.set(0, 2.12, -0.2);
    this.chassisGroup.add(beaconBase);

    const beaconGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.22, 10);
    const beaconDomeMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.8,
      roughness: 0.1,
      metalness: 0.1,
    });
    this.beaconMesh = new THREE.Mesh(beaconGeo, beaconDomeMat);
    this.beaconMesh.position.set(0, 2.26, -0.2);
    this.chassisGroup.add(this.beaconMesh);

    this.beaconLight = new THREE.PointLight(0xf59e0b, 1.5, 8);
    this.beaconLight.position.set(0, 2.35, -0.2);
    this.chassisGroup.add(this.beaconLight);

    // 8. EXHAUST STACK (Chrome pipe at rear corner with slight angle)
    const pipeGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.2, 8);
    const pipeMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.9,
      roughness: 0.2,
    });
    const exhaustPipe = new THREE.Mesh(pipeGeo, pipeMat);
    exhaustPipe.position.set(0.72, 1.6, -1.05);
    exhaustPipe.rotation.x = -0.1;
    exhaustPipe.castShadow = true;
    this.chassisGroup.add(exhaustPipe);

    // 9. HEADLIGHTS & WARM SPOTLIGHTS
    const lampGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10);
    lampGeo.rotateX(Math.PI / 2);
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xfef08a,
      emissiveIntensity: 1.0,
      roughness: 0.1,
    });
    const leftLamp = new THREE.Mesh(lampGeo, lampMat);
    leftLamp.position.set(-0.6, 0.95, 1.76);
    const rightLamp = leftLamp.clone();
    rightLamp.position.set(0.6, 0.95, 1.76);
    this.chassisGroup.add(leftLamp);
    this.chassisGroup.add(rightLamp);

    // Spotlight cutting through snow ahead
    this.headlightSpot = new THREE.SpotLight(0xfff7ed, 4.0, 32, Math.PI / 4, 0.45, 1.2);
    this.headlightSpot.position.set(0, 1.2, 1.8);
    this.headlightSpot.castShadow = true;
    this.headlightSpot.shadow.bias = -0.001;

    this.headlightTarget = new THREE.Object3D();
    this.headlightTarget.position.set(0, 0, 16);
    this.group.add(this.headlightTarget);
    this.headlightSpot.target = this.headlightTarget;
    this.group.add(this.headlightSpot);

    // 10. REAR SALT SPREADER (Drum + chute)
    this.buildSalterAssembly();
  }

  private buildSalterAssembly() {
    const salterGroup = new THREE.Group();
    // Salt hopper box at rear
    const hopperGeo = new THREE.BoxGeometry(1.3, 0.7, 0.6);
    const hopperMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6, // Rescue blue hopper
      roughness: 0.4,
      metalness: 0.3,
    });
    const hopperMesh = new THREE.Mesh(hopperGeo, hopperMat);
    hopperMesh.position.set(0, 0.85, -1.5);
    hopperMesh.castShadow = true;
    salterGroup.add(hopperMesh);

    // Spinning spreader plate
    const plateGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.08, 12);
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.7,
      roughness: 0.3,
    });
    this.salterDrumMesh = new THREE.Mesh(plateGeo, plateMat);
    this.salterDrumMesh.position.set(0, 0.4, -1.65);
    salterGroup.add(this.salterDrumMesh);

    salterGroup.name = 'salterAssembly';
    this.chassisGroup.add(salterGroup);
  }

  public updateUpgrades(upgrades: VehicleUpgrades) {
    this.upgrades = { ...upgrades };

    // Rebuild Front Plow Blade based on level
    if (this.currentBladeMesh) {
      this.bladeGroup.remove(this.currentBladeMesh);
    }

    this.currentBladeMesh = this.createBladeMesh(upgrades.bladeLevel);
    this.bladeGroup.add(this.currentBladeMesh);

    // Toggle Salter visibility
    const salter = this.chassisGroup.getObjectByName('salterAssembly');
    if (salter) {
      salter.visible = upgrades.salterLevel > 0;
    }

    // Update headlights brightness and reach
    if (upgrades.lightsLevel === 1) {
      this.headlightSpot.color.setHex(0xffedd5);
      this.headlightSpot.intensity = 3.5;
      this.headlightSpot.distance = 25;
    } else if (upgrades.lightsLevel === 2) {
      this.headlightSpot.color.setHex(0xfef08a);
      this.headlightSpot.intensity = 5.5;
      this.headlightSpot.distance = 36;
    } else {
      // Aurora Starlight
      this.headlightSpot.color.setHex(0xa7f3d0);
      this.headlightSpot.intensity = 7.0;
      this.headlightSpot.distance = 45;
    }
  }

  private createBladeMesh(level: number): THREE.Group {
    const group = new THREE.Group();

    // Hydraulic push arms connecting chassis to blade
    const armGeo = new THREE.BoxGeometry(0.12, 0.12, 0.9);
    const armMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.8, roughness: 0.3 });
    const leftArm = new THREE.Mesh(armGeo, armMat);
    leftArm.position.set(-0.6, 0.45, 1.95);
    const rightArm = leftArm.clone();
    rightArm.position.set(0.6, 0.45, 1.95);
    group.add(leftArm);
    group.add(rightArm);

    // Blade width & style depends on level
    let bladeWidth = 2.4;
    let bladeColor = 0xf59e0b; // Amber / Industrial yellow

    if (level === 2) {
      bladeWidth = 3.2;
      bladeColor = 0xef4444; // Winged Red
    } else if (level === 3) {
      bladeWidth = 4.0;
      bladeColor = 0x3b82f6; // Heavy V-Plow Cobalt
    } else if (level >= 4) {
      bladeWidth = 5.2;
      bladeColor = 0x8b5cf6; // Titan Royal Purple
    }

    if (level <= 2) {
      // Curved blade plate
      const bladeGeo = new THREE.BoxGeometry(bladeWidth, 0.85, 0.15);
      const bladeMat = new THREE.MeshStandardMaterial({
        color: bladeColor,
        roughness: 0.3,
        metalness: 0.7,
      });
      const bladePlate = new THREE.Mesh(bladeGeo, bladeMat);
      bladePlate.position.set(0, 0.5, 2.45);
      bladePlate.rotation.x = -0.15; // tilted to scoop
      bladePlate.castShadow = true;
      group.add(bladePlate);

      // Warning edge stripes
      const edgeGeo = new THREE.BoxGeometry(bladeWidth + 0.05, 0.12, 0.18);
      const edgeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });
      const edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
      edgeMesh.position.set(0, 0.12, 2.48);
      group.add(edgeMesh);

      // Corner guide flagpoles
      const flagGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6);
      const flagMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.5 });
      const leftFlag = new THREE.Mesh(flagGeo, flagMat);
      leftFlag.position.set(-bladeWidth / 2 + 0.08, 0.95, 2.45);
      const rightFlag = leftFlag.clone();
      rightFlag.position.set(bladeWidth / 2 - 0.08, 0.95, 2.45);
      group.add(leftFlag);
      group.add(rightFlag);
    } else {
      // V-Plow Wedge (Levels 3 & 4)
      const halfW = bladeWidth / 2;
      const wingGeo = new THREE.BoxGeometry(halfW, 0.9, 0.15);
      const bladeMat = new THREE.MeshStandardMaterial({
        color: bladeColor,
        roughness: 0.25,
        metalness: 0.8,
      });

      const leftWing = new THREE.Mesh(wingGeo, bladeMat);
      leftWing.position.set(-halfW / 2 + 0.1, 0.52, 2.35);
      leftWing.rotation.y = 0.35; // angled forward
      leftWing.rotation.x = -0.15;
      leftWing.castShadow = true;
      group.add(leftWing);

      const rightWing = new THREE.Mesh(wingGeo, bladeMat);
      rightWing.position.set(halfW / 2 - 0.1, 0.52, 2.35);
      rightWing.rotation.y = -0.35;
      rightWing.rotation.x = -0.15;
      rightWing.castShadow = true;
      group.add(rightWing);

      // Center nose wedge
      const noseGeo = new THREE.CylinderGeometry(0.08, 0.12, 0.95, 8);
      const noseMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 });
      const noseMesh = new THREE.Mesh(noseGeo, noseMat);
      noseMesh.position.set(0, 0.52, 2.6);
      group.add(noseMesh);

      if (level >= 4) {
        // Glowing rotary blades on tips
        const rotorGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.8, 12);
        rotorGeo.rotateZ(Math.PI / 2);
        const rotorMat = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.6,
          metalness: 0.8,
        });
        const leftRotor = new THREE.Mesh(rotorGeo, rotorMat);
        leftRotor.position.set(-halfW + 0.1, 0.5, 2.1);
        const rightRotor = leftRotor.clone();
        rightRotor.position.set(halfW - 0.1, 0.5, 2.1);
        group.add(leftRotor);
        group.add(rightRotor);
      }
    }

    return group;
  }

  public getBladeWidth(): number {
    switch (this.upgrades.bladeLevel) {
      case 1: return 2.4;
      case 2: return 3.2;
      case 3: return 4.0;
      case 4: return 5.2;
      default: return 2.4;
    }
  }

  public getSalterRadius(): number {
    switch (this.upgrades.salterLevel) {
      case 1: return 2.6;
      case 2: return 4.2;
      case 3: return 6.0;
      default: return 0;
    }
  }

  public getMaxSpeed(isBoosting: boolean): number {
    let base = 6.8; // ~24 km/h in game units
    switch (this.upgrades.engineLevel) {
      case 2: base = 8.5; break;
      case 3: base = 10.4; break;
      case 4: base = 12.8; break;
    }
    if (isBoosting) {
      const boostMult = 1.4 + this.upgrades.boostLevel * 0.25;
      base *= boostMult;
    }
    return base;
  }

  public getPlowBladeCenter(): { x: number; z: number } {
    // 2.5 units in front of vehicle center
    const fwdX = Math.sin(this.headingAngle);
    const fwdZ = Math.cos(this.headingAngle);
    return {
      x: this.position.x + fwdX * 2.5,
      z: this.position.z + fwdZ * 2.5,
    };
  }

  /**
   * Update kinematics, suspension, wheel roll, beacon light, and world position
   */
  public update(dt: number, throttle: number, steer: number, isBoosting: boolean, isIce: boolean) {
    const maxSpeed = this.getMaxSpeed(isBoosting);
    const accelRate = 7.5 * (1 + this.upgrades.engineLevel * 0.2) * (isIce ? 0.45 : 1.0);
    const brakeRate = 12.0;

    // Acceleration & Braking
    if (throttle > 0) {
      this.speed = Math.min(maxSpeed, this.speed + throttle * accelRate * dt);
    } else if (throttle < 0) {
      this.speed = Math.max(-maxSpeed * 0.45, this.speed + throttle * brakeRate * dt);
    } else {
      // Natural friction / coasting
      const friction = isIce ? 1.2 : 4.5;
      if (this.speed > 0) {
        this.speed = Math.max(0, this.speed - friction * dt);
      } else if (this.speed < 0) {
        this.speed = Math.min(0, this.speed + friction * dt);
      }
    }

    // Steering (sharper when moving, inverse when reversing)
    const speedRatio = Math.abs(this.speed) / (maxSpeed || 1);
    const steerSpeed = 2.4 * (1 - speedRatio * 0.25);
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, steer, 10, dt);

    if (Math.abs(this.speed) > 0.05) {
      const dir = this.speed >= 0 ? 1 : -1;
      this.headingAngle += this.steerAngle * steerSpeed * dir * (isIce ? 0.7 : 1.0) * dt;
    }

    // Linear translation
    const fwdX = Math.sin(this.headingAngle);
    const fwdZ = Math.cos(this.headingAngle);
    this.position.x += fwdX * this.speed * dt;
    this.position.z += fwdZ * this.speed * dt;

    // Apply to Three.js Object3D
    this.group.position.copy(this.position);
    this.group.rotation.y = this.headingAngle;

    // Suspension lean (pitch and roll)
    const targetPitch = (throttle > 0 ? -0.04 : throttle < 0 ? 0.06 : 0) * speedRatio;
    const targetRoll = -this.steerAngle * 0.12 * speedRatio;
    this.pitch = THREE.MathUtils.damp(this.pitch, targetPitch, 8, dt);
    this.roll = THREE.MathUtils.damp(this.roll, targetRoll, 8, dt);
    this.chassisGroup.rotation.x = this.pitch;
    this.chassisGroup.rotation.z = this.roll;

    // Wheel rotation
    this.wheelRotation += (this.speed / 0.5) * dt;
    this.wheels.forEach(w => {
      w.rotation.x = this.wheelRotation;
    });

    // Amber beacon rotation & pulse
    this.beaconMesh.rotation.y += dt * 8.0;
    this.beaconLight.intensity = 1.0 + Math.sin(performance.now() * 0.01) * 0.8;

    // Salter drum spin
    if (this.salterDrumMesh && this.upgrades.salterLevel > 0) {
      this.salterDrumMesh.rotation.y += dt * (Math.abs(this.speed) * 4 + 2);
    }

    // Update exhaust emitter point in world coordinates
    this.exhaustPosition.set(
      this.position.x - fwdZ * 0.7 + fwdX * -1.0,
      1.7,
      this.position.z + fwdX * 0.7 + fwdZ * -1.0
    );
  }

  public reset(x: number = 0, z: number = 0, heading: number = 0) {
    this.position.set(x, 0, z);
    this.headingAngle = heading;
    this.speed = 0;
    this.steerAngle = 0;
    this.pitch = 0;
    this.roll = 0;
    this.group.position.copy(this.position);
    this.group.rotation.y = this.headingAngle;
  }
}
