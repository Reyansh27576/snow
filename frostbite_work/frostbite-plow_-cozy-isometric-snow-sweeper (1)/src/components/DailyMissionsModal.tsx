import React from 'react';
import { DailyMission } from '../types/game';
import { Check, Coins, Gift, Target, X } from 'lucide-react';

interface DailyMissionsModalProps {
  missions: DailyMission[];
  onClaimMission: (missionId: string) => void;
  onClose: () => void;
}

export const DailyMissionsModal: React.FC<DailyMissionsModalProps> = ({
  missions,
  onClaimMission,
  onClose,
}) => {
  const completedCount = missions.filter((m) => m.completed).length;

  return (
    <div className="fixed inset-0 bg-slate-950/85 z-40 flex items-center justify-center p-3 sm:p-4 select-none">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-800/70 border-b border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-100 uppercase tracking-wide">
                Daily Missions
              </h2>
              <p className="text-xs text-slate-400">
                {completedCount}/3 completed · Fresh tasks every day
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
            aria-label="Close Daily Missions"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mission List */}
        <div className="p-4 sm:p-5 space-y-3 overflow-y-auto custom-scrollbar flex-1">
          {missions.map((mission) => {
            const ratio = Math.min(1, mission.progress / Math.max(1, mission.target));
            const pct = Math.round(ratio * 100);

            return (
              <div
                key={mission.id}
                className={`p-4 rounded-2xl border flex flex-col gap-2.5 transition-colors ${
                  mission.claimed
                    ? 'bg-slate-950/50 border-slate-800 opacity-75'
                    : mission.completed
                    ? 'bg-amber-950/40 border-amber-400/60'
                    : 'bg-slate-950/75 border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="text-sm sm:text-base font-bold text-slate-100">
                      {mission.title}
                    </span>
                    <span className="text-xs text-slate-400 mt-0.5">
                      {mission.description}
                    </span>
                  </div>

                  {/* Reward or Claim Button */}
                  {mission.claimed ? (
                    <span className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-700/60 text-emerald-300 text-xs font-bold">
                      <Check className="w-3.5 h-3.5" />
                      Claimed
                    </span>
                  ) : mission.completed ? (
                    <button
                      onClick={() => onClaimMission(mission.id)}
                      className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shadow-lg shadow-amber-500/20 active:scale-95 transition-all cursor-pointer"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>Claim ${mission.reward}</span>
                    </button>
                  ) : (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-700 text-amber-300 text-xs font-mono font-bold tabular-nums">
                      <Coins className="w-3.5 h-3.5" />
                      +${mission.reward}
                    </span>
                  )}
                </div>

                {/* Progress Bar */}
                <div className="flex items-center gap-2.5">
                  <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden border border-slate-700/60">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        mission.completed ? 'bg-amber-400' : 'bg-cyan-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-slate-300 shrink-0 min-w-[64px] text-right">
                    {Math.round(mission.progress)} / {mission.target}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-800/60 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
