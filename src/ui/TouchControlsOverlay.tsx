import React, { useEffect, useRef } from 'react';
import { PlayableCharacterId } from '../game/core/types';
import { InputAction } from '../game/systems/input/InputTypes';
import { TouchSource } from '../game/systems/input/TouchSource';
import { DodgeButton } from './DodgeButton';
import { SmokeHealButton } from './SmokeHealButton';

interface TouchControlsOverlayProps {
  touchSource: TouchSource;
  visible: boolean;
  selectedCharacter: PlayableCharacterId;
  cigarettes: number;
  isSmoking: boolean;
  smokeHoldProgress: number;
  showLighterButton?: boolean;
  onDodge: () => void;
}

interface ActionPadConfig {
  action: InputAction;
  label: string;
  shortLabel: string;
  strokeHex: string;
  fillClass: string;
  glowStyle: string;
  positionClass: string;
}

const ACTION_PADS: ActionPadConfig[] = [
  {
    action: InputAction.Kick,
    label: 'Kick',
    shortLabel: 'Kick',
    strokeHex: '#00e5ff',
    fillClass:
      'bg-[#060a16]/88 hover:bg-[#0c1428]/94 active:bg-[#00e5ff]/90 active:text-[#05050a]',
    glowStyle: '0 8px 22px rgba(0, 0, 0, 0.72), 0 0 16px rgba(0, 229, 255, 0.2)',
    positionClass: 'right-16 bottom-12',
  },
  {
    action: InputAction.HeavyAttack,
    label: 'Punch',
    shortLabel: 'Punch',
    strokeHex: '#ff245c',
    fillClass:
      'bg-[#190712]/90 hover:bg-[#260b1b]/95 active:bg-[#ff1e56] active:text-white',
    glowStyle: '0 8px 22px rgba(0, 0, 0, 0.72), 0 0 18px rgba(255, 30, 86, 0.3)',
    positionClass: 'right-2 bottom-20',
  },
  {
    action: InputAction.Jump,
    label: 'Jump',
    shortLabel: 'Jump',
    strokeHex: '#cdd7ea',
    fillClass:
      'bg-[#080b17]/88 hover:bg-[#13182d]/94 active:bg-[#232a47]',
    glowStyle: '0 8px 22px rgba(0, 0, 0, 0.72)',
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
  selectedCharacter,
  cigarettes,
  isSmoking,
  smokeHoldProgress,
  showLighterButton = false,
  onDodge,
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
    <div className="pointer-events-none absolute inset-0 z-15 flex items-end justify-between safe-zone-frame">
      {/* Left: HD Machined Neo-Noir Compass Thumbstick */}
      <div
        ref={stickBaseRef}
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        onLostPointerCapture={handleStickUp}
        role="application"
        aria-label="Movement thumbstick"
        className="pointer-events-auto relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#060812]/80 backdrop-blur-md flex items-center justify-center touch-none shadow-[0_12px_30px_rgba(0,0,0,0.78),inset_0_0_24px_rgba(0,229,255,0.08)]"
      >
        {/* Crisp vector machined bezel & cardinal reticle */}
        <svg
          viewBox="0 0 128 128"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <circle
            cx="64"
            cy="64"
            r="62"
            fill="none"
            stroke="#00e5ff"
            strokeOpacity="0.42"
            strokeWidth="1.4"
          />
          <circle
            cx="64"
            cy="64"
            r="55"
            fill="none"
            stroke="#eef2f8"
            strokeOpacity="0.14"
            strokeWidth="0.9"
          />
          {/* Subtle top glass arc highlight */}
          <path
            d="M 24 28 A 54 54 0 0 1 104 28"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.22"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          {/* Cardinal precision chevrons */}
          <polygon points="64,6 68,13 60,13" fill="#00e5ff" fillOpacity="0.6" />
          <polygon points="64,122 68,115 60,115" fill="#00e5ff" fillOpacity="0.6" />
          <polygon points="6,64 13,60 13,68" fill="#00e5ff" fillOpacity="0.6" />
          <polygon points="122,64 115,60 115,68" fill="#00e5ff" fillOpacity="0.6" />
          {/* Fine diagonal ticks */}
          <line x1="25" y1="25" x2="29" y2="29" stroke="#eef2f8" strokeOpacity="0.2" strokeWidth="1" />
          <line x1="103" y1="25" x2="99" y2="29" stroke="#eef2f8" strokeOpacity="0.2" strokeWidth="1" />
          <line x1="25" y1="103" x2="29" y2="99" stroke="#eef2f8" strokeOpacity="0.2" strokeWidth="1" />
          <line x1="103" y1="103" x2="99" y2="99" stroke="#eef2f8" strokeOpacity="0.2" strokeWidth="1" />
        </svg>

        {/* Machined beveled thumbstick cap */}
        <div
          ref={stickKnobRef}
          className="pointer-events-none relative w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-b from-[#1a2038] to-[#0a0d1a] flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.86),0_0_16px_rgba(255,46,168,0.28)] will-change-transform"
        >
          <svg
            viewBox="0 0 56 56"
            className="w-full h-full"
            aria-hidden="true"
          >
            <circle
              cx="28"
              cy="28"
              r="26.5"
              fill="none"
              stroke="#ff2ea8"
              strokeOpacity="0.78"
              strokeWidth="1.6"
            />
            <circle
              cx="28"
              cy="28"
              r="20"
              fill="none"
              stroke="#eef2f8"
              strokeOpacity="0.16"
              strokeWidth="1"
            />
            <path
              d="M 13 17 A 21 21 0 0 1 43 17"
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.26"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            <polygon
              points="28,23.5 32.5,28 28,32.5 23.5,28"
              fill="#ff4fa3"
              fillOpacity="0.65"
            />
          </svg>
        </div>
      </div>

      {/* Right: Multi-touch HD Neo-Noir Action Medallions (Kick, Punch, Jump + Smoke/Lighter) */}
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
            style={{ boxShadow: pad.glowStyle }}
            className={`pointer-events-auto absolute ${pad.positionClass} w-14 h-14 sm:w-15 sm:h-15 rounded-full backdrop-blur-md font-display text-[11px] sm:text-xs font-semibold uppercase tracking-[0.14em] text-[#eef2f8] flex items-center justify-center touch-none select-none transition-transform duration-75 active:scale-95 cursor-pointer ${pad.fillClass}`}
          >
            {/* HD machined circular bezel SVG */}
            <svg
              viewBox="0 0 60 60"
              className="pointer-events-none absolute inset-0 w-full h-full"
              aria-hidden="true"
            >
              <circle
                cx="30"
                cy="30"
                r="28.5"
                fill="none"
                stroke={pad.strokeHex}
                strokeOpacity="0.72"
                strokeWidth="1.6"
              />
              <circle
                cx="30"
                cy="30"
                r="24"
                fill="none"
                stroke="#eef2f8"
                strokeOpacity="0.16"
                strokeWidth="0.9"
              />
              <path
                d="M 14 17 A 23 23 0 0 1 46 17"
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.28"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
              <line x1="30" y1="2.5" x2="30" y2="6.2" stroke={pad.strokeHex} strokeOpacity="0.85" strokeWidth="1.3" />
              <line x1="30" y1="53.8" x2="30" y2="57.5" stroke={pad.strokeHex} strokeOpacity="0.85" strokeWidth="1.3" />
            </svg>
            <span className="relative z-10 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
              {pad.shortLabel}
            </span>
          </button>
        ))}

        {selectedCharacter === 'evelyn' && (
          <div className="pointer-events-none absolute right-[7.5rem] bottom-[4.75rem]">
            <DodgeButton onTrigger={onDodge} />
          </div>
        )}

        <div className="pointer-events-none absolute right-[7.5rem] bottom-2">
          <SmokeHealButton
            cigarettes={cigarettes}
            isSmoking={isSmoking}
            holdProgress={smokeHoldProgress}
            lighterMode={showLighterButton}
            onPressChange={(pressed) => touchSource.setActionState(InputAction.Heal, pressed)}
          />
        </div>
      </div>
    </div>
  );
}
