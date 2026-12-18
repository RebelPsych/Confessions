import {
  GameCheats,
  GameScreenState,
  GameSettings,
  HudSnapshot,
  TouchControlsMode,
} from '../game/core/types';
import { LEVEL_SELECT_ENTRIES } from '../game/systems/levels/LevelRegistry';
import { LevelSelectEntry } from '../game/systems/levels/LevelTypes';

export type ModalSubView = 'main' | 'settings' | 'controls';

interface CheatOptionDef {
  key: keyof GameCheats;
  name: string;
  description: string;
}

const CHEAT_OPTIONS: readonly CheatOptionDef[] = [
  {
    key: 'invulnerability',
    name: 'Invulnerability',
    description: 'When health runs out, Richard stays standing',
  },
  {
    key: 'infiniteAmmo',
    name: 'Infinite Pack',
    description: 'Unlimited cigarettes and ammo',
  },
  {
    key: 'oneHitKill',
    name: 'One Hit Kill',
    description: 'One strike drops any enemy including bosses',
  },
  {
    key: 'doubleSpeed',
    name: '2x Speed',
    description: 'Doubles game tempo',
  },
];

interface MenuModalProps {
  screen: GameScreenState;
  subView: ModalSubView;
  hud: HudSnapshot;
  settings: GameSettings;
  onChangeSubView: (view: ModalSubView) => void;
  onCloseSubView: () => void;
  onResume: () => void;
  onRestart: () => void;
  onSelectLevel?: (entry: LevelSelectEntry) => void;
  onReturnToTitle: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
}

export function MenuModal({
  screen,
  subView,
  hud,
  settings,
  onChangeSubView,
  onCloseSubView,
  onResume,
  onRestart,
  onSelectLevel,
  onReturnToTitle,
  onUpdateSettings,
}: MenuModalProps) {
  const isTitleSubModal = screen === GameScreenState.Title && subView !== 'main';
  const isGameModal =
    screen === GameScreenState.Paused ||
    screen === GameScreenState.StageClear ||
    screen === GameScreenState.GameOver;

  if (!isTitleSubModal && !isGameModal) return null;

  const heading =
    subView === 'settings'
      ? 'Settings'
      : subView === 'controls'
        ? 'Controls'
        : screen === GameScreenState.Paused
          ? 'Pause Menu'
          : screen === GameScreenState.StageClear
            ? 'Stage Clear'
            : 'Defeated';

  const handleToggleCheat = (key: keyof GameCheats, checked: boolean) => {
    onUpdateSettings({
      cheats: {
        ...settings.cheats,
        [key]: checked,
      },
    });
  };

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center safe-zone-frame bg-[#04040a]/84 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={heading}
    >
      <div
        className="relative w-full max-w-lg max-h-full overflow-y-auto bg-[#090a15]/96 border border-[#00e5ff]/22 rounded-sm p-5 sm:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.88),0_0_32px_rgba(255,30,86,0.14)]"
      >
        {/* Top razor-thin neon gradient hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
          style={{
            background:
              'linear-gradient(90deg, rgba(255,30,86,0.9) 0%, rgba(255,46,168,0.7) 48%, rgba(0,229,255,0.85) 100%)',
          }}
        />

        <div className="flex items-center justify-between border-b border-[#eef2f8]/12 pb-3 mb-4">
          <h2 className="font-display text-2xl sm:text-[26px] font-bold uppercase text-[#eef2f8] tracking-[0.1em]">
            {heading}
          </h2>
          {subView !== 'main' && (
            <button
              type="button"
              onClick={onCloseSubView}
              className="min-h-[44px] px-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#9aa4bc] hover:text-[#00e5ff] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00e5ff]"
            >
              Back
            </button>
          )}
        </div>

        {subView === 'settings' ? (
          <div className="space-y-5">
            {/* Audio Mute Toggle */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-[#eef2f8]">Audio</div>
                <div className="text-xs text-[#8d98b0]">
                  Rain ambience, sound effects, and cues
                </div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateSettings({ muted: !settings.muted })}
                className={`min-h-[44px] px-4 rounded-sm text-xs font-semibold uppercase tracking-[0.1em] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.muted
                    ? 'bg-[#141728] text-[#8d98b0] border border-[#eef2f8]/14'
                    : 'bg-[#ff1e56] hover:bg-[#ff386b] text-[#ffffff] shadow-[0_0_16px_rgba(255,30,86,0.35)]'
                }`}
              >
                {settings.muted ? 'Muted' : 'Enabled'}
              </button>
            </div>

            {/* Master Volume */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="master-volume" className="text-[#eef2f8] font-medium">
                  Master Volume
                </label>
                <span className="font-mono tabular-nums text-[#00e5ff]">
                  {Math.round(settings.masterVolume * 100)}%
                </span>
              </div>
              <input
                id="master-volume"
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.masterVolume * 100)}
                onChange={(e) =>
                  onUpdateSettings({ masterVolume: Number(e.target.value) / 100 })
                }
                className="w-full accent-[#ff1e56] cursor-pointer"
              />
            </div>

            {/* Touch Controls Mode */}
            <div className="space-y-2">
              <div className="text-sm font-medium text-[#eef2f8]">Touch Controls</div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#05060d] rounded-sm border border-[#eef2f8]/12">
                {(
                  [
                    { id: TouchControlsMode.Auto, label: 'Auto' },
                    { id: TouchControlsMode.AlwaysOn, label: 'Always On' },
                    { id: TouchControlsMode.Off, label: 'Off' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ touchControlsMode: opt.id })}
                    className={`min-h-[40px] px-2 rounded-[2px] text-xs font-semibold tracking-[0.06em] uppercase transition-colors whitespace-nowrap cursor-pointer ${
                      settings.touchControlsMode === opt.id
                        ? 'bg-[#ff1e56] text-white shadow-[0_0_14px_rgba(255,30,86,0.35)]'
                        : 'text-[#8d98b0] hover:text-[#eef2f8]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Stage Coordinate & Hitbox Guides Toggle */}
            <div className="flex items-center justify-between gap-4 pt-1">
              <div>
                <div className="text-sm font-medium text-[#eef2f8]">Stage Guides</div>
                <div className="text-xs text-[#8d98b0]">
                  Show camera deadzone, world ticks, and active hitboxes
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ showStageGuides: !settings.showStageGuides })
                }
                className={`min-h-[44px] px-4 rounded-sm text-xs font-semibold uppercase tracking-[0.1em] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.showStageGuides
                    ? 'bg-[#00e5ff] text-[#05050a] shadow-[0_0_16px_rgba(0,229,255,0.4)]'
                    : 'bg-[#141728] text-[#8d98b0] border border-[#eef2f8]/14'
                }`}
              >
                {settings.showStageGuides ? 'Shown' : 'Hidden'}
              </button>
            </div>
          </div>
        ) : subView === 'controls' ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs sm:text-sm divide-y divide-[#eef2f8]/6">
              <span className="text-[#9aa4bc] pt-1">Move (2.5D / 2D)</span>
              <span className="text-right font-mono text-[#00e5ff] pt-1">
                WASD / Arrows / Stick
              </span>

              <span className="text-[#9aa4bc] pt-2">Kick Combo</span>
              <span className="text-right font-mono text-[#eef2f8] pt-2">
                J / Z / Kick Pad
              </span>

              <span className="text-[#9aa4bc] pt-2">Punch</span>
              <span className="text-right font-mono text-[#eef2f8] pt-2">
                K / X / Punch Pad
              </span>

              <span className="text-[#9aa4bc] pt-2">Jump</span>
              <span className="text-right font-mono text-[#eef2f8] pt-2">
                Space / Jump Pad
              </span>

              <span className="text-[#9aa4bc] pt-2">Dodge Roll (Evelyn)</span>
              <span className="text-right font-mono text-[#00e5ff] pt-2">
                Shift / L / Q / Dodge
              </span>

              <span className="text-[#9aa4bc] pt-2">Smoke / Heal (Tap or Hold)</span>
              <span className="text-right font-mono text-[#f5b841] pt-2">
                H / E / Cigarette Icon
              </span>

              <span className="text-[#9aa4bc] pt-2">Play Arcade Cabinet</span>
              <span className="text-right font-mono text-[#ff4fa3] pt-2">
                Enter / E / Play Button
              </span>

              <span className="text-[#9aa4bc] pt-2">Pause</span>
              <span className="text-right font-mono text-[#eef2f8] pt-2">Esc / P</span>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {(screen === GameScreenState.StageClear || screen === GameScreenState.GameOver) && (
              <div className="flex items-center justify-between text-xs text-[#9aa4bc] py-2 border-b border-[#eef2f8]/12">
                <span className="uppercase tracking-[0.08em]">{hud.stageTitle}</span>
                <span className="font-mono tabular-nums text-[#f5b841]">
                  Score {hud.score}
                </span>
              </div>
            )}

            <div className="flex flex-col gap-2">
              {screen === GameScreenState.Paused && (
                <button
                  type="button"
                  onClick={onResume}
                  className="min-h-[44px] w-full px-5 py-2 bg-[#ff1e56] hover:bg-[#ff386b] text-white font-display text-base font-semibold uppercase tracking-[0.14em] rounded-sm transition-colors shadow-[0_0_20px_rgba(255,30,86,0.35)] cursor-pointer"
                >
                  Resume
                </button>
              )}

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={screen === GameScreenState.Paused ? onRestart : onReturnToTitle}
                  className={`min-h-[44px] px-2.5 py-2 text-xs sm:text-sm font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                    screen === GameScreenState.Paused
                      ? 'bg-[#121526] hover:bg-[#1a1f36] text-[#eef2f8] border border-[#eef2f8]/14 hover:border-[#00e5ff]/40'
                      : 'col-span-3 bg-[#ff1e56] hover:bg-[#ff386b] text-white font-display text-base uppercase tracking-[0.14em] shadow-[0_0_20px_rgba(255,30,86,0.35)]'
                  }`}
                >
                  {screen === GameScreenState.Paused ? 'Restart' : 'Play Again'}
                </button>

                {screen === GameScreenState.Paused && (
                  <>
                    <button
                      type="button"
                      onClick={() => onChangeSubView('controls')}
                      className="min-h-[44px] px-2.5 py-2 bg-[#121526] hover:bg-[#1a1f36] border border-[#eef2f8]/14 hover:border-[#00e5ff]/40 text-[#eef2f8] text-xs sm:text-sm font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Controls
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeSubView('settings')}
                      className="min-h-[44px] px-2.5 py-2 bg-[#121526] hover:bg-[#1a1f36] border border-[#eef2f8]/14 hover:border-[#00e5ff]/40 text-[#eef2f8] text-xs sm:text-sm font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Settings
                    </button>
                  </>
                )}
              </div>

              {screen !== GameScreenState.Paused && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeSubView('controls')}
                    className="min-h-[44px] px-3 py-2 bg-[#121526] hover:bg-[#1a1f36] border border-[#eef2f8]/14 hover:border-[#00e5ff]/40 text-[#eef2f8] text-xs sm:text-sm font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Controls
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeSubView('settings')}
                    className="min-h-[44px] px-3 py-2 bg-[#121526] hover:bg-[#1a1f36] border border-[#eef2f8]/14 hover:border-[#00e5ff]/40 text-[#eef2f8] text-xs sm:text-sm font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Settings
                  </button>
                </div>
              )}
            </div>

            {/* Cheat Menu directly inside Pause Menu */}
            {screen === GameScreenState.Paused && (
              <div className="border-t border-[#eef2f8]/12 pt-3.5">
                <div className="font-display text-xs font-semibold uppercase tracking-[0.18em] text-[#00e5ff] mb-2">
                  Cheats
                </div>
                <div className="divide-y divide-[#eef2f8]/10">
                  {CHEAT_OPTIONS.map((cheat) => {
                    const enabled = Boolean(settings.cheats[cheat.key]);
                    return (
                      <label
                        key={cheat.key}
                        htmlFor={`cheat-${cheat.key}`}
                        className="flex items-center justify-between gap-3 py-2 first:pt-0.5 last:pb-0.5 cursor-pointer group"
                      >
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-[#eef2f8] group-hover:text-white transition-colors leading-tight">
                            {cheat.name}
                          </div>
                          <div className="text-[11px] text-[#8d98b0] leading-snug">
                            {cheat.description}
                          </div>
                        </div>
                        <input
                          id={`cheat-${cheat.key}`}
                          type="checkbox"
                          checked={enabled}
                          onChange={(e) => handleToggleCheat(cheat.key, e.target.checked)}
                          className="w-5 h-5 shrink-0 accent-[#ff1e56] rounded-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00e5ff]"
                        />
                      </label>
                    );
                  })}
                </div>

                {/* Scrollable Level Select with visual previews and level names */}
                {onSelectLevel && (
                  <div className="border-t border-[#eef2f8]/10 mt-3 pt-3">
                    <div className="flex items-baseline justify-between mb-2">
                      <span className="font-display text-xs font-semibold uppercase tracking-[0.18em] text-[#ff4fa3]">
                        Level Select
                      </span>
                      <span className="text-[11px] text-[#8d98b0]">
                        Scroll to choose stage
                      </span>
                    </div>
                    <div
                      className="flex gap-2.5 overflow-x-auto pb-2 snap-x snap-mandatory"
                      role="list"
                      aria-label="Level Select"
                    >
                      {LEVEL_SELECT_ENTRIES.map((entry) => {
                        const isCurrent = hud.stageId === entry.stageId;
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            role="listitem"
                            onClick={() => onSelectLevel(entry)}
                            className={`group shrink-0 w-[162px] snap-start text-left rounded-sm overflow-hidden bg-[#060711] border transition-[border-color,box-shadow] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00e5ff] ${
                              isCurrent
                                ? 'border-[#00e5ff] shadow-[0_0_16px_rgba(0,229,255,0.28)]'
                                : 'border-[#eef2f8]/14 hover:border-[#ff2ea8]/65'
                            }`}
                          >
                            <div className="relative aspect-video w-full overflow-hidden bg-[#05050a]">
                              <img
                                src={entry.previewSrc}
                                alt={entry.name}
                                referrerPolicy="no-referrer"
                                loading="lazy"
                                className={`w-full h-full object-cover transition-transform duration-200 group-hover:scale-105 ${
                                  entry.cropBottomCaption
                                    ? 'object-top scale-[1.07] group-hover:scale-[1.12]'
                                    : 'object-center'
                                }`}
                              />
                              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060711]/88 via-transparent to-transparent" />
                            </div>
                            <div className="px-2.5 py-2">
                              <div className="font-display text-xs font-semibold uppercase tracking-[0.08em] text-[#eef2f8] truncate leading-tight">
                                {entry.name}
                              </div>
                              <div className="text-[11px] text-[#8d98b0] truncate mt-0.5 leading-tight">
                                {entry.subtitle}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onReturnToTitle}
              className="min-h-[44px] w-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#8d98b0] hover:text-[#eef2f8] border-t border-[#eef2f8]/10 pt-3 transition-colors cursor-pointer"
            >
              Return to Title
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
