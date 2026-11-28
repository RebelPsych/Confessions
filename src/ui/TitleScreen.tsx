import { Volume2, VolumeX } from 'lucide-react';

interface TitleScreenProps {
  muted: boolean;
  onStart: () => void;
  onOpenControls: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onUnlockAudio: () => void;
}

export function TitleScreen({
  muted,
  onStart,
  onOpenControls,
  onOpenSettings,
  onToggleMute,
  onUnlockAudio,
}: TitleScreenProps) {
  return (
    <div
      onPointerDown={() => {
        onUnlockAudio();
        onStart();
      }}
      className="absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-t from-[#07060b]/78 via-transparent to-transparent cursor-pointer"
    >
      {/* Top negative space left completely clear for the flickering neon pink "Confessions" sign & rain */}
      <div className="h-12 shrink-0" aria-hidden="true" />

      {/* Center focal prompt: stark white word "Start" slowly pulsing until any button/tap */}
      <div className="pointer-events-none flex flex-1 items-center justify-center px-6">
        <div className="animate-title-reveal">
          <span
            aria-label="Press any button to start"
            className="animate-press-start inline-block text-white text-3xl sm:text-4xl md:text-5xl font-semibold tracking-[0.28em] uppercase drop-shadow-[0_3px_18px_rgba(0,0,0,0.96)] select-none whitespace-nowrap"
          >
            Start
          </span>
        </div>
      </div>

      {/* Quiet unboxed footer links — stopPropagation so clicking them opens the modal without starting */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="flex items-center justify-between gap-4 px-5 sm:px-8 pb-3 sm:pb-5 cursor-default"
      >
        <nav aria-label="Main menu options" className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              onUnlockAudio();
              onOpenControls();
            }}
            className="min-h-[44px] px-3 text-xs sm:text-sm font-medium tracking-wide text-[#d4ccc3]/85 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
          >
            Controls
          </button>
          <span aria-hidden="true" className="text-[#f2ece4]/25 select-none">
            ·
          </span>
          <button
            type="button"
            onClick={() => {
              onUnlockAudio();
              onOpenSettings();
            }}
            className="min-h-[44px] px-3 text-xs sm:text-sm font-medium tracking-wide text-[#d4ccc3]/85 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
          >
            Settings
          </button>
        </nav>

        <button
          type="button"
          onClick={() => {
            onUnlockAudio();
            onToggleMute();
          }}
          aria-label={muted ? 'Unmute rain and audio' : 'Mute rain and audio'}
          className="min-h-[44px] px-2.5 flex items-center gap-2 text-xs sm:text-sm font-medium text-[#d4ccc3]/85 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
        >
          {muted ? (
            <VolumeX className="w-4 h-4 text-[#a39b93]" />
          ) : (
            <Volume2 className="w-4 h-4 text-white" />
          )}
          <span className="hidden sm:inline">{muted ? 'Muted' : 'Rain Audio'}</span>
        </button>
      </div>
    </div>
  );
}
