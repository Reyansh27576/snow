import React, { useState } from 'react';
import { CameraViewMode, GameStats, LevelConfig } from '../types/game';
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
} from 'lucide-react';
import { COMBO_TIERS } from '../game/constants';

interface GameHUDProps {
  level: LevelConfig;
  stats: GameStats;
  cameraMode: CameraViewMode;
  onCameraToggle: () => void;
  onOpenGarage: () => void;
  onPause: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  level,
  stats,
  cameraMode,
  onCameraToggle,
  onOpenGarage,
  onPause,
  isMuted,
  onToggleMute,
}) => {
  const [isDockCollapsed, setIsDockCollapsed] = useState(false);

  // Active combo tier
  let activeTier = COMBO_TIERS[0];
  for (let i = COMBO_TIERS.length - 1; i >= 0; i--) {
    if (stats.currentCombo >= COMBO_TIERS[i].threshold) {
      activeTier = COMBO_TIERS[i];
      break;
    }
  }

  const isComboActive = stats.currentCombo > 0;
  const comboRatio = Math.min(1, Math.max(0, stats.comboTimer / 3.5));

  // Time of Day Icon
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

  // Weather Icon
  const getWeatherIcon = () => {
    switch (stats.weather.type) {
      case 'heavy_blizzard':
        return <Wind className="w-4 h-4 text-rose-400" />;
      case 'ice_squall':
        return <AlertTriangle className="w-4 h-4 text-amber-400" />;
      case 'aurora_calm':
        return <Sparkles className="w-4 h-4 text-emerald-300" />;
      case 'cozy_snowfall':
        return <CloudSnow className="w-4 h-4 text-cyan-300" />;
      case 'gentle_flurry':
      default:
        return <Snowflake className="w-4 h-4 text-cyan-200" />;
    }
  };

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4 sm:p-6 select-none z-10">
      {/* =========================================================
          TOP PERIMETER HUD CLUSTERS (< 15% occlusion)
          ========================================================= */}
      <div className="flex flex-col gap-2.5 w-full">
        <div className="flex justify-between items-start w-full">
          {/* TOP LEFT: Level & Snow Cleared Circular Gauge + Time of Day */}
          <div className="flex items-center gap-2.5">
            {/* Progress Gauge */}
            <div className="pointer-events-auto flex items-center gap-3.5 bg-slate-900/90 border border-slate-700/80 px-4 py-2.5 rounded-2xl shadow-lg">
              <div className="relative w-12 h-12 flex items-center justify-center">
                <svg className="w-12 h-12 -rotate-90 transform" viewBox="0 0 48 48">
                  <circle
                    cx="24"
                    cy="24"
                    r="19"
                    stroke="#334155"
                    strokeWidth="4"
                    fill="none"
                  />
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
                <span className="absolute text-xs font-black font-mono tabular-nums text-cyan-300">
                  {Math.round(stats.percentCleared)}%
                </span>
              </div>

              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <Snowflake className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="text-xs font-bold text-slate-100 uppercase tracking-wide">
                    {level.name}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 font-medium">
                  Goal: <span className="text-amber-400 font-bold font-mono tabular-nums">{level.targetCleanPercent}%</span>
                  <span className="mx-1.5 text-slate-600">·</span>
                  <span className="font-mono tabular-nums text-slate-300">{Math.round(stats.snowWeightClearedKg)} kg</span>
                </div>
              </div>
            </div>

            {/* Time of Day Widget */}
            <div className="pointer-events-auto hidden md:flex items-center gap-2 bg-slate-900/90 border border-slate-700/80 px-3.5 py-2.5 rounded-2xl shadow-lg">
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

          {/* TOP CENTER: COMBO MULTIPLIER POPUP BANNER */}
          {isComboActive && (
            <div className="pointer-events-none flex flex-col items-center animate-bounce-short">
              <div
                className="flex items-center gap-2 px-4 py-1.5 rounded-full border shadow-xl transition-all"
                style={{
                  backgroundColor: 'rgba(15, 23, 42, 0.92)',
                  borderColor: activeTier.color,
                  boxShadow: `0 4px 18px ${activeTier.color}40`,
                }}
              >
                <span
                  className="text-lg font-black font-mono tracking-wider tabular-nums"
                  style={{ color: activeTier.color }}
                >
                  {stats.comboMultiplier}x
                </span>
                <span className="text-xs font-bold text-slate-100 uppercase tracking-wider">
                  {activeTier.label}
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-300 bg-slate-800/80 px-2 py-0.5 rounded-full border border-slate-700">
                  +{stats.currentCombo}
                </span>
              </div>

              {/* Decaying Combo Timer Bar */}
              <div className="w-32 h-1.5 bg-slate-800 rounded-full mt-1.5 overflow-hidden border border-slate-700/60">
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

          {/* TOP RIGHT: Dynamic Weather Status & Cozy Coins */}
          <div className="flex items-center gap-2.5">
            {/* Dynamic Weather Widget */}
            <div
              className={`pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl shadow-lg border transition-all ${
                stats.weather.type === 'heavy_blizzard'
                  ? 'bg-rose-950/80 border-rose-500/70 text-rose-200'
                  : stats.weather.type === 'ice_squall'
                  ? 'bg-amber-950/80 border-amber-500/70 text-amber-200'
                  : stats.weather.type === 'aurora_calm'
                  ? 'bg-emerald-950/80 border-emerald-500/70 text-emerald-200'
                  : 'bg-slate-900/90 border-slate-700/80 text-slate-200'
              }`}
              title={stats.weather.strategyTip}
            >
              <div className="p-1 rounded-lg bg-slate-950/50">
                {getWeatherIcon()}
              </div>

              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-100">
                    {stats.weather.name}
                  </span>
                  {stats.weather.comboBonusMultiplier > 1 && (
                    <span className="text-[10px] font-black font-mono text-amber-300 bg-amber-950/60 px-1.5 py-0.2 rounded border border-amber-600/40">
                      +{Math.round((stats.weather.comboBonusMultiplier - 1) * 100)}% COMBO
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400 font-mono tabular-nums flex items-center gap-1">
                  <span>Shift in {stats.weatherTimeRemaining}s</span>
                  {stats.weather.isIcyRoads && (
                    <span className="text-amber-400 font-semibold">· Slick Roads!</span>
                  )}
                </div>
              </div>
            </div>

            {/* Gifts & Cozy Coins */}
            <div className="pointer-events-auto flex items-center gap-3 bg-slate-900/90 border border-slate-700/80 px-4 py-2.5 rounded-2xl shadow-lg">
              <div className="flex items-center gap-1.5 pr-3 border-r border-slate-800">
                <Gift className="w-4 h-4 text-rose-400" />
                <span className="text-xs font-bold font-mono tabular-nums text-rose-200">
                  {stats.giftsFound}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Coins className="w-4 h-4 text-amber-400" />
                <span className="text-sm font-black font-mono tabular-nums text-amber-300">
                  ${stats.cozyCoins}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* INCOMING WEATHER TELEGRAPH ALERT (Telegraphs 10s in advance so player adapts strategy) */}
        {stats.incomingWeatherName && (
          <div className="self-center pointer-events-auto flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900/95 border border-cyan-400/50 text-cyan-200 text-xs font-medium shadow-xl">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
            <span>
              Weather Shift Ahead: <span className="font-bold text-amber-300">{stats.incomingWeatherName}</span> arriving in <span className="font-mono tabular-nums font-bold text-cyan-300">{stats.weatherTimeRemaining}s</span>
            </span>
          </div>
        )}
      </div>

      {/* =========================================================
          BOTTOM DOCK (Collapsible Cinema Mode, Zero Viewport Occlusion)
          ========================================================= */}
      <div className="pointer-events-auto flex flex-col items-center mx-auto max-w-xl w-full">
        {/* Collapse / Expand Tab */}
        <button
          onClick={() => setIsDockCollapsed(!isDockCollapsed)}
          className="mb-1 px-3 py-1 rounded-t-lg bg-slate-900/90 hover:bg-slate-800 border-t border-x border-slate-700 text-slate-400 hover:text-slate-200 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors shadow-md"
        >
          {isDockCollapsed ? (
            <>
              <ChevronUp className="w-3 h-3 text-cyan-400" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3 text-cyan-400" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {/* Main Dock Container */}
        <div
          className={`w-full bg-slate-900/95 border border-slate-700/80 rounded-2xl p-3 shadow-2xl transition-all duration-300 ease-out flex items-center justify-between gap-3 ${
            isDockCollapsed ? 'translate-y-28 opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
          }`}
        >
          {/* Speedometer */}
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <Gauge className="w-4 h-4 text-cyan-400" />
            <div className="flex flex-col">
              <span className="text-xs font-mono font-bold tabular-nums text-slate-100">
                {stats.currentSpeed} <span className="text-[10px] text-slate-400 font-normal">km/h</span>
              </span>
            </div>
          </div>

          {/* Boost Fuel Bar */}
          <div className="flex-1 flex flex-col gap-1 px-2">
            <div className="flex justify-between items-center text-[10px] font-bold">
              <span className="flex items-center gap-1 text-orange-400 uppercase tracking-wider">
                <Flame className="w-3 h-3" />
                <span>Overdrive Boost [SPACE]</span>
              </span>
              <span className="font-mono tabular-nums text-slate-300">
                {Math.round(stats.boostFuel)}%
              </span>
            </div>
            <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-800">
              <div
                className={`h-full transition-all duration-75 rounded-full ${
                  stats.isBoosting
                    ? 'bg-gradient-to-r from-amber-400 to-rose-500 animate-pulse'
                    : 'bg-gradient-to-r from-amber-500 to-orange-500'
                }`}
                style={{ width: `${stats.boostFuel}%` }}
              />
            </div>
          </div>

          {/* Action Buttons: Camera, Garage, Pause, Audio */}
          <div className="flex items-center gap-1.5">
            {/* Camera angle toggle */}
            <button
              onClick={onCameraToggle}
              className="p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors cursor-pointer"
              title={`Camera Angle: ${cameraMode} (C)`}
            >
              <Camera className="w-4 h-4 text-cyan-300" />
            </button>

            {/* Garage / Upgrades Modal */}
            <button
              onClick={onOpenGarage}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-bold text-xs transition-colors cursor-pointer"
              title="Open Upgrade Garage (U)"
            >
              <Wrench className="w-4 h-4" />
              <span className="hidden sm:inline">Garage [U]</span>
            </button>

            {/* Audio Mute toggle */}
            <button
              onClick={onToggleMute}
              className="p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors cursor-pointer"
              title="Toggle Audio (M)"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
            </button>

            {/* Pause Menu */}
            <button
              onClick={onPause}
              className="p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors cursor-pointer"
              title="Pause Game (Esc)"
            >
              <Pause className="w-4 h-4 text-slate-300" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
