import { useEffect, useState } from 'react';
import { BarberEventSystem } from '../game/systems/events/BarberEventSystem';

interface BarberBossSplashProps {
  visible: boolean;
  onDismiss: () => void;
}

/**
 * Extended Neo-Noir Dark & Neon graphic-novel Mini-Boss intro splash page
 * for The Barber ("THE CUTTHROAT STYLIST").
 * Holds dramatically for 5.6 seconds (with a 1.1s skip-guard so players never
 * accidentally skip it mid-combo).
 */
export function BarberBossSplash({ visible, onDismiss }: BarberBossSplashProps) {
  const [canSkip, setCanSkip] = useState(false);

  useEffect(() => {
    if (!visible) {
      setCanSkip(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setCanSkip(true);
    }, BarberEventSystem.SPLASH_MIN_HOLD_SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyJ' || e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (canSkip) {
          onDismiss();
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [visible, canSkip, onDismiss]);

  if (!visible) return null;

  return (
    <div
      onClick={() => {
        if (canSkip) onDismiss();
      }}
      className={`absolute inset-0 z-40 overflow-hidden bg-[#05060d] select-none animate-neo-splash ${
        canSkip ? 'cursor-pointer' : 'cursor-default'
      }`}
      role="dialog"
      aria-label="Mini Boss Barber Intro Splash"
    >
      {/* Neo-Noir Deep Midnight Diagonal Split Backdrop */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(163deg, #3a071a 0%, #190512 12.5%, #05060d 12.8%, #090b18 85%, #071b2e 85.4%, #0b2c44 100%)',
        }}
      />

      {/* Crimson & Electric Cyan Neon Rim Beams along Diagonal Borders */}
      <div
        className="pointer-events-none absolute -left-[10%] top-[10.8%] w-[120%] h-[2px] -rotate-[17deg]"
        style={{
          background: 'linear-gradient(90deg, rgba(255,30,86,0) 0%, #ff1e56 32%, #ff7aa8 55%, rgba(255,30,86,0) 100%)',
          boxShadow: '0 0 18px #ff1e56, 0 0 36px rgba(255, 30, 86, 0.7)',
        }}
      />
      <div
        className="pointer-events-none absolute -left-[10%] bottom-[12.2%] w-[120%] h-[2px] -rotate-[17deg]"
        style={{
          background: 'linear-gradient(90deg, rgba(0,229,255,0) 0%, #00e5ff 45%, #a5f3fc 70%, rgba(0,229,255,0) 100%)',
          boxShadow: '0 0 18px #00e5ff, 0 0 36px rgba(0, 229, 255, 0.7)',
        }}
      />

      {/* Subtle Noir Halftone Dot Matrix */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage: 'radial-gradient(rgba(165, 243, 252, 0.55) 1px, transparent 1px)',
          backgroundSize: '9px 9px',
        }}
      />

      {/* Radial Neon Atmospheric Spill Behind Title & Portrait */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 26% 52%, rgba(255, 24, 92, 0.22) 0%, transparent 48%), radial-gradient(circle at 78% 48%, rgba(0, 229, 255, 0.16) 0%, transparent 46%)',
        }}
      />

      {/* Kinetic Neon Razor-Slash Entry Flash */}
      <div
        className="pointer-events-none absolute inset-y-[-20%] left-0 w-40 z-30 animate-neo-razor"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(255, 30, 86, 0.55) 45%, rgba(255, 255, 255, 0.92) 52%, rgba(0, 229, 255, 0.5) 60%, transparent 100%)',
        }}
      />

      {/* Right-Side Hero Portrait of The Barber graded into Neo-Noir Dark & Neon */}
      <div className="absolute inset-y-0 right-0 w-[58%] overflow-hidden animate-neo-portrait">
        <img
          src="/src/assets/images/barber_boss_splash_1797094194689.jpg"
          alt="The Barber Mini Boss"
          referrerPolicy="no-referrer"
          className="h-full w-[196%] max-w-none object-cover object-right translate-x-[-48%] contrast-[1.14] saturate-[1.08] brightness-[0.88]"
        />
        {/* Dual Neo-Noir Crimson / Cyan Edge Rim Wash */}
        <div
          className="absolute inset-0 mix-blend-screen opacity-40"
          style={{
            background:
              'linear-gradient(125deg, rgba(255, 24, 92, 0.35) 0%, transparent 42%, rgba(0, 229, 255, 0.42) 100%)',
          }}
        />
        {/* Seamless Obsidian Vignette Feather into Left Typography Field */}
        <div
          className="absolute inset-y-0 left-0 w-44"
          style={{
            background:
              'linear-gradient(90deg, #05060d 0%, rgba(5, 6, 13, 0.82) 44%, rgba(5, 6, 13, 0) 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-24"
          style={{
            background: 'linear-gradient(0deg, rgba(5, 6, 13, 0.88) 0%, transparent 100%)',
          }}
        />
      </div>

      {/* Left-Side Neo-Noir Graphic-Novel Typography */}
      <div className="relative z-10 flex flex-col justify-between h-full safe-zone-frame max-w-[62%]">
        <div className="flex items-center gap-2.5 text-xs font-medium tracking-[0.2em] text-[#94a3b8]">
          <span className="text-[#00e5ff]">Streets Section</span>
          <span aria-hidden="true" className="text-white/30">
            ·
          </span>
          <span className="text-[#ff5c8a]">Mini Boss Encounter</span>
        </div>

        <div className="my-auto animate-neo-slam">
          <div
            className="font-display text-xs sm:text-sm font-semibold tracking-[0.34em] uppercase text-[#00e5ff] mb-1.5"
            style={{ textShadow: '0 0 14px rgba(0, 229, 255, 0.72)' }}
          >
            Joe&apos;s Barber Shop · Mini Boss
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 leading-none animate-neo-hum">
            <span
              className="font-display font-bold text-6xl sm:text-8xl md:text-[98px] tracking-tight text-[#f8fafc] uppercase"
              style={{
                textShadow:
                  '-3px -3px 0 #04050a, 3px -3px 0 #04050a, -3px 3px 0 #04050a, 3px 3px 0 #04050a, 0 8px 0 #8b0d32, 0 0 28px rgba(255, 30, 86, 0.62)',
              }}
            >
              BAR
            </span>

            {/* Spinning Neon-Lit Chrome Barber Pole forming the iconic middle B */}
            <svg
              viewBox="0 0 46 112"
              className="w-10 h-24 sm:w-14 sm:h-32 md:w-16 md:h-36 shrink-0 -mx-0.5"
              style={{
                filter:
                  'drop-shadow(0 0 10px rgba(0, 229, 255, 0.58)) drop-shadow(0 6px 0 rgba(4, 5, 10, 0.96))',
              }}
              aria-hidden="true"
            >
              <defs>
                <clipPath id="barberPoleGlassNeo">
                  <rect x="9" y="20" width="28" height="72" rx="4" />
                </clipPath>
                <linearGradient id="chromeCapNeo" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#475569" />
                  <stop offset="38%" stopColor="#f8fafc" />
                  <stop offset="72%" stopColor="#334155" />
                  <stop offset="100%" stopColor="#94a3b8" />
                </linearGradient>
              </defs>
              <circle cx="23" cy="12" r="10" fill="url(#chromeCapNeo)" stroke="#05060d" strokeWidth="3" />
              <rect x="6" y="16" width="34" height="8" rx="3" fill="url(#chromeCapNeo)" stroke="#05060d" strokeWidth="3" />
              <rect x="9" y="20" width="28" height="72" rx="4" fill="#e2e8f0" stroke="#05060d" strokeWidth="3" />
              <g clipPath="url(#barberPoleGlassNeo)">
                <g className="animate-barber-stripes">
                  <path d="M-4 32 L50 10 L50 22 L-4 44 Z" fill="#ff1e56" />
                  <path d="M-4 52 L50 30 L50 42 L-4 64 Z" fill="#00b4ff" />
                  <path d="M-4 72 L50 50 L50 62 L-4 84 Z" fill="#ff1e56" />
                  <path d="M-4 92 L50 70 L50 82 L-4 104 Z" fill="#00b4ff" />
                  <path d="M-4 112 L50 90 L50 102 L-4 124 Z" fill="#ff1e56" />
                  <path d="M-4 132 L50 110 L50 122 L-4 144 Z" fill="#00b4ff" />
                </g>
                <rect x="12" y="20" width="6" height="72" fill="rgba(255,255,255,0.42)" />
                <rect x="30" y="20" width="5" height="72" fill="rgba(5,6,13,0.28)" />
              </g>
              <rect x="9" y="20" width="28" height="72" rx="4" fill="none" stroke="#05060d" strokeWidth="3" />
              <rect x="6" y="88" width="34" height="8" rx="3" fill="url(#chromeCapNeo)" stroke="#05060d" strokeWidth="3" />
              <circle cx="23" cy="101" r="8" fill="url(#chromeCapNeo)" stroke="#05060d" strokeWidth="3" />
            </svg>

            <span
              className="font-display font-bold text-6xl sm:text-8xl md:text-[98px] tracking-tight text-[#f8fafc] uppercase"
              style={{
                textShadow:
                  '-3px -3px 0 #04050a, 3px -3px 0 #04050a, -3px 3px 0 #04050a, 3px 3px 0 #04050a, 0 8px 0 #8b0d32, 0 0 28px rgba(255, 30, 86, 0.62)',
              }}
            >
              ER
            </span>
          </div>

          <div
            className="mt-2 font-display font-semibold text-lg sm:text-2xl md:text-3xl tracking-[0.22em] uppercase text-[#ffd6e4]"
            style={{
              textShadow:
                '-2px -2px 0 #05060d, 2px -2px 0 #05060d, -2px 2px 0 #05060d, 2px 2px 0 #05060d, 0 0 18px rgba(255, 30, 86, 0.78)',
            }}
          >
            THE CUTTHROAT STYLIST
          </div>

          <p className="mt-3 max-w-md text-xs sm:text-sm text-[#cbd5e1]/85 leading-relaxed">
            Straight-razor lunges, precision shears, and scalding hot-towel blasts. Keep moving when his blade flashes crimson.
          </p>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span
            className={`text-xs font-medium tracking-[0.18em] uppercase transition-opacity duration-300 ${
              canSkip ? 'opacity-100 text-[#a5f3fc]' : 'opacity-40 text-[#64748b]'
            }`}
            style={canSkip ? { textShadow: '0 0 12px rgba(0, 229, 255, 0.65)' } : undefined}
          >
            {canSkip ? 'Tap or press Space to fight' : 'Incoming Mini Boss...'}
          </span>
        </div>
      </div>

      {/* Sleek Neon Countdown Bar along Bottom Edge showing Extended 5.6s Hold */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-1 bg-white/10">
        <div
          className="h-full origin-left"
          style={{
            background: 'linear-gradient(90deg, #ff1e56 0%, #ff4fd8 52%, #00e5ff 100%)',
            boxShadow: '0 0 14px rgba(0, 229, 255, 0.85)',
            animation: `neo-countdown-bar ${BarberEventSystem.SPLASH_DURATION_SECONDS}s linear forwards`,
          }}
        />
      </div>
    </div>
  );
}
