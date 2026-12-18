import React, { useRef } from 'react';

interface SmokeHealButtonProps {
  cigarettes: number;
  isSmoking: boolean;
  holdProgress: number;
  lighterMode?: boolean;
  onPressChange: (pressed: boolean) => void;
  className?: string;
}

/**
 * Dedicated Heal / Smoke button rendered as a cigarette icon inside a Neo-Noir obsidian circle.
 * When Richard approaches Evelyn on the subway platform after she asks for a light, swaps
 * seamlessly into a glowing Bic lighter button.
 * Supports quick tap (short puff) and press-and-hold (slow vitality trickle)
 * via pointer capture without triggering page selection or scroll.
 */
export function SmokeHealButton({
  cigarettes,
  isSmoking,
  holdProgress,
  lighterMode = false,
  onPressChange,
  className = '',
}: SmokeHealButtonProps) {
  const activePointerId = useRef<number | null>(null);
  const empty = !lighterMode && cigarettes <= 0;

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
      aria-label={
        lighterMode
          ? "Light Evelyn's cigarette with Bic lighter"
          : `Smoke to heal, ${cigarettes} left. Tap for quick puff or hold to recover.`
      }
      title={
        lighterMode
          ? "Light Evelyn's cigarette (H / E)"
          : 'Tap for quick puff · Hold to heal (H / E)'
      }
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={handleUp}
      className={`pointer-events-auto relative w-14 h-14 sm:w-15 sm:h-15 rounded-full backdrop-blur-md flex items-center justify-center touch-none select-none transition-[transform,background-color,box-shadow] duration-120 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00e5ff] ${
        lighterMode
          ? 'bg-[#21100a]/92 hover:bg-[#2c150c]/95 shadow-[0_0_24px_rgba(255,148,42,0.58),0_8px_22px_rgba(0,0,0,0.75)]'
          : isSmoking
            ? 'bg-[#210c14]/92 shadow-[0_0_22px_rgba(255,46,86,0.52),0_8px_22px_rgba(0,0,0,0.75)]'
            : empty
              ? 'bg-[#070812]/70 opacity-45'
              : 'bg-[#070914]/90 hover:bg-[#131122]/94 shadow-[0_8px_22px_rgba(0,0,0,0.72)]'
      } ${className}`}
    >
      {/* HD machined circular bezel + neon ember hold-progress ring */}
      <svg
        viewBox="0 0 56 56"
        className="pointer-events-none absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        <circle
          cx="28"
          cy="28"
          r="26.8"
          fill="none"
          stroke={lighterMode ? '#ff9d2e' : isSmoking ? '#ff4e2a' : empty ? '#7c87a0' : '#f5b841'}
          strokeOpacity={empty ? '0.28' : '0.74'}
          strokeWidth="1.5"
        />
        <circle
          cx="28"
          cy="28"
          r="22.5"
          fill="none"
          stroke="#eef2f8"
          strokeOpacity="0.14"
          strokeWidth="0.9"
        />
        <path
          d="M 13 15.5 A 21 21 0 0 1 43 15.5"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.26"
          strokeWidth="1.15"
          strokeLinecap="round"
        />
        {!lighterMode && holdProgress > 0.01 && (
          <circle
            cx="28"
            cy="28"
            r={radius}
            transform="rotate(-90 28 28)"
            fill="none"
            stroke="#ff5e3a"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        )}
      </svg>

      {lighterMode ? (
        /* Classic Bic Disposable Lighter icon with warm dancing flame */
        <svg
          viewBox="0 0 40 40"
          className="pointer-events-none w-9 h-9"
          fill="none"
          aria-hidden="true"
        >
          {/* Warm outer flame halo */}
          <circle cx="17.8" cy="10.2" r="6.4" fill="#ff9d2e" fillOpacity="0.28" />
          {/* Outer orange-gold teardrop flame */}
          <path
            d="M17.8 4.4C19.6 7.4 21.1 9.5 21.1 11.4C21.1 13.3 19.6 14.6 17.8 14.6C16 14.6 14.5 13.3 14.5 11.4C14.5 9.5 16 7.4 17.8 4.4Z"
            fill="#ff8a1f"
          />
          {/* Bright incandescent inner flame core */}
          <path
            d="M17.8 7.5C18.9 9.3 19.6 10.5 19.6 11.6C19.6 12.7 18.8 13.5 17.8 13.5C16.8 13.5 16 12.7 16 11.6C16 10.5 16.7 9.3 17.8 7.5Z"
            fill="#fff1a8"
          />
          {/* Blue gas base */}
          <ellipse cx="17.8" cy="13.5" rx="1.2" ry="0.9" fill="#38bdf8" />

          {/* Metallic silver Bic wind guard / hood (left side) */}
          <path
            d="M14.2 14.4H21.2V19.6H14.2V14.4Z"
            fill="#d4dce8"
            stroke="#090a12"
            strokeWidth="1"
          />
          <rect x="15.3" y="15.4" width="1.6" height="2.8" rx="0.6" fill="#6b778d" />
          <rect x="18.1" y="15.4" width="1.6" height="2.8" rx="0.6" fill="#6b778d" />

          {/* Flint spark wheel (center-right) */}
          <circle cx="22.8" cy="16.4" r="2.1" fill="#9ca8bc" stroke="#090a12" strokeWidth="0.9" />
          <circle cx="22.8" cy="16.4" r="0.8" fill="#3d4658" />

          {/* Red plastic thumb gas lever */}
          <path
            d="M21.4 18.2H26.4C27 18.2 27.4 18.7 27.4 19.3V19.9H21.4V18.2Z"
            fill="#e11d48"
            stroke="#090a12"
            strokeWidth="0.9"
          />

          {/* Classic Bic rounded crimson oval-cylinder plastic body */}
          <rect
            x="13.8"
            y="19.6"
            width="12.8"
            height="15.6"
            rx="2.6"
            fill="#dc2626"
            stroke="#090a12"
            strokeWidth="1.1"
          />
          {/* Glossy vertical plastic specular highlight on Bic casing */}
          <rect x="15.6" y="21.4" width="2.2" height="12" rx="1.1" fill="#ff7a7a" fillOpacity="0.45" />
          {/* Subtle shadow contour on right edge of casing */}
          <rect x="23.4" y="20.4" width="2.2" height="13.8" rx="1" fill="#7f1d1d" fillOpacity="0.52" />
        </svg>
      ) : (
        /* Cigarette icon centered inside the circle */
        <svg
          viewBox="0 0 40 40"
          className="pointer-events-none w-8 h-8"
          fill="none"
          aria-hidden="true"
        >
          {/* Subtle rising smoke curl from lit tip */}
          <path
            d="M29.5 18.2C29.2 15.5 31.8 14.8 31.3 12.1C30.9 10.3 29.2 9.8 29.8 8.2"
            stroke={isSmoking ? '#eef2f8' : '#a8b5cf'}
            strokeOpacity={isSmoking ? '0.94' : '0.52'}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M32.4 17.4C33.1 15.2 34.4 14.3 33.7 12.4"
            stroke={isSmoking ? '#00e5ff' : '#a8b5cf'}
            strokeOpacity={isSmoking ? '0.78' : '0.32'}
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
            fill="#d99142"
            stroke="#05050a"
            strokeWidth="0.9"
          />
          {/* Paper shaft (middle) */}
          <rect
            x="14.5"
            y="21.5"
            width="14.5"
            height="5"
            fill="#eef2f8"
            stroke="#05050a"
            strokeWidth="0.9"
          />
          {/* Ash band */}
          <rect x="28.6" y="21.5" width="2.2" height="5" fill="#7c859e" />
          {/* Lit cherry neon ember tip */}
          <rect
            x="30.6"
            y="21.6"
            width="2.6"
            height="4.8"
            rx="1"
            fill={isSmoking ? '#ff4e2a' : '#ff1e56'}
          />
          {isSmoking && <circle cx="31.9" cy="24" r="3.8" fill="#ff4e2a" fillOpacity="0.4" />}
        </svg>
      )}

      {/* Compact pack counter tucked cleanly on the rim (hidden in Bic lighter mode) */}
      {!lighterMode && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-0.5 -right-0.5 min-w-[19px] h-[19px] px-1 rounded-sm bg-[#070812] border border-[#00e5ff]/40 font-mono text-[10px] font-semibold tabular-nums leading-[17px] text-center text-[#eef2f8]"
        >
          {cigarettes}
        </span>
      )}
    </button>
  );
}
