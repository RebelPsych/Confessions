import React, { useEffect, useRef } from 'react';
import { InputAction } from '../game/systems/input/InputTypes';
import { TouchSource } from '../game/systems/input/TouchSource';
import { SmokeHealButton } from './SmokeHealButton';

interface TouchControlsOverlayProps {
  touchSource: TouchSource;
  visible: boolean;
  cigarettes: number;
  isSmoking: boolean;
  smokeHoldProgress: number;
}

interface ActionPadConfig {
  action: InputAction;
  label: string;
  shortLabel: string;
  accentClass: string;
  positionClass: string;
}

const ACTION_PADS: ActionPadConfig[] = [
  {
    action: InputAction.Kick,
    label: 'Kick',
    shortLabel: 'Kick',
    accentClass: 'border-[#f2ece4]/30 bg-[#1a171f]/82 active:bg-[#c83a32]/85',
    positionClass: 'right-16 bottom-12',
  },
  {
    action: InputAction.HeavyAttack,
    label: 'Heavy Punch',
    shortLabel: 'Heavy',
    accentClass: 'border-[#c83a32]/55 bg-[#261619]/85 active:bg-[#c83a32]',
    positionClass: 'right-2 bottom-20',
  },
  {
    action: InputAction.Jump,
    label: 'Jump',
    shortLabel: 'Jump',
    accentClass: 'border-[#f2ece4]/25 bg-[#1a171f]/82 active:bg-[#383142]',
    positionClass: 'right-2 bottom-2',
  },
];

/**
 * Mobile-first multi-touch overlay writing directly to TouchSource via Pointer Events
 * so thumbstick dragging and rapid attack presses produce zero React re-renders.
 */
export function TouchControlsOverlay({
  touchSource,
  visible,
  cigarettes,
  isSmoking,
  smokeHoldProgress,
}: TouchControlsOverlayProps) {
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickKnobRef = useRef<HTMLDivElement | null>(null);
  const activeStickPointerId = useRef<number | null>(null);
  const activeButtonPointers = useRef<Map<number, InputAction>>(new Map());

  useEffect(() => {
    if (!visible) {
      activeStickPointerId.current = null;
      activeButtonPointers.current.clear();
      touchSource.clear();
      if (stickKnobRef.current) {
        stickKnobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
      }
    }
    return () => {
      touchSource.clear();
    };
  }, [visible, touchSource]);

  if (!visible) return null;

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const base = stickBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const centerX = rect.left + rect.width * 0.5;
    const centerY = rect.top + rect.height * 0.5;
    const maxRadius = rect.width * 0.38;

    let dx = clientX - centerX;
    let dy = clientY - centerY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius && dist > 0) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    const normX = maxRadius > 0 ? dx / maxRadius : 0;
    const normZ = maxRadius > 0 ? dy / maxRadius : 0;
    touchSource.setMoveAxis(normX, normZ);

    if (stickKnobRef.current) {
      stickKnobRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0px)`;
    }
  };

  const resetStick = () => {
    activeStickPointerId.current = null;
    touchSource.setMoveAxis(0, 0);
    if (stickKnobRef.current) {
      stickKnobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (activeStickPointerId.current !== null) return;
    activeStickPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStickFromPointer(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeStickPointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateStickFromPointer(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeStickPointerId.current !== e.pointerId) return;
    e.preventDefault();
    resetStick();
  };

  const handleActionDown =
    (action: InputAction) => (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      activeButtonPointers.current.set(e.pointerId, action);
      touchSource.setActionState(action, true);
    };

  const handleActionUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const action = activeButtonPointers.current.get(e.pointerId);
    if (action) {
      activeButtonPointers.current.delete(e.pointerId);
      const stillHeld = Array.from(activeButtonPointers.current.values()).includes(action);
      if (!stillHeld) {
        touchSource.setActionState(action, false);
      }
    }
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-15 flex items-end justify-between p-4 sm:p-6">
      {/* Left: 2.5D Virtual Analog Thumbstick */}
      <div
        ref={stickBaseRef}
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        onLostPointerCapture={handleStickUp}
        role="application"
        aria-label="Movement thumbstick"
        className="pointer-events-auto relative w-28 h-28 sm:w-32 sm:h-32 rounded-full border border-[#f2ece4]/22 bg-[#121016]/72 flex items-center justify-center touch-none"
      >
        <span className="pointer-events-none absolute top-2.5 w-1.5 h-1.5 rounded-full bg-[#f2ece4]/25" />
        <span className="pointer-events-none absolute bottom-2.5 w-1.5 h-1.5 rounded-full bg-[#f2ece4]/25" />
        <span className="pointer-events-none absolute left-2.5 w-1.5 h-1.5 rounded-full bg-[#f2ece4]/25" />
        <span className="pointer-events-none absolute right-2.5 w-1.5 h-1.5 rounded-full bg-[#f2ece4]/25" />

        <div
          ref={stickKnobRef}
          className="pointer-events-none w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#241f2a] border border-[#c9a25b]/55 shadow-md will-change-transform"
        />
      </div>

      {/* Right: Multi-touch Arcade Action Pad (Kick, Heavy, Jump + Cigarette Heal Button) */}
      <div className="pointer-events-none relative w-48 h-36 sm:w-52 sm:h-40">
        {ACTION_PADS.map((pad) => (
          <button
            key={pad.action}
            type="button"
            aria-label={pad.label}
            onPointerDown={handleActionDown(pad.action)}
            onPointerUp={handleActionUp}
            onPointerCancel={handleActionUp}
            onLostPointerCapture={handleActionUp}
            className={`pointer-events-auto absolute ${pad.positionClass} w-14 h-14 sm:w-15 sm:h-15 rounded-full border text-xs font-semibold tracking-wide text-[#f2ece4] flex items-center justify-center touch-none select-none transition-transform duration-75 active:scale-95 cursor-pointer ${pad.accentClass}`}
          >
            {pad.shortLabel}
          </button>
        ))}

        <div className="pointer-events-none absolute right-[7.5rem] bottom-2">
          <SmokeHealButton
            cigarettes={cigarettes}
            isSmoking={isSmoking}
            holdProgress={smokeHoldProgress}
            onPressChange={(pressed) => touchSource.setActionState(InputAction.Heal, pressed)}
          />
        </div>
      </div>
    </div>
  );
}
