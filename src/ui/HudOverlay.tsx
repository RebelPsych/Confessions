import { ChevronRight, Pause, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot } from '../game/core/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
}

export function HudOverlay({
  hud,
  muted,
  onToggleMute,
  onPause,
}: HudOverlayProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.playerHp / Math.max(1, hud.playerMaxHp)) * 100));
  const focusPct = Math.max(
    0,
    Math.min(100, (hud.playerFocus / Math.max(1, hud.playerMaxFocus)) * 100)
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top perimeter status row — low occlusion, zero backdrop-filter over canvas */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-left: Player Vitality & Focus meters */}
        <div className="w-44 sm:w-56 bg-[#131116]/88 border border-[#f2ece4]/12 rounded-md px-3 py-2.5">
          <div className="flex items-baseline justify-between text-xs mb-1">
            <span className="font-medium text-[#f2ece4]">Vitality</span>
            <span className="font-mono tabular-nums text-[#b8afa6]">
              {hud.playerHp}/{hud.playerMaxHp}
            </span>
          </div>
          <div className="h-2 w-full bg-[#242029] rounded-xs overflow-hidden mb-2">
            <div
              className="h-full bg-[#c83a32] transition-[transform] duration-150 origin-left"
              style={{ transform: `scaleX(${hpPct / 100})` }}
            />
          </div>

          <div className="flex items-baseline justify-between text-[11px] mb-1">
            <span className="text-[#a39b93]">Focus</span>
            <span className="font-mono tabular-nums text-[#a39b93]">
              {hud.playerFocus}/{hud.playerMaxFocus}
            </span>
          </div>
          <div className="h-1.5 w-full bg-[#242029] rounded-xs overflow-hidden">
            <div
              className="h-full bg-[#c9a25b] transition-[transform] duration-150 origin-left"
              style={{ transform: `scaleX(${focusPct / 100})` }}
            />
          </div>
        </div>

        {/* Top-center: Active combo or encounter lock callout (only when active) */}
        <div className="flex flex-col items-center gap-1 pt-1">
          {hud.cameraLocked && (
            <span className="text-xs font-semibold tracking-wider text-[#c9a25b] bg-[#131116]/88 border border-[#c9a25b]/35 px-3 py-1 rounded-sm">
              Zone Locked
            </span>
          )}
          {hud.comboCount > 1 && (
            <span className="font-display text-xl sm:text-2xl font-bold tabular-nums text-[#f2ece4] drop-shadow">
              {hud.comboCount} Hit
            </span>
          )}
        </div>

        {/* Top-right: Quiet stage metadata + functional mute & pause controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden sm:flex items-center gap-2 text-xs text-[#b8afa6] bg-[#131116]/85 border border-[#f2ece4]/10 rounded-md px-3 py-2">
            <span className="text-[#f2ece4] font-medium">{hud.zoneLabel}</span>
            {hud.activeEnemyCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[#e6c280]">
                  {hud.activeEnemyCount} {hud.activeEnemyCount === 1 ? 'Foe' : 'Foes'}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#c9a25b]">{hud.score}</span>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="w-11 h-11 flex items-center justify-center bg-[#131116]/90 hover:bg-[#231f29] border border-[#f2ece4]/14 rounded-md text-[#f2ece4] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a25b] cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-[#a39b93]" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onPause}
              aria-label="Pause game"
              className="w-11 h-11 flex items-center justify-center bg-[#131116]/90 hover:bg-[#231f29] border border-[#f2ece4]/14 rounded-md text-[#f2ece4] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a25b] cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Subtle right-edge directional cue after raccoon bolts right or a brawl clears */}
      {hud.showAdvanceCue && (
        <div className="self-end my-auto pr-1 sm:pr-2">
          <div className="flex items-center gap-1 bg-[#131116]/85 border border-[#c9a25b]/45 rounded-md px-3 py-1.5 text-[#f2ece4] animate-pulse">
            <span className="font-display text-sm font-semibold tracking-wider text-[#e6c280]">
              GO
            </span>
            <ChevronRight className="w-4 h-4 text-[#c9a25b]" />
          </div>
        </div>
      )}
    </div>
  );
}
