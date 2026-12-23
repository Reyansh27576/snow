import * as THREE from 'three';
import { TimeOfDayState, TimePeriod, WeatherInfo, WeatherType } from '../types/game';

export const WEATHER_PRESETS: Record<WeatherType, WeatherInfo> = {
  gentle_flurry: {
    type: 'gentle_flurry',
    name: 'Gentle Flurry',
    icon: 'snowflake',
    description: 'Light, peaceful flakes drifting on a calm winter breeze.',
    strategyTip: 'Clear wide roads and hunt buried gift boxes with ease.',
    snowDensity: 0.5,
    visibility: 0.011,
    windSpeed: 0.6,
    comboBonusMultiplier: 1.0,
    isIcyRoads: false,
  },
  cozy_snowfall: {
    type: 'cozy_snowfall',
    name: 'Cozy Snowfall',
    icon: 'cloud-snow',
    description: 'Steady winter snowfall blanketing roads and rooftops.',
    strategyTip: 'Maintain steady speed to build up your plow combo.',
    snowDensity: 1.0,
    visibility: 0.015,
    windSpeed: 1.2,
    comboBonusMultiplier: 1.1,
    isIcyRoads: false,
  },
  heavy_blizzard: {
    type: 'heavy_blizzard',
    name: 'Heavy Blizzard',
    icon: 'wind',
    description: 'Whirling gale-force snow gusts and thick fog! Low visibility.',
    strategyTip: 'Engage Headlights & Turbo Boost! +30% Combo Bonus during storm.',
    snowDensity: 2.2,
    visibility: 0.026,
    windSpeed: 3.8,
    comboBonusMultiplier: 1.35,
    isIcyRoads: false,
  },
  ice_squall: {
    type: 'ice_squall',
    name: 'Freezing Ice Squall',
    icon: 'alert-triangle',
    description: 'Sub-zero freezing mist glazing the asphalt into slick ice sheets.',
    strategyTip: 'Roads are extra slippery! Use Salt Spreader [U] to de-ice.',
    snowDensity: 0.8,
    visibility: 0.018,
    windSpeed: 2.0,
    comboBonusMultiplier: 1.2,
    isIcyRoads: true,
  },
  aurora_calm: {
    type: 'aurora_calm',
    name: 'Aurora Serenade',
    icon: 'sparkles',
    description: 'Ethereal northern lights dancing above a serene winter village.',
    strategyTip: 'Buried gifts award double Cozy Coins under the Aurora!',
    snowDensity: 0.6,
    visibility: 0.012,
    windSpeed: 0.4,
    comboBonusMultiplier: 1.25,
    isIcyRoads: false,
  },
};

// Reusable Three.js colors to prevent GC
const _tempColor1 = new THREE.Color();
const _tempColor2 = new THREE.Color();

export class WeatherManager {
  // Time of Day (in hours 0.0 - 24.0)
  public timeHours: number = 8.5; // Starts at 8:30 AM
  private dayLengthSeconds: number = 180; // 180 real seconds = 24 in-game hours

  // Weather cycle state
  public currentWeather: WeatherInfo;
  public nextWeather: WeatherInfo;
  public weatherTimer: number = 38; // seconds remaining in current weather
  public transitionProgress: number = 1.0; // 0 to 1 during weather change
  private isTransitioning: boolean = false;
  private weatherSequence: WeatherType[] = [
    'gentle_flurry',
    'cozy_snowfall',
    'heavy_blizzard',
    'cozy_snowfall',
    'ice_squall',
    'aurora_calm',
  ];
  private sequenceIndex: number = 0;

  // Visual lerp targets
  public skyColor: THREE.Color = new THREE.Color(0xdbeafe);
  public fogColor: THREE.Color = new THREE.Color(0xdbeafe);
  public fogDensity: number = 0.014;
  public dirLightColor: THREE.Color = new THREE.Color(0xffedd5);
  public dirLightIntensity: number = 1.8;
  public dirLightPosition: THREE.Vector3 = new THREE.Vector3(35, 45, 25);
  public hemiSkyColor: THREE.Color = new THREE.Color(0xe0f2fe);
  public hemiGroundColor: THREE.Color = new THREE.Color(0x1e293b);
  public hemiIntensity: number = 0.75;
  public lampGlowIntensity: number = 0.0; // 0 (day) to 1 (night)

  constructor(initialWeather: WeatherType = 'gentle_flurry', initialHour: number = 8.5) {
    this.timeHours = initialHour;
    this.currentWeather = WEATHER_PRESETS[initialWeather];
    this.sequenceIndex = this.weatherSequence.indexOf(initialWeather);
    if (this.sequenceIndex === -1) this.sequenceIndex = 0;
    const nextIdx = (this.sequenceIndex + 1) % this.weatherSequence.length;
    this.nextWeather = WEATHER_PRESETS[this.weatherSequence[nextIdx]];
  }

  public update(dt: number) {
    // 1. Progress in-game time (24 hours per dayLengthSeconds)
    const hoursPerSecond = 24 / this.dayLengthSeconds;
    this.timeHours = (this.timeHours + dt * hoursPerSecond) % 24;

    // 2. Progress weather timer
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      // Rotate to next weather
      this.sequenceIndex = (this.sequenceIndex + 1) % this.weatherSequence.length;
      this.currentWeather = this.nextWeather;
      const nextIdx = (this.sequenceIndex + 1) % this.weatherSequence.length;
      this.nextWeather = WEATHER_PRESETS[this.weatherSequence[nextIdx]];
      this.weatherTimer = 40 + Math.random() * 20; // 40 - 60s per weather
      this.transitionProgress = 0;
      this.isTransitioning = true;
    }

    if (this.isTransitioning) {
      this.transitionProgress = Math.min(1.0, this.transitionProgress + dt * 0.2);
      if (this.transitionProgress >= 1.0) {
        this.isTransitioning = false;
      }
    }

    // 3. Compute Time-of-Day Lighting and Atmosphere
    this.computeAtmosphere();
  }

  private computeAtmosphere() {
    const h = this.timeHours;

    // Sun altitude & azimuth angle
    // Sunrise at 6:00, Noon at 12:00, Sunset at 18:00, Midnight at 24:00
    const sunAngle = ((h - 6) / 24) * Math.PI * 2;
    const sunElevation = Math.sin(sunAngle); // > 0 is day, < 0 is night

    // Position light based on sun arc
    const radius = 60;
    const lightY = Math.max(12, Math.abs(sunElevation) * 55);
    const lightX = Math.cos(sunAngle) * radius;
    const lightZ = Math.sin(sunAngle * 0.5) * 30 + 15;
    this.dirLightPosition.set(lightX, lightY, lightZ);

    // Color definitions for time slots
    let baseSky: THREE.Color;
    let baseDir: THREE.Color;
    let dirIntensity: number;
    let hemiSky: THREE.Color;
    let hemiGround: THREE.Color;
    let hemiInt: number;
    let lampGlow: number;

    if (h >= 5.5 && h < 9.0) {
      // MORNING (5:30 - 9:00): Soft dawn transitioning to crisp blue
      const t = (h - 5.5) / 3.5;
      baseSky = _tempColor1.set(0xfbcfe8).lerp(_tempColor2.set(0xdbeafe), t);
      baseDir = _tempColor1.set(0xfeb272).lerp(_tempColor2.set(0xffedd5), t);
      dirIntensity = 1.2 + t * 0.7;
      hemiSky = _tempColor1.set(0xfce7f3).lerp(_tempColor2.set(0xe0f2fe), t);
      hemiGround = new THREE.Color(0x334155);
      hemiInt = 0.6 + t * 0.2;
      lampGlow = Math.max(0, 1.0 - t * 1.5);
    } else if (h >= 9.0 && h < 16.0) {
      // MIDDAY (9:00 - 16:00): Bright, crisp white-blue winter light
      baseSky = new THREE.Color(0xdbeafe);
      baseDir = new THREE.Color(0xfff7ed);
      dirIntensity = 1.9;
      hemiSky = new THREE.Color(0xe0f2fe);
      hemiGround = new THREE.Color(0x1e293b);
      hemiInt = 0.8;
      lampGlow = 0.0;
    } else if (h >= 16.0 && h < 18.5) {
      // GOLDEN HOUR / SUNSET (16:00 - 18:30): Warm rich amber & peach glow
      const t = (h - 16.0) / 2.5;
      baseSky = _tempColor1.set(0xdbeafe).lerp(_tempColor2.set(0xfdba74), t * 0.7);
      baseDir = _tempColor1.set(0xfff7ed).lerp(_tempColor2.set(0xf97316), t);
      dirIntensity = 1.9 - t * 0.4;
      hemiSky = _tempColor1.set(0xe0f2fe).lerp(_tempColor2.set(0xfed7aa), t);
      hemiGround = new THREE.Color(0x451a03);
      hemiInt = 0.75;
      lampGlow = t * 0.6; // Porch & street lamps begin warming up!
    } else if (h >= 18.5 && h < 21.0) {
      // TWILIGHT / DUSK (18:30 - 21:00): Dreamy violet/indigo dusk
      const t = (h - 18.5) / 2.5;
      baseSky = _tempColor1.set(0xf472b6).lerp(_tempColor2.set(0x1e1b4b), t);
      baseDir = _tempColor1.set(0xf97316).lerp(_tempColor2.set(0x6366f1), t);
      dirIntensity = 1.5 - t * 0.8;
      hemiSky = _tempColor1.set(0x818cf8).lerp(_tempColor2.set(0x1e293b), t);
      hemiGround = new THREE.Color(0x0f172a);
      hemiInt = 0.6 - t * 0.15;
      lampGlow = 0.6 + t * 0.4; // Lamps fully glowing
    } else {
      // NIGHT (21:00 - 5:30): Velvet midnight blue & moonlight
      baseSky = new THREE.Color(0x090d16);
      baseDir = new THREE.Color(0x60a5fa); // Cool moonlight
      dirIntensity = 0.65;
      hemiSky = new THREE.Color(0x1e293b);
      hemiGround = new THREE.Color(0x020617);
      hemiInt = 0.42;
      lampGlow = 1.0;
    }

    // Weather modifiers
    let weatherDensity = this.currentWeather.snowDensity;
    let targetFogDensity = this.currentWeather.visibility;

    if (this.currentWeather.type === 'heavy_blizzard') {
      // Blizzard casts pale stormy overcast
      baseSky.lerp(new THREE.Color(0x94a3b8), 0.55);
      baseDir.lerp(new THREE.Color(0xcfd8dc), 0.45);
      dirIntensity *= 0.65;
      targetFogDensity = 0.027;
    } else if (this.currentWeather.type === 'aurora_calm' && (h >= 19 || h < 6)) {
      // Emerald / cyan aurora veil at night
      baseSky.lerp(new THREE.Color(0x064e3b), 0.65);
      baseDir.lerp(new THREE.Color(0x34d399), 0.5);
      dirIntensity = 0.9;
    } else if (this.currentWeather.type === 'ice_squall') {
      baseSky.lerp(new THREE.Color(0x64748b), 0.35);
      targetFogDensity = 0.02;
    }

    // Apply smoothly
    this.skyColor.copy(baseSky);
    this.fogColor.copy(baseSky);
    this.fogDensity = targetFogDensity;
    this.dirLightColor.copy(baseDir);
    this.dirLightIntensity = dirIntensity;
    this.hemiSkyColor.copy(hemiSky);
    this.hemiGroundColor.copy(hemiGround);
    this.hemiIntensity = hemiInt;
    this.lampGlowIntensity = lampGlow;
  }

  public getTimeOfDayState(): TimeOfDayState {
    const h = this.timeHours;
    const hours = Math.floor(h);
    const minutes = Math.floor((h - hours) * 60);
    const isPm = hours >= 12;
    const displayHour = hours % 12 === 0 ? 12 : hours % 12;
    const formatted = `${displayHour < 10 ? '0' : ''}${displayHour}:${minutes < 10 ? '0' : ''}${minutes} ${isPm ? 'PM' : 'AM'}`;

    let period: TimePeriod = 'morning';
    let periodName = 'Crisp Morning';

    if (h >= 5.5 && h < 11.5) {
      period = 'morning';
      periodName = 'Crisp Morning';
    } else if (h >= 11.5 && h < 16.0) {
      period = 'midday';
      periodName = 'Winter Midday';
    } else if (h >= 16.0 && h < 18.5) {
      period = 'golden_hour';
      periodName = 'Golden Hour';
    } else if (h >= 18.5 && h < 21.0) {
      period = 'twilight';
      periodName = 'Twilight Dusk';
    } else {
      period = 'midnight';
      periodName = 'Starry Night';
    }

    return {
      timeHours: this.timeHours,
      formattedTime: formatted,
      period,
      periodName,
      lampGlowIntensity: this.lampGlowIntensity,
    };
  }

  public setTime(hour: number) {
    this.timeHours = hour % 24;
    this.computeAtmosphere();
  }
}
