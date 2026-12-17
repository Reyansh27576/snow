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

  public buildLevel(level: LevelConfig) {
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

    // 1. Build Cozy Residential Cabins along suburban road lots
    this.buildNeighborhoodCabins(half, level);

    // 2. Build Town Center Gazebo / Monument in center or park
    this.buildGazebo(0, 0);

    // 3. Build Ornate Street Lamps with warm glow
    this.buildStreetLamps(half);

    // 4. Build Snowmen in front yards and park
    this.buildSnowmen(half);

    // 5. Build Pine Trees and Groves
    this.buildPineTrees(half);

    // 6. Build Natural Perimeter Barriers (dense forest, boulders, fences)
    this.buildPerimeterBarriers(half);
  }

  /* -------------------------------------------------------------
   * COZY CABINS (3-12 Part Procedural Mesh)
   * ------------------------------------------------------------- */
  private buildNeighborhoodCabins(half: number, level: LevelConfig) {
    const cabinPositions: { x: number; z: number; rot: number; color: number }[] = [
      // North residential lots
      { x: -18, z: -18, rot: 0, color: 0x854d0e },
      { x: 18, z: -18, rot: 0, color: 0x991b1b },
      // South residential lots
      { x: -18, z: 18, rot: Math.PI, color: 0x1e3a8a },
      { x: 18, z: 18, rot: Math.PI, color: 0x065f46 },
      // East & West side lots
      { x: -22, z: 0, rot: Math.PI / 2, color: 0x78350f },
      { x: 22, z: 0, rot: -Math.PI / 2, color: 0x831843 },
    ];

    if (level.id >= 2) {
      // Add more cabins for larger village
      cabinPositions.push(
        { x: -28, z: -26, rot: 0.2, color: 0x713f12 },
        { x: 28, z: -26, rot: -0.2, color: 0x881337 },
        { x: -28, z: 26, rot: Math.PI - 0.2, color: 0x14532d },
        { x: 28, z: 26, rot: Math.PI + 0.2, color: 0x1e40af }
      );
    }

    cabinPositions.forEach(pos => {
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

      // Record chimney position for smoke particles
      const chimneyWorld = new THREE.Vector3(pos.x + 1.2, 5.2, pos.z - 1.2);
      this.chimneys.push(chimneyWorld);
    });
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
  private buildStreetLamps(half: number) {
    const lampPositions = [
      { x: -10, z: -10 },
      { x: 10, z: -10 },
      { x: -10, z: 10 },
      { x: 10, z: 10 },
      { x: -20, z: -10 },
      { x: 20, z: -10 },
      { x: -20, z: 10 },
      { x: 20, z: 10 },
      { x: -10, z: -20 },
      { x: 10, z: -20 },
      { x: -10, z: 20 },
      { x: 10, z: 20 },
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

    lampPositions.forEach(pos => {
      const group = new THREE.Group();
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.y = 1.7;
      post.castShadow = true;
      group.add(post);

      const lantern = new THREE.Mesh(lanternGeo, lanternMat);
      lantern.position.y = 3.3;
      group.add(lantern);

      // Warm glow point light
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
    });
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
  private buildSnowmen(half: number) {
    const snowmanPositions = [
      { x: -14, z: -14 },
      { x: 14, z: -14 },
      { x: -14, z: 14 },
      { x: 14, z: 14 },
      { x: 6, z: 4 },
      { x: -6, z: -4 },
    ];

    snowmanPositions.forEach(pos => {
      const group = new THREE.Group();
      const snowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });

      // Base
      const baseGeo = new THREE.SphereGeometry(0.75, 12, 10);
      const base = new THREE.Mesh(baseGeo, snowMat);
      base.position.y = 0.65;
      base.castShadow = true;
      group.add(base);

      // Torso
      const torsoGeo = new THREE.SphereGeometry(0.55, 10, 10);
      const torso = new THREE.Mesh(torsoGeo, snowMat);
      torso.position.y = 1.6;
      torso.castShadow = true;
      group.add(torso);

      // Head
      const headGeo = new THREE.SphereGeometry(0.4, 10, 10);
      const head = new THREE.Mesh(headGeo, snowMat);
      head.position.y = 2.35;
      head.castShadow = true;
      group.add(head);

      // Carrot nose
      const carrotGeo = new THREE.ConeGeometry(0.08, 0.35, 6);
      carrotGeo.rotateX(Math.PI / 2);
      const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
      const carrot = new THREE.Mesh(carrotGeo, carrotMat);
      carrot.position.set(0, 2.35, 0.45);
      group.add(carrot);

      // Top Hat
      const hatBrimGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.05, 10);
      const hatTopGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.4, 10);
      const hatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
      const brim = new THREE.Mesh(hatBrimGeo, hatMat);
      brim.position.y = 2.7;
      const crown = new THREE.Mesh(hatTopGeo, hatMat);
      crown.position.y = 2.92;
      group.add(brim);
      group.add(crown);

      // Red scarf
      const scarfGeo = new THREE.TorusGeometry(0.42, 0.1, 8, 12);
      scarfGeo.rotateX(Math.PI / 2);
      const scarfMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.8 });
      const scarf = new THREE.Mesh(scarfGeo, scarfMat);
      scarf.position.y = 2.05;
      group.add(scarf);

      group.position.set(pos.x, 0, pos.z);
      this.group.add(group);

      this.obstacles.push({
        x: pos.x,
        z: pos.z,
        radius: 0.85,
        type: 'snowman',
        object: group,
      });
    });
  }

  /* -------------------------------------------------------------
   * PROCEDURAL PINE TREES WITH SNOW-DRAPED BRANCHES
   * ------------------------------------------------------------- */
  private buildPineTrees(half: number) {
    const treePositions = [
      // Park & lawn clusters
      { x: -6, z: -8, scale: 1.1 },
      { x: 7, z: -8, scale: 0.9 },
      { x: -8, z: 6, scale: 1.0 },
      { x: 8, z: 7, scale: 1.2 },
      { x: -24, z: -14, scale: 1.15 },
      { x: 24, z: -14, scale: 0.85 },
      { x: -24, z: 14, scale: 1.3 },
      { x: 24, z: 14, scale: 1.05 },
      { x: -14, z: 0, scale: 0.95 },
      { x: 14, z: 0, scale: 1.1 },
    ];

    treePositions.forEach(p => {
      const tree = this.createPineTree(p.scale);
      tree.position.set(p.x, 0, p.z);
      this.group.add(tree);

      this.obstacles.push({
        x: p.x,
        z: p.z,
        radius: 1.1 * p.scale,
        type: 'tree',
        object: tree,
      });
    });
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
