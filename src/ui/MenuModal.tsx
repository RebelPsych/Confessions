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
    description: 'When Health runs out Richard does not die',
  },
  {
    key: 'infiniteAmmo',
    name: 'Infinite Ammo',
    description: 'Unlimited ammo',
  },
  {
    key: 'oneHitKill',
    name: 'One Hit Kill',
    description: 'One hit to kill any enemy including bosses',
  },
  {
    key: 'doubleSpeed',
    name: '2x Speed',
    description: 'Speeds up game 2x',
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
      className="absolute inset-0 z-30 flex items-center justify-center p-3 sm:p-5 bg-[#0d0c0f]/82"
      role="dialog"
      aria-modal="true"
      aria-label={heading}
    >
      <div className="w-full max-w-lg max-h-full overflow-y-auto bg-[#17141b] border border-[#f2ece4]/14 rounded-lg p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#f2ece4]/10 pb-3 mb-4">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#f2ece4] tracking-tight">
            {heading}
          </h2>
          {subView !== 'main' && (
            <button
              type="button"
              onClick={onCloseSubView}
              className="min-h-[40px] px-3 text-xs font-medium text-[#b8afa6] hover:text-[#f2ece4] transition-colors cursor-pointer"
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
                <div className="text-sm font-medium text-[#f2ece4]">Audio</div>
                <div className="text-xs text-[#a39b93]">Rain ambience, sound effects, and cues</div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateSettings({ muted: !settings.muted })}
                className={`min-h-[40px] px-4 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.muted
                    ? 'bg-[#26222c] text-[#a39b93] border border-[#f2ece4]/12'
                    : 'bg-[#c83a32] text-[#f2ece4]'
                }`}
              >
                {settings.muted ? 'Muted' : 'Enabled'}
              </button>
            </div>

            {/* Master Volume */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="master-volume" className="text-[#f2ece4] font-medium">
                  Master Volume
                </label>
                <span className="font-mono tabular-nums text-[#a39b93]">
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
                className="w-full accent-[#c83a32] cursor-pointer"
              />
            </div>

            {/* Touch Controls Mode */}
            <div className="space-y-2">
              <div className="text-sm font-medium text-[#f2ece4]">Touch Controls</div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#110f14] rounded-md border border-[#f2ece4]/10">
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
                    className={`min-h-[38px] px-2 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      settings.touchControlsMode === opt.id
                        ? 'bg-[#c83a32] text-[#f2ece4]'
                        : 'text-[#a39b93] hover:text-[#f2ece4]'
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
                <div className="text-sm font-medium text-[#f2ece4]">Stage Guides</div>
                <div className="text-xs text-[#a39b93]">
                  Show camera deadzone, world ticks, and active hitboxes
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ showStageGuides: !settings.showStageGuides })
                }
                className={`min-h-[40px] px-4 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.showStageGuides
                    ? 'bg-[#c9a25b] text-[#0d0c0f]'
                    : 'bg-[#26222c] text-[#a39b93] border border-[#f2ece4]/12'
                }`}
              >
                {settings.showStageGuides ? 'Shown' : 'Hidden'}
              </button>
            </div>
          </div>
        ) : subView === 'controls' ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs sm:text-sm">
              <span className="text-[#a39b93]">Move (2.5D / 2D)</span>
              <span className="text-right font-mono text-[#f2ece4]">WASD / Arrows / Stick</span>

              <span className="text-[#a39b93]">Kick Combo</span>
              <span className="text-right font-mono text-[#f2ece4]">J / Z / Kick Pad</span>

              <span className="text-[#a39b93]">Punch</span>
              <span className="text-right font-mono text-[#f2ece4]">K / X / Punch Pad</span>

              <span className="text-[#a39b93]">Jump</span>
              <span className="text-right font-mono text-[#f2ece4]">Space / Jump Pad</span>

              <span className="text-[#a39b93]">Smoke / Heal (Tap or Hold)</span>
              <span className="text-right font-mono text-[#f2ece4]">H / E / Cigarette Icon</span>

              <span className="text-[#a39b93]">Pause</span>
              <span className="text-right font-mono text-[#f2ece4]">Esc / P</span>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {(screen === GameScreenState.StageClear || screen === GameScreenState.GameOver) && (
              <div className="flex items-center justify-between text-xs text-[#b8afa6] py-2 border-b border-[#f2ece4]/10">
                <span>Stage: {hud.stageTitle}</span>
                <span className="font-mono tabular-nums text-[#c9a25b]">
                  Score {hud.score}
                </span>
              </div>
            )}

            <div className="flex flex-col gap-2">
              {screen === GameScreenState.Paused && (
                <button
                  type="button"
                  onClick={onResume}
                  className="min-h-[42px] w-full px-5 py-2 bg-[#c83a32] hover:bg-[#dc483f] text-[#f2ece4] text-sm font-semibold rounded-md transition-colors cursor-pointer"
                >
                  Resume
                </button>
              )}

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={onRestart}
                  className={`min-h-[42px] px-2.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    screen === GameScreenState.Paused
                      ? 'bg-[#25212c] hover:bg-[#302b39] text-[#f2ece4] border border-[#f2ece4]/12'
                      : 'col-span-3 bg-[#c83a32] hover:bg-[#dc483f] text-[#f2ece4] font-semibold'
                  }`}
                >
                  {screen === GameScreenState.Paused ? 'Restart' : 'Play Again'}
                </button>

                {screen === GameScreenState.Paused && (
                  <>
                    <button
                      type="button"
                      onClick={() => onChangeSubView('controls')}
                      className="min-h-[42px] px-2.5 py-2 bg-[#201c26] hover:bg-[#2b2633] border border-[#f2ece4]/12 text-[#f2ece4] text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Controls
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeSubView('settings')}
                      className="min-h-[42px] px-2.5 py-2 bg-[#201c26] hover:bg-[#2b2633] border border-[#f2ece4]/12 text-[#f2ece4] text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap"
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
                    className="min-h-[42px] px-3 py-2 bg-[#201c26] hover:bg-[#2b2633] border border-[#f2ece4]/12 text-[#f2ece4] text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Controls
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeSubView('settings')}
                    className="min-h-[42px] px-3 py-2 bg-[#201c26] hover:bg-[#2b2633] border border-[#f2ece4]/12 text-[#f2ece4] text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Settings
                  </button>
                </div>
              )}
            </div>

            {/* Cheat Menu directly inside Pause Menu */}
            {screen === GameScreenState.Paused && (
              <div className="border-t border-[#f2ece4]/12 pt-3.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#c9a25b] mb-2">
                  Cheats
                </div>
                <div className="divide-y divide-[#f2ece4]/10">
                  {CHEAT_OPTIONS.map((cheat) => {
                    const enabled = Boolean(settings.cheats[cheat.key]);
                    return (
                      <label
                        key={cheat.key}
                        htmlFor={`cheat-${cheat.key}`}
                        className="flex items-center justify-between gap-3 py-2 first:pt-0.5 last:pb-0.5 cursor-pointer group"
                      >
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-[#f2ece4] group-hover:text-white transition-colors leading-tight">
                            {cheat.name}
                          </div>
                          <div className="text-[11px] text-[#a39b93] leading-snug">
                            {cheat.description}
                          </div>
                        </div>
                        <input
                          id={`cheat-${cheat.key}`}
                          type="checkbox"
                          checked={enabled}
                          onChange={(e) => handleToggleCheat(cheat.key, e.target.checked)}
                          className="w-5 h-5 shrink-0 accent-[#c83a32] rounded cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a25b]"
                        />
                      </label>
                    );
                  })}
                </div>

                {/* Scrollable Level Select with visual previews and level names */}
                {onSelectLevel && (
                  <div className="border-t border-[#f2ece4]/10 mt-3 pt-3">
                    <div className="flex items-baseline justify-between mb-2">
                      <span className="text-xs font-semibold text-[#c9a25b] tracking-wide">
                        Level Select
                      </span>
                      <span className="text-[11px] text-[#a39b93]">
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
                            className={`group shrink-0 w-[162px] snap-start text-left rounded-md overflow-hidden bg-[#110f15] border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a25b] ${
                              isCurrent
                                ? 'border-[#c9a25b]'
                                : 'border-[#f2ece4]/14 hover:border-[#f2ece4]/40'
                            }`}
                          >
                            <div className="relative aspect-video w-full overflow-hidden bg-[#0a090d]">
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
                              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d0c0f]/80 via-transparent to-transparent" />
                            </div>
                            <div className="px-2.5 py-2">
                              <div className="text-xs font-semibold text-[#f2ece4] truncate leading-tight">
                                {entry.name}
                              </div>
                              <div className="text-[11px] text-[#a39b93] truncate mt-0.5 leading-tight">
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
              className="min-h-[38px] w-full px-4 py-1.5 text-xs font-medium text-[#a39b93] hover:text-[#f2ece4] border-t border-[#f2ece4]/10 pt-3 transition-colors cursor-pointer"
            >
              Return to Title
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
