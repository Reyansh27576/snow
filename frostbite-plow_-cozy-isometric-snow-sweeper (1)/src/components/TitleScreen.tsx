import React from 'react';
import { GAME_LEVELS } from '../game/constants';
import { DailyMission, LevelConfig } from '../types/game';
import { Play, Volume2, VolumeX, Sparkles, Target, Check, Coins } from 'lucide-react';
import { synthAudio } from '../audio/synthAudio';

interface TitleScreenProps {
  onStart: (level: LevelConfig) => void;
  selectedLevel: LevelConfig;
  onSelectLevel: (level: LevelConfig) => void;
  dailyMissions: DailyMission[];
  onClaimMission: (missionId: string) => void;
  onOpenMissions: () => void;
  isTouchDevice: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  selectedLevel,
  onSelectLevel,
  dailyMissions,
  onClaimMission,
  onOpenMissions,
  isTouchDevice,
  isMuted,
  onToggleMute,
}) => {
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        synthAudio.init();
        synthAudio.resume();
        onStart(selectedLevel);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStart, selectedLevel]);

  const completedCount = dailyMissions.filter((m) => m.completed).length;
  const claimableCount = dailyMissions.filter((m) => m.completed && !m.claimed).length;

  return (
    <div
      className="absolute inset-0 pointer-events-none flex flex-col justify-between overflow-y-auto z-20"
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1rem, env(safe-area-inset-right))',
      }}
    >
      {/* Top Header / Audio & Missions Button */}
      <div className="flex justify-between items-center gap-2 pointer-events-auto shrink-0 mb-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/85 border border-cyan-500/30 text-cyan-300 text-[11px] sm:text-xs font-medium tracking-wide">
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="truncate">Frostbite Plow · 8 Maps</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenMissions}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[42px] rounded-full bg-slate-900/85 hover:bg-slate-800 border border-amber-500/40 text-amber-200 text-xs font-bold cursor-pointer transition-colors"
            aria-label="Open Daily Missions"
          >
            <Target className="w-4 h-4 text-amber-400" />
            <span>Missions {completedCount}/3</span>
            {claimableCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                {claimableCount}
              </span>
            )}
          </button>

          <button
            onClick={onToggleMute}
            className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-full bg-slate-900/85 hover:bg-slate-800 text-slate-200 border border-slate-700/70 transition-colors cursor-pointer"
            title="Toggle Synth Audio (M)"
            aria-label="Toggle Sound"
          >
            {isMuted ? (
              <VolumeX className="w-5 h-5 text-rose-400" />
            ) : (
              <Volume2 className="w-5 h-5 text-cyan-300" />
            )}
          </button>
        </div>
      </div>

      {/* Centerpiece Hero Title Lockup + 8-Map Selector + Daily Missions Strip */}
      <div className="flex flex-col items-center justify-center text-center my-auto pointer-events-auto w-full max-w-4xl mx-auto px-1">
        {/* Bespoke inline SVG title lockup */}
        <div className="w-full max-w-[360px] sm:max-w-lg mb-2 sm:mb-3">
          <svg
            viewBox="0 0 540 130"
            className="w-full h-auto drop-shadow-[0_12px_24px_rgba(0,0,0,0.65)]"
          >
            <defs>
              <linearGradient id="snowGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="50%" stopColor="#e0f2fe" />
                <stop offset="100%" stopColor="#bae6fd" />
              </linearGradient>
              <linearGradient id="amberGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="50%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#f97316" />
              </linearGradient>
              <filter id="glow">
                <feGaussianBlur stdDeviation="3.5" result="coloredBlur" />
                <feMerge>
                  <feMergeNode in="coloredBlur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <path
              d="M 60,95 Q 270,125 480,95 L 495,115 Q 270,140 45,115 Z"
              fill="url(#amberGrad)"
              opacity="0.85"
            />
            <text
              x="270"
              y="32"
              textAnchor="middle"
              fill="#7dd3fc"
              fontSize="14"
              fontWeight="700"
              letterSpacing="6"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              COZY 3D ISOMETRIC WINTER SWEEPER
            </text>
            <text
              x="270"
              y="74"
              textAnchor="middle"
              fill="url(#snowGrad)"
              fontSize="48"
              fontWeight="900"
              letterSpacing="3"
              fontFamily="system-ui, -apple-system, sans-serif"
              filter="url(#glow)"
            >
              FROSTBITE
            </text>
            <text
              x="270"
              y="108"
              textAnchor="middle"
              fill="#fbbf24"
              fontSize="28"
              fontWeight="800"
              letterSpacing="8"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              P L O W
            </text>
            <path
              d="M 65,58 L 85,58 M 75,48 L 75,68 M 68,51 L 82,65 M 68,65 L 82,51"
              stroke="#38bdf8"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M 455,58 L 475,58 M 465,48 L 465,68 M 458,51 L 472,65 M 458,65 L 472,51"
              stroke="#38bdf8"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Primary Start CTA Button right near top on compact screens for zero-scroll play */}
        <button
          onClick={() => {
            synthAudio.init();
            synthAudio.resume();
            onStart(selectedLevel);
          }}
          className="group relative inline-flex items-center gap-2.5 px-7 sm:px-9 py-3.5 sm:py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-base sm:text-lg shadow-xl shadow-amber-500/25 transition-all active:scale-95 cursor-pointer mb-4 sm:mb-5"
        >
          <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-slate-950 text-slate-950" />
          <span>PLAY · {selectedLevel.name}</span>
          {!isTouchDevice && (
            <span className="hidden sm:inline-block ml-1 text-[11px] font-bold px-2 py-0.5 rounded bg-amber-600/30 text-amber-950 border border-amber-900/20">
              SPACE
            </span>
          )}
        </button>

        {/* 8-Map Selector Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full mb-3 sm:mb-4">
          {GAME_LEVELS.map((lvl) => {
            const isSelected = lvl.id === selectedLevel.id;
            return (
              <button
                key={lvl.id}
                onClick={() => onSelectLevel(lvl)}
                className={`flex flex-col items-start p-2.5 sm:p-3 rounded-xl border text-left transition-all cursor-pointer min-h-[68px] ${
                  isSelected
                    ? 'bg-slate-900/95 border-cyan-400 text-cyan-100 ring-2 ring-cyan-400/35'
                    : 'bg-slate-900/75 hover:bg-slate-900/90 border-slate-700/70 text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between w-full gap-1">
                  <span
                    className="text-[10px] font-black uppercase tracking-wider"
                    style={{ color: lvl.accentColor }}
                  >
                    Map 0{lvl.id}
                  </span>
                  <span className="text-[10px] font-mono tabular-nums text-slate-400">
                    {lvl.targetCleanPercent}%
                  </span>
                </div>
                <span className="text-xs font-bold text-slate-100 line-clamp-1 mt-0.5">
                  {lvl.name}
                </span>
                <span className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">
                  {lvl.subtitle}
                </span>
              </button>
            );
          })}
        </div>

        {/* Compact Daily Missions Preview Strip on Title Screen */}
        <div className="w-full bg-slate-900/85 border border-slate-700/80 rounded-2xl p-2.5 sm:p-3 text-left">
          <div className="flex items-center justify-between px-1 mb-2">
            <div className="flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-[11px] font-black uppercase tracking-wider text-amber-200">
                Today&apos;s Daily Missions
              </span>
            </div>
            <button
              onClick={onOpenMissions}
              className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              View All ({completedCount}/3)
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {dailyMissions.map((m) => {
              const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
              return (
                <div
                  key={m.id}
                  className={`p-2 rounded-xl border flex flex-col gap-1.5 ${
                    m.completed && !m.claimed
                      ? 'bg-amber-950/45 border-amber-400/60'
                      : 'bg-slate-950/65 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-bold text-slate-100 truncate">
                      {m.title}
                    </span>
                    {m.claimed ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : m.completed ? (
                      <button
                        onClick={() => onClaimMission(m.id)}
                        className="px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-[10px] font-black cursor-pointer shrink-0"
                      >
                        +${m.reward}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-amber-300 shrink-0">
                        <Coins className="w-3 h-3" />${m.reward}
                      </span>
                    )}
                  </div>
                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${m.completed ? 'bg-amber-400' : 'bg-cyan-400'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Control Hint Line tailored to device */}
      <div className="text-center pointer-events-auto shrink-0 mt-2">
        <p className="text-slate-300 text-[11px] sm:text-xs tracking-wide font-mono">
          {isTouchDevice ? (
            <>
              <span className="text-cyan-300 font-semibold">Left Stick</span> Drive &amp; Steer ·{' '}
              <span className="text-cyan-300 font-semibold">Boost Button</span> Turbo ·{' '}
              <span>Snow regrows every 10s</span>
            </>
          ) : (
            <>
              <span className="text-cyan-300 font-semibold">WASD / Arrows</span> Steer ·{' '}
              <span className="text-cyan-300 font-semibold">Space</span> Boost ·{' '}
              <span className="text-cyan-300 font-semibold">C</span> Camera ·{' '}
              <span className="text-cyan-300 font-semibold">U</span> Garage ·{' '}
              <span className="text-cyan-300 font-semibold">M</span> Mute ·{' '}
              <span>Snow regrows in 10s</span>
            </>
          )}
        </p>
      </div>
    </div>
  );
};
