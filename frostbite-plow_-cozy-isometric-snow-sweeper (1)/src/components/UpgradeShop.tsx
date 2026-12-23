import React from 'react';
import { UPGRADE_CONFIGS } from '../game/constants';
import { VehicleUpgrades } from '../types/game';
import {
  Coins,
  X,
  Check,
  Shovel,
  Zap,
  Snowflake,
  Flame,
  Sun,
  Sparkles,
} from 'lucide-react';

interface UpgradeShopProps {
  upgrades: VehicleUpgrades;
  cozyCoins: number;
  onBuyUpgrade: (category: keyof VehicleUpgrades, nextLevel: number, cost: number) => void;
  onClose: () => void;
}

export const UpgradeShop: React.FC<UpgradeShopProps> = ({
  upgrades,
  cozyCoins,
  onBuyUpgrade,
  onClose,
}) => {
  const getIcon = (id: keyof VehicleUpgrades) => {
    switch (id) {
      case 'bladeLevel': return <Shovel className="w-5 h-5 text-amber-400" />;
      case 'engineLevel': return <Zap className="w-5 h-5 text-cyan-400" />;
      case 'salterLevel': return <Snowflake className="w-5 h-5 text-blue-400" />;
      case 'boostLevel': return <Flame className="w-5 h-5 text-orange-400" />;
      case 'lightsLevel': return <Sun className="w-5 h-5 text-yellow-400" />;
    }
  };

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
      <div className="relative w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-850 border-b border-slate-800 flex flex-wrap justify-between items-center gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="p-2 sm:p-2.5 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-400 shrink-0">
              <Sparkles className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-black text-slate-100 uppercase tracking-wide truncate">
                The Cozy Garage
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 hidden sm:block">
                Tune your Sno-Dozer for deeper drifts, speedier sweeps, and automatic de-icing
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
            {/* Coins Balance */}
            <div className="flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="text-sm font-black font-mono tabular-nums text-amber-300">
                ${cozyCoins}
              </span>
            </div>

            {/* Close Button */}
            <button
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
              title="Close (Esc / U)"
              aria-label="Close garage"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Upgrade Cards List */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-3 sm:space-y-3.5 flex-1 custom-scrollbar">
          {UPGRADE_CONFIGS.map(cat => {
            const currentLvl = upgrades[cat.id];
            const maxLvl = cat.levels[cat.levels.length - 1].level;
            const isMaxed = currentLvl >= maxLvl;
            const nextLvlConfig = !isMaxed
              ? cat.levels.find(l => l.level === currentLvl + 1)
              : null;
            const currentLvlConfig = cat.levels.find(l => l.level === currentLvl) || cat.levels[0];
            const canAfford = nextLvlConfig ? cozyCoins >= nextLvlConfig.cost : false;

            return (
              <div
                key={cat.id}
                className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:border-slate-700 transition-colors"
              >
                {/* Left: Icon & Description */}
                <div className="flex items-start gap-3.5">
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-700 shrink-0">
                    {getIcon(cat.id)}
                  </div>
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-slate-100">
                        {cat.name}
                      </span>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-800 text-cyan-300 border border-slate-700">
                        Tier {currentLvl}/{maxLvl}
                      </span>
                    </div>

                    <div className="text-xs text-slate-300 font-medium mt-1">
                      Current: <span className="text-cyan-200 font-semibold">{currentLvlConfig.title}</span>
                      <span className="mx-1.5 text-slate-600">·</span>
                      <span className="text-slate-400">{currentLvlConfig.statBenefit}</span>
                    </div>

                    {!isMaxed && nextLvlConfig && (
                      <div className="text-xs text-amber-300/90 mt-1">
                        Next Tier: <span className="font-semibold text-amber-200">{nextLvlConfig.title}</span> ({nextLvlConfig.statBenefit})
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Upgrade Button */}
                <div className="shrink-0 w-full sm:w-auto flex justify-end">
                  {isMaxed ? (
                    <div className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-950/70 border border-emerald-700/60 text-emerald-300 text-xs font-bold">
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span>MAXED</span>
                    </div>
                  ) : nextLvlConfig ? (
                    <button
                      onClick={() => onBuyUpgrade(cat.id, nextLvlConfig.level, nextLvlConfig.cost)}
                      disabled={!canAfford}
                      className={`min-h-[44px] w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                        canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20 active:scale-95'
                          : 'bg-slate-800 text-slate-500 border border-slate-700/60 cursor-not-allowed opacity-60'
                      }`}
                    >
                      <Coins className="w-3.5 h-3.5" />
                      <span>Upgrade for ${nextLvlConfig.cost}</span>
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 sm:py-3.5 bg-slate-850 border-t border-slate-800 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2 text-xs text-slate-400">
          <span className="hidden sm:inline">Tip: Higher engine torque and V-Plow blades blast through snow drifts without slowdown!</span>
          <button
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer"
          >
            Back to Road [U]
          </button>
        </div>
      </div>
    </div>
  );
};
