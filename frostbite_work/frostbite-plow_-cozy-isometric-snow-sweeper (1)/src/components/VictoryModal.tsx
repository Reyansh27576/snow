import React, { useEffect } from 'react';
import { GameStats, LevelConfig } from '../types/game';
import confetti from 'canvas-confetti';
import { Star, Coins, ArrowRight, RotateCcw, Wrench, Gift, Flame } from 'lucide-react';
import { GAME_LEVELS } from '../game/constants';

interface VictoryModalProps {
  level: LevelConfig;
  stats: GameStats;
  onNextLevel: (nextLevel: LevelConfig) => void;
  onRestart: () => void;
  onOpenGarage: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  level,
  stats,
  onNextLevel,
  onRestart,
  onOpenGarage,
}) => {
  // Fire celebratory winter confetti
  useEffect(() => {
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#38bdf8', '#fbbf24', '#f8fafc', '#f97316'],
      });
    } catch {
      // ignore
    }
  }, []);

  // Determine Stars (1 to 3)
  let stars = 1;
  if (stats.giftsFound >= Math.ceil(level.giftCount / 2) || stats.highestCombo >= 40) {
    stars = 2;
  }
  if (stats.giftsFound >= level.giftCount || (stats.highestCombo >= 80 && stats.percentCleared >= 90)) {
    stars = 3;
  }

  // Next level
  const currentIdx = GAME_LEVELS.findIndex(l => l.id === level.id);
  const nextLevel = currentIdx >= 0 && currentIdx < GAME_LEVELS.length - 1
    ? GAME_LEVELS[currentIdx + 1]
    : null;

  const minutes = Math.floor(stats.timeElapsed / 60);
  const seconds = Math.floor(stats.timeElapsed % 60);
  const formattedTime = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;

  return (
    <div
      className="absolute inset-0 bg-slate-950/85 z-30 flex items-center justify-center p-3 sm:p-4 select-none"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto custom-scrollbar bg-slate-900 border border-slate-700 rounded-3xl p-5 sm:p-8 shadow-2xl flex flex-col items-center text-center">
        {/* Star Rating Banner */}
        <div className="flex items-center gap-2 mb-4">
          {[1, 2, 3].map(s => (
            <div
              key={s}
              className={`p-2.5 rounded-2xl border transition-all ${
                s <= stars
                  ? 'bg-amber-500/20 border-amber-400 text-amber-400 scale-110 shadow-lg shadow-amber-500/20'
                  : 'bg-slate-800 border-slate-700 text-slate-600'
              }`}
            >
              <Star className={`w-8 h-8 ${s <= stars ? 'fill-amber-400 text-amber-400' : 'text-slate-600'}`} />
            </div>
          ))}
        </div>

        <h2 className="text-2xl sm:text-3xl font-black text-slate-100 uppercase tracking-wide mb-1">
          Roads Cleared!
        </h2>
        <p className="text-xs sm:text-sm text-cyan-300 font-medium mb-6">
          {level.name} is safe and plow-certified!
        </p>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3 w-full mb-6">
          {/* Cleared % */}
          <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 flex flex-col items-center">
            <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">
              Snow Cleared
            </span>
            <span className="text-xl font-black font-mono tabular-nums text-cyan-300 mt-0.5">
              {Math.round(stats.percentCleared)}%
            </span>
            <span className="text-[10px] text-slate-500">
              {Math.round(stats.snowWeightClearedKg)} kg plowed
            </span>
          </div>

          {/* Time */}
          <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 flex flex-col items-center">
            <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">
              Plow Time
            </span>
            <span className="text-xl font-black font-mono tabular-nums text-slate-200 mt-0.5">
              {formattedTime}
            </span>
            <span className="text-[10px] text-slate-500">
              Clean sweep
            </span>
          </div>

          {/* Best Combo */}
          <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 flex flex-col items-center">
            <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
              <Flame className="w-3 h-3 text-orange-400" />
              <span>Highest Streak</span>
            </span>
            <span className="text-xl font-black font-mono tabular-nums text-orange-400 mt-0.5">
              {stats.highestCombo}x
            </span>
            <span className="text-[10px] text-slate-500">
              Continuous plow
            </span>
          </div>

          {/* Gifts Found */}
          <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 flex flex-col items-center">
            <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
              <Gift className="w-3 h-3 text-rose-400" />
              <span>Buried Gifts</span>
            </span>
            <span className="text-xl font-black font-mono tabular-nums text-rose-300 mt-0.5">
              {stats.giftsFound} / {level.giftCount}
            </span>
            <span className="text-[10px] text-slate-500">
              Bonus collected
            </span>
          </div>
        </div>

        {/* Reward Banner */}
        <div className="w-full p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-between mb-6">
          <span className="text-xs font-bold text-amber-200 uppercase tracking-wide">
            Contract Reward + Bonus:
          </span>
          <div className="flex items-center gap-2">
            <Coins className="w-5 h-5 text-amber-400" />
            <span className="text-lg font-black font-mono tabular-nums text-amber-300">
              +${300 + stats.giftsFound * 150} Cozy Coins
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 w-full">
          {nextLevel ? (
            <button
              onClick={() => onNextLevel(nextLevel)}
              className="flex-1 flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-sm shadow-xl shadow-amber-500/25 transition-all cursor-pointer"
            >
              <span>NEXT LEVEL</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={onRestart}
              className="flex-1 flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm shadow-xl transition-all cursor-pointer"
            >
              <span>PLAY AGAIN</span>
              <RotateCcw className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={onOpenGarage}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-amber-300 font-semibold text-sm transition-colors cursor-pointer"
          >
            <Wrench className="w-4 h-4" />
            <span>Garage (U)</span>
          </button>

          <button
            onClick={onRestart}
            className="p-3 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-300 transition-colors cursor-pointer"
            title="Replay Level"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
