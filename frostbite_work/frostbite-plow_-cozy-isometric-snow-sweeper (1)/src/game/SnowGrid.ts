import * as THREE from 'three';
import { LevelConfig, MapLayoutType, SnowCell } from '../types/game';

export const SNOW_REGROW_SECONDS = 10.0;

export interface PlowingResult {
  clearedCountThisFrame: number;
  freshClearedCount: number;
  weightClearedKg: number;
  driftsClearedThisFrame: number;
  hitDrift: boolean;
  giftsCollected: { x: number; z: number }[];
  isPlowing: boolean;
}

interface TrailStamp {
  x: number;
  z: number;
  heading: number;
  width: number;
  age: number;
  maxAge: number;
  active: boolean;
}

interface LayoutPalette {
  roadBase: string;
  roadTrack: string;
  roadRidge: string;
  roadEdge: string;
  lawn: string;
  freshSnow: string;
  iceSnow: string;
}

const LAYOUT_PALETTES: Record<MapLayoutType, LayoutPalette> = {
  suburban_cross: {
    roadBase: '#2c3540',
    roadTrack: '#1c232b',
    roadRidge: '#465466',
    roadEdge: '#6b7e94',
    lawn: '#d5e4f5',
    freshSnow: '#f0f6ff',
    iceSnow: '#bfe0fb',
  },
  village_ring: {
    roadBase: '#363b42',
    roadTrack: '#23272c',
    roadRidge: '#525a66',
    roadEdge: '#7b8794',
    lawn: '#d6e3f2',
    freshSnow: '#f2f7ff',
    iceSnow: '#badcf7',
  },
  mountain_switchbacks: {
    roadBase: '#272f3b',
    roadTrack: '#192029',
    roadRidge: '#3f4c5e',
    roadEdge: '#64748b',
    lawn: '#cbdcf0',
    freshSnow: '#eef5ff',
    iceSnow: '#b5d8f7',
  },
  harbor_piers: {
    roadBase: '#4c3829',
    roadTrack: '#36271c',
    roadRidge: '#6d523d',
    roadEdge: '#8b6f56',
    lawn: '#b7d4ec',
    freshSnow: '#eef7ff',
    iceSnow: '#a8dcf5',
  },
  market_star: {
    roadBase: '#4b3438',
    roadTrack: '#322225',
    roadRidge: '#6e4d52',
    roadEdge: '#946b71',
    lawn: '#dce5f2',
    freshSnow: '#f7f4fb',
    iceSnow: '#c8d9f8',
  },
  orchard_lanes: {
    roadBase: '#3d362d',
    roadTrack: '#29241e',
    roadRidge: '#5d5345',
    roadEdge: '#827564',
    lawn: '#d7e7de',
    freshSnow: '#f2f8f5',
    iceSnow: '#bfe4e9',
  },
  summit_spiral: {
    roadBase: '#2a3040',
    roadTrack: '#1a1f2b',
    roadRidge: '#444f66',
    roadEdge: '#687694',
    lawn: '#ced9ec',
    freshSnow: '#edf2ff',
    iceSnow: '#b8ccfa',
  },
  aurora_figure8: {
    roadBase: '#243638',
    roadTrack: '#172325',
    roadRidge: '#385759',
    roadEdge: '#598282',
    lawn: '#cde5df',
    freshSnow: '#ecfaf6',
    iceSnow: '#aae8dc',
  },
};

export class SnowGrid {
  public worldSize: number;
  public resolution: number;
  public cellSize: number;
  public layout: MapLayoutType;
  public cells: SnowCell[];
  public totalPlowableCells: number = 0;
  public clearedCells: number = 0;      // currently clear (live)
  public everClearedCells: number = 0;  // contract progress so 10s regrowth never locks out victory

  // Visuals
  public groundMesh: THREE.Mesh;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private texture: THREE.CanvasTexture;
  private needsTextureUpdate = false;
  private palette: LayoutPalette;

  // Dynamic fading trail overlay pool behind the snowplow
  public trailGroup: THREE.Group;
  private trailInstanced: THREE.InstancedMesh;
  private trailStamps: TrailStamp[] = [];
  private trailCursor: number = 0;
  private lastTrailPos: THREE.Vector2 = new THREE.Vector2(9999, 9999);
  private trailDummy: THREE.Object3D = new THREE.Object3D();
  private trailColor: THREE.Color = new THREE.Color();

  // 3D Snow Drifts & Gifts
  public driftGroup: THREE.Group;
  private driftMeshes: { mesh: THREE.Mesh; cellIndex: number; active: boolean; scale: number }[] = [];
  public giftGroup: THREE.Group;
  private giftMeshes: { mesh: THREE.Group; cellIndex: number; collected: boolean; bounce: number }[] = [];

  // Road mask & regrowth queue
  private roadMask: boolean[];
  private clearedIndices: number[] = [];
  private simTime: number = 0;

  constructor(level: LevelConfig) {
    this.worldSize = level.worldSize;
    this.resolution = level.gridResolution;
    this.cellSize = this.worldSize / this.resolution;
    this.layout = level.layout;
    this.palette = LAYOUT_PALETTES[level.layout] || LAYOUT_PALETTES.suburban_cross;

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

    // Dynamic 3D cleared-trail ribbon decals behind plow
    this.trailGroup = new THREE.Group();
    const trailTex = this.createTrailDecalTexture();
    const trailGeo = new THREE.PlaneGeometry(1, 0.72);
    trailGeo.rotateX(-Math.PI / 2);
    const trailMat = new THREE.MeshStandardMaterial({
      map: trailTex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      roughness: 0.55,
      metalness: 0.15,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const maxTrails = 180;
    this.trailInstanced = new THREE.InstancedMesh(trailGeo, trailMat, maxTrails);
    this.trailInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.trailInstanced.frustumCulled = false;

    for (let i = 0; i < maxTrails; i++) {
      this.trailStamps.push({
        x: 0,
        z: 0,
        heading: 0,
        width: 2,
        age: 0,
        maxAge: 6.5,
        active: false,
      });
      this.trailDummy.position.set(0, -10, 0);
      this.trailDummy.scale.set(0, 0, 0);
      this.trailDummy.updateMatrix();
      this.trailInstanced.setMatrixAt(i, this.trailDummy.matrix);
      this.trailInstanced.setColorAt(i, new THREE.Color(1, 1, 1));
    }
    this.trailInstanced.instanceMatrix.needsUpdate = true;
    if (this.trailInstanced.instanceColor) {
      this.trailInstanced.instanceColor.needsUpdate = true;
    }
    this.trailGroup.add(this.trailInstanced);

    // Drift & Gift groups
    this.driftGroup = new THREE.Group();
    this.giftGroup = new THREE.Group();

    this.generateLayout(level);
    this.renderInitialCanvas();
  }

  private createTrailDecalTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 128);

    // Outer swept snow-ridge edges (frosty cyan-white glow)
    ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.fillRect(0, 0, 14, 128);
    ctx.fillRect(242, 0, 14, 128);

    // Main brushed cleared road band
    ctx.fillStyle = 'rgba(30, 41, 59, 0.35)';
    ctx.fillRect(14, 0, 228, 128);

    // Chevron plow-blade scrape marks across center
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (let y = -16; y <= 144; y += 34) {
      ctx.beginPath();
      ctx.moveTo(32, y + 18);
      ctx.lineTo(128, y);
      ctx.lineTo(224, y + 18);
      ctx.stroke();
    }

    // Distinct dual tire tread tracks
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    for (let y = 6; y < 128; y += 22) {
      ctx.fillRect(46, y, 22, 12);
      ctx.fillRect(188, y, 22, 12);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private evaluateRoadMask(normX: number, normY: number, x: number, y: number, layout: MapLayoutType): boolean {
    const r = Math.hypot(normX, normY);
    const angle = Math.atan2(normY, normX);

    switch (layout) {
      case 'suburban_cross': {
        const isMainAvenue = Math.abs(normX) < 0.16 || Math.abs(normY) < 0.16;
        const isLoop =
          (Math.abs(normX) > 0.42 && Math.abs(normX) < 0.6) ||
          (Math.abs(normY) > 0.42 && Math.abs(normY) < 0.6);
        const isCenterPlaza = r < 0.30;
        const isDriveway =
          (Math.abs(normX) > 0.6 && Math.abs(normX) < 0.84 && y % 12 >= 5 && y % 12 <= 8) ||
          (Math.abs(normY) > 0.6 && Math.abs(normY) < 0.84 && x % 12 >= 5 && x % 12 <= 8);
        return (isMainAvenue || isLoop || isCenterPlaza || isDriveway) && r < 0.92;
      }

      case 'village_ring': {
        const isOuterRing = r > 0.56 && r < 0.78;
        const isInnerRing = r > 0.21 && r < 0.36;
        const isCross = Math.abs(normX) < 0.12 || Math.abs(normY) < 0.12;
        return (isOuterRing || isInnerRing || isCross) && r < 0.86;
      }

      case 'mountain_switchbacks': {
        // S-curve serpentine road running from south to north
        const wave1 = Math.abs(normY - (-0.56 + 0.08 * Math.sin(normX * 4))) < 0.13 && Math.abs(normX) < 0.78;
        const wave2 = Math.abs(normY - (0.0 + 0.08 * Math.sin(normX * 4 + Math.PI))) < 0.13 && Math.abs(normX) < 0.78;
        const wave3 = Math.abs(normY - (0.56 + 0.08 * Math.sin(normX * 4))) < 0.13 && Math.abs(normX) < 0.78;
        const eastTurn = Math.abs(normX - 0.66) < 0.13 && normY > -0.62 && normY < 0.06;
        const westTurn = Math.abs(normX + 0.66) < 0.13 && normY > -0.06 && normY < 0.62;
        const summitPad = Math.hypot(normX, normY + 0.56) < 0.22;
        return wave1 || wave2 || wave3 || eastTurn || westTurn || summitPad;
      }

      case 'harbor_piers': {
        // Waterfront boardwalk across north + 3 long parallel piers running south
        const boardwalk = Math.abs(normY + 0.52) < 0.16 && Math.abs(normX) < 0.85;
        const pierWest = Math.abs(normX + 0.58) < 0.12 && normY > -0.58 && normY < 0.76;
        const pierMid = Math.abs(normX) < 0.14 && normY > -0.58 && normY < 0.82;
        const pierEast = Math.abs(normX - 0.58) < 0.12 && normY > -0.58 && normY < 0.76;
        const crossDock = Math.abs(normY - 0.22) < 0.10 && Math.abs(normX) < 0.65;
        return boardwalk || pierWest || pierMid || pierEast || crossDock;
      }

      case 'market_star': {
        // Grand circular plaza + 8 radial festive avenues + outer market promenade
        const centerPlaza = r > 0.16 && r < 0.36;
        const outerRing = r > 0.66 && r < 0.82;
        const spokeDist = Math.abs(Math.sin(angle * 4)) * r;
        const isSpoke = spokeDist < 0.11 && r >= 0.16 && r < 0.84;
        return centerPlaza || outerRing || isSpoke;
      }

      case 'orchard_lanes': {
        // 3 horizontal & 3 vertical orchard lanes framing green tree plots
        const hLane =
          Math.abs(normY + 0.54) < 0.11 ||
          Math.abs(normY) < 0.12 ||
          Math.abs(normY - 0.54) < 0.11;
        const vLane =
          Math.abs(normX + 0.54) < 0.11 ||
          Math.abs(normX) < 0.12 ||
          Math.abs(normX - 0.54) < 0.11;
        const barnCourt = r < 0.26;
        return (hLane || vLane || barnCourt) && Math.abs(normX) < 0.84 && Math.abs(normY) < 0.84;
      }

      case 'summit_spiral': {
        // Continuous concentric spiral road circling the peak
        const normalizedAngle = (angle + Math.PI) / (Math.PI * 2); // 0..1
        const ring1 = Math.abs(r - (0.24 + normalizedAngle * 0.22)) < 0.10;
        const ring2 = Math.abs(r - (0.50 + normalizedAngle * 0.24)) < 0.10;
        const bridge = Math.abs(normX) < 0.11 && r > 0.18 && r < 0.82;
        const outerCap = r > 0.68 && r < 0.83;
        return (ring1 || ring2 || bridge || outerCap) && r > 0.17 && r < 0.85;
      }

      case 'aurora_figure8': {
        // Dual sweeping circular loops creating a graceful figure-8
        const leftLoop = Math.abs(Math.hypot(normX + 0.34, normY) - 0.34) < 0.12;
        const rightLoop = Math.abs(Math.hypot(normX - 0.34, normY) - 0.34) < 0.12;
        const centerHub = r < 0.22;
        const northPath = Math.abs(normY + 0.62) < 0.10 && Math.abs(normX) < 0.45;
        const southPath = Math.abs(normY - 0.62) < 0.10 && Math.abs(normX) < 0.45;
        return leftLoop || rightLoop || centerHub || northPath || southPath;
      }

      default:
        return Math.abs(normX) < 0.16 || Math.abs(normY) < 0.16;
    }
  }

  private generateLayout(level: LevelConfig) {
    const half = this.resolution / 2;
    const res = this.resolution;

    for (let y = 0; y < res; y++) {
      for (let x = 0; x < res; x++) {
        const idx = y * res + x;
        const normX = (x - half) / half;
        const normY = (y - half) / half;

        const isRoad = this.evaluateRoadMask(normX, normY, x, y, level.layout);
        this.roadMask[idx] = isRoad;

        if (isRoad) {
          const iceChance = level.layout === 'harbor_piers' ? 0.15 : level.id >= 2 ? 0.09 : 0.04;
          const isIce = Math.random() < iceChance;
          const depth = level.snowDensity * (0.8 + Math.random() * 0.4);
          this.cells[idx] = {
            depth,
            originalDepth: depth,
            isIce,
            originallyIce: isIce,
            hasGift: false,
            giftCollected: false,
            everCleared: false,
            clearedAt: -1,
            trailHeading: 0,
            regrowStage: 4,
          };
          this.totalPlowableCells++;
        } else {
          this.cells[idx] = {
            depth: 1.5,
            originalDepth: 1.5,
            isIce: false,
            originallyIce: false,
            hasGift: false,
            giftCollected: false,
            everCleared: false,
            clearedAt: -1,
            trailHeading: 0,
            regrowStage: 4,
          };
        }
      }
    }

    // Spawn 3D snow drifts on roads
    const driftGeo = new THREE.DodecahedronGeometry(1.6, 2);
    driftGeo.scale(1.2, 0.55, 1.2);
    const driftMat = new THREE.MeshStandardMaterial({
      color: 0xf0f7ff,
      roughness: 0.9,
      metalness: 0.0,
    });

    let placedDrifts = 0;
    let driftAttempts = 0;
    while (placedDrifts < level.driftCount && driftAttempts < 400) {
      driftAttempts++;
      const rx = Math.floor(6 + Math.random() * (res - 12));
      const ry = Math.floor(6 + Math.random() * (res - 12));
      const idx = ry * res + rx;
      if (this.roadMask[idx] && !this.cells[idx].hasGift) {
        this.cells[idx].depth += 1.6;
        const driftMesh = new THREE.Mesh(driftGeo.clone(), driftMat);
        const wx = (rx - half) * this.cellSize;
        const wz = (ry - half) * this.cellSize;
        driftMesh.position.set(wx, 0.4, wz);
        driftMesh.rotation.y = Math.random() * Math.PI * 2;
        driftMesh.castShadow = true;
        driftMesh.receiveShadow = true;
        this.driftGroup.add(driftMesh);
        this.driftMeshes.push({ mesh: driftMesh, cellIndex: idx, active: true, scale: 1.0 });
        placedDrifts++;
      }
    }

    // Spawn Buried Gifts
    let placedGifts = 0;
    let giftAttempts = 0;
    while (placedGifts < level.giftCount && giftAttempts < 400) {
      giftAttempts++;
      const rx = Math.floor(8 + Math.random() * (res - 16));
      const ry = Math.floor(8 + Math.random() * (res - 16));
      const idx = ry * res + rx;
      if (this.roadMask[idx] && !this.cells[idx].hasGift) {
        this.cells[idx].hasGift = true;
        const giftObj = this.createGiftObject();
        const wx = (rx - half) * this.cellSize;
        const wz = (ry - half) * this.cellSize;
        giftObj.position.set(wx, 0.05, wz);
        giftObj.scale.set(0.6, 0.6, 0.6);
        this.giftGroup.add(giftObj);
        this.giftMeshes.push({ mesh: giftObj, cellIndex: idx, collected: false, bounce: 0 });
        placedGifts++;
      }
    }
  }

  private createGiftObject(): THREE.Group {
    const group = new THREE.Group();
    const boxGeo = new THREE.BoxGeometry(0.85, 0.85, 0.85);
    const boxMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.35,
      metalness: 0.1,
    });
    const box = new THREE.Mesh(boxGeo, boxMat);
    box.position.y = 0.425;
    box.castShadow = true;
    group.add(box);

    const ribbonGeo = new THREE.BoxGeometry(0.88, 0.88, 0.22);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.2,
      metalness: 0.8,
    });
    const ribbon1 = new THREE.Mesh(ribbonGeo, goldMat);
    ribbon1.position.y = 0.425;
    group.add(ribbon1);

    const ribbon2 = ribbon1.clone();
    ribbon2.rotation.y = Math.PI / 2;
    group.add(ribbon2);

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
    const cellW = w / res;
    const cellH = h / res;

    ctx.fillStyle = this.palette.lawn;
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < res; y++) {
      for (let x = 0; x < res; x++) {
        const idx = y * res + x;
        const px = x * cellW;
        const py = y * cellH;
        this.paintCellSnow(idx, px, py, cellW, cellH);
      }
    }

    this.texture.needsUpdate = true;
  }

  private paintCellSnow(idx: number, px: number, py: number, cellW: number, cellH: number) {
    const ctx = this.ctx;
    if (this.roadMask[idx]) {
      ctx.fillStyle = this.cells[idx].isIce ? this.palette.iceSnow : this.palette.freshSnow;
      ctx.fillRect(px, py, cellW + 0.6, cellH + 0.6);

      // Subtle snow sparkle speckles
      if ((idx * 17) % 5 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px + (idx % 7) * (cellW / 8), py + ((idx * 3) % 7) * (cellH / 8), 2, 2);
      }

      // Faint curb edge when adjacent to non-road
      const res = this.resolution;
      const gx = idx % res;
      const gy = Math.floor(idx / res);
      const isEdge =
        gx === 0 || gx === res - 1 || gy === 0 || gy === res - 1 ||
        !this.roadMask[idx - 1] || !this.roadMask[idx + 1] ||
        !this.roadMask[idx - res] || !this.roadMask[idx + res];
      if (isEdge) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.fillRect(px, py, cellW + 0.4, cellH + 0.4);
      }
    } else {
      ctx.fillStyle = this.palette.lawn;
      ctx.fillRect(px, py, cellW + 0.6, cellH + 0.6);
    }
  }

  /**
   * Paint distinct brushed & grooved 'cleared' trail pattern on a plowed road cell
   */
  private paintCellClearedTrail(idx: number, px: number, py: number, cellW: number, cellH: number, heading: number) {
    const ctx = this.ctx;

    // 1. Base cleared surface
    ctx.fillStyle = this.palette.roadBase;
    ctx.fillRect(px, py, cellW + 0.8, cellH + 0.8);

    // 2. Directional brushed plow-blade chevron grooves & tire tracks
    ctx.save();
    ctx.translate(px + cellW * 0.5, py + cellH * 0.5);
    ctx.rotate(-heading);

    // Brushed metallic/wet scrape ribs
    ctx.fillStyle = this.palette.roadRidge;
    ctx.fillRect(-cellW * 0.48, -cellH * 0.26, cellW * 0.96, cellH * 0.14);
    ctx.fillRect(-cellW * 0.48, cellH * 0.12, cellW * 0.96, cellH * 0.14);

    // Darker tire groove lines
    ctx.fillStyle = this.palette.roadTrack;
    ctx.fillRect(-cellW * 0.36, -cellH * 0.48, cellW * 0.16, cellH * 0.96);
    ctx.fillRect(cellW * 0.20, -cellH * 0.48, cellW * 0.16, cellH * 0.96);

    ctx.restore();

    // 3. Subtle frost highlight on curb edges
    const res = this.resolution;
    const isEdge =
      (idx % res) === 0 || (idx % res) === res - 1 ||
      idx < res || idx >= res * (res - 1) ||
      !this.roadMask[idx - 1] || !this.roadMask[idx + 1] ||
      !this.roadMask[idx - res] || !this.roadMask[idx + res];
    if (isEdge) {
      ctx.strokeStyle = this.palette.roadEdge;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 0.5, py + 0.5, cellW - 1, cellH - 1);
    }
  }

  /**
   * Stamp a fading 3D decal trail right behind the plow for extra visual juice
   */
  public stampTrailDecal(x: number, z: number, heading: number, width: number) {
    const dist = Math.hypot(x - this.lastTrailPos.x, z - this.lastTrailPos.y);
    if (dist < 0.65) return;
    this.lastTrailPos.set(x, z);

    const stamp = this.trailStamps[this.trailCursor];
    this.trailCursor = (this.trailCursor + 1) % this.trailStamps.length;

    stamp.x = x;
    stamp.z = z;
    stamp.heading = heading;
    stamp.width = Math.max(1.8, width * 0.95);
    stamp.age = 0;
    stamp.maxAge = 6.5;
    stamp.active = true;
  }

  /**
   * Advance snow regrowth (snow re-appears after 10 seconds!) and animate trail decals
   */
  public update(dt: number, snowDensityMultiplier: number = 1.0) {
    this.simTime += dt;

    // 1. Update fading 3D trail decals behind the snowplow
    let trailDirty = false;
    for (let i = 0; i < this.trailStamps.length; i++) {
      const s = this.trailStamps[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        this.trailDummy.position.set(0, -10, 0);
        this.trailDummy.scale.set(0, 0, 0);
        this.trailDummy.updateMatrix();
        this.trailInstanced.setMatrixAt(i, this.trailDummy.matrix);
        trailDirty = true;
        continue;
      }

      const lifeT = s.age / s.maxAge;
      const scaleFade = lifeT > 0.7 ? 1 - (lifeT - 0.7) / 0.3 : 1;
      this.trailDummy.position.set(s.x, 0.035, s.z);
      this.trailDummy.rotation.set(0, s.heading, 0);
      this.trailDummy.scale.set(s.width, 1, 1.05 * scaleFade);
      this.trailDummy.updateMatrix();
      this.trailInstanced.setMatrixAt(i, this.trailDummy.matrix);

      // Slowly frost tint as snow begins dusting over the trail
      const tint = 0.85 + lifeT * 0.15;
      this.trailColor.setRGB(tint, tint * 0.98 + 0.02, 1.0);
      this.trailInstanced.setColorAt(i, this.trailColor);
      trailDirty = true;
    }

    if (trailDirty) {
      this.trailInstanced.instanceMatrix.needsUpdate = true;
      if (this.trailInstanced.instanceColor) {
        this.trailInstanced.instanceColor.needsUpdate = true;
      }
    }

    // 2. Process 10-second snow regrowth for cleared cells
    if (this.clearedIndices.length > 0) {
      const res = this.resolution;
      const cellW = this.canvas.width / res;
      const cellH = this.canvas.height / res;
      const ctx = this.ctx;

      // Blizzard slightly accelerates dusting visuals, while keeping the full clear period close to 10s
      const regrowTime = Math.max(7.5, SNOW_REGROW_SECONDS - Math.max(0, snowDensityMultiplier - 1.0) * 1.2);
      const keep: number[] = [];

      for (let i = 0; i < this.clearedIndices.length; i++) {
        const idx = this.clearedIndices[i];
        const cell = this.cells[idx];
        if (cell.clearedAt < 0) continue;

        const elapsed = this.simTime - cell.clearedAt;
        const gx = idx % res;
        const gy = Math.floor(idx / res);
        const px = gx * cellW;
        const py = gy * cellH;

        if (elapsed >= regrowTime) {
          // Fully regrown fresh snow after 10 seconds!
          cell.depth = cell.originalDepth;
          cell.isIce = cell.originallyIce;
          cell.clearedAt = -1;
          cell.regrowStage = 4;
          this.clearedCells = Math.max(0, this.clearedCells - 1);
          this.paintCellSnow(idx, px, py, cellW, cellH);
          this.needsTextureUpdate = true;
        } else {
          // Progressive light dusting during final 3 seconds before full re-appearance
          const dustRatio = (elapsed - (regrowTime - 3.0)) / 3.0;
          let targetStage = 0;
          if (dustRatio > 0.66) targetStage = 3;
          else if (dustRatio > 0.33) targetStage = 2;
          else if (dustRatio > 0.0) targetStage = 1;

          if (targetStage > cell.regrowStage) {
            cell.regrowStage = targetStage;
            ctx.fillStyle = `rgba(240, 246, 255, ${0.22 + targetStage * 0.14})`;
            ctx.fillRect(px, py, cellW + 0.6, cellH + 0.6);
            this.needsTextureUpdate = true;
          }

          keep.push(idx);
        }
      }

      this.clearedIndices = keep;
    }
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
    let freshClearedCount = 0;
    let weightClearedKg = 0;
    let driftsClearedThisFrame = 0;
    let hitDrift = false;
    const giftsCollected: { x: number; z: number }[] = [];

    const perpAngle = headingAngle + Math.PI / 2;
    const halfW = bladeWidth / 2;
    const sampleSteps = Math.max(5, Math.ceil(bladeWidth * 2.5));

    const cellsToClear: number[] = [];

    for (let s = 0; s <= sampleSteps; s++) {
      const t = (s / sampleSteps) * 2 - 1;
      const offset = t * halfW;
      const px = bladeCenterX + Math.cos(perpAngle) * offset;
      const pz = bladeCenterZ + Math.sin(perpAngle) * offset;

      const gridX = Math.floor(px / this.cellSize + half);
      const gridY = Math.floor(pz / this.cellSize + half);

      if (gridX >= 0 && gridX < res && gridY >= 0 && gridY < res) {
        const idx = gridY * res + gridX;
        if (this.roadMask[idx] && this.cells[idx].depth > 0.05) {
          cellsToClear.push(idx);
        }
      }
    }

    // Salter aura: clears ice patches automatically
    if (salterRadius > 0) {
      const salterDistCells = Math.ceil(salterRadius / this.cellSize);
      const centerGX = Math.floor(bladeCenterX / this.cellSize + half);
      const centerGY = Math.floor(bladeCenterZ / this.cellSize + half);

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

    const uniqueCells = Array.from(new Set(cellsToClear));

    if (uniqueCells.length > 0) {
      for (const idx of uniqueCells) {
        const cell = this.cells[idx];
        if (cell.depth > 0.05) {
          weightClearedKg += cell.depth * 18;
          cell.depth = 0;
          cell.clearedAt = this.simTime;
          cell.trailHeading = headingAngle;
          cell.regrowStage = 0;
          this.clearedCells++;
          this.clearedIndices.push(idx);
          clearedCountThisFrame++;

          if (!cell.everCleared) {
            cell.everCleared = true;
            this.everClearedCells++;
            freshClearedCount++;
          }

          const gx = idx % res;
          const gy = Math.floor(idx / res);
          const px = gx * cellW;
          const py = gy * cellH;

          this.paintCellClearedTrail(idx, px, py, cellW, cellH, headingAngle);

          if (cell.hasGift && !cell.giftCollected) {
            cell.giftCollected = true;
            const wx = (gx - half) * this.cellSize;
            const wz = (gy - half) * this.cellSize;
            giftsCollected.push({ x: wx, z: wz });
          }
        }
      }

      // Stamp distinct fading 3D trail behind plow blade
      this.stampTrailDecal(bladeCenterX, bladeCenterZ, headingAngle, bladeWidth);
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
            driftsClearedThisFrame++;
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
      freshClearedCount,
      weightClearedKg,
      driftsClearedThisFrame,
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

  /**
   * Contract coverage % (tracks every road cell plowed during this run so 10s snow regrowth keeps maps winnable)
   */
  public getPercentCleared(): number {
    if (this.totalPlowableCells === 0) return 100;
    return Math.min(100, (this.everClearedCells / this.totalPlowableCells) * 100);
  }

  /**
   * Live currently-clear road %
   */
  public getLivePercentCleared(): number {
    if (this.totalPlowableCells === 0) return 100;
    return Math.min(100, (this.clearedCells / this.totalPlowableCells) * 100);
  }

  public isCellRoad(worldX: number, worldZ: number): boolean {
    const half = this.resolution / 2;
    const gx = Math.floor(worldX / this.cellSize + half);
    const gy = Math.floor(worldZ / this.cellSize + half);
    if (gx < 0 || gx >= this.resolution || gy < 0 || gy >= this.resolution) return false;
    return this.roadMask[gy * this.resolution + gx];
  }

  public isCellIce(worldX: number, worldZ: number): boolean {
    const half = this.resolution / 2;
    const gx = Math.floor(worldX / this.cellSize + half);
    const gy = Math.floor(worldZ / this.cellSize + half);
    if (gx < 0 || gx >= this.resolution || gy < 0 || gy >= this.resolution) return false;
    return this.cells[gy * this.resolution + gx]?.isIce ?? false;
  }

  /**
   * Returns a guaranteed-open road coordinate to spawn the snowplow cleanly on any map
   */
  public getSafeSpawnPoint(): { x: number; z: number; heading: number } {
    const preferred: Record<MapLayoutType, { x: number; z: number; heading: number }> = {
      suburban_cross: { x: 0, z: -7, heading: 0 },
      village_ring: { x: 0, z: -10, heading: Math.PI / 2 },
      mountain_switchbacks: { x: 0, z: -22, heading: Math.PI / 2 },
      harbor_piers: { x: 0, z: -20, heading: 0 },
      market_star: { x: 0, z: -10, heading: Math.PI / 2 },
      orchard_lanes: { x: 0, z: -7, heading: 0 },
      summit_spiral: { x: 0, z: -14, heading: Math.PI / 2 },
      aurora_figure8: { x: 0, z: 0, heading: Math.PI / 2 },
    };

    const p = preferred[this.layout] || { x: 0, z: -7, heading: 0 };
    if (this.isCellRoad(p.x, p.z)) return p;

    // Fallback: spiral search for nearest road cell
    const half = this.resolution / 2;
    let bestX = 0;
    let bestZ = 0;
    let bestDist = Infinity;
    for (let y = 4; y < this.resolution - 4; y++) {
      for (let x = 4; x < this.resolution - 4; x++) {
        if (this.roadMask[y * this.resolution + x]) {
          const wx = (x - half) * this.cellSize;
          const wz = (y - half) * this.cellSize;
          const d = Math.hypot(wx, wz);
          if (d < bestDist) {
            bestDist = d;
            bestX = wx;
            bestZ = wz;
          }
        }
      }
    }
    return { x: bestX, z: bestZ, heading: 0 };
  }

  public dispose() {
    this.groundMesh.geometry.dispose();
    if (Array.isArray(this.groundMesh.material)) {
      this.groundMesh.material.forEach((m) => m.dispose());
    } else {
      this.groundMesh.material.dispose();
    }
    this.texture.dispose();

    this.trailInstanced.geometry.dispose();
    const trailMat = this.trailInstanced.material as THREE.MeshStandardMaterial;
    trailMat.map?.dispose();
    trailMat.dispose();
  }
}
