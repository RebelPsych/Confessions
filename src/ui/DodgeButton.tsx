import React from 'react';

interface DodgeButtonProps {
  onTrigger: () => void;
  className?: string;
}

/**
 * Evelyn's dedicated HD Neo-Noir circular medallion for her tactical backwards roll dodge.
 * Styled to match the machined obsidian-and-cyan arcade controls across desktop and touch.
 */
export function DodgeButton({ onTrigger, className = '' }: DodgeButtonProps) {
  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    onTrigger();
  };

  return (
    <button
      type="button"
      aria-label="Evelyn Backwards Dodge Roll"
      title="Backwards Dodge Roll (Shift / L / Q)"
      onPointerDown={handlePointerDown}
      onClick={(e) => {
        // Support keyboard activation (Enter/Space on focused button) without double-firing on pointer click
        if (e.detail === 0) {
          onTrigger();
        }
      }}
      style={{
        boxShadow: '0 8px 22px rgba(0, 0, 0, 0.75), 0 0 18px rgba(0, 229, 255, 0.24)',
      }}
      className={`pointer-events-auto relative w-14 h-14 sm:w-15 sm:h-15 rounded-full bg-[#060c1a]/90 hover:bg-[#0c1830]/95 active:bg-[#00e5ff]/85 active:text-[#05050a] backdrop-blur-md flex flex-col items-center justify-center gap-0.5 text-[#eef2f8] touch-none select-none transition-transform duration-75 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00e5ff] ${className}`}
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
          stroke="#00e5ff"
          strokeOpacity="0.78"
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
        <line x1="30" y1="2.5" x2="30" y2="6.2" stroke="#00e5ff" strokeOpacity="0.85" strokeWidth="1.3" />
        <line x1="30" y1="53.8" x2="30" y2="57.5" stroke="#00e5ff" strokeOpacity="0.85" strokeWidth="1.3" />
      </svg>

      {/* Stylized backwards-roll kinetic arc emblem */}
      <svg
        viewBox="0 0 28 18"
        className="pointer-events-none relative z-10 w-6 h-4"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M20.5 4.2C16.8 1.8 11.4 2.2 8.4 5.4C5.7 8.3 6.2 12.6 9.5 14.6C12.3 16.3 16.2 15.8 18.6 13.7"
          stroke="#00e5ff"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <polyline
          points="12.2,6.4 7.7,5.8 8.7,1.4"
          stroke="#eef2f8"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          x1="21.5"
          y1="8.8"
          x2="26"
          y2="8.8"
          stroke="#ff4fa3"
          strokeOpacity="0.85"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <line
          x1="20.2"
          y1="12.2"
          x2="24"
          y2="12.2"
          stroke="#00e5ff"
          strokeOpacity="0.65"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>

      <span className="relative z-10 font-display text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.14em] leading-none drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
        Dodge
      </span>
    </button>
  );
}
