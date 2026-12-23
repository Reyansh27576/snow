import { DailyMission, MissionMetric } from '../types/game';

const STORAGE_KEY = 'frostbite_daily_missions_v1';

interface SavedMissionsState {
  dateKey: string;
  missions: DailyMission[];
}

interface MissionTemplate {
  id: string;
  metric: MissionMetric;
  titleFn: (target: number) => string;
  descFn: (target: number) => string;
  targets: number[];
  baseReward: number;
  rewardPerStep: number;
}

const MISSION_TEMPLATES: MissionTemplate[] = [
  {
    id: 'clear_sqm',
    metric: 'clear_sqm',
    titleFn: (t) => `Clear ${t} sqm`,
    descFn: (t) => `Sweep ${t} square meters of fresh or regrown snow.`,
    targets: [350, 500, 750],
    baseReward: 160,
    rewardPerStep: 55,
  },
  {
    id: 'reach_combo_mult',
    metric: 'reach_combo_mult',
    titleFn: (t) => `Hit a ${t}x Combo`,
    descFn: (t) => `Chain your plowing streak to reach a ${t}x multiplier.`,
    targets: [3, 5, 8],
    baseReward: 175,
    rewardPerStep: 65,
  },
  {
    id: 'find_gifts',
    metric: 'find_gifts',
    titleFn: (t) => `Uncover ${t} Gifts`,
    descFn: (t) => `Dig out ${t} buried festive packages beneath the snow.`,
    targets: [3, 5, 7],
    baseReward: 180,
    rewardPerStep: 60,
  },
  {
    id: 'clear_drifts',
    metric: 'clear_drifts',
    titleFn: (t) => `Bust ${t} Drifts`,
    descFn: (t) => `Blast through ${t} deep 3D snow drift mounds.`,
    targets: [4, 7, 10],
    baseReward: 155,
    rewardPerStep: 50,
  },
  {
    id: 'earn_coins',
    metric: 'earn_coins',
    titleFn: (t) => `Earn $${t} Coins`,
    descFn: (t) => `Collect $${t} Cozy Coins from combos, gifts, or levels.`,
    targets: [250, 450, 700],
    baseReward: 150,
    rewardPerStep: 60,
  },
  {
    id: 'plow_weight_kg',
    metric: 'plow_weight_kg',
    titleFn: (t) => `Shift ${t.toLocaleString()} kg`,
    descFn: (t) => `Push ${t.toLocaleString()} kg of powdery snow off the roads.`,
    targets: [4000, 7500, 12000],
    baseReward: 190,
    rewardPerStep: 70,
  },
  {
    id: 'plow_storm_sqm',
    metric: 'plow_storm_sqm',
    titleFn: (t) => `Storm Sweeper (${t} sqm)`,
    descFn: (t) => `Clear ${t} sqm during Blizzard or Ice Squall weather.`,
    targets: [80, 150, 240],
    baseReward: 210,
    rewardPerStep: 75,
  },
];

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Deterministic seeded PRNG (Mulberry32) so all 3 daily missions stay identical all day
function createSeededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateMissionsForDate(dateKey: string): DailyMission[] {
  const rng = createSeededRng(`frostbite-${dateKey}`);
  const pool = [...MISSION_TEMPLATES];
  const selected: DailyMission[] = [];

  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const pickIdx = Math.floor(rng() * pool.length);
    const tpl = pool.splice(pickIdx, 1)[0];
    const diffIdx = Math.floor(rng() * tpl.targets.length);
    const target = tpl.targets[diffIdx];
    const reward = tpl.baseReward + diffIdx * tpl.rewardPerStep;

    selected.push({
      id: `${dateKey}-${tpl.id}`,
      title: tpl.titleFn(target),
      description: tpl.descFn(target),
      metric: tpl.metric,
      target,
      progress: 0,
      reward,
      completed: false,
      claimed: false,
    });
  }

  return selected;
}

export class DailyMissionManager {
  public dateKey: string;
  public missions: DailyMission[];

  constructor() {
    this.dateKey = getTodayDateKey();
    this.missions = this.loadOrGenerate();
  }

  private loadOrGenerate(): DailyMission[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedMissionsState;
        if (parsed && parsed.dateKey === this.dateKey && Array.isArray(parsed.missions) && parsed.missions.length === 3) {
          return parsed.missions;
        }
      }
    } catch {
      // ignore storage errors
    }
    const generated = generateMissionsForDate(this.dateKey);
    this.save(generated);
    return generated;
  }

  private save(missions: DailyMission[] = this.missions) {
    try {
      const payload: SavedMissionsState = { dateKey: this.dateKey, missions };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }

  /**
   * Check if calendar day rolled over while the app stayed open
   */
  public ensureFreshDay(): boolean {
    const today = getTodayDateKey();
    if (today !== this.dateKey) {
      this.dateKey = today;
      this.missions = generateMissionsForDate(today);
      this.save();
      return true;
    }
    return false;
  }

  /**
   * Increment additive progress metrics
   */
  public addProgress(metric: MissionMetric, amount: number): boolean {
    if (amount <= 0) return false;
    let changed = false;

    for (const m of this.missions) {
      if (m.metric !== metric || m.completed) continue;
      const nextVal = Math.min(m.target, m.progress + amount);
      if (nextVal !== m.progress) {
        m.progress = nextVal;
        if (m.progress >= m.target) {
          m.completed = true;
        }
        changed = true;
      }
    }

    if (changed) this.save();
    return changed;
  }

  /**
   * Record high-water-mark metrics (like combo multiplier)
   */
  public setMaxProgress(metric: MissionMetric, value: number): boolean {
    let changed = false;

    for (const m of this.missions) {
      if (m.metric !== metric || m.completed) continue;
      if (value > m.progress) {
        m.progress = Math.min(m.target, value);
        if (m.progress >= m.target) {
          m.completed = true;
        }
        changed = true;
      }
    }

    if (changed) this.save();
    return changed;
  }

  /**
   * Claim a completed mission and return the Cozy Coin reward (0 if not claimable)
   */
  public claimMission(missionId: string): number {
    const target = this.missions.find((m) => m.id === missionId);
    if (!target || !target.completed || target.claimed) return 0;
    target.claimed = true;
    this.save();
    return target.reward;
  }

  public getSnapshot(): DailyMission[] {
    return this.missions.map((m) => ({ ...m }));
  }

  public getClaimableCount(): number {
    return this.missions.filter((m) => m.completed && !m.claimed).length;
  }
}
