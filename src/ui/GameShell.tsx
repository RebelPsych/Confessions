import { memo, useEffect, useRef, useState } from 'react';
import { GameEngine } from '../game/core/GameEngine';
import { GameScreenState, TouchControlsMode } from '../game/core/types';
import { InputAction } from '../game/systems/input/InputTypes';
import { MenuStateSnapshot } from '../game/systems/menus/MenuSystem';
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
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => detectTouchCapability());
  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(() =>
    detectPortraitMobile()
  );
  const [portraitDismissed, setPortraitDismissed] = useState(false);

  useEffect(() => {
    engine.menus.setSubModalOpen(modalSubView !== 'main');
  }, [engine, modalSubView]);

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
      if (e.code === 'Escape' && modalSubView !== 'main') {
        setModalSubView('main');
        return;
      }
      if (
        menuState.screen === GameScreenState.Title &&
        modalSubView === 'main' &&
        !e.repeat &&
        e.code !== 'Escape' &&
        e.key !== 'Shift' &&
        e.key !== 'Control' &&
        e.key !== 'Alt' &&
        e.key !== 'Meta'
      ) {
        e.preventDefault();
        engine.unlockTitleAmbience();
        engine.startGame();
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
  }, [engine, modalSubView, menuState.screen]);

  useEffect(() => {
    return () => {
      engine.dispose();
    };
  }, [engine]);

  const showTouchControls =
    menuState.screen === GameScreenState.Playing &&
    (menuState.settings.touchControlsMode === TouchControlsMode.AlwaysOn ||
      (menuState.settings.touchControlsMode === TouchControlsMode.Auto && isTouchDevice));

  return (
    <main className="fixed inset-0 flex items-center justify-center bg-[#09080b] overflow-hidden">
      {/* Locked 16:9 presentation frame that scales cleanly inside any landscape viewport */}
      <div className="relative aspect-video w-[min(100vw,calc(100dvh*16/9))] max-h-[100dvh] bg-[#0d0c0f] border border-[#f2ece4]/10 overflow-hidden">
        <CanvasStage engine={engine} />

        {menuState.screen === GameScreenState.Title && (
          <TitleScreen
            muted={menuState.settings.muted}
            onStart={() => engine.startGame()}
            onOpenControls={() => setModalSubView('controls')}
            onOpenSettings={() => setModalSubView('settings')}
            onToggleMute={() => engine.toggleMute()}
            onUnlockAudio={() => engine.unlockTitleAmbience()}
          />
        )}

        {menuState.screen !== GameScreenState.Title && (
          <HudOverlay
            hud={menuState.hud}
            muted={menuState.settings.muted}
            showTouchControls={showTouchControls}
            onHealPressChange={(pressed) =>
              engine.input.touch.setActionState(InputAction.Heal, pressed)
            }
            onToggleMute={() => engine.toggleMute()}
            onPause={() => engine.pauseGame()}
          />
        )}

        <TouchControlsOverlay
          touchSource={engine.input.touch}
          visible={showTouchControls}
          cigarettes={menuState.hud.cigarettes}
          isSmoking={menuState.hud.isSmoking}
          smokeHoldProgress={menuState.hud.smokeHoldProgress}
        />

        <MenuModal
          screen={menuState.screen}
          subView={modalSubView}
          hud={menuState.hud}
          settings={menuState.settings}
          onChangeSubView={setModalSubView}
          onCloseSubView={() => setModalSubView('main')}
          onResume={() => engine.resumeGame()}
          onRestart={() => engine.restartStage()}
          onSelectLevel={(entry) => {
            setModalSubView('main');
            engine.warpToLevel(entry.stageId, entry.spawnX, entry.spawnZ);
          }}
          onReturnToTitle={() => {
            setModalSubView('main');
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
