import * as THREE from 'three';

interface SnowParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  scale: number;
  initialScale: number;
  life: number;
  maxLife: number;
  active: boolean;
}

export class ParticleSystem {
  public group: THREE.Group;

  // 1. Snow Spray from Blade (InstancedMesh)
  private sprayInstanced: THREE.InstancedMesh;
  private sprayParticles: SnowParticle[] = [];
  private sprayMax: number = 300;
  private sprayDummy: THREE.Object3D = new THREE.Object3D();

  // 2. Ambient Falling Snow Weather (Points)
  private snowPoints: THREE.Points;
  private snowCount: number = 1800;
  private snowPositions: Float32Array;
  private snowVelocities: Float32Array;

  // 3. Chimney & Exhaust Smoke (InstancedMesh)
  private smokeInstanced: THREE.InstancedMesh;
  private smokeParticles: SnowParticle[] = [];
  private smokeMax: number = 120;
  private smokeDummy: THREE.Object3D = new THREE.Object3D();

  // 4. Boost / Sparkle Particles (InstancedMesh)
  private sparkleInstanced: THREE.InstancedMesh;
  private sparkleParticles: SnowParticle[] = [];
  private sparkleMax: number = 100;
  private sparkleDummy: THREE.Object3D = new THREE.Object3D();

  constructor() {
    this.group = new THREE.Group();

    // Setup 1: Snow Spray from Plow
    const sprayGeo = new THREE.DodecahedronGeometry(0.18, 0);
    const sprayMat = new THREE.MeshStandardMaterial({
      color: 0xf1f8ff,
      roughness: 0.9,
      metalness: 0.0,
    });
    this.sprayInstanced = new THREE.InstancedMesh(sprayGeo, sprayMat, this.sprayMax);
    this.sprayInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.sprayInstanced);

    for (let i = 0; i < this.sprayMax; i++) {
      this.sprayParticles.push({
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Vector3(),
        rotSpeed: new THREE.Vector3(),
        scale: 0,
        initialScale: 0.18,
        life: 0,
        maxLife: 1,
        active: false,
      });
      this.sprayDummy.position.set(0, -999, 0);
      this.sprayDummy.scale.set(0, 0, 0);
      this.sprayDummy.updateMatrix();
      this.sprayInstanced.setMatrixAt(i, this.sprayDummy.matrix);
    }
    this.sprayInstanced.instanceMatrix.needsUpdate = true;

    // Setup 2: Ambient Falling Snowflakes
    const snowGeo = new THREE.BufferGeometry();
    this.snowCount = 2600;
    this.snowPositions = new Float32Array(this.snowCount * 3);
    this.snowVelocities = new Float32Array(this.snowCount * 3);

    for (let i = 0; i < this.snowCount; i++) {
      const idx = i * 3;
      this.snowPositions[idx] = (Math.random() - 0.5) * 85;
      this.snowPositions[idx + 1] = Math.random() * 26;
      this.snowPositions[idx + 2] = (Math.random() - 0.5) * 85;

      this.snowVelocities[idx] = (Math.random() - 0.5) * 0.8;
      this.snowVelocities[idx + 1] = -2.0 - Math.random() * 2.5;
      this.snowVelocities[idx + 2] = (Math.random() - 0.5) * 0.8;
    }

    snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    const snowMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.28,
      transparent: true,
      opacity: 0.85,
    });
    this.snowPoints = new THREE.Points(snowGeo, snowMat);
    this.group.add(this.snowPoints);

    // Setup 3: Chimney Smoke
    const smokeGeo = new THREE.SphereGeometry(0.35, 6, 6);
    const smokeMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      transparent: true,
      opacity: 0.45,
      roughness: 1.0,
    });
    this.smokeInstanced = new THREE.InstancedMesh(smokeGeo, smokeMat, this.smokeMax);
    this.smokeInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.smokeInstanced);

    for (let i = 0; i < this.smokeMax; i++) {
      this.smokeParticles.push({
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Vector3(),
        rotSpeed: new THREE.Vector3(),
        scale: 0,
        initialScale: 0.4,
        life: 0,
        maxLife: 1,
        active: false,
      });
      this.smokeDummy.position.set(0, -999, 0);
      this.smokeDummy.scale.set(0, 0, 0);
      this.smokeDummy.updateMatrix();
      this.smokeInstanced.setMatrixAt(i, this.smokeDummy.matrix);
    }
    this.smokeInstanced.instanceMatrix.needsUpdate = true;

    // Setup 4: Sparkles / Boost Flares
    const sparkGeo = new THREE.OctahedronGeometry(0.25, 0);
    const sparkMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    this.sparkleInstanced = new THREE.InstancedMesh(sparkGeo, sparkMat, this.sparkleMax);
    this.sparkleInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.sparkleInstanced);

    for (let i = 0; i < this.sparkleMax; i++) {
      this.sparkleParticles.push({
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Vector3(),
        rotSpeed: new THREE.Vector3(),
        scale: 0,
        initialScale: 0.3,
        life: 0,
        maxLife: 1,
        active: false,
      });
      this.sparkleDummy.position.set(0, -999, 0);
      this.sparkleDummy.scale.set(0, 0, 0);
      this.sparkleDummy.updateMatrix();
      this.sparkleInstanced.setMatrixAt(i, this.sparkleDummy.matrix);
    }
    this.sparkleInstanced.instanceMatrix.needsUpdate = true;
  }

  /**
   * Emit dynamic snow spray arcs when plowing
   */
  public emitSnowSpray(
    bladeLeftX: number,
    bladeLeftZ: number,
    bladeRightX: number,
    bladeRightZ: number,
    headingAngle: number,
    speed: number,
    intensity: number
  ) {
    const count = Math.min(12, Math.floor(intensity * 4 + speed * 0.8));
    if (count <= 0) return;

    const fwdX = Math.sin(headingAngle);
    const fwdZ = Math.cos(headingAngle);
    const rightX = Math.cos(headingAngle);
    const rightZ = -Math.sin(headingAngle);

    for (let i = 0; i < count; i++) {
      // Find inactive particle
      const p = this.sprayParticles.find(sp => !sp.active);
      if (!p) break;

      const side = Math.random() < 0.5 ? -1 : 1;
      const bladePos = side < 0
        ? new THREE.Vector3(bladeLeftX, 0.35, bladeLeftZ)
        : new THREE.Vector3(bladeRightX, 0.35, bladeRightZ);

      p.pos.copy(bladePos);
      p.pos.x += (Math.random() - 0.5) * 0.3;
      p.pos.z += (Math.random() - 0.5) * 0.3;

      // Arc outwards and slightly forward & up
      const spraySpeed = 3.5 + Math.random() * 3.5 + speed * 0.3;
      p.vel.set(
        rightX * side * spraySpeed + fwdX * (speed * 0.4 + 1.2),
        2.2 + Math.random() * 2.5,
        rightZ * side * spraySpeed + fwdZ * (speed * 0.4 + 1.2)
      );

      p.rotSpeed.set(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12
      );

      p.initialScale = 0.15 + Math.random() * 0.18;
      p.scale = p.initialScale;
      p.life = 0;
      p.maxLife = 0.45 + Math.random() * 0.35;
      p.active = true;
    }
  }

  /**
   * Emit celebratory golden sparkles when collecting buried gifts or combo milestones
   */
  public emitGiftSparkles(x: number, z: number, count: number = 24) {
    for (let i = 0; i < count; i++) {
      const p = this.sparkleParticles.find(sp => !sp.active);
      if (!p) break;

      p.pos.set(x, 0.5, z);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 3.0 + Math.random() * 3.5;
      p.vel.set(
        Math.cos(angle) * spd,
        3.5 + Math.random() * 3.5,
        Math.sin(angle) * spd
      );
      p.rotSpeed.set(Math.random() * 10, Math.random() * 10, Math.random() * 10);
      p.initialScale = 0.25 + Math.random() * 0.2;
      p.scale = p.initialScale;
      p.life = 0;
      p.maxLife = 0.75 + Math.random() * 0.4;
      p.active = true;
    }
  }

  /**
   * Emit chimney or vehicle exhaust puff
   */
  public emitSmokePuff(pos: THREE.Vector3, isExhaust: boolean = false) {
    const p = this.smokeParticles.find(sp => !sp.active);
    if (!p) return;

    p.pos.copy(pos);
    p.pos.x += (Math.random() - 0.5) * 0.2;
    p.pos.z += (Math.random() - 0.5) * 0.2;

    p.vel.set(
      (Math.random() - 0.5) * 0.3 + (isExhaust ? -0.2 : 0.1),
      isExhaust ? 1.0 + Math.random() * 0.6 : 0.8 + Math.random() * 0.4,
      (Math.random() - 0.5) * 0.3
    );

    p.initialScale = isExhaust ? 0.2 : 0.35;
    p.scale = p.initialScale;
    p.life = 0;
    p.maxLife = isExhaust ? 0.8 : 2.2;
    p.active = true;
  }

  /**
   * Main per-frame update loop for all particle pools
   */
  public update(
    dt: number,
    playerPos: THREE.Vector3,
    snowDensity: number = 1.0,
    windSpeed: number = 1.0,
    weatherType: string = 'cozy_snowfall'
  ) {
    // 1. Update Snow Spray
    let sprayActiveCount = 0;
    for (let i = 0; i < this.sprayMax; i++) {
      const p = this.sprayParticles[i];
      if (p.active) {
        p.life += dt;
        if (p.life >= p.maxLife || p.pos.y <= 0) {
          p.active = false;
          this.sprayDummy.position.set(0, -999, 0);
          this.sprayDummy.scale.set(0, 0, 0);
          this.sprayDummy.updateMatrix();
          this.sprayInstanced.setMatrixAt(i, this.sprayDummy.matrix);
          continue;
        }

        // Gravity & drag
        p.vel.y -= 9.8 * dt;
        p.vel.x *= 0.96;
        p.vel.z *= 0.96;
        p.pos.addScaledVector(p.vel, dt);

        p.rot.addScaledVector(p.rotSpeed, dt);

        // Shrink as it disperses
        const progress = p.life / p.maxLife;
        p.scale = p.initialScale * (1 - progress * 0.6);

        this.sprayDummy.position.copy(p.pos);
        this.sprayDummy.rotation.set(p.rot.x, p.rot.y, p.rot.z);
        this.sprayDummy.scale.set(p.scale, p.scale, p.scale);
        this.sprayDummy.updateMatrix();
        this.sprayInstanced.setMatrixAt(i, this.sprayDummy.matrix);
        sprayActiveCount++;
      }
    }
    if (sprayActiveCount > 0 || this.sprayInstanced.count > 0) {
      this.sprayInstanced.instanceMatrix.needsUpdate = true;
    }

    // 2. Update Ambient Falling Snow (modulated by dynamic weather)
    const activeSnowCount = Math.min(
      this.snowCount,
      Math.max(600, Math.floor(1300 * snowDensity))
    );
    this.snowPoints.geometry.setDrawRange(0, activeSnowCount);

    const snowMat = this.snowPoints.material as THREE.PointsMaterial;
    snowMat.size = THREE.MathUtils.damp(snowMat.size, 0.22 + Math.min(0.2, snowDensity * 0.12), 4, dt);
    snowMat.opacity = THREE.MathUtils.damp(snowMat.opacity, Math.min(0.95, 0.55 + snowDensity * 0.2), 4, dt);

    if (weatherType === 'aurora_calm') {
      snowMat.color.setHex(0xa7f3d0); // subtle shimmering aurora mint
    } else {
      snowMat.color.setHex(0xffffff);
    }

    const windX = windSpeed * 2.2;
    const windZ = windSpeed * 0.9;
    const speedMult = 1.0 + Math.max(0, snowDensity - 1.0) * 0.6;

    const attr = this.snowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const posArr = this.snowPositions;
    for (let i = 0; i < activeSnowCount; i++) {
      const idx = i * 3;
      posArr[idx] += (this.snowVelocities[idx] + windX) * dt;
      posArr[idx + 1] += this.snowVelocities[idx + 1] * speedMult * dt;
      posArr[idx + 2] += (this.snowVelocities[idx + 2] + windZ) * dt;

      // Wrap around player position
      if (posArr[idx + 1] <= 0) {
        posArr[idx + 1] = 24 + Math.random() * 4;
        posArr[idx] = playerPos.x + (Math.random() - 0.5) * 80;
        posArr[idx + 2] = playerPos.z + (Math.random() - 0.5) * 80;
      }
    }
    attr.needsUpdate = true;

    // 3. Update Smoke Particles
    let smokeActive = 0;
    for (let i = 0; i < this.smokeMax; i++) {
      const p = this.smokeParticles[i];
      if (p.active) {
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          this.smokeDummy.position.set(0, -999, 0);
          this.smokeDummy.scale.set(0, 0, 0);
          this.smokeDummy.updateMatrix();
          this.smokeInstanced.setMatrixAt(i, this.smokeDummy.matrix);
          continue;
        }

        p.pos.addScaledVector(p.vel, dt);
        // Expand as it rises
        const progress = p.life / p.maxLife;
        p.scale = p.initialScale * (1 + progress * 2.2);

        this.smokeDummy.position.copy(p.pos);
        this.smokeDummy.scale.set(p.scale, p.scale, p.scale);
        this.smokeDummy.updateMatrix();
        this.smokeInstanced.setMatrixAt(i, this.smokeDummy.matrix);
        smokeActive++;
      }
    }
    if (smokeActive > 0) {
      this.smokeInstanced.instanceMatrix.needsUpdate = true;
    }

    // 4. Update Sparkles
    let sparkActive = 0;
    for (let i = 0; i < this.sparkleMax; i++) {
      const p = this.sparkleParticles[i];
      if (p.active) {
        p.life += dt;
        if (p.life >= p.maxLife || p.pos.y <= 0) {
          p.active = false;
          this.sparkleDummy.position.set(0, -999, 0);
          this.sparkleDummy.scale.set(0, 0, 0);
          this.sparkleDummy.updateMatrix();
          this.sparkleInstanced.setMatrixAt(i, this.sparkleDummy.matrix);
          continue;
        }

        p.vel.y -= 7.5 * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.rot.addScaledVector(p.rotSpeed, dt);

        const progress = p.life / p.maxLife;
        p.scale = p.initialScale * Math.sin((1 - progress) * Math.PI);

        this.sparkleDummy.position.copy(p.pos);
        this.sparkleDummy.rotation.set(p.rot.x, p.rot.y, p.rot.z);
        this.sparkleDummy.scale.set(p.scale, p.scale, p.scale);
        this.sparkleDummy.updateMatrix();
        this.sparkleInstanced.setMatrixAt(i, this.sparkleDummy.matrix);
        sparkActive++;
      }
    }
    if (sparkActive > 0) {
      this.sparkleInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose() {
    this.sprayInstanced.geometry.dispose();
    this.snowPoints.geometry.dispose();
    this.smokeInstanced.geometry.dispose();
    this.sparkleInstanced.geometry.dispose();
  }
}
