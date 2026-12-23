import * as THREE from 'three';
import { LevelConfig } from '../types/game';

export interface WorldObstacle {
  x: number;
  z: number;
  radius: number;
  type: 'building' | 'tree' | 'lamp' | 'snowman' | 'rock' | 'fence';
  object?: THREE.Object3D;
}

export class WorldBuilder {
  public group: THREE.Group;
  public obstacles: WorldObstacle[] = [];
  public chimneys: THREE.Vector3[] = [];
  public streetLamps: THREE.PointLight[] = [];
  public villageLights: THREE.PointLight[] = [];

  constructor() {
    this.group = new THREE.Group();
  }

  private isRoadClear(x: number, z: number, pad: number, isRoadFn?: (wx: number, wz: number) => boolean): boolean {
    if (!isRoadFn) return true;
    const samples = [
      [0, 0],
      [pad, 0], [-pad, 0], [0, pad], [0, -pad],
      [pad * 0.7, pad * 0.7], [-pad * 0.7, pad * 0.7],
      [pad * 0.7, -pad * 0.7], [-pad * 0.7, -pad * 0.7],
    ];
    for (const [ox, oz] of samples) {
      if (isRoadFn(x + ox, z + oz)) return false;
    }
    return true;
  }

  public buildLevel(level: LevelConfig, isRoadFn?: (wx: number, wz: number) => boolean) {
    // Clear previous
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.group.remove(child);
    }
    this.obstacles = [];
    this.chimneys = [];
    this.streetLamps = [];
    this.villageLights = [];

    const size = level.worldSize;
    const half = size / 2;

    // 1. Build Cozy Residential Cabins along clear non-road lots
    this.buildNeighborhoodCabins(half, level, isRoadFn);

    // 2. Build Centerpiece tailored to map theme
    if (level.layout === 'harbor_piers') {
      this.buildLighthouse(-half + 7, -half + 7);
    } else if (level.layout === 'market_star') {
      this.buildHolidayTree(0, 0);
    } else if (level.layout === 'summit_spiral') {
      this.buildSummitBeacon(0, 0);
    } else if (this.isRoadClear(0, 0, 4.2, isRoadFn)) {
      this.buildGazebo(0, 0);
    }

    // 3. Build Ornate Street Lamps along road shoulders
    this.buildStreetLamps(half, isRoadFn);

    // 4. Build Snowmen in front yards and park clearings
    this.buildSnowmen(half, isRoadFn);

    // 5. Build Pine Trees and Groves in clear spaces
    this.buildPineTrees(half, isRoadFn);

    // 6. Build Natural Perimeter Barriers (dense forest, boulders, fences)
    this.buildPerimeterBarriers(half);
  }

  private buildLighthouse(x: number, z: number) {
    const group = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.2, 1.4, 10),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
    );
    base.position.y = 0.7;
    base.castShadow = true;
    group.add(base);

    const towerWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    const towerRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });

    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(1.9 - i * 0.22, 2.1 - i * 0.22, 2.0, 12),
        i % 2 === 0 ? towerWhite : towerRed
      );
      seg.position.y = 2.4 + i * 2.0;
      seg.castShadow = true;
      group.add(seg);
    }

    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 1.2, 10),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 1.8 })
    );
    lantern.position.y = 10.0;
    group.add(lantern);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.4, 10), towerRed);
    roof.position.y = 11.3;
    group.add(roof);

    const beacon = new THREE.PointLight(0xfef08a, 3.0, 26);
    beacon.position.y = 10.0;
    group.add(beacon);
    this.villageLights.push(beacon);

    group.position.set(x, 0, z);
    this.group.add(group);
    this.obstacles.push({ x, z, radius: 3.1, type: 'building', object: group });
  }

  private buildHolidayTree(x: number, z: number) {
    const group = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.55, 1.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 })
    );
    trunk.position.y = 0.9;
    trunk.castShadow = true;
    group.add(trunk);

    const pineMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95 });
    const tiers = [
      { r: 3.2, h: 2.8, y: 2.6 },
      { r: 2.5, h: 2.4, y: 4.5 },
      { r: 1.7, h: 2.0, y: 6.2 },
      { r: 1.0, h: 1.6, y: 7.5 },
    ];
    tiers.forEach((t, ti) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 10), pineMat);
      cone.position.y = t.y;
      cone.castShadow = true;
      group.add(cone);

      const snow = new THREE.Mesh(new THREE.ConeGeometry(t.r * 1.02, t.h * 0.35, 10), snowMat);
      snow.position.y = t.y + t.h * 0.32;
      group.add(snow);

      // Festive glowing ornaments
      const ornColors = [0xf43f5e, 0xfbbf24, 0x38bdf8, 0xa855f7];
      for (let o = 0; o < 6; o++) {
        const a = (o / 6) * Math.PI * 2 + ti * 0.5;
        const c = ornColors[(o + ti) % ornColors.length];
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 6, 6),
          new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9 })
        );
        orb.position.set(Math.cos(a) * t.r * 0.78, t.y - t.h * 0.25, Math.sin(a) * t.r * 0.78);
        group.add(orb);
      }
    });

    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xfbbf24, emissiveIntensity: 2.0 })
    );
    star.position.y = 8.65;
    group.add(star);

    const glow = new THREE.PointLight(0xfde047, 2.5, 14);
    glow.position.y = 4.5;
    group.add(glow);
    this.villageLights.push(glow);

    group.position.set(x, 0, z);
    this.group.add(group);
    this.obstacles.push({ x, z, radius: 2.6, type: 'building', object: group });
  }

  private buildSummitBeacon(x: number, z: number) {
    const group = new THREE.Group();
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(3.2, 1),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.95 })
    );
    rock.scale.set(1.1, 0.7, 1.1);
    rock.position.y = 1.2;
    rock.castShadow = true;
    group.add(rock);

    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.85, 6.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.35 })
    );
    spire.position.y = 4.2;
    spire.castShadow = true;
    group.add(spire);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      new THREE.MeshStandardMaterial({ color: 0x818cf8, emissive: 0x6366f1, emissiveIntensity: 1.8 })
    );
    crystal.position.y = 8.2;
    group.add(crystal);

    const light = new THREE.PointLight(0x818cf8, 2.8, 18);
    light.position.y = 8.2;
    group.add(light);
    this.villageLights.push(light);

    group.position.set(x, 0, z);
    this.group.add(group);
    this.obstacles.push({ x, z, radius: 3.0, type: 'building', object: group });
  }

  /* -------------------------------------------------------------
   * COZY CABINS (3-12 Part Procedural Mesh)
   * ------------------------------------------------------------- */
  private buildNeighborhoodCabins(
    half: number,
    level: LevelConfig,
    isRoadFn?: (wx: number, wz: number) => boolean
  ) {
    const palette = [0x854d0e, 0x991b1b, 0x1e3a8a, 0x065f46, 0x78350f, 0x831843, 0x713f12, 0x1e40af];
    const candidates: { x: number; z: number; rot: number; color: number }[] = [
      { x: -18, z: -18, rot: 0, color: palette[0] },
      { x: 18, z: -18, rot: 0, color: palette[1] },
      { x: -18, z: 18, rot: Math.PI, color: palette[2] },
      { x: 18, z: 18, rot: Math.PI, color: palette[3] },
      { x: -22, z: 0, rot: Math.PI / 2, color: palette[4] },
      { x: 22, z: 0, rot: -Math.PI / 2, color: palette[5] },
      { x: 0, z: -24, rot: 0, color: palette[6] },
      { x: 0, z: 24, rot: Math.PI, color: palette[7] },
      { x: -28, z: -26, rot: 0.2, color: palette[0] },
      { x: 28, z: -26, rot: -0.2, color: palette[1] },
      { x: -28, z: 26, rot: Math.PI - 0.2, color: palette[3] },
      { x: 28, z: 26, rot: Math.PI + 0.2, color: palette[2] },
      { x: -11, z: -11, rot: Math.PI / 4, color: palette[4] },
      { x: 11, z: -11, rot: -Math.PI / 4, color: palette[5] },
      { x: -11, z: 11, rot: Math.PI * 0.75, color: palette[6] },
      { x: 11, z: 11, rot: -Math.PI * 0.75, color: palette[7] },
      { x: -26, z: -12, rot: Math.PI / 2, color: palette[1] },
      { x: 26, z: 12, rot: -Math.PI / 2, color: palette[2] },
    ];

    const maxCabins = level.id >= 2 ? 9 : 6;
    let placed = 0;

    for (const pos of candidates) {
      if (placed >= maxCabins) break;
      if (Math.abs(pos.x) > half - 7 || Math.abs(pos.z) > half - 7) continue;
      if (!this.isRoadClear(pos.x, pos.z, 3.8, isRoadFn)) continue;
      if (this.obstacles.some((o) => Math.hypot(o.x - pos.x, o.z - pos.z) < o.radius + 5.2)) continue;

      const cabin = this.createCabin(pos.color);
      cabin.position.set(pos.x, 0, pos.z);
      cabin.rotation.y = pos.rot;
      this.group.add(cabin);

      this.obstacles.push({
        x: pos.x,
        z: pos.z,
        radius: 3.6,
        type: 'building',
        object: cabin,
      });

      this.chimneys.push(new THREE.Vector3(pos.x + 1.2, 5.2, pos.z - 1.2));
      placed++;
    }
  }

  private createCabin(wallColor: number): THREE.Group {
    const cabin = new THREE.Group();

    // 1. Stone foundation
    const baseGeo = new THREE.BoxGeometry(6.2, 0.6, 6.2);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.9,
      metalness: 0.1,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = 0.3;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    cabin.add(baseMesh);

    // 2. Timber / Wood Log Main Walls
    const wallGeo = new THREE.BoxGeometry(5.8, 3.2, 5.8);
    const wallMat = new THREE.MeshStandardMaterial({
      color: wallColor,
      roughness: 0.8,
      metalness: 0.05,
    });
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.position.y = 2.2;
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    cabin.add(wallMesh);

    // 3. Steep Alpine Roof (Slanted gable)
    const roofGeo = new THREE.ConeGeometry(5.2, 2.6, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x334155, // Dark slate shingles
      roughness: 0.7,
      metalness: 0.1,
    });
    const roofMesh = new THREE.Mesh(roofGeo, roofMat);
    roofMesh.position.y = 4.9;
    roofMesh.scale.set(1.15, 1.0, 1.15);
    roofMesh.castShadow = true;
    cabin.add(roofMesh);

    // 4. Thick Cozy Snow Cap on Roof
    const snowRoofGeo = new THREE.ConeGeometry(5.3, 2.6, 4);
    snowRoofGeo.rotateY(Math.PI / 4);
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.95,
      metalness: 0.0,
    });
    const snowRoofMesh = new THREE.Mesh(snowRoofGeo, snowMat);
    snowRoofMesh.position.y = 5.08;
    snowRoofMesh.scale.set(1.18, 1.0, 1.18);
    cabin.add(snowRoofMesh);

    // 5. Red Stone Chimney
    const chimneyGeo = new THREE.BoxGeometry(0.7, 2.4, 0.7);
    const chimneyMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      roughness: 0.85,
      metalness: 0.1,
    });
    const chimney = new THREE.Mesh(chimneyGeo, chimneyMat);
    chimney.position.set(1.2, 4.6, -1.2);
    chimney.castShadow = true;
    cabin.add(chimney);

    // 6. Cozy Glowing Windows (Golden light illuminating the snow)
    const windowGeo = new THREE.PlaneGeometry(1.0, 1.2);
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });

    // Front windows
    const frontWindow1 = new THREE.Mesh(windowGeo, windowMat);
    frontWindow1.position.set(-1.4, 2.3, 2.92);
    const frontWindow2 = frontWindow1.clone();
    frontWindow2.position.set(1.4, 2.3, 2.92);
    cabin.add(frontWindow1);
    cabin.add(frontWindow2);

    // Wooden Front Door with brass knob
    const doorGeo = new THREE.BoxGeometry(1.2, 2.2, 0.1);
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.6 });
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(0, 1.7, 2.92);
    cabin.add(door);

    // Porch light over door
    const porchLight = new THREE.PointLight(0xfef08a, 1.8, 6);
    porchLight.position.set(0, 2.9, 3.2);
    cabin.add(porchLight);
    this.villageLights.push(porchLight);

    return cabin;
  }

  /* -------------------------------------------------------------
   * TOWN GAZEBO / CENTERPIECE
   * ------------------------------------------------------------- */
  private buildGazebo(x: number, z: number) {
    const group = new THREE.Group();

    // Octagonal base
    const baseGeo = new THREE.CylinderGeometry(4.2, 4.5, 0.5, 8);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = 0.25;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    // 8 White Wooden Columns
    const colGeo = new THREE.CylinderGeometry(0.12, 0.12, 2.6, 8);
    const colMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 });
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(Math.cos(angle) * 3.6, 1.8, Math.sin(angle) * 3.6);
      col.castShadow = true;
      group.add(col);
    }

    // Gazebo Roof with Snow Cap
    const roofGeo = new THREE.ConeGeometry(4.6, 2.2, 8);
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 4.2;
    roof.castShadow = true;
    group.add(roof);

    const snowRoofGeo = new THREE.ConeGeometry(4.7, 2.2, 8);
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const snowRoof = new THREE.Mesh(snowRoofGeo, snowMat);
    snowRoof.position.y = 4.35;
    group.add(snowRoof);

    // Warm chandelier / festive lantern in center
    const lantern = new THREE.PointLight(0xfef08a, 2.2, 10);
    lantern.position.set(0, 2.6, 0);
    group.add(lantern);
    this.villageLights.push(lantern);

    group.position.set(x, 0, z);
    this.group.add(group);

    this.obstacles.push({
      x,
      z,
      radius: 4.2,
      type: 'building',
      object: group,
    });
  }

  /* -------------------------------------------------------------
   * STREET LAMPS
   * ------------------------------------------------------------- */
  private buildStreetLamps(half: number, isRoadFn?: (wx: number, wz: number) => boolean) {
    const candidates = [
      { x: -10, z: -10 }, { x: 10, z: -10 }, { x: -10, z: 10 }, { x: 10, z: 10 },
      { x: -20, z: -10 }, { x: 20, z: -10 }, { x: -20, z: 10 }, { x: 20, z: 10 },
      { x: -10, z: -20 }, { x: 10, z: -20 }, { x: -10, z: 20 }, { x: 10, z: 20 },
      { x: -24, z: -24 }, { x: 24, z: -24 }, { x: -24, z: 24 }, { x: 24, z: 24 },
      { x: -16, z: -4 }, { x: 16, z: -4 }, { x: -16, z: 4 }, { x: 16, z: 4 },
      { x: -4, z: -16 }, { x: 4, z: -16 }, { x: -4, z: 16 }, { x: 4, z: 16 },
    ];

    const postGeo = new THREE.CylinderGeometry(0.08, 0.12, 3.4, 8);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 });
    const lanternGeo = new THREE.SphereGeometry(0.25, 8, 8);
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.5,
      roughness: 0.1,
    });

    let placed = 0;
    for (const pos of candidates) {
      if (placed >= 12) break;
      if (Math.abs(pos.x) > half - 4 || Math.abs(pos.z) > half - 4) continue;
      if (!this.isRoadClear(pos.x, pos.z, 1.4, isRoadFn)) continue;
      if (this.obstacles.some((o) => Math.hypot(o.x - pos.x, o.z - pos.z) < o.radius + 1.5)) continue;

      const group = new THREE.Group();
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.y = 1.7;
      post.castShadow = true;
      group.add(post);

      const lantern = new THREE.Mesh(lanternGeo, lanternMat);
      lantern.position.y = 3.3;
      group.add(lantern);

      const light = new THREE.PointLight(0xfef08a, 1.4, 9);
      light.position.y = 3.3;
      group.add(light);
      this.streetLamps.push(light);
      this.villageLights.push(light);

      group.position.set(pos.x, 0, pos.z);
      this.group.add(group);

      this.obstacles.push({
        x: pos.x,
        z: pos.z,
        radius: 0.45,
        type: 'lamp',
        object: group,
      });
      placed++;
    }
  }

  public setLampIntensity(intensityRatio: number) {
    const val = Math.max(0.0, Math.min(1.0, intensityRatio));
    for (const light of this.villageLights) {
      light.intensity = 1.6 * val;
    }
  }

  /* -------------------------------------------------------------
   * SNOWMEN
   * ------------------------------------------------------------- */
  private buildSnowmen(half: number, isRoadFn?: (wx: number, wz: number) => boolean) {
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
    const baseGeo = new THREE.SphereGeometry(0.75, 12, 10);
    const torsoGeo = new THREE.SphereGeometry(0.55, 10, 10);
    const headGeo = new THREE.SphereGeometry(0.4, 10, 10);
    const carrotGeo = new THREE.ConeGeometry(0.08, 0.35, 6);
    carrotGeo.rotateX(Math.PI / 2);
    const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    const hatBrimGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.05, 10);
    const hatTopGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.4, 10);
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const scarfGeo = new THREE.TorusGeometry(0.42, 0.1, 8, 12);
    scarfGeo.rotateX(Math.PI / 2);
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.8 });

    let placed = 0;
    let attempts = 0;
    while (placed < 6 && attempts < 140) {
      attempts++;
      const px = (Math.random() - 0.5) * (half * 1.45);
      const pz = (Math.random() - 0.5) * (half * 1.45);
      if (!this.isRoadClear(px, pz, 2.0, isRoadFn)) continue;
      if (this.obstacles.some((o) => Math.hypot(o.x - px, o.z - pz) < o.radius + 2.2)) continue;

      const group = new THREE.Group();
      const base = new THREE.Mesh(baseGeo, snowMat);
      base.position.y = 0.65;
      base.castShadow = true;
      group.add(base);

      const torso = new THREE.Mesh(torsoGeo, snowMat);
      torso.position.y = 1.6;
      torso.castShadow = true;
      group.add(torso);

      const head = new THREE.Mesh(headGeo, snowMat);
      head.position.y = 2.35;
      head.castShadow = true;
      group.add(head);

      const carrot = new THREE.Mesh(carrotGeo, carrotMat);
      carrot.position.set(0, 2.35, 0.45);
      group.add(carrot);

      const brim = new THREE.Mesh(hatBrimGeo, hatMat);
      brim.position.y = 2.7;
      const crown = new THREE.Mesh(hatTopGeo, hatMat);
      crown.position.y = 2.92;
      group.add(brim);
      group.add(crown);

      const scarf = new THREE.Mesh(scarfGeo, scarfMat);
      scarf.position.y = 2.05;
      group.add(scarf);

      group.position.set(px, 0, pz);
      group.rotation.y = Math.random() * Math.PI * 2;
      this.group.add(group);

      this.obstacles.push({
        x: px,
        z: pz,
        radius: 0.85,
        type: 'snowman',
        object: group,
      });
      placed++;
    }
  }

  /* -------------------------------------------------------------
   * PROCEDURAL PINE TREES WITH SNOW-DRAPED BRANCHES
   * ------------------------------------------------------------- */
  private buildPineTrees(half: number, isRoadFn?: (wx: number, wz: number) => boolean) {
    let placed = 0;
    let attempts = 0;
    while (placed < 14 && attempts < 220) {
      attempts++;
      const px = (Math.random() - 0.5) * (half * 1.6);
      const pz = (Math.random() - 0.5) * (half * 1.6);
      const scale = 0.85 + Math.random() * 0.45;
      if (!this.isRoadClear(px, pz, 2.4 * scale, isRoadFn)) continue;
      if (this.obstacles.some((o) => Math.hypot(o.x - px, o.z - pz) < o.radius + 2.6 * scale)) continue;

      const tree = this.createPineTree(scale);
      tree.position.set(px, 0, pz);
      this.group.add(tree);

      this.obstacles.push({
        x: px,
        z: pz,
        radius: 1.1 * scale,
        type: 'tree',
        object: tree,
      });
      placed++;
    }
  }

  private createPineTree(scale: number): THREE.Group {
    const tree = new THREE.Group();

    // Trunk
    const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 1.4, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.7;
    trunk.castShadow = true;
    tree.add(trunk);

    // 3 Foliage Tiers with Snow Caps
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95 });

    const tiers = [
      { r: 2.2, h: 2.0, y: 2.0 },
      { r: 1.7, h: 1.8, y: 3.2 },
      { r: 1.1, h: 1.5, y: 4.2 },
    ];

    tiers.forEach(t => {
      const coneGeo = new THREE.ConeGeometry(t.r, t.h, 8);
      const foliage = new THREE.Mesh(coneGeo, foliageMat);
      foliage.position.y = t.y;
      foliage.castShadow = true;
      tree.add(foliage);

      // Snow drape on tier top
      const snowGeo = new THREE.ConeGeometry(t.r * 1.03, t.h * 0.45, 8);
      const snow = new THREE.Mesh(snowGeo, snowMat);
      snow.position.y = t.y + t.h * 0.28;
      tree.add(snow);
    });

    tree.scale.set(scale, scale, scale);
    return tree;
  }

  /* -------------------------------------------------------------
   * NATURAL PERIMETER BARRIERS (DENSE FORESTS, BOULDERS, FENCES)
   * ------------------------------------------------------------- */
  private buildPerimeterBarriers(half: number) {
    const borderDist = half - 2.5;
    const countPerSide = 14;

    const rockGeo = new THREE.DodecahedronGeometry(1.8, 1);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
    const snowGeo = new THREE.DodecahedronGeometry(1.6, 1);
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.95 });

    const spawnRock = (x: number, z: number, s: number) => {
      const group = new THREE.Group();
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.y = 0.9 * s;
      rock.scale.set(s, s * 0.7, s);
      rock.rotation.set(Math.random(), Math.random(), Math.random());
      rock.castShadow = true;
      group.add(rock);

      const snow = new THREE.Mesh(snowGeo, snowMat);
      snow.position.y = 1.3 * s;
      snow.scale.set(s * 0.9, s * 0.4, s * 0.9);
      group.add(snow);

      group.position.set(x, 0, z);
      this.group.add(group);

      this.obstacles.push({
        x,
        z,
        radius: 1.5 * s,
        type: 'rock',
        object: group,
      });
    };

    // Build dense tree & rock ring around perimeter
    for (let i = 0; i < countPerSide; i++) {
      const t = (i / (countPerSide - 1)) * 2 - 1; // -1 to 1
      const offset = t * borderDist;

      // North border
      if (i % 2 === 0) {
        const tree = this.createPineTree(1.2 + Math.random() * 0.4);
        tree.position.set(offset, 0, -borderDist);
        this.group.add(tree);
        this.obstacles.push({ x: offset, z: -borderDist, radius: 1.5, type: 'tree', object: tree });
      } else {
        spawnRock(offset, -borderDist, 1.1 + Math.random() * 0.3);
      }

      // South border
      if (i % 2 === 1) {
        const tree = this.createPineTree(1.2 + Math.random() * 0.4);
        tree.position.set(offset, 0, borderDist);
        this.group.add(tree);
        this.obstacles.push({ x: offset, z: borderDist, radius: 1.5, type: 'tree', object: tree });
      } else {
        spawnRock(offset, borderDist, 1.1 + Math.random() * 0.3);
      }

      // West border
      if (i % 2 === 0) {
        const tree = this.createPineTree(1.2 + Math.random() * 0.4);
        tree.position.set(-borderDist, 0, offset);
        this.group.add(tree);
        this.obstacles.push({ x: -borderDist, z: offset, radius: 1.5, type: 'tree', object: tree });
      } else {
        spawnRock(-borderDist, offset, 1.1 + Math.random() * 0.3);
      }

      // East border
      if (i % 2 === 1) {
        const tree = this.createPineTree(1.2 + Math.random() * 0.4);
        tree.position.set(borderDist, 0, offset);
        this.group.add(tree);
        this.obstacles.push({ x: borderDist, z: offset, radius: 1.5, type: 'tree', object: tree });
      } else {
        spawnRock(borderDist, offset, 1.1 + Math.random() * 0.3);
      }
    }
  }

  public checkCollision(
    px: number,
    pz: number,
    vehicleRadius: number
  ): { collided: boolean; obstacle?: WorldObstacle; pushX: number; pushZ: number } {
    for (const obs of this.obstacles) {
      const dx = px - obs.x;
      const dz = pz - obs.z;
      const dist = Math.hypot(dx, dz);
      const minDist = vehicleRadius + obs.radius;

      if (dist < minDist && dist > 0.001) {
        const overlap = minDist - dist;
        const pushX = (dx / dist) * overlap;
        const pushZ = (dz / dist) * overlap;
        return { collided: true, obstacle: obs, pushX, pushZ };
      }
    }

    return { collided: false, pushX: 0, pushZ: 0 };
  }
}
