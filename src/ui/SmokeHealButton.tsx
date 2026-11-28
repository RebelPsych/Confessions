import React, { useRef } from 'react';

interface SmokeHealButtonProps {
  cigarettes: number;
  isSmoking: boolean;
  holdProgress: number;
  onPressChange: (pressed: boolean) => void;
  className?: string;
}

/**
 * Dedicated Heal / Smoke button rendered purely as a clean cigarette icon inside a circle.
 * Supports both quick tap (short puff) and press-and-hold (slow vitality trickle)
 * via pointer capture without triggering page selection or scroll.
 */
export function SmokeHealButton({
  cigarettes,
  isSmoking,
  holdProgress,
  onPressChange,
  className = '',
}: SmokeHealButtonProps) {
  const activePointerId = useRef<number | null>(null);
  const empty = cigarettes <= 0;

  const radius = 25;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, holdProgress)));

  const handleDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (activePointerId.current !== null) return;
    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    onPressChange(true);
  };

  const handleUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    activePointerId.current = null;
    onPressChange(false);
  };

  return (
    <button
      type="button"
      aria-label={`Smoke to heal, ${cigarettes} left. Tap for quick puff or hold to recover.`}
      title="Tap for quick puff · Hold to heal (H / E)"
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={handleUp}
      className={`pointer-events-auto relative w-14 h-14 sm:w-15 sm:h-15 rounded-full border flex items-center justify-center touch-none select-none transition-transform duration-100 active:scale-95 cursor-pointer ${
        isSmoking
          ? 'border-[#ff7c43] bg-[#2a1714]/92 shadow-[0_0_16px_rgba(255,104,56,0.38)]'
          : empty
            ? 'border-[#f2ece4]/18 bg-[#141218]/70 opacity-50'
            : 'border-[#c9a25b]/60 bg-[#18141c]/88 hover:border-[#e6c280]/85 hover:bg-[#231d28]/92'
      } ${className}`}
    >
      {/* Circular amber progress ring while holding a drag */}
      <svg
        viewBox="0 0 56 56"
        className="pointer-events-none absolute inset-0 w-full h-full -rotate-90"
        aria-hidden="true"
      >
        {holdProgress > 0.01 && (
          <circle
            cx="28"
            cy="28"
            r={radius}
            fill="none"
            stroke="#ff9642"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        )}
      </svg>

      {/* Cigarette icon centered inside the circle */}
      <svg
        viewBox="0 0 40 40"
        className="pointer-events-none w-8 h-8"
        fill="none"
        aria-hidden="true"
      >
        {/* Subtle rising smoke curl from lit tip */}
        <path
          d="M29.5 18.2C29.2 15.5 31.8 14.8 31.3 12.1C30.9 10.3 29.2 9.8 29.8 8.2"
          stroke={isSmoking ? '#f2ece4' : '#c8c0b8'}
          strokeOpacity={isSmoking ? '0.92' : '0.52'}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M32.4 17.4C33.1 15.2 34.4 14.3 33.7 12.4"
          stroke={isSmoking ? '#f2ece4' : '#c8c0b8'}
          strokeOpacity={isSmoking ? '0.72' : '0.32'}
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        {/* Cork filter (left) */}
        <rect
          x="7"
          y="21.5"
          width="7.5"
          height="5"
          rx="1.2"
          fill="#c98842"
          stroke="#110e14"
          strokeWidth="0.9"
        />
        {/* Paper shaft (middle) */}
        <rect
          x="14.5"
          y="21.5"
          width="14.5"
          height="5"
          fill="#f2ece4"
          stroke="#110e14"
          strokeWidth="0.9"
        />
        {/* Ash band */}
        <rect x="28.6" y="21.5" width="2.2" height="5" fill="#7c7682" />
        {/* Lit cherry ember tip */}
        <rect
          x="30.6"
          y="21.6"
          width="2.6"
          height="4.8"
          rx="1"
          fill={isSmoking ? '#ff7b3b' : '#d94c38'}
        />
        {isSmoking && <circle cx="31.9" cy="24" r="3.4" fill="#ff7c3a" fillOpacity="0.35" />}
      </svg>

      {/* Compact pack counter tucked cleanly on the rim */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#110f15] border border-[#f2ece4]/24 font-mono text-[10px] font-semibold tabular-nums leading-[16px] text-center text-[#f2ece4]"
      >
        {cigarettes}
      </span>
    </button>
  );
}
