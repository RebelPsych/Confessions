import { memo, useEffect, useRef, useState } from 'react';
import { GameEngine } from '../game/core/GameEngine';
import { GameScreenState, TouchControlsMode } from '../game/core/types';
import { InputAction } from '../game/systems/input/InputTypes';
import { MenuStateSnapshot } from '../game/systems/menus/MenuSystem';
import { ArcadeCabinetDefinition } from '../game/systems/events/ArcadeRoomSystem';
import { ArcadeCabinetModal } from './ArcadeCabinetModal';
import { BarberBossSplash } from './BarberBossSplash';
import { HudOverlay } from './HudOverlay';
import { MenuModal, ModalSubView } from './MenuModal';
import { RotateDeviceOverlay } from './RotateDeviceOverlay';
import { TitleScreen } from './TitleScreen';
import { TouchControlsOverlay } from './TouchControlsOverlay';

interface CanvasStageProps {
  engine: GameEngine;
}

/**
 * Isolated canvas host memoized so React HUD/menu updates never re-render
 * or disturb the 60fps Canvas 2D loop.
 */
const CanvasStage = memo(function CanvasStage({ engine }: CanvasStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    engine.mount(canvas);
    return () => {
      engine.unmount();
    };
  }, [engine]);

  return (
    <canvas
      ref={canvasRef}
      className="block w-full h-full touch-none select-none"
      aria-label="Confessions 2.5D game viewport"
    />
  );
});

function detectTouchCapability(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

function detectPortraitMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth && window.innerWidth < 900;
}

export function GameShell() {
  const [engine] = useState<GameEngine>(() => new GameEngine());

  const [menuState, setMenuState] = useState<MenuStateSnapshot>(() =>
    engine.menus.getSnapshot()
  );
  const [modalSubView, setModalSubView] = useState<ModalSubView>('main');
  const [activeCabinet, setActiveCabinet] = useState<ArcadeCabinetDefinition | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => detectTouchCapability());
  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(() =>
    detectPortraitMobile()
  );
  const [portraitDismissed, setPortraitDismissed] = useState(false);

  useEffect(() => {
    engine.menus.setSubModalOpen(modalSubView !== 'main');
  }, [engine, modalSubView]);

  useEffect(() => {
    engine.setArcadeModalOpen(activeCabinet !== null);
  }, [engine, activeCabinet]);

  useEffect(() => {
    const unsubscribe = engine.menus.subscribe((next) => {
      setMenuState(next);
      if (next.screen === GameScreenState.Playing) {
        setModalSubView('main');
      }
    });

    const handleViewportChange = () => {
      setIsTouchDevice(detectTouchCapability());
      const portraitNow = detectPortraitMobile();
      setIsPortraitMobile(portraitNow);
      if (!portraitNow) {
        setPortraitDismissed(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeCabinet) return;
      if (e.code === 'Escape' && modalSubView !== 'main') {
        setModalSubView('main');
        return;
      }
      if (
        menuState.screen === GameScreenState.Playing &&
        menuState.hud.isSubwayDialogueActive &&
        !e.repeat &&
        (e.code === 'Enter' ||
          e.code === 'Space' ||
          e.code === 'KeyE' ||
          e.code === 'KeyF' ||
          e.code === 'KeyJ' ||
          e.code === 'KeyK' ||
          e.code === 'KeyZ' ||
          e.code === 'KeyX')
      ) {
        e.preventDefault();
        engine.advanceSubwayDialogue();
        return;
      }
      if (
        menuState.screen === GameScreenState.Playing &&
        menuState.hud.nearbyArcadeCabinet &&
        !e.repeat &&
        (e.code === 'Enter' || e.code === 'KeyE')
      ) {
        e.preventDefault();
        setActiveCabinet(menuState.hud.nearbyArcadeCabinet);
        return;
      }
      if (
        menuState.screen === GameScreenState.Title &&
        modalSubView === 'main' &&
        !e.repeat
      ) {
        if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          engine.unlockTitleAmbience();
          engine.selectCharacter('evelyn');
          return;
        }
        if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          engine.unlockTitleAmbience();
          engine.selectCharacter('richard');
          return;
        }
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          engine.unlockTitleAmbience();
          engine.startGame();
        }
      }
    };

    const handleFirstTitleGesture = () => {
      if (menuState.screen === GameScreenState.Title) {
        engine.unlockTitleAmbience();
      }
    };

    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', handleViewportChange);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handleFirstTitleGesture);

    return () => {
      unsubscribe();
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('orientationchange', handleViewportChange);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handleFirstTitleGesture);
    };
  }, [
    engine,
    modalSubView,
    menuState.screen,
    menuState.hud.nearbyArcadeCabinet,
    menuState.hud.isSubwayDialogueActive,
    activeCabinet,
  ]);

  useEffect(() => {
    return () => {
      engine.dispose();
    };
  }, [engine]);

  const showTouchControls =
    menuState.screen === GameScreenState.Playing &&
    !activeCabinet &&
    !menuState.hud.showBarberSplash &&
    (menuState.settings.touchControlsMode === TouchControlsMode.AlwaysOn ||
      (menuState.settings.touchControlsMode === TouchControlsMode.Auto && isTouchDevice));

  const nearbyCabinet =
    menuState.screen === GameScreenState.Playing && !activeCabinet
      ? menuState.hud.nearbyArcadeCabinet
      : null;

  return (
    <main className="fixed inset-0 safe-zone-viewport flex items-center justify-center bg-[#040409] overflow-hidden">
      {/* Subtle Neo-Noir ambient glow behind the locked 16:9 frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(60% 48% at 22% 18%, rgba(255, 30, 86, 0.08) 0%, transparent 70%), radial-gradient(55% 48% at 78% 82%, rgba(0, 229, 255, 0.07) 0%, transparent 70%)',
        }}
      />

      {/* Locked 16:9 presentation frame that scales cleanly inside any landscape viewport */}
      <div className="relative aspect-video w-[min(calc(100vw-env(safe-area-inset-left,0px)-env(safe-area-inset-right,0px)),calc((100dvh-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))*16/9))] max-h-full bg-[#05050a] border border-[#00e5ff]/18 shadow-[0_0_60px_rgba(0,0,0,0.92),0_0_28px_rgba(255,30,86,0.12)] overflow-hidden">
        <CanvasStage engine={engine} />

        <TitleScreen
          visible={menuState.screen === GameScreenState.Title}
          muted={menuState.settings.muted}
          selectedCharacter={menuState.hud.selectedCharacter}
          onSelectCharacter={(character) => engine.selectCharacter(character)}
          onStart={() => engine.startGame()}
          onOpenControls={() => setModalSubView('controls')}
          onOpenSettings={() => setModalSubView('settings')}
          onToggleMute={() => engine.toggleMute()}
          onUnlockAudio={() => engine.unlockTitleAmbience()}
        />

        <div
          className={`transition-opacity duration-500 ease-in-out ${
            menuState.screen !== GameScreenState.Title
              ? 'opacity-100'
              : 'opacity-0 pointer-events-none'
          }`}
        >
          {menuState.screen !== GameScreenState.Title && (
            <HudOverlay
              hud={menuState.hud}
              muted={menuState.settings.muted}
              showTouchControls={showTouchControls}
              onHealPressChange={(pressed) =>
                engine.input.touch.setActionState(InputAction.Heal, pressed)
              }
              onDodge={() => engine.triggerEvelynDodge()}
              onToggleMute={() => engine.toggleMute()}
              onPause={() => engine.pauseGame()}
            />
          )}
        </div>

        {/* Floating PLAY prompt when Richard stands in front of an Arcade Cabinet */}
        {nearbyCabinet && (
          <div className="absolute left-1/2 safe-zone-arcade-prompt -translate-x-1/2 z-30 pointer-events-auto">
            <button
              type="button"
              onClick={() => setActiveCabinet(nearbyCabinet)}
              className="group flex items-center gap-3 px-5 py-2.5 min-h-[48px] rounded-sm bg-[#070812]/94 backdrop-blur-md border text-[#eef2f8] hover:scale-[1.03] active:scale-[0.97] transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00e5ff]"
              style={{
                borderColor: nearbyCabinet.marqueeAccent,
                boxShadow: `0 12px 32px rgba(0,0,0,0.75), 0 0 24px ${nearbyCabinet.marqueeAccent}48, inset 0 1px 0 rgba(255,255,255,0.12)`,
              }}
            >
              <span
                className="font-display px-2.5 py-0.5 rounded-[2px] text-xs font-bold tracking-[0.2em] uppercase text-[#05050a]"
                style={{ backgroundColor: nearbyCabinet.marqueeAccent }}
              >
                PLAY
              </span>
              <span className="font-display text-base sm:text-lg font-semibold tracking-[0.12em] uppercase text-[#eef2f8]">
                {nearbyCabinet.title}
              </span>
              <span className="hidden sm:inline text-[11px] font-mono tracking-[0.14em] text-[#9aa4bc] uppercase border-l border-[#eef2f8]/15 pl-3">
                ENTER / E
              </span>
            </button>
          </div>
        )}

        <TouchControlsOverlay
          touchSource={engine.input.touch}
          visible={showTouchControls}
          selectedCharacter={menuState.hud.selectedCharacter}
          cigarettes={menuState.hud.cigarettes}
          isSmoking={menuState.hud.isSmoking}
          smokeHoldProgress={menuState.hud.smokeHoldProgress}
          showLighterButton={menuState.hud.showLighterButton}
          onDodge={() => engine.triggerEvelynDodge()}
        />

        {/* Tap-anywhere screen catcher to advance Evelyn & Richard's subway exit conversation */}
        {menuState.screen === GameScreenState.Playing &&
          menuState.hud.isSubwayDialogueActive && (
            <div
              role="button"
              tabIndex={0}
              aria-label="Advance conversation"
              onPointerDown={(e) => {
                e.preventDefault();
                engine.advanceSubwayDialogue();
              }}
              className="absolute inset-0 z-20 cursor-pointer touch-none select-none bg-transparent"
            />
          )}

        <ArcadeCabinetModal
          cabinet={activeCabinet}
          muted={menuState.settings.muted}
          onClose={() => setActiveCabinet(null)}
        />

        <BarberBossSplash
          visible={menuState.hud.showBarberSplash}
          onDismiss={() => engine.dismissBarberSplash()}
        />

        <MenuModal
          screen={menuState.screen}
          subView={modalSubView}
          hud={menuState.hud}
          settings={menuState.settings}
          onChangeSubView={setModalSubView}
          onCloseSubView={() => setModalSubView('main')}
          onResume={() => engine.resumeGame()}
          onRestart={() => {
            setModalSubView('main');
            setActiveCabinet(null);
            engine.restartStage();
          }}
          onSelectLevel={(entry) => {
            setModalSubView('main');
            setActiveCabinet(null);
            engine.warpToLevel(entry.stageId, entry.spawnX, entry.spawnZ);
          }}
          onReturnToTitle={() => {
            setModalSubView('main');
            setActiveCabinet(null);
            engine.returnToTitle();
          }}
          onUpdateSettings={(patch) => engine.updateSettings(patch)}
        />
      </div>

      <RotateDeviceOverlay
        visible={isPortraitMobile && !portraitDismissed}
        onDismiss={() => setPortraitDismissed(true)}
      />
    </main>
  );
}
