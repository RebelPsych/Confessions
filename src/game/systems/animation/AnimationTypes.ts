import { Rect, Vec2 } from '../../core/types';

export interface AnimationFrame {
  /** Index into the asset's divided equal-sized horizontal frames (preferred for sprite sheets) */
  frameIndex?: number;
  /** Optional explicit source rectangle inside an illustrated 2D sprite sheet */
  sourceRect?: Rect;
  /** Duration of this cel in seconds */
  duration: number;
  /** Visual offset from entity ground anchor */
  offset?: Vec2;
  /** Optional squash & stretch multiplier for expressive 2D motion */
  squashStretch?: Vec2;
  /** Optional named frame events emitted to EventBus (e.g. 'footstep', 'whoosh') */
  events?: string[];
}

export interface AnimationClip {
  id: string;
  /** Optional clip-specific sprite sheet asset override (allows separate walk/idle/attack sheets) */
  assetId?: string;
  loop: boolean;
  frames: AnimationFrame[];
  /** Optional clip to automatically transition into when a non-looping clip finishes */
  nextClipId?: string;
}

export interface AnimationSet {
  id: string;
  clips: Record<string, AnimationClip>;
}
