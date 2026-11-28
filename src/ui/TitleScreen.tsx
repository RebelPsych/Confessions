import { Volume2, VolumeX } from 'lucide-react';

interface TitleScreenProps {
  muted: boolean;
  onStart: () => void;
  onOpenControls: () => void;
  onOpenCheats: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onUnlockAudio: () => void;
}

export function TitleScreen({
  muted,
  onStart,
  onOpenControls,
  onOpenCheats,
  onOpenSettings,
  onToggleMute,
  onUnlockAudio,
}: TitleScreenProps) {
  return (
    <div
      onPointerDown={onUnlockAudio}
      className="absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-t from-[#07060b]/78 via-transparent to-transparent"
    >
      {/* Top negative space left completely clear for the flickering neon pink "Confessions" sign & rain */}
      <div className="h-12 shrink-0" aria-hidden="true" />

      {/* Center focal prompt: stark white pulsing "Press to Start" */}
      <div className="flex flex-1 items-center justify-center px-6">
        <div className="animate-title-reveal">
          <button
            type="button"
            onClick={() => {
              onUnlockAudio();
              onStart();
            }}
            className="animate-press-start min-h-[52px] px-8 py-3 text-white text-xl sm:text-2xl md:text-3xl font-semibold tracking-[0.22em] uppercase drop-shadow-[0_2px_16px_rgba(0,0,0,0.95)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white cursor-pointer whitespace-nowrap"
          >
            Press to Start
          </button>
        </div>
      </div>

      {/* Quiet unboxed footer links — leaves Richard & the LIVE MUSIC alley completely unobstructed */}
      <div className="flex items-center justify-between gap-4 px-5 sm:px-8 pb-3 sm:pb-5">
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
              onOpenCheats();
            }}
            className="min-h-[44px] px-3 text-xs sm:text-sm font-medium tracking-wide text-[#d4ccc3]/85 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
          >
            Cheats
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
