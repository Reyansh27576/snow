import React, { useState } from 'react';
import { CameraViewMode, DailyMission, GameStats, LevelConfig } from '../types/game';
import {
  Coins,
  Gauge,
  Flame,
  Camera,
  Wrench,
  Pause,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  Gift,
  Snowflake,
  Sun,
  Moon,
  CloudSnow,
  Wind,
  AlertTriangle,
  Sparkles,
  Target,
  Gamepad2,
} from 'lucide-react';
import { COMBO_TIERS } from '../game/constants';

interface GameHUDProps {
  level: LevelConfig;
  stats: GameStats;
  dailyMissions: DailyMission[];
  cameraMode: CameraViewMode;
  showTouchControls: boolean;
  onToggleTouchControls: () => void;
  onCameraToggle: () => void;
  onOpenGarage: () => void;
  onOpenMissions: () => void;
  onPause: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  level,
  stats,
  dailyMissions,
  cameraMode,
  showTouchControls,
  onToggleTouchControls,
  onCameraToggle,
  onOpenGarage,
  onOpenMissions,
  onPause,
  isMuted,
  onToggleMute,
}) => {
  const [isDockCollapsed, setIsDockCollapsed] = useState(false);

  let activeTier = COMBO_TIERS[0];
  for (let i = COMBO_TIERS.length - 1; i >= 0; i--) {
    if (stats.currentCombo >= COMBO_TIERS[i].threshold) {
      activeTier = COMBO_TIERS[i];
      break;
    }
  }

  const isComboActive = stats.currentCombo > 0;
  const comboRatio = Math.min(1, Math.max(0, stats.comboTimer / 3.5));

  const completedMissions = dailyMissions.filter((m) => m.completed).length;
  const claimableMissions = dailyMissions.filter((m) => m.completed && !m.claimed).length;

  const getTimeIcon = () => {
    switch (stats.timeOfDay.period) {
      case 'morning':
      case 'midday':
        return <Sun className="w-3.5 h-3.5 text-amber-300" />;
      case 'golden_hour':
      case 'twilight':
        return <Sun className="w-3.5 h-3.5 text-orange-400" />;
      case 'midnight':
      default:
        return <Moon className="w-3.5 h-3.5 text-cyan-300" />;
    }
  };

  const getWeatherIcon = () => {
    switch (stats.weather.type) {
      case 'heavy_blizzard':
        return <Wind className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-400" />;
      case 'ice_squall':
        return <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />;
      case 'aurora_calm':
        return <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-300" />;
      case 'cozy_snowfall':
        return <CloudSnow className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-300" />;
      case 'gentle_flurry':
      default:
        return <Snowflake className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-200" />;
    }
  };

  return (
    <div
      className="absolute inset-0 pointer-events-none flex flex-col justify-between select-none z-10"
      style={{
        paddingTop: 'max(0.6rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.6rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.6rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.6rem, env(safe-area-inset-right))',
      }}
    >
      {/* TOP PERIMETER HUD CLUSTERS */}
      <div className="flex flex-col gap-2 w-full">
        <div className="flex justify-between items-start gap-2 w-full">
          {/* TOP LEFT: Progress Gauge + Time of Day */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="pointer-events-auto flex items-center gap-2 sm:gap-3 bg-slate-900/90 border border-slate-700/80 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl shadow-lg min-w-0">
              <div className="relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center shrink-0">
                <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 48 48">
                  <circle cx="24" cy="24" r="19" stroke="#334155" strokeWidth="4" fill="none" />
                  <circle
                    cx="24"
                    cy="24"
                    r="19"
                    stroke="#38bdf8"
                    strokeWidth="4"
                    strokeDasharray="119.38"
                    strokeDashoffset={119.38 * (1 - stats.percentCleared / 100)}
                    strokeLinecap="round"
                    fill="none"
                    className="transition-all duration-300 ease-out"
                  />
                </svg>
                <span className="absolute text-[10px] sm:text-xs font-black font-mono tabular-nums text-cyan-300">
                  {Math.round(stats.percentCleared)}%
                </span>
              </div>

              <div className="flex flex-col min-w-0">
                <span className="text-[11px] sm:text-xs font-bold text-slate-100 uppercase tracking-wide truncate max-w-[110px] sm:max-w-[165px]">
                  {level.name}
                </span>
                <div className="text-[10px] sm:text-[11px] text-slate-400 font-medium whitespace-nowrap">
                  Goal <span className="text-amber-400 font-bold font-mono tabular-nums">{level.targetCleanPercent}%</span>
                  <span className="hidden sm:inline mx-1 text-slate-600">·</span>
                  <span className="hidden sm:inline font-mono tabular-nums text-cyan-200/80">
                    Clear {Math.round(stats.livePercentCleared)}%
                  </span>
                </div>
              </div>
            </div>

            {/* Time of Day (Tablet & Desktop) */}
            <div className="pointer-events-auto hidden lg:flex items-center gap-2 bg-slate-900/90 border border-slate-700/80 px-3 py-2 rounded-2xl shadow-lg shrink-0">
              <div className="p-1.5 rounded-xl bg-slate-800/80 border border-slate-700">
                {getTimeIcon()}
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-black font-mono tabular-nums text-slate-100">
                  {stats.timeOfDay.formattedTime}
                </span>
                <span className="text-[10px] font-medium text-slate-400">
                  {stats.timeOfDay.periodName}
                </span>
              </div>
            </div>
          </div>

          {/* TOP RIGHT: Weather + Missions + Coins */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Weather pill (compact on phone, expanded on tablet/desktop) */}
            <div
              className={`pointer-events-auto flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-2xl shadow-lg border ${
                stats.weather.type === 'heavy_blizzard'
                  ? 'bg-rose-950/85 border-rose-500/70 text-rose-200'
                  : stats.weather.type === 'ice_squall'
                  ? 'bg-amber-950/85 border-amber-500/70 text-amber-200'
                  : stats.weather.type === 'aurora_calm'
                  ? 'bg-emerald-950/85 border-emerald-500/70 text-emerald-200'
                  : 'bg-slate-900/90 border-slate-700/80 text-slate-200'
              }`}
              title={stats.weather.strategyTip}
            >
              {getWeatherIcon()}
              <div className="hidden md:flex flex-col">
                <span className="text-[11px] font-bold text-slate-100 leading-tight">
                  {stats.weather.name}
                </span>
                <span className="text-[10px] font-mono tabular-nums text-slate-400 leading-tight">
                  {stats.weatherTimeRemaining}s
                </span>
              </div>
            </div>

            {/* Daily Missions button */}
            <button
              onClick={onOpenMissions}
              className={`pointer-events-auto relative flex items-center gap-1.5 px-2.5 sm:px-3 py-2 min-h-[40px] rounded-2xl border shadow-lg text-xs font-bold cursor-pointer transition-colors ${
                claimableMissions > 0
                  ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                  : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700/80 text-slate-200'
              }`}
              aria-label="Open Daily Missions"
            >
              <Target className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline font-mono tabular-nums">
                {completedMissions}/3
              </span>
              {claimableMissions > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                  {claimableMissions}
                </span>
              )}
            </button>

            {/* Gifts & Cozy Coins */}
            <div className="pointer-events-auto flex items-center gap-2 bg-slate-900/90 border border-slate-700/80 px-2.5 sm:px-3.5 py-2 rounded-2xl shadow-lg">
              <div className="hidden sm:flex items-center gap-1 pr-2 border-r border-slate-800">
                <Gift className="w-3.5 h-3.5 text-rose-400" />
                <span className="text-xs font-bold font-mono tabular-nums text-rose-200">
                  {stats.giftsFound}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
                <span className="text-xs sm:text-sm font-black font-mono tabular-nums text-amber-300">
                  ${stats.cozyCoins}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Center Combo Multiplier Popup */}
        {isComboActive && (
          <div className="self-center pointer-events-none flex flex-col items-center animate-bounce-short">
            <div
              className="flex items-center gap-2 px-3.5 py-1 rounded-full border shadow-xl"
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.92)',
                borderColor: activeTier.color,
              }}
            >
              <span
                className="text-base sm:text-lg font-black font-mono tabular-nums"
                style={{ color: activeTier.color }}
              >
                {stats.comboMultiplier}x
              </span>
              <span className="text-[11px] sm:text-xs font-bold text-slate-100 uppercase tracking-wider">
                {activeTier.label}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-300 bg-slate-800/80 px-2 py-0.5 rounded-full">
                +{stats.currentCombo}
              </span>
            </div>
            <div className="w-28 h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden border border-slate-700/60">
              <div
                className="h-full transition-all duration-75 rounded-full"
                style={{
                  width: `${comboRatio * 100}%`,
                  backgroundColor: activeTier.color,
                }}
              />
            </div>
          </div>
        )}

        {/* Incoming Weather Shift Alert */}
        {stats.incomingWeatherName && (
          <div className="self-center pointer-events-none flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/95 border border-cyan-400/50 text-cyan-200 text-[11px] font-medium shadow-xl">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              <span className="font-bold text-amber-300">{stats.incomingWeatherName}</span> in{' '}
              <span className="font-mono tabular-nums font-bold text-cyan-300">
                {stats.weatherTimeRemaining}s
              </span>
            </span>
          </div>
        )}
      </div>

      {/* BOTTOM COLLAPSIBLE DOCK */}
      <div className="pointer-events-auto flex flex-col items-center mx-auto max-w-xl w-full z-30">
        <button
          onClick={() => setIsDockCollapsed(!isDockCollapsed)}
          className="mb-1 px-3 py-0.5 rounded-t-lg bg-slate-900/90 hover:bg-slate-800 border-t border-x border-slate-700 text-slate-400 hover:text-slate-200 text-[10px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
        >
          {isDockCollapsed ? (
            <>
              <ChevronUp className="w-3 h-3 text-cyan-400" />
              <span>Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3 text-cyan-400" />
              <span>Hide</span>
            </>
          )}
        </button>

        <div
          className={`w-full bg-slate-900/95 border border-slate-700/80 rounded-2xl p-2 sm:p-2.5 shadow-2xl transition-all duration-300 flex items-center justify-between gap-2 ${
            isDockCollapsed ? 'translate-y-24 opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
          }`}
        >
          {/* Speedometer */}
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950/70 border border-slate-800 shrink-0">
            <Gauge className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-400" />
            <span className="text-xs font-mono font-bold tabular-nums text-slate-100">
              {stats.currentSpeed}
              <span className="hidden sm:inline text-[10px] text-slate-400 font-normal ml-0.5">km/h</span>
            </span>
          </div>

          {/* Boost Fuel Bar (Hidden on very narrow phones where boost button shows %) */}
          <div className="hidden sm:flex flex-1 flex-col gap-1 px-1.5 min-w-[90px]">
            <div className="flex justify-between items-center text-[10px] font-bold">
              <span className="flex items-center gap-1 text-orange-400 uppercase tracking-wider">
                <Flame className="w-3 h-3" />
                <span>Boost</span>
              </span>
              <span className="font-mono tabular-nums text-slate-300">
                {Math.round(stats.boostFuel)}%
              </span>
            </div>
            <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-800">
              <div
                className="h-full transition-all duration-75 rounded-full bg-gradient-to-r from-amber-500 to-orange-500"
                style={{ width: `${stats.boostFuel}%` }}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1 sm:gap-1.5 ml-auto">
            <button
              onClick={onToggleTouchControls}
              className={`min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                showTouchControls
                  ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                  : 'bg-slate-800/90 hover:bg-slate-700 border-slate-700 text-slate-400'
              }`}
              title="Toggle Touch Joystick"
              aria-label="Toggle Touch Controls"
            >
              <Gamepad2 className="w-4 h-4" />
            </button>

            <button
              onClick={onCameraToggle}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors cursor-pointer"
              title={`Camera Angle: ${cameraMode} (C)`}
              aria-label="Switch Camera Angle"
            >
              <Camera className="w-4 h-4 text-cyan-300" />
            </button>

            <button
              onClick={onOpenGarage}
              className="min-h-[38px] flex items-center gap-1.5 px-2.5 sm:px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-bold text-xs transition-colors cursor-pointer"
              title="Open Upgrade Garage (U)"
              aria-label="Open Garage"
            >
              <Wrench className="w-4 h-4" />
              <span className="hidden md:inline">Garage</span>
            </button>

            <button
              onClick={onToggleMute}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors cursor-pointer"
              title="Toggle Audio (M)"
              aria-label="Toggle Mute"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
            </button>

            <button
              onClick={onPause}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors cursor-pointer"
              title="Pause Game (Esc)"
              aria-label="Pause"
            >
              <Pause className="w-4 h-4 text-slate-300" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
