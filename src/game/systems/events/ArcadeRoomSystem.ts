import { GameEntity } from '../../core/Entity';

export type ArcadeGameId =
  | 'pac_noir'
  | 'gala_strike'
  | 'brick_breaker'
  | 'snake_neon'
  | 'asteroid_drift';

export interface ArcadeCabinetDefinition {
  id: ArcadeGameId;
  title: string;
  subtitle: string;
  marqueeAccent: string;
  secondaryAccent: string;
  /** World X center of the cabinet along the back wall */
  x: number;
  /** World Z footprint line of the cabinet */
  z: number;
  /** Whether the game uses an action/fire button in addition to directional movement */
  usesActionButton: boolean;
  actionLabel?: string;
}

export interface ArcadeRoomRenderView {
  active: boolean;
  elapsed: number;
  cabinets: readonly ArcadeCabinetDefinition[];
  nearbyCabinetId: ArcadeGameId | null;
}

export const ARCADE_CABINETS: readonly ArcadeCabinetDefinition[] = [
  {
    id: 'pac_noir',
    title: 'PAC-NOIR',
    subtitle: 'Neon Maze Chase',
    marqueeAccent: '#ffd43b',
    secondaryAccent: '#38bdf8',
    x: 245,
    z: 505,
    usesActionButton: false,
  },
  {
    id: 'gala_strike',
    title: 'GALA-STRIKE',
    subtitle: 'Starfighter Squadron',
    marqueeAccent: '#ff4d7d',
    secondaryAccent: '#38f6ff',
    x: 445,
    z: 505,
    usesActionButton: true,
    actionLabel: 'FIRE',
  },
  {
    id: 'brick_breaker',
    title: 'NEON BREAKER',
    subtitle: 'Retro Brick Smash',
    marqueeAccent: '#a855f7',
    secondaryAccent: '#f472b6',
    x: 645,
    z: 505,
    usesActionButton: true,
    actionLabel: 'LAUNCH',
  },
  {
    id: 'snake_neon',
    title: 'VIPER RUN',
    subtitle: 'Cyber Grid Snake',
    marqueeAccent: '#34d399',
    secondaryAccent: '#f43f5e',
    x: 845,
    z: 505,
    usesActionButton: false,
  },
  {
    id: 'asteroid_drift',
    title: 'STAR DRIFT',
    subtitle: 'Deep Space Rocks',
    marqueeAccent: '#38bdf8',
    secondaryAccent: '#fb923c',
    x: 1045,
    z: 505,
    usesActionButton: true,
    actionLabel: 'FIRE',
  },
] as const;

/**
 * Manages the playable Midnight Arcade interior room: tracks which upright arcade
 * cabinet Richard is standing in front of so a PLAY button pops up cleanly for both
 * keyboard and touchscreen players.
 */
export class ArcadeRoomSystem {
  private active = false;
  private elapsed = 0;
  private nearbyCabinet: ArcadeCabinetDefinition | null = null;

  configureForLevel(levelId: string): void {
    this.active = levelId === 'midnight_arcade';
    this.elapsed = 0;
    this.nearbyCabinet = null;
  }

  isActive(): boolean {
    return this.active;
  }

  getNearbyCabinet(): ArcadeCabinetDefinition | null {
    return this.active ? this.nearbyCabinet : null;
  }

  update(dt: number, player: GameEntity | null): void {
    if (!this.active) return;
    this.elapsed += dt;

    if (!player || player.combat.isDead) {
      this.nearbyCabinet = null;
      return;
    }

    let best: ArcadeCabinetDefinition | null = null;
    let bestDist = Infinity;

    for (let i = 0; i < ARCADE_CABINETS.length; i++) {
      const cab = ARCADE_CABINETS[i];
      const dx = Math.abs(player.position.x - cab.x);
      const dz = player.position.z - cab.z;
      // Player stands right in front of the cabinet along the top aisle
      if (dx <= 76 && dz >= -18 && dz <= 94) {
        const dist = dx + Math.abs(dz - 26) * 0.6;
        if (dist < bestDist) {
          bestDist = dist;
          best = cab;
        }
      }
    }

    this.nearbyCabinet = best;
  }

  getRenderView(): ArcadeRoomRenderView {
    return {
      active: this.active,
      elapsed: this.elapsed,
      cabinets: ARCADE_CABINETS,
      nearbyCabinetId: this.nearbyCabinet?.id ?? null,
    };
  }
}
