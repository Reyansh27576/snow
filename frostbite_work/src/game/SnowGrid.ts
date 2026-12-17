import * as THREE from 'three';
import { LevelConfig, SnowCell } from '../types/game';

export interface PlowingResult {
  clearedCountThisFrame: number;
  weightClearedKg: number;
  hitDrift: boolean;
  giftsCollected: { x: number; z: number }[];
  isPlowing: boolean;
}

export class SnowGrid {
  public worldSize: number;
  public resolution: number;
  public cellSize: number;
  public cells: SnowCell[];
  public totalPlowableCells: number = 0;
  public clearedCells: number = 0;

  // Visuals
  public groundMesh: THREE.Mesh;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private texture: THREE.CanvasTexture;
  private needsTextureUpdate = false;

  // 3D Snow Drifts & Gifts
  public driftGroup: THREE.Group;
  private driftMeshes: { mesh: THREE.Mesh; cellIndex: number; active: boolean; scale: number }[] = [];
  public giftGroup: THREE.Group;
  private giftMeshes: { mesh: THREE.Group; cellIndex: number; collected: boolean; bounce: number }[] = [];

  // Road mask (so grass/houses aren't counted as plowable roads)
  private roadMask: boolean[];

  constructor(level: LevelConfig) {
    this.worldSize = level.worldSize;
    this.resolution = level.gridResolution;
    this.cellSize = this.worldSize / this.resolution;

    const totalCells = this.resolution * this.resolution;
    this.cells = new Array(totalCells);
    this.roadMask = new Array(totalCells).fill(false);

    // Initialize 2D canvas for ground texturing
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 1024;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: false })!;

    // Create Three.js procedural texture
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = true;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.magFilter = THREE.LinearFilter;

    // Ground Plane with PBR material
    const groundGeo = new THREE.PlaneGeometry(this.worldSize, this.worldSize, 64, 64);
    groundGeo.rotateX(-Math.PI / 2);

    const groundMat = new THREE.MeshStandardMaterial({
      map: this.texture,
      roughness: 0.85,
      metalness: 0.05,
    });

    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.receiveShadow = true;
    this.groundMesh.position.y = 0;

    // Drift & Gift groups
    this.driftGroup = new THREE.Group();
    this.giftGroup = new THREE.Group();

    this.generateLayout(level);
    this.renderInitialCanvas();
  }

  private generateLayout(level: LevelConfig) {
    const half = this.resolution / 2;
    const res = this.resolution;

    // Determine road network (Grid streets, cul-de-sacs, driveways, town square)
    for (let y = 0; y < res; y++) {
      for (let x = 0; x < res; x++) {
        const idx = y * res + x;
        const normX = (x - half) / half; // -1 to 1
        const normY = (y - half) / half; // -1 to 1

        // Main cross streets (wide)
        const isMainAvenue = Math.abs(normX) < 0.16 || Math.abs(normY) < 0.16;
        // Suburban loop streets
        const isLoop = (Math.abs(normX) > 0.42 && Math.abs(normX) < 0.6) || (Math.abs(normY) > 0.42 && Math.abs(normY) < 0.6);
        // Town Square center plaza
        const isCenterPlaza = Math.hypot(normX, normY) < 0.32;
        // Residential driveways
        const isDriveway = (Math.abs(normX) > 0.6 && Math.abs(normX) < 0.85 && (y % 12 >= 5 && y % 12 <= 8)) ||
                           (Math.abs(normY) > 0.6 && Math.abs(normY) < 0.85 && (x % 12 >= 5 && x % 12 <= 8));

        const isRoad = (isMainAvenue || isLoop || isCenterPlaza || isDriveway) && Math.hypot(normX, normY) < 0.92;

        this.roadMask[idx] = isRoad;

        if (isRoad) {
          const isIce = Math.random() < 0.08 && level.id >= 2;
          this.cells[idx] = {
            depth: level.snowDensity * (0.8 + Math.random() * 0.4),
            originalDepth: level.snowDensity,
            isIce,
            hasGift: false,
            giftCollected: false,
          };
          this.totalPlowableCells++;
        } else {
          // Off-road snowy grass / garden
          this.cells[idx] = {
            depth: 1.5,
            originalDepth: 1.5,
            isIce: false,
            hasGift: false,
            giftCollected: false,
          };
        }
      }
    }

    // Spawn 3D snow drifts on roads and corners
    const driftGeo = new THREE.DodecahedronGeometry(1.6, 2);
    // Squash the drift to look like a mound
    driftGeo.scale(1.2, 0.55, 1.2);
    const driftMat = new THREE.MeshStandardMaterial({
      color: 0xf0f7ff,
      roughness: 0.9,
      metalness: 0.0,
    });

    for (let i = 0; i < level.driftCount; i++) {
      const rx = Math.floor(6 + Math.random() * (res - 12));
      const ry = Math.floor(6 + Math.random() * (res - 12));
      const idx = ry * res + rx;
      if (this.roadMask[idx] && !this.cells[idx].hasGift) {
        this.cells[idx].depth += 1.8;
        const driftMesh = new THREE.Mesh(driftGeo.clone(), driftMat);
        const wx = (rx - half) * this.cellSize;
        const wz = (ry - half) * this.cellSize;
        driftMesh.position.set(wx, 0.4, wz);
        driftMesh.rotation.y = Math.random() * Math.PI * 2;
        driftMesh.castShadow = true;
        driftMesh.receiveShadow = true;
        this.driftGroup.add(driftMesh);
        this.driftMeshes.push({ mesh: driftMesh, cellIndex: idx, active: true, scale: 1.0 });
      }
    }

    // Spawn Buried Gifts
    for (let i = 0; i < level.giftCount; i++) {
      const rx = Math.floor(8 + Math.random() * (res - 16));
      const ry = Math.floor(8 + Math.random() * (res - 16));
      const idx = ry * res + rx;
      if (this.roadMask[idx] && !this.cells[idx].hasGift) {
        this.cells[idx].hasGift = true;
        const giftObj = this.createGiftObject();
        const wx = (rx - half) * this.cellSize;
        const wz = (ry - half) * this.cellSize;
        giftObj.position.set(wx, 0.05, wz);
        // Initially submerged in snow
        giftObj.scale.set(0.6, 0.6, 0.6);
        this.giftGroup.add(giftObj);
        this.giftMeshes.push({ mesh: giftObj, cellIndex: idx, collected: false, bounce: 0 });
      }
    }
  }

  private createGiftObject(): THREE.Group {
    const group = new THREE.Group();
    // Gift box
    const boxGeo = new THREE.BoxGeometry(0.85, 0.85, 0.85);
    const boxMat = new THREE.MeshStandardMaterial({
      color: 0xef4444, // Festive red
      roughness: 0.35,
      metalness: 0.1,
    });
    const box = new THREE.Mesh(boxGeo, boxMat);
    box.position.y = 0.425;
    box.castShadow = true;
    group.add(box);

    // Gold ribbon
    const ribbonGeo = new THREE.BoxGeometry(0.88, 0.88, 0.22);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24, // Gold
      roughness: 0.2,
      metalness: 0.8,
    });
    const ribbon1 = new THREE.Mesh(ribbonGeo, goldMat);
    ribbon1.position.y = 0.425;
    group.add(ribbon1);

    const ribbon2 = ribbon1.clone();
    ribbon2.rotation.y = Math.PI / 2;
    group.add(ribbon2);

    // Bow on top
    const bowGeo = new THREE.SphereGeometry(0.2, 8, 8);
    const bow = new THREE.Mesh(bowGeo, goldMat);
    bow.position.y = 0.9;
    bow.scale.set(1.2, 0.6, 1.2);
    group.add(bow);

    return group;
  }

  private renderInitialCanvas() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const res = this.resolution;

    // Background snowy lawn / landscape
    ctx.fillStyle = '#e2ecf8';
    ctx.fillRect(0, 0, w, h);

    // Draw snowy road network
    const cellW = w / res;
    const cellH = h / res;

    for (let y = 0; y < res; y++) {
      for (let x = 0; x < res; x++) {
        const idx = y * res + x;
        const px = x * cellW;
        const py = y * cellH;

        if (this.roadMask[idx]) {
          // Fresh soft snow over asphalt
          ctx.fillStyle = this.cells[idx].isIce ? '#c2e0f9' : '#f0f6ff';
          ctx.fillRect(px, py, cellW + 0.5, cellH + 0.5);

          // Subtle snow texture speckles
          if (Math.random() < 0.2) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(px + Math.random() * cellW, py + Math.random() * cellH, 1.5, 1.5);
          }
        } else {
          // Off-road snowy grass / forest edge
          ctx.fillStyle = '#d5e4f5';
          ctx.fillRect(px, py, cellW + 0.5, cellH + 0.5);
        }
      }
    }

    this.texture.needsUpdate = true;
  }

  /**
   * Plowing action called every simulation frame
   */
  public plow(
    bladeCenterX: number,
    bladeCenterZ: number,
    headingAngle: number,
    bladeWidth: number,
    salterRadius: number,
    speedRatio: number
  ): PlowingResult {
    const half = this.resolution / 2;
    const res = this.resolution;
    const cellW = this.canvas.width / res;
    const cellH = this.canvas.height / res;

    let clearedCountThisFrame = 0;
    let weightClearedKg = 0;
    let hitDrift = false;
    const giftsCollected: { x: number; z: number }[] = [];

    // Calculate blade segment endpoints perpendicular to vehicle heading
    const perpAngle = headingAngle + Math.PI / 2;
    const halfW = bladeWidth / 2;
    const sampleSteps = Math.max(5, Math.ceil(bladeWidth * 2.5));

    const cellsToClear: number[] = [];

    // Sample points along blade
    for (let s = 0; s <= sampleSteps; s++) {
      const t = (s / sampleSteps) * 2 - 1; // -1 to 1
      const offset = t * halfW;
      const px = bladeCenterX + Math.cos(perpAngle) * offset;
      const pz = bladeCenterZ + Math.sin(perpAngle) * offset;

      const gridX = Math.floor((px / this.cellSize) + half);
      const gridY = Math.floor((pz / this.cellSize) + half);

      if (gridX >= 0 && gridX < res && gridY >= 0 && gridY < res) {
        const idx = gridY * res + gridX;
        if (this.roadMask[idx] && this.cells[idx].depth > 0.05) {
          cellsToClear.push(idx);
        }
      }
    }

    // Salter aura: clears ice and melts snow behind vehicle
    if (salterRadius > 0) {
      const salterDistCells = Math.ceil(salterRadius / this.cellSize);
      const centerGX = Math.floor((bladeCenterX / this.cellSize) + half);
      const centerGY = Math.floor((bladeCenterZ / this.cellSize) + half);

      for (let dy = -salterDistCells; dy <= salterDistCells; dy++) {
        for (let dx = -salterDistCells; dx <= salterDistCells; dx++) {
          if (dx * dx + dy * dy <= salterDistCells * salterDistCells) {
            const gx = centerGX + dx;
            const gy = centerGY + dy;
            if (gx >= 0 && gx < res && gy >= 0 && gy < res) {
              const idx = gy * res + gx;
              if (this.roadMask[idx] && this.cells[idx].isIce) {
                this.cells[idx].isIce = false;
                cellsToClear.push(idx);
              }
            }
          }
        }
      }
    }

    // Process unique cells to clear
    const uniqueCells = Array.from(new Set(cellsToClear));

    if (uniqueCells.length > 0) {
      this.ctx.fillStyle = '#2c3540'; // Wet dark asphalt / cleared street

      for (const idx of uniqueCells) {
        const cell = this.cells[idx];
        if (cell.depth > 0.05) {
          weightClearedKg += cell.depth * 18;
          cell.depth = 0;
          this.clearedCells++;
          clearedCountThisFrame++;

          const gx = idx % res;
          const gy = Math.floor(idx / res);
          const px = gx * cellW;
          const py = gy * cellH;

          // Paint cleared road with soft wet edge
          this.ctx.fillRect(px, py, cellW + 0.6, cellH + 0.6);

          // Tire tread mark details in cleared asphalt
          if (Math.random() < 0.25) {
            this.ctx.fillStyle = '#1e252e';
            this.ctx.fillRect(px + 1, py + 1, cellW - 2, cellH - 2);
            this.ctx.fillStyle = '#2c3540';
          }

          // Check gift collection
          if (cell.hasGift && !cell.giftCollected) {
            cell.giftCollected = true;
            const wx = (gx - half) * this.cellSize;
            const wz = (gy - half) * this.cellSize;
            giftsCollected.push({ x: wx, z: wz });
          }
        }
      }

      this.needsTextureUpdate = true;
    }

    // Check drift collisions
    for (const drift of this.driftMeshes) {
      if (drift.active) {
        const dist = Math.hypot(
          drift.mesh.position.x - bladeCenterX,
          drift.mesh.position.z - bladeCenterZ
        );
        if (dist < bladeWidth * 0.75 + 1.2) {
          hitDrift = true;
          drift.scale = Math.max(0, drift.scale - 0.25 * (speedRatio + 0.5));
          drift.mesh.scale.set(drift.scale * 1.2, drift.scale * 0.55, drift.scale * 1.2);
          if (drift.scale <= 0.1) {
            drift.active = false;
            drift.mesh.visible = false;
            weightClearedKg += 80;
            clearedCountThisFrame += 4;
          }
        }
      }
    }

    // Animate collected gifts popping up
    for (const gift of this.giftMeshes) {
      const cell = this.cells[gift.cellIndex];
      if (cell.giftCollected && !gift.collected) {
        gift.bounce += 0.08;
        gift.mesh.position.y = 0.05 + Math.sin(gift.bounce * Math.PI) * 2.2;
        gift.mesh.rotation.y += 0.1;
        gift.mesh.scale.set(1.2, 1.2, 1.2);
        if (gift.bounce >= 1.0) {
          gift.collected = true;
          gift.mesh.visible = false;
        }
      }
    }

    return {
      clearedCountThisFrame,
      weightClearedKg,
      hitDrift,
      giftsCollected,
      isPlowing: clearedCountThisFrame > 0,
    };
  }

  public updateVisuals() {
    if (this.needsTextureUpdate) {
      this.texture.needsUpdate = true;
      this.needsTextureUpdate = false;
    }
  }

  public getPercentCleared(): number {
    if (this.totalPlowableCells === 0) return 100;
    return Math.min(100, (this.clearedCells / this.totalPlowableCells) * 100);
  }

  public isCellRoad(worldX: number, worldZ: number): boolean {
    const half = this.resolution / 2;
    const gx = Math.floor((worldX / this.cellSize) + half);
    const gy = Math.floor((worldZ / this.cellSize) + half);
    if (gx < 0 || gx >= this.resolution || gy < 0 || gy >= this.resolution) return false;
    return this.roadMask[gy * this.resolution + gx];
  }

  public isCellIce(worldX: number, worldZ: number): boolean {
    const half = this.resolution / 2;
    const gx = Math.floor((worldX / this.cellSize) + half);
    const gy = Math.floor((worldZ / this.cellSize) + half);
    if (gx < 0 || gx >= this.resolution || gy < 0 || gy >= this.resolution) return false;
    return this.cells[gy * this.resolution + gx]?.isIce ?? false;
  }

  public dispose() {
    this.groundMesh.geometry.dispose();
    if (Array.isArray(this.groundMesh.material)) {
      this.groundMesh.material.forEach(m => m.dispose());
    } else {
      this.groundMesh.material.dispose();
    }
    this.texture.dispose();
  }
}
