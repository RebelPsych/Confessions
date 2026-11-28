import { ChevronRight, Pause, Volume2, VolumeX } from 'lucide-react';
import { GameScreenState, HudSnapshot } from '../game/core/types';
import { SmokeHealButton } from './SmokeHealButton';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  showTouchControls: boolean;
  onHealPressChange: (pressed: boolean) => void;
  onToggleMute: () => void;
  onPause: () => void;
}

export function HudOverlay({
  hud,
  muted,
  showTouchControls,
  onHealPressChange,
  onToggleMute,
  onPause,
}: HudOverlayProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.playerHp / Math.max(1, hud.playerMaxHp)) * 100));
  const focusPct = Math.max(
    0,
    Math.min(100, (hud.playerFocus / Math.max(1, hud.playerMaxFocus)) * 100)
  );
  const hasEnemyTarget = Boolean(hud.enemyTargetName && hud.enemyTargetMaxHp > 0);
  const enemyHpPct = hasEnemyTarget
    ? Math.max(0, Math.min(100, (hud.enemyTargetHp / Math.max(1, hud.enemyTargetMaxHp)) * 100))
    : 0;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top perimeter row: Player Health Bar | Pause Menu Button | Enemy Health Bar */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-4 w-full">
        {/* Top-Left: Richard Health Bar & Nerve */}
        <div className="w-full max-w-[340px] bg-[#131116]/90 border border-[#f2ece4]/14 rounded-md px-3 py-2">
          <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
            <span className="font-semibold tracking-wide text-[#f2ece4] truncate">Richard</span>
            <span className="font-mono tabular-nums text-[#cfc7be] shrink-0">
              {hud.playerHp}/{hud.playerMaxHp}
            </span>
          </div>
          <div className="h-2.5 w-full bg-[#242029] rounded-xs overflow-hidden mb-1.5">
            <div
              className="h-full bg-[#c83a32] transition-[transform] duration-150 origin-left"
              style={{ transform: `scaleX(${hpPct / 100})` }}
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] tracking-wide text-[#a39b93] shrink-0">Nerve</span>
            <div className="h-1 flex-1 bg-[#242029] rounded-xs overflow-hidden">
              <div
                className="h-full bg-[#c9a25b] transition-[transform] duration-150 origin-left"
                style={{ transform: `scaleX(${focusPct / 100})` }}
              />
            </div>
            <span className="font-mono text-[10px] tabular-nums text-[#a39b93] shrink-0">
              {hud.playerFocus}
            </span>
          </div>
        </div>

        {/* Top-Center: Pause Menu Button directly between the two Health Bars */}
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause Menu"
            className="pointer-events-auto min-w-[44px] min-h-[44px] px-3 sm:px-4 flex items-center justify-center gap-1.5 bg-[#131116]/92 hover:bg-[#231f29] active:scale-[0.97] border border-[#f2ece4]/22 rounded-md text-[#f2ece4] text-xs font-semibold tracking-wide transition-[background-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a25b] cursor-pointer whitespace-nowrap"
          >
            <Pause className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Pause</span>
          </button>

          {hud.cameraLocked && (
            <span className="text-[11px] font-semibold tracking-wider text-[#c9a25b] bg-[#131116]/88 border border-[#c9a25b]/35 px-2.5 py-0.5 rounded-xs whitespace-nowrap">
              Zone Locked
            </span>
          )}
          {!hud.cameraLocked && hud.isBreatherBeat && hud.breatherMessage && (
            <span className="text-[11px] font-medium tracking-wide text-[#e6dfd6] bg-[#131116]/84 border-b border-[#c9a25b]/45 px-2.5 py-0.5 whitespace-nowrap">
              {hud.breatherMessage}
            </span>
          )}
          {hud.comboCount > 1 && (
            <span className="font-display text-lg sm:text-2xl font-bold tabular-nums text-[#f2ece4] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              {hud.comboCount} Hit
            </span>
          )}
        </div>

        {/* Top-Right: Opponent Health Bar + Compact Mute Toggle */}
        <div className="flex items-start justify-end gap-2 w-full">
          <div className="w-full max-w-[340px] bg-[#131116]/90 border border-[#f2ece4]/14 rounded-md px-3 py-2">
            <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
              <span className="font-mono tabular-nums text-[#cfc7be] shrink-0">
                {hasEnemyTarget
                  ? `${hud.enemyTargetHp}/${hud.enemyTargetMaxHp}`
                  : `Score ${hud.score}`}
              </span>
              <span className="font-semibold tracking-wide text-[#f2ece4] truncate">
                {hasEnemyTarget ? hud.enemyTargetName : hud.zoneLabel}
              </span>
            </div>
            <div className="h-2.5 w-full bg-[#242029] rounded-xs overflow-hidden mb-1.5">
              <div
                className="h-full bg-[#d8573c] transition-[transform] duration-150 origin-right"
                style={{ transform: `scaleX(${enemyHpPct / 100})` }}
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-[10px] text-[#a39b93]">
              <span className="truncate">
                {hud.zoneLabel}
                {hud.perspectiveMode === '2d' ? ' · 2D' : ''}
              </span>
              <span className="font-mono tabular-nums text-[#c9a25b] shrink-0">
                {hud.activeEnemyCount > 0
                  ? `${hud.activeEnemyCount} ${hud.activeEnemyCount === 1 ? 'Foe' : 'Foes'} · ${hud.score}`
                  : `${hud.score} pts`}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="pointer-events-auto w-11 h-11 shrink-0 flex items-center justify-center bg-[#131116]/90 hover:bg-[#231f29] border border-[#f2ece4]/14 rounded-md text-[#f2ece4] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a25b] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#a39b93]" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Subtle right-edge directional cue after raccoon bolts right or a brawl clears */}
      {hud.showAdvanceCue && (
        <div className="self-end my-auto pr-1 sm:pr-2">
          <div className="flex items-center gap-1 bg-[#131116]/90 border border-[#c9a25b]/60 rounded-md px-3 py-1.5 text-[#f2ece4]">
            <span className="font-display text-sm font-semibold tracking-wider text-[#e6c280]">
              GO
            </span>
            <ChevronRight className="w-4 h-4 text-[#c9a25b]" />
          </div>
        </div>
      )}

      {/* Bottom-right dedicated cigarette-in-a-circle heal button on desktop (when touch pad hidden) */}
      {!showTouchControls && hud.screen === GameScreenState.Playing && (
        <div className="self-end">
          <SmokeHealButton
            cigarettes={hud.cigarettes}
            isSmoking={hud.isSmoking}
            holdProgress={hud.smokeHoldProgress}
            onPressChange={onHealPressChange}
          />
        </div>
      )}
    </div>
  );
}
