export type GameState = 'title' | 'playing' | 'paused' | 'garage' | 'victory' | 'gameover';

export type CameraViewMode = 'isometric' | 'chase' | 'topdown';

export type MapLayoutType =
  | 'suburban_cross'
  | 'village_ring'
  | 'mountain_switchbacks'
  | 'aurora_figure8'
  | 'harbor_piers'
  | 'market_star'
  | 'orchard_lanes'
  | 'summit_spiral';

export interface VehicleUpgrades {
  bladeLevel: number;    // 1 to 4: Standard -> Wide Wing -> Heavy V-Blade -> Super Titan
  engineLevel: number;   // 1 to 4: 4-Cylinder -> Turbo Diesel -> High-Torque AWD -> Blizzard Jet
  salterLevel: number;   // 0 to 3: None -> Rear Salt Drum -> Dual Hot Brine -> Thermal De-Icer
  boostLevel: number;    // 0 to 3: None -> Mini Nitrous -> Twin Snow Turbo -> Jet Thrusters
  lightsLevel: number;   // 1 to 3: Warm Halogen -> Golden LED Grid -> Aurora Starlight
}

export interface UpgradeItemConfig {
  id: keyof VehicleUpgrades;
  name: string;
  description: string;
  icon: string;
  levels: {
    level: number;
    title: string;
    description: string;
    cost: number;
    statBenefit: string;
  }[];
}

export interface LevelConfig {
  id: number;
  name: string;
  subtitle: string;
  layout: MapLayoutType;
  worldSize: number; // e.g. 70 units
  gridResolution: number; // e.g. 70x70
  targetCleanPercent: number; // e.g. 80%
  timeLimit?: number; // optional relaxed timer (e.g. 180s) or open-ended
  weather: 'morning_flurry' | 'golden_twilight' | 'midnight_blizzard' | 'aurora_borealis';
  snowDensity: number;
  driftCount: number;
  giftCount: number;
  accentColor: string;
  description: string;
}

export type WeatherType =
  | 'gentle_flurry'
  | 'cozy_snowfall'
  | 'heavy_blizzard'
  | 'ice_squall'
  | 'aurora_calm';

export interface WeatherInfo {
  type: WeatherType;
  name: string;
  icon: string;
  description: string;
  strategyTip: string;
  snowDensity: number;      // 0.4 (light) to 2.0 (blizzard)
  visibility: number;       // fog density
  windSpeed: number;        // affects snow particle drift & sound
  comboBonusMultiplier: number; // e.g. 1.3x during heavy blizzard
  isIcyRoads: boolean;
}

export type TimePeriod = 'morning' | 'midday' | 'golden_hour' | 'twilight' | 'midnight';

export interface TimeOfDayState {
  timeHours: number;        // 0 to 24 (e.g. 8.5 = 8:30 AM)
  formattedTime: string;    // "08:30 AM"
  period: TimePeriod;
  periodName: string;       // "Crisp Morning", "Golden Twilight", "Starry Night"
  lampGlowIntensity: number; // 0 during day to 1.0 at night
}

export type MissionMetric =
  | 'clear_sqm'
  | 'reach_combo_mult'
  | 'find_gifts'
  | 'clear_drifts'
  | 'earn_coins'
  | 'plow_weight_kg'
  | 'plow_storm_sqm';

export interface DailyMission {
  id: string;
  title: string;
  description: string;
  metric: MissionMetric;
  target: number;
  progress: number;
  reward: number;
  completed: boolean;
  claimed: boolean;
}

export interface GameStats {
  snowClearedSqMeters: number;
  snowWeightClearedKg: number;
  cozyCoins: number;
  currentCombo: number;
  highestCombo: number;
  comboTimer: number;
  comboMultiplier: number;
  percentCleared: number;      // contract coverage (ever cleared so 10s regrowth never makes victory impossible)
  livePercentCleared: number;  // currently snow-free road %
  giftsFound: number;
  driftsCleared: number;
  timeElapsed: number;
  isBoosting: boolean;
  boostFuel: number; // 0 to 100
  currentSpeed: number; // km/h
  timeOfDay: TimeOfDayState;
  weather: WeatherInfo;
  weatherTimeRemaining: number;
  incomingWeatherName?: string;
}

export interface SnowCell {
  depth: number;       // 0 (completely clear) to 1.0 (fresh) to 2.0 (drift)
  originalDepth: number;
  isIce: boolean;
  originallyIce: boolean;
  hasGift: boolean;
  giftCollected: boolean;
  everCleared: boolean;
  clearedAt: number;   // simulation time (seconds) when cleared, -1 if covered in snow
  trailHeading: number; // heading angle when plowed for distinct directional trail pattern
  regrowStage: number; // 0 = freshly cleared, 1..3 = progressively snowing back in, 4 = fully regrown
}
