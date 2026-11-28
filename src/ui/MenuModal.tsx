import {
  GameCheats,
  GameScreenState,
  GameSettings,
  HudSnapshot,
  TouchControlsMode,
} from '../game/core/types';

export type ModalSubView = 'main' | 'settings' | 'controls' | 'cheats';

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
        : subView === 'cheats'
          ? 'Cheats'
          : screen === GameScreenState.Paused
            ? 'Paused'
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
      className="absolute inset-0 z-30 flex items-center justify-center p-4 sm:p-6 bg-[#0d0c0f]/82"
      role="dialog"
      aria-modal="true"
      aria-label={heading}
    >
      <div className="w-full max-w-md max-h-full overflow-y-auto bg-[#17141b] border border-[#f2ece4]/14 rounded-lg p-5 sm:p-7 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#f2ece4]/10 pb-3.5 mb-5">
          <h2 className="font-display text-2xl font-semibold text-[#f2ece4] tracking-tight">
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

        {subView === 'cheats' ? (
          <div className="divide-y divide-[#f2ece4]/10">
            {CHEAT_OPTIONS.map((cheat) => {
              const enabled = Boolean(settings.cheats[cheat.key]);
              return (
                <label
                  key={cheat.key}
                  htmlFor={`cheat-${cheat.key}`}
                  className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0 cursor-pointer group"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#f2ece4] group-hover:text-white transition-colors">
                      {cheat.name}
                    </div>
                    <div className="text-xs text-[#a39b93] mt-0.5 leading-relaxed">
                      {cheat.description}
                    </div>
                  </div>
                  <input
                    id={`cheat-${cheat.key}`}
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => handleToggleCheat(cheat.key, e.target.checked)}
                    className="mt-0.5 w-5 h-5 shrink-0 accent-[#c83a32] rounded cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a25b]"
                  />
                </label>
              );
            })}
          </div>
        ) : subView === 'settings' ? (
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

              <span className="text-[#a39b93]">Heavy Punch</span>
              <span className="text-right font-mono text-[#f2ece4]">K / X / Heavy Pad</span>

              <span className="text-[#a39b93]">Jump</span>
              <span className="text-right font-mono text-[#f2ece4]">Space / Jump Pad</span>

              <span className="text-[#a39b93]">Smoke / Heal (Tap or Hold)</span>
              <span className="text-right font-mono text-[#f2ece4]">H / E / Cigarette Icon</span>

              <span className="text-[#a39b93]">Pause</span>
              <span className="text-right font-mono text-[#f2ece4]">Esc / P</span>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {(screen === GameScreenState.StageClear || screen === GameScreenState.GameOver) && (
              <div className="flex items-center justify-between text-xs text-[#b8afa6] py-2 border-b border-[#f2ece4]/10">
                <span>Stage: {hud.stageTitle}</span>
                <span className="font-mono tabular-nums text-[#c9a25b]">
                  Score {hud.score}
                </span>
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              {screen === GameScreenState.Paused && (
                <button
                  type="button"
                  onClick={onResume}
                  className="min-h-[44px] w-full px-5 py-2.5 bg-[#c83a32] hover:bg-[#dc483f] text-[#f2ece4] text-sm font-semibold rounded-md transition-colors cursor-pointer"
                >
                  Resume
                </button>
              )}

              <button
                type="button"
                onClick={onRestart}
                className={`min-h-[44px] w-full px-5 py-2.5 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                  screen === GameScreenState.Paused
                    ? 'bg-[#25212c] hover:bg-[#302b39] text-[#f2ece4] border border-[#f2ece4]/12'
                    : 'bg-[#c83a32] hover:bg-[#dc483f] text-[#f2ece4]'
                }`}
              >
                {screen === GameScreenState.Paused ? 'Restart Stage' : 'Play Again'}
              </button>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeSubView('controls')}
                  className="min-h-[44px] px-3 py-2 bg-[#201c26] hover:bg-[#2b2633] border border-[#f2ece4]/12 text-[#f2ece4] text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  Controls
                </button>
                <button
                  type="button"
                  onClick={() => onChangeSubView('cheats')}
                  className="min-h-[44px] px-3 py-2 bg-[#201c26] hover:bg-[#2b2633] border border-[#f2ece4]/12 text-[#f2ece4] text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cheats
                </button>
                <button
                  type="button"
                  onClick={() => onChangeSubView('settings')}
                  className="min-h-[44px] px-3 py-2 bg-[#201c26] hover:bg-[#2b2633] border border-[#f2ece4]/12 text-[#f2ece4] text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  Settings
                </button>
              </div>

              <button
                type="button"
                onClick={onReturnToTitle}
                className="min-h-[42px] w-full px-4 py-2 text-xs font-medium text-[#a39b93] hover:text-[#f2ece4] transition-colors cursor-pointer"
              >
                Return to Title
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
