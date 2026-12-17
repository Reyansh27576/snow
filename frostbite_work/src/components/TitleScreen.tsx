import React from 'react';
import { GAME_LEVELS } from '../game/constants';
import { LevelConfig } from '../types/game';
import { Play, Volume2, VolumeX, Sparkles } from 'lucide-react';
import { synthAudio } from '../audio/synthAudio';

interface TitleScreenProps {
  onStart: (level: LevelConfig) => void;
  selectedLevel: LevelConfig;
  onSelectLevel: (level: LevelConfig) => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  selectedLevel,
  onSelectLevel,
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

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-8 sm:p-12 z-20">
      {/* Top Header / Audio toggle */}
      <div className="flex justify-between items-start pointer-events-auto">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/80 border border-cyan-500/30 text-cyan-300 text-xs font-medium tracking-wide">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>V1.0 Cozy Winter Edition</span>
        </div>

        <button
          onClick={onToggleMute}
          className="p-2.5 rounded-full bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700/60 transition-colors cursor-pointer"
          title="Toggle Synth Audio (M)"
        >
          {isMuted ? <VolumeX className="w-5 h-5 text-rose-400" /> : <Volume2 className="w-5 h-5 text-cyan-300" />}
        </button>
      </div>

      {/* Centerpiece Hero Title Lockup over 35% negative space */}
      <div className="flex flex-col items-center justify-center text-center my-auto pointer-events-auto max-w-2xl mx-auto">
        {/* Bespoke inline SVG title lockup */}
        <div className="w-full max-w-lg mb-4">
          <svg viewBox="0 0 540 130" className="w-full h-auto drop-shadow-[0_12px_24px_rgba(0,0,0,0.6)]">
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
                <feGaussianBlur stdDeviation="3.5" result="coloredBlur"/>
                <feMerge>
                  <feMergeNode in="coloredBlur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
            </defs>

            {/* Plow Blade Silhouette Motif behind title */}
            <path
              d="M 60,95 Q 270,125 480,95 L 495,115 Q 270,140 45,115 Z"
              fill="url(#amberGrad)"
              opacity="0.85"
            />

            {/* Top Subtitle */}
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

            {/* Main Word FROSTBITE */}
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

            {/* Secondary Word PLOW with amber glow */}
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

            {/* Snowflake Decorative Icons */}
            <path d="M 65,58 L 85,58 M 75,48 L 75,68 M 68,51 L 82,65 M 68,65 L 82,51" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M 455,58 L 475,58 M 465,48 L 465,68 M 458,51 L 472,65 M 458,65 L 472,51" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </div>

        <p className="text-slate-300 text-sm sm:text-base font-normal max-w-md mb-8 leading-relaxed">
          Clear snowy suburban lanes, trigger ascending synth combo multipliers, uncover buried treasures, and upgrade your cozy snowplow!
        </p>

        {/* Level Select Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full max-w-xl mb-8">
          {GAME_LEVELS.map(lvl => {
            const isSelected = lvl.id === selectedLevel.id;
            return (
              <button
                key={lvl.id}
                onClick={() => onSelectLevel(lvl)}
                className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-950/90 border-cyan-400 text-cyan-200 ring-2 ring-cyan-400/40'
                    : 'bg-slate-900/80 hover:bg-slate-850 border-slate-700/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                  {lvl.id === 4 ? 'Sandbox' : `Level 0${lvl.id}`}
                </span>
                <span className="text-xs font-semibold text-slate-100 line-clamp-1 mt-0.5">
                  {lvl.name}
                </span>
                <span className="text-[10px] text-slate-400 mt-1">
                  Target: {lvl.targetCleanPercent}%
                </span>
              </button>
            );
          })}
        </div>

        {/* Primary Start CTA Button */}
        <button
          onClick={() => {
            synthAudio.init();
            synthAudio.resume();
            onStart(selectedLevel);
          }}
          className="group relative inline-flex items-center gap-3 px-8 py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-lg shadow-xl shadow-amber-500/25 transition-all transform hover:scale-105 active:scale-95 cursor-pointer"
        >
          <Play className="w-6 h-6 fill-slate-950 text-slate-950" />
          <span>START PLOWING</span>
          <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded bg-amber-600/30 text-amber-950 border border-amber-900/20">
            SPACE / ENTER
          </span>
        </button>
      </div>

      {/* Flat control-hint line along bottom */}
      <div className="text-center pointer-events-auto">
        <p className="text-slate-400 text-xs sm:text-sm tracking-wider font-mono">
          <span className="text-cyan-300 font-semibold">WASD / Arrows</span> Steer ·{' '}
          <span className="text-cyan-300 font-semibold">Space</span> Boost ·{' '}
          <span className="text-cyan-300 font-semibold">C</span> Camera Angle ·{' '}
          <span className="text-cyan-300 font-semibold">U</span> Garage ·{' '}
          <span className="text-cyan-300 font-semibold">Esc</span> Pause ·{' '}
          <span className="text-cyan-300 font-semibold">M</span> Mute
        </p>
      </div>
    </div>
  );
};
