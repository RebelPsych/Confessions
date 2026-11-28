interface TitleScreenProps {
  onStart: () => void;
  onOpenSettings: () => void;
  onOpenControls: () => void;
}

export function TitleScreen({
  onStart,
  onOpenSettings,
  onOpenControls,
}: TitleScreenProps) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 md:p-12 bg-gradient-to-t from-[#0d0c0f]/90 via-[#0d0c0f]/35 to-[#0d0c0f]/70">
      {/* Top calm negative space with minimal crest mark */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 text-xs tracking-wide text-[#a39b93]">
          <span>2.5D Illustrated Beat-&apos;em-Up</span>
          <span aria-hidden="true">·</span>
          <span>16:9 Stage</span>
        </div>
      </div>

      {/* Focal centerpiece: Bespoke SVG emblem + Confessions wordmark + primary Start CTA */}
      <div className="flex flex-col items-start max-w-xl my-auto">
        <svg
          viewBox="0 0 420 96"
          className="w-[min(360px,62vw)] sm:w-[400px] h-auto mb-3 overflow-visible"
          role="img"
          aria-label="Confessions"
        >
          {/* Minimal architectural lattice / confessional crest motif */}
          <g stroke="#c9a25b" strokeWidth="1.2" opacity="0.72" fill="none">
            <line x1="2" y1="14" x2="54" y2="14" />
            <path d="M 66 8 L 72 14 L 66 20 L 60 14 Z" stroke="#c83a32" fill="#c83a32" />
            <line x1="84" y1="14" x2="184" y2="14" />
          </g>
          <text
            x="0"
            y="72"
            fill="#f2ece4"
            fontFamily="Fraunces, Georgia, serif"
            fontWeight="700"
            fontSize="58"
            letterSpacing="2.5"
          >
            CONFESSIONS
          </text>
          <line x1="2" y1="88" x2="394" y2="88" stroke="#f2ece4" strokeOpacity="0.16" strokeWidth="1" />
        </svg>

        <p className="text-sm sm:text-base text-[#b8afa6] max-w-md leading-relaxed mb-7">
          Modular 2.5D combat and rendering environment ready for illustrated characters,
          side-scrolling encounters, and mobile touchscreen play.
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onStart}
            className="min-h-[46px] px-8 py-2.5 bg-[#c83a32] hover:bg-[#dc483f] active:scale-[0.98] text-[#f2ece4] text-sm font-semibold tracking-wide rounded-md transition-[background-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a25b] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Start
          </button>

          <button
            type="button"
            onClick={onOpenControls}
            className="min-h-[46px] px-5 py-2.5 bg-[#1b1820]/90 hover:bg-[#25212c] border border-[#f2ece4]/14 text-[#f2ece4] text-sm font-medium rounded-md transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a25b] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Controls
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[46px] px-5 py-2.5 bg-[#1b1820]/90 hover:bg-[#25212c] border border-[#f2ece4]/14 text-[#f2ece4] text-sm font-medium rounded-md transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a25b] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Settings
          </button>
        </div>
      </div>

      {/* Single flat control-hint line */}
      <div className="flex items-center justify-between text-xs text-[#a39b93] tracking-wide">
        <span className="truncate">
          WASD / Arrows Move · J / Z Light · K / X Heavy · L Special · Space Jump · Esc Pause
        </span>
      </div>
    </div>
  );
}
