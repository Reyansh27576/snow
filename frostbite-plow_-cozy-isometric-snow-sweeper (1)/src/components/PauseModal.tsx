import React from 'react';
import { CameraViewMode, LevelConfig } from '../types/game';
import { Play, RotateCcw, Home, Wrench, Volume2, VolumeX, Camera } from 'lucide-react';

interface PauseModalProps {
  level: LevelConfig;
  cameraMode: CameraViewMode;
  onCameraToggle: () => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenGarage: () => void;
  onReturnToTitle: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  level,
  cameraMode,
  onCameraToggle,
  onResume,
  onRestart,
  onOpenGarage,
  onReturnToTitle,
  isMuted,
  onToggleMute,
}) => {
  return (
    <div
      className="absolute inset-0 bg-slate-950/80 z-30 flex items-center justify-center p-3 sm:p-4 select-none"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto custom-scrollbar bg-slate-900 border border-slate-700/80 rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col items-center text-center">
        {/* Title */}
        <h2 className="text-xl sm:text-2xl font-black text-slate-100 uppercase tracking-widest mb-1">
          Game Paused
        </h2>
        <p className="text-xs text-slate-400 mb-5 sm:mb-6">
          {level.name} · Target: {level.targetCleanPercent}%
        </p>

        {/* Action Buttons */}
        <div className="w-full space-y-2.5 mb-5 sm:mb-6">
          {/* Resume */}
          <button
            onClick={onResume}
            className="w-full min-h-[46px] flex items-center justify-center gap-2.5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>RESUME (ESC)</span>
          </button>

          {/* Garage */}
          <button
            onClick={onOpenGarage}
            className="w-full min-h-[44px] flex items-center justify-center gap-2.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-amber-300 font-semibold text-sm transition-colors cursor-pointer"
          >
            <Wrench className="w-4 h-4" />
            <span>Tuning Garage (U)</span>
          </button>

          {/* Camera */}
          <button
            onClick={onCameraToggle}
            className="w-full min-h-[44px] flex items-center justify-center gap-2.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-cyan-300 font-semibold text-sm transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>Camera: {cameraMode.toUpperCase()} (C)</span>
          </button>

          {/* Restart */}
          <button
            onClick={onRestart}
            className="w-full min-h-[44px] flex items-center justify-center gap-2.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-300 font-semibold text-sm transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Level</span>
          </button>

          {/* Audio */}
          <button
            onClick={onToggleMute}
            className="w-full min-h-[44px] flex items-center justify-center gap-2.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-300 font-semibold text-sm transition-colors cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
            <span>Audio: {isMuted ? 'Muted' : 'Cozy Synths On'} (M)</span>
          </button>

          {/* Return to Title */}
          <button
            onClick={onReturnToTitle}
            className="w-full min-h-[44px] flex items-center justify-center gap-2.5 py-2.5 rounded-xl bg-slate-850 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-200 font-semibold text-sm transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Return to Title Screen</span>
          </button>
        </div>

        {/* Quick controls review */}
        <div className="w-full pt-3.5 border-t border-slate-800 text-[11px] text-slate-400 font-mono">
          Touch Joystick or WASD · Boost · Camera · Garage · Mute
        </div>
      </div>
    </div>
  );
};
