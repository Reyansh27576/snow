import React, { useRef, useState } from 'react';
import { Flame } from 'lucide-react';

interface TouchControlsProps {
  onJoystickChange: (x: number, y: number, active: boolean) => void;
  onBoostChange: (held: boolean) => void;
  boostFuel: number;
  hasBoostUpgrade: boolean;
  isBoosting: boolean;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  onJoystickChange,
  onBoostChange,
  boostFuel,
  hasBoostUpgrade,
  isBoosting,
}) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const maxRadius = 42;

  const updateStick = (clientX: number, clientY: number) => {
    if (!baseRef.current) return;
    const rect = baseRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0 ? Math.sin(angle) * clamped : 0;

    setKnobPos({ x: kx, y: ky });
    onJoystickChange(kx / maxRadius, ky / maxRadius, true);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    e.preventDefault();
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActive(true);
    updateStick(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateStick(e.clientX, e.clientY);
  };

  const releaseStick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    pointerIdRef.current = null;
    setActive(false);
    setKnobPos({ x: 0, y: 0 });
    onJoystickChange(0, 0, false);
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 pointer-events-none z-20 flex items-end justify-between px-4 sm:px-8"
      style={{
        paddingBottom: 'max(5.2rem, calc(env(safe-area-inset-bottom) + 4.8rem))',
      }}
    >
      {/* Left: Smooth Virtual Joystick (Camera-Relative Steering) */}
      <div
        ref={baseRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={releaseStick}
        onPointerCancel={releaseStick}
        className={`pointer-events-auto relative w-28 h-28 sm:w-32 sm:h-32 rounded-full border-2 flex items-center justify-center touch-none select-none transition-colors ${
          active
            ? 'bg-slate-900/70 border-cyan-400/80 shadow-lg shadow-cyan-500/20'
            : 'bg-slate-900/45 border-slate-500/50'
        }`}
        aria-label="Virtual Steering Joystick"
      >
        {/* Crosshair ticks */}
        <div className="absolute inset-3 rounded-full border border-slate-400/20 pointer-events-none" />
        <div className="w-1.5 h-1.5 rounded-full bg-slate-300/40 pointer-events-none" />

        {/* Thumb knob */}
        <div
          className={`absolute w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 pointer-events-none shadow-xl transition-colors ${
            active
              ? 'bg-cyan-400/90 border-white'
              : 'bg-slate-200/75 border-slate-400/70'
          }`}
          style={{
            transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
          }}
        />
      </div>

      {/* Right: Overdrive Boost Thumb Button */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          onBoostChange(true);
        }}
        onPointerUp={(e) => {
          e.preventDefault();
          onBoostChange(false);
        }}
        onPointerCancel={() => onBoostChange(false)}
        onPointerLeave={() => onBoostChange(false)}
        disabled={!hasBoostUpgrade}
        className={`pointer-events-auto relative w-20 h-20 sm:w-24 sm:h-24 rounded-full border-2 flex flex-col items-center justify-center gap-0.5 touch-none select-none shadow-xl transition-transform active:scale-95 ${
          !hasBoostUpgrade
            ? 'bg-slate-900/45 border-slate-700/60 text-slate-500'
            : isBoosting
            ? 'bg-gradient-to-br from-amber-400 to-orange-500 border-white text-slate-950 scale-95'
            : 'bg-amber-500/80 border-amber-300/90 text-slate-950'
        }`}
        aria-label="Boost"
      >
        <Flame className="w-6 h-6 sm:w-7 sm:h-7" />
        <span className="text-[10px] font-black uppercase tracking-wider leading-none">
          {hasBoostUpgrade ? 'BOOST' : 'LOCKED'}
        </span>
        {hasBoostUpgrade && (
          <span className="text-[9px] font-mono font-bold tabular-nums opacity-85">
            {Math.round(boostFuel)}%
          </span>
        )}
      </button>
    </div>
  );
};
