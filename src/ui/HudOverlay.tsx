import { Pause, Volume2, VolumeX } from 'lucide-react';
import { GameScreenState, HudSnapshot } from '../game/core/types';
import { DodgeButton } from './DodgeButton';
import { SmokeHealButton } from './SmokeHealButton';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  showTouchControls: boolean;
  onHealPressChange: (pressed: boolean) => void;
  onDodge: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

/**
 * Bespoke HD Neo-Noir chamfered vitality bar — pure graphic art, zero numbers.
 */
function NoirHealthBar({
  label,
  pct,
  align,
  lowWarning = false,
  isBoss = false,
  accentHex,
  fillGradient,
  glowColor,
}: {
  label: string;
  pct: number;
  align: 'left' | 'right';
  lowWarning?: boolean;
  isBoss?: boolean;
  accentHex: string;
  fillGradient: string;
  glowColor: string;
}) {
  const clamped = Math.max(0, Math.min(100, pct));
  const isRight = align === 'right';
  const clipBar = isRight
    ? 'polygon(14px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)'
    : 'polygon(0 0, calc(100% - 14px) 0, 100% 100%, 6px 100%)';

  return (
    <div className={`w-full max-w-[330px] flex flex-col ${isRight ? 'items-end' : 'items-start'}`}>
      {/* Floating art-deco nameplate with hairline rule & diamond pip */}
      <div
        className={`flex items-center gap-2 mb-1.5 px-0.5 ${
          isRight ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        <svg
          viewBox="0 0 12 12"
          className="w-2.5 h-2.5 shrink-0"
          aria-hidden="true"
        >
          <polygon
            points="6,0.8 11.2,6 6,11.2 0.8,6"
            fill={accentHex}
            fillOpacity="0.92"
          />
          <polygon
            points="6,3.2 8.8,6 6,8.8 3.2,6"
            fill="#070812"
          />
        </svg>
        <span
          className={`font-display text-xs sm:text-[13px] font-semibold uppercase tracking-[0.22em] truncate ${
            isBoss ? 'text-[#ff6b96]' : 'text-[#eef2f8]'
          }`}
          style={{
            textShadow: '0 2px 10px rgba(0, 0, 0, 0.95), 0 0 12px rgba(5, 6, 14, 0.85)',
          }}
        >
          {label}
        </span>
      </div>

      {/* Chamfered HD metallic bezel + recessed glass vitality tube */}
      <div className="relative w-full h-[18px] sm:h-[20px]">
        {/* Crisp outer vector architectural frame */}
        <svg
          viewBox="0 0 320 20"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
          aria-hidden="true"
        >
          {/* Outer shadow & chamfered obsidian casing */}
          <polygon
            points={
              isRight
                ? '14,1 319,1 313,19 1,19'
                : '1,1 306,1 319,19 7,19'
            }
            fill="#060711"
            fillOpacity="0.9"
            stroke={lowWarning || isBoss ? '#ff2a68' : '#7b8aa8'}
            strokeOpacity={lowWarning || isBoss ? '0.85' : '0.42'}
            strokeWidth="1.2"
          />
          {/* Fine metallic inner chamfer accent line */}
          <polyline
            points={
              isRight
                ? '22,1.6 318,1.6 314.5,10'
                : '2.5,10 2,1.6 298,1.6'
            }
            fill="none"
            stroke="#eef2f8"
            strokeOpacity="0.28"
            strokeWidth="0.9"
          />
          {/* Corner accent bracket */}
          <polyline
            points={
              isRight
                ? '304,19 313,19 319,1 310,1'
                : '16,19 7,19 1,1 10,1'
            }
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.9"
            strokeWidth="1.6"
          />
        </svg>

        {/* Inner recessed glass track */}
        <div
          className="absolute inset-[3px] bg-[#0b0e1d] overflow-hidden"
          style={{
            clipPath: clipBar,
            boxShadow: 'inset 0 2px 5px rgba(0, 0, 0, 0.88)',
          }}
        >
          {/* Subtle dark brushed diagonal texture inside empty track */}
          <div
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-55deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 7px)',
            }}
          />

          {/* Liquid-neon vitality fill */}
          <div
            className={`relative h-full transition-[transform] duration-150 ${
              isRight ? 'origin-right' : 'origin-left'
            }`}
            style={{
              transform: `scaleX(${clamped / 100})`,
              background: fillGradient,
              boxShadow: `0 0 14px ${glowColor}`,
            }}
          >
            {/* Top glass highlight band */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[42%] bg-gradient-to-b from-white/32 to-transparent" />
            {/* Bottom depth shadow */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[30%] bg-black/28" />
          </div>

          {/* Crisp etched architectural quarter-ticks across glass face */}
          <div className="pointer-events-none absolute inset-0 flex justify-evenly">
            <span className="w-[1px] h-full bg-[#05060e]/55" />
            <span className="w-[1px] h-full bg-[#05060e]/55" />
            <span className="w-[1px] h-full bg-[#05060e]/55" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function HudOverlay({
  hud,
  muted,
  showTouchControls,
  onHealPressChange,
  onDodge,
  onToggleMute,
  onPause,
}: HudOverlayProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.playerHp / Math.max(1, hud.playerMaxHp)) * 100));
  const isLowHp = hpPct <= 28;
  const hasEnemyTarget = Boolean(hud.enemyTargetName && hud.enemyTargetMaxHp > 0);
  const enemyHpPct = hasEnemyTarget
    ? Math.max(0, Math.min(100, (hud.enemyTargetHp / Math.max(1, hud.enemyTargetMaxHp)) * 100))
    : 0;
  const isBossTarget = Boolean(
    hud.enemyTargetName &&
      (hud.enemyTargetName.toLowerCase().includes('barber') ||
        hud.enemyTargetName.toLowerCase().includes('cutthroat'))
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between safe-zone-frame">
      {/* Top perimeter row: Player Health Art Bar | Pause Plaque | Enemy Target Health Art Bar */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-4 w-full">
        {/* Top-Left: Richard / Evelyn Vitality Blade */}
        <NoirHealthBar
          label={hud.selectedCharacter === 'evelyn' ? 'Evelyn' : 'Richard'}
          pct={hpPct}
          align="left"
          lowWarning={isLowHp}
          accentHex={isLowHp ? '#ff2a55' : '#00e5ff'}
          fillGradient={
            isLowHp
              ? 'linear-gradient(90deg, #b80f3c 0%, #ff1e56 58%, #ff7a45 100%)'
              : 'linear-gradient(90deg, #a51142 0%, #e91e63 54%, #ff4fa3 100%)'
          }
          glowColor={isLowHp ? 'rgba(255, 42, 85, 0.65)' : 'rgba(255, 30, 86, 0.45)'}
        />

        {/* Top-Center: Chamfered Neo-Noir Pause Plaque + Contextual Readouts */}
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause Menu"
            className="pointer-events-auto group relative min-h-[40px] sm:min-h-[42px] px-4 sm:px-5 flex items-center justify-center gap-2 text-[#eef2f8] text-[11px] sm:text-xs font-display font-semibold uppercase tracking-[0.2em] transition-transform duration-120 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00e5ff] cursor-pointer whitespace-nowrap"
          >
            {/* HD chamfered SVG architectural plaque */}
            <svg
              viewBox="0 0 120 42"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 w-full h-full drop-shadow-[0_6px_16px_rgba(0,0,0,0.72)]"
              aria-hidden="true"
            >
              <polygon
                points="10,1 110,1 119,10 119,32 110,41 10,41 1,32 1,10"
                className="fill-[#070914]/90 group-hover:fill-[#11152a]/95 stroke-[#eef2f8]/25 group-hover:stroke-[#00e5ff]/75 transition-colors duration-150"
                strokeWidth="1.2"
              />
              <line
                x1="16"
                y1="2.2"
                x2="104"
                y2="2.2"
                stroke="#ffffff"
                strokeOpacity="0.22"
                strokeWidth="0.9"
              />
              <polyline
                points="1,16 1,10 10,1 16,1"
                fill="none"
                stroke="#00e5ff"
                strokeOpacity="0.65"
                strokeWidth="1.3"
              />
              <polyline
                points="119,26 119,32 110,41 104,41"
                fill="none"
                stroke="#ff2ea8"
                strokeOpacity="0.55"
                strokeWidth="1.3"
              />
            </svg>
            <Pause className="relative z-10 w-3.5 h-3.5 text-[#00e5ff] shrink-0" />
            <span className="relative z-10">Pause</span>
          </button>

          {hud.cameraLocked && (
            <span className="font-display text-[10px] font-semibold uppercase tracking-[0.22em] text-[#ff5ea8] bg-[#060711]/86 border-b border-[#ff2ea8]/70 px-3 py-0.5 whitespace-nowrap shadow-[0_4px_14px_rgba(0,0,0,0.7)]">
              Zone Locked
            </span>
          )}
          {!hud.cameraLocked && hud.isBreatherBeat && hud.breatherMessage && (
            <span className="text-[11px] font-medium tracking-[0.08em] text-[#dce4f5] bg-[#060711]/82 border-b border-[#00e5ff]/55 px-3 py-0.5 whitespace-nowrap">
              {hud.breatherMessage}
            </span>
          )}
          {hud.comboCount > 1 && (
            <div className="flex items-baseline gap-1.5 px-2 py-0.5">
              <span
                className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#f5b841] leading-none"
                style={{
                  textShadow:
                    '0 0 14px rgba(245, 184, 65, 0.65), 0 2px 10px rgba(0, 0, 0, 0.95)',
                }}
              >
                {hud.comboCount}
              </span>
              <span className="font-display text-xs sm:text-sm font-semibold uppercase tracking-[0.18em] text-[#eef2f8] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                Hit
              </span>
            </div>
          )}
        </div>

        {/* Top-Right: Last-Engaged Enemy Vitality Blade + Octagonal Mute Medallion */}
        <div className="flex items-start justify-end gap-2.5 w-full">
          <div
            className={`w-full max-w-[330px] flex justify-end transition-opacity duration-250 ${
              hasEnemyTarget ? 'opacity-100' : 'opacity-0'
            }`}
            aria-hidden={!hasEnemyTarget}
          >
            <NoirHealthBar
              label={hasEnemyTarget && hud.enemyTargetName ? hud.enemyTargetName : ''}
              pct={enemyHpPct}
              align="right"
              isBoss={isBossTarget}
              accentHex={isBossTarget ? '#f5b841' : '#ff4fa3'}
              fillGradient={
                isBossTarget
                  ? 'linear-gradient(270deg, #c91248 0%, #ff1e56 46%, #f5b841 100%)'
                  : 'linear-gradient(270deg, #b81544 0%, #ff2a55 56%, #ff8a3d 100%)'
              }
              glowColor={isBossTarget ? 'rgba(245, 184, 65, 0.55)' : 'rgba(255, 64, 96, 0.45)'}
            />
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="pointer-events-auto group relative w-10 h-10 sm:w-11 sm:h-11 shrink-0 flex items-center justify-center text-[#eef2f8] transition-transform duration-120 active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00e5ff] cursor-pointer"
          >
            <svg
              viewBox="0 0 44 44"
              className="pointer-events-none absolute inset-0 w-full h-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.68)]"
              aria-hidden="true"
            >
              <polygon
                points="11,1.5 33,1.5 42.5,11 42.5,33 33,42.5 11,42.5 1.5,33 1.5,11"
                className="fill-[#070914]/90 group-hover:fill-[#11152a]/95 stroke-[#eef2f8]/24 group-hover:stroke-[#00e5ff]/75 transition-colors duration-150"
                strokeWidth="1.2"
              />
              <line
                x1="14"
                y1="2.8"
                x2="30"
                y2="2.8"
                stroke="#ffffff"
                strokeOpacity="0.22"
                strokeWidth="0.9"
              />
            </svg>
            {muted ? (
              <VolumeX className="relative z-10 w-4 h-4 text-[#7c87a0]" />
            ) : (
              <Volume2 className="relative z-10 w-4 h-4 text-[#00e5ff]" />
            )}
          </button>
        </div>
      </div>

      {/* Artful Neo-Noir neon arrow blade cue after an encounter clears */}
      {hud.showAdvanceCue && (
        <div className="self-end my-auto pr-1 sm:pr-2">
          <div className="relative flex items-center justify-center px-5 py-2">
            <svg
              viewBox="0 0 94 38"
              className="pointer-events-none absolute inset-0 w-full h-full drop-shadow-[0_0_16px_rgba(0,229,255,0.42)]"
              aria-hidden="true"
            >
              <polygon
                points="6,2 72,2 91,19 72,36 6,36 14,19"
                fill="#070a16"
                fillOpacity="0.9"
                stroke="#00e5ff"
                strokeWidth="1.5"
              />
              <polyline
                points="16,6 69,6 83,19"
                fill="none"
                stroke="#eef2f8"
                strokeOpacity="0.28"
                strokeWidth="0.9"
              />
            </svg>
            <span className="relative z-10 pr-2 font-display text-sm sm:text-base font-bold tracking-[0.22em] text-[#00e5ff]">
              GO
            </span>
          </div>
        </div>
      )}

      {/* Bottom-right dedicated desktop action medallions (Evelyn Dodge + Smoke/Lighter) */}
      {!showTouchControls && hud.screen === GameScreenState.Playing && (
        <div className="self-end flex items-center gap-3">
          {hud.selectedCharacter === 'evelyn' && <DodgeButton onTrigger={onDodge} />}
          <SmokeHealButton
            cigarettes={hud.cigarettes}
            isSmoking={hud.isSmoking}
            holdProgress={hud.smokeHoldProgress}
            lighterMode={hud.showLighterButton}
            onPressChange={onHealPressChange}
          />
        </div>
      )}
    </div>
  );
}
