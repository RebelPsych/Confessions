import React, { useRef } from 'react';
import { ChevronDown, ChevronUp, Volume2, VolumeX } from 'lucide-react';
import { PlayableCharacterId } from '../game/core/types';

interface TitleScreenProps {
  visible: boolean;
  muted: boolean;
  selectedCharacter: PlayableCharacterId;
  onSelectCharacter: (character: PlayableCharacterId) => void;
  onStart: () => void;
  onOpenControls: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onUnlockAudio: () => void;
}

export function TitleScreen({
  visible,
  muted,
  selectedCharacter,
  onSelectCharacter,
  onStart,
  onOpenControls,
  onOpenSettings,
  onToggleMute,
  onUnlockAudio,
}: TitleScreenProps) {
  const dragOrigin = useRef<{ id: number; x: number; y: number } | null>(null);

  const handleBackdropPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!visible) return;
    onUnlockAudio();
    dragOrigin.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleBackdropPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!visible) return;
    const start = dragOrigin.current;
    if (!start || start.id !== e.pointerId) return;
    dragOrigin.current = null;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    // Swipe UP -> switch to Evelyn; Swipe DOWN -> switch back to Richard
    if (dy <= -34 && Math.abs(dy) > Math.abs(dx) * 1.15) {
      onSelectCharacter('evelyn');
      return;
    }
    if (dy >= 34 && Math.abs(dy) > Math.abs(dx) * 1.15) {
      onSelectCharacter('richard');
      return;
    }
  };

  const handleBackdropPointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragOrigin.current?.id === e.pointerId) {
      dragOrigin.current = null;
    }
  };

  return (
    <div
      aria-hidden={!visible}
      onPointerDown={handleBackdropPointerDown}
      onPointerUp={handleBackdropPointerUp}
      onPointerCancel={handleBackdropPointerCancel}
      className={`absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-t from-[#05050b]/78 via-transparent to-transparent touch-none select-none transition-opacity duration-500 ease-in-out ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Top & center space kept completely open for the neon sign, rain & wall-leaning character */}
      <div className="flex-1" aria-hidden="true" />

      {/* Explicit START button anchored in the bottom-right action-keys zone */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        className="pointer-events-none absolute inset-0 flex items-end justify-end safe-zone-frame pb-16 sm:pb-18"
      >
        <div className="pointer-events-none relative w-48 h-36 sm:w-52 sm:h-40">
          <button
            type="button"
            onClick={() => {
              onUnlockAudio();
              onStart();
            }}
            aria-label={`Start game as ${selectedCharacter === 'evelyn' ? 'Evelyn' : 'Richard'}`}
            className="pointer-events-auto group absolute right-2 bottom-4 w-20 h-20 sm:w-22 sm:h-22 rounded-full bg-gradient-to-b from-[#230a18]/92 to-[#10050d]/94 backdrop-blur-md font-display text-sm sm:text-base font-bold uppercase tracking-[0.2em] text-[#eef2f8] flex items-center justify-center touch-none select-none shadow-[0_10px_28px_rgba(0,0,0,0.82),0_0_24px_rgba(255,30,86,0.34)] hover:scale-[1.04] active:scale-95 active:bg-[#ff1e56] active:text-white transition-all duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00e5ff] cursor-pointer"
          >
            {/* HD machined Neo-Noir concentric medallion bezel */}
            <svg
              viewBox="0 0 88 88"
              className="pointer-events-none absolute inset-0 w-full h-full"
              aria-hidden="true"
            >
              <circle
                cx="44"
                cy="44"
                r="42"
                fill="none"
                stroke="#ff1e56"
                strokeOpacity="0.85"
                strokeWidth="1.8"
              />
              <circle
                cx="44"
                cy="44"
                r="35.5"
                fill="none"
                stroke="#eef2f8"
                strokeOpacity="0.18"
                strokeWidth="1"
              />
              <path
                d="M 20 24 A 34 34 0 0 1 68 24"
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.3"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <line x1="44" y1="3" x2="44" y2="8.5" stroke="#ff4fa3" strokeWidth="1.6" />
              <line x1="44" y1="79.5" x2="44" y2="85" stroke="#ff4fa3" strokeWidth="1.6" />
              <line x1="3" y1="44" x2="8.5" y2="44" stroke="#ff4fa3" strokeOpacity="0.6" strokeWidth="1.4" />
              <line x1="79.5" y1="44" x2="85" y2="44" stroke="#ff4fa3" strokeOpacity="0.6" strokeWidth="1.4" />
            </svg>
            <span className="relative z-10 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
              Start
            </span>
          </button>
        </div>
      </div>

      {/* Quiet unboxed Neo-Noir footer bar — stopPropagation so clicking controls never interferes with swipes */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        className="relative z-10 flex items-center justify-between gap-4 safe-zone-footer cursor-default"
      >
        <nav aria-label="Main menu options" className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              onUnlockAudio();
              onOpenControls();
            }}
            className="min-h-[44px] px-3 text-xs sm:text-sm font-medium tracking-[0.08em] uppercase text-[#c4cde0]/85 hover:text-[#00e5ff] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00e5ff] cursor-pointer whitespace-nowrap"
          >
            Controls
          </button>
          <span aria-hidden="true" className="text-[#ff2ea8]/45 select-none">
            /
          </span>
          <button
            type="button"
            onClick={() => {
              onUnlockAudio();
              onOpenSettings();
            }}
            className="min-h-[44px] px-3 text-xs sm:text-sm font-medium tracking-[0.08em] uppercase text-[#c4cde0]/85 hover:text-[#00e5ff] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00e5ff] cursor-pointer whitespace-nowrap"
          >
            Settings
          </button>
        </nav>

        {/* Chamfered HD Neo-Noir character switcher (Richard <-> Evelyn) for mouse, keyboard & touch */}
        <div
          aria-label="Select playable character"
          className="relative flex items-center gap-1.5 px-3 py-1"
        >
          <svg
            viewBox="0 0 180 40"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full drop-shadow-[0_6px_16px_rgba(0,0,0,0.68)]"
            aria-hidden="true"
          >
            <polygon
              points="10,1 170,1 179,10 179,30 170,39 10,39 1,30 1,10"
              fill="#070914"
              fillOpacity="0.84"
              stroke={selectedCharacter === 'evelyn' ? '#00e5ff' : '#ff2ea8'}
              strokeOpacity="0.48"
              strokeWidth="1.2"
            />
            <line
              x1="16"
              y1="2.2"
              x2="164"
              y2="2.2"
              stroke="#ffffff"
              strokeOpacity="0.2"
              strokeWidth="0.9"
            />
          </svg>
          <button
            type="button"
            onClick={() => {
              onUnlockAudio();
              onSelectCharacter('evelyn');
            }}
            aria-label="Switch to Evelyn"
            title="Switch to Evelyn (Up Arrow / Swipe Up)"
            className={`relative z-10 w-8 h-8 flex items-center justify-center transition-colors cursor-pointer ${
              selectedCharacter === 'evelyn'
                ? 'text-[#00e5ff]'
                : 'text-[#8e9bb6] hover:text-[#eef2f8]'
            }`}
          >
            <ChevronUp className="w-4 h-4" />
          </button>

          <span className="relative z-10 font-display min-w-[76px] text-center text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] text-[#eef2f8]">
            {selectedCharacter === 'evelyn' ? 'Evelyn' : 'Richard'}
          </span>

          <button
            type="button"
            onClick={() => {
              onUnlockAudio();
              onSelectCharacter('richard');
            }}
            aria-label="Switch to Richard"
            title="Switch to Richard (Down Arrow / Swipe Down)"
            className={`relative z-10 w-8 h-8 flex items-center justify-center transition-colors cursor-pointer ${
              selectedCharacter === 'richard'
                ? 'text-[#ff2ea8]'
                : 'text-[#8e9bb6] hover:text-[#eef2f8]'
            }`}
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onUnlockAudio();
            onToggleMute();
          }}
          aria-label={muted ? 'Unmute rain and audio' : 'Mute rain and audio'}
          className="min-h-[44px] px-2.5 flex items-center gap-2 text-xs sm:text-sm font-medium tracking-[0.06em] uppercase text-[#c4cde0]/85 hover:text-[#ff2ea8] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00e5ff] cursor-pointer whitespace-nowrap"
        >
          {muted ? (
            <VolumeX className="w-4 h-4 text-[#7c87a0]" />
          ) : (
            <Volume2 className="w-4 h-4 text-[#00e5ff]" />
          )}
          <span className="hidden sm:inline">{muted ? 'Muted' : 'Rain Audio'}</span>
        </button>
      </div>
    </div>
  );
}
