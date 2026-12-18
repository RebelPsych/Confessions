import { GameEntity } from '../../core/Entity';
import { FacingDirection } from '../../core/types';
import { STAGE_ASSET_IDS } from '../../characters/stageAssets';

export type EvelynSubwayPhase =
  | 'inactive'
  | 'leaning'
  | 'pulling_cig'
  | 'waiting'
  | 'approaching'
  | 'lighting'
  | 'dialogue'
  | 'lit';

export type SubwayDialogueSpeaker = 'evelyn' | 'richard';

export interface SubwayDialogueLine {
  speaker: SubwayDialogueSpeaker;
  text: string;
}

/**
 * Brief 6-turn exchange (3 turns each) between Evelyn and Richard right after he lights her cigarette.
 * Player taps the screen or presses an action/confirm button to advance each balloon.
 */
export const SUBWAY_CONVERSATION_LINES: readonly SubwayDialogueLine[] = [
  {
    speaker: 'evelyn',
    text: 'I thought you were a dead man.',
  },
  {
    speaker: 'richard',
    text: "I've been hearing that a lot lately.",
  },
  {
    speaker: 'evelyn',
    text: 'Blah blah blah, blah blah. Blah blah blah blah.',
  },
  {
    speaker: 'richard',
    text: 'Blah blah blah. Blah blah blah, blah blah.',
  },
  {
    speaker: 'evelyn',
    text: 'Blah blah, blah blah blah. Blah blah blah.',
  },
  {
    speaker: 'richard',
    text: 'Blah blah blah blah. Blah blah blah.',
  },
];

export interface EvelynSubwayCallbacks {
  onLighterFlick: () => void;
  onSmokeExhale: (x: number, y: number, z: number) => void;
  onLightingComplete: () => void;
}

export interface EvelynSubwayRenderView {
  active: boolean;
  phase: EvelynSubwayPhase;
  assetId: string;
  frameIndex: number;
  frameCount: number;
  x: number;
  z: number;
  /** -1 = facing left (toward Richard arriving from the train), 1 = facing right */
  facing: -1 | 1;
  /** Speech bubble opacity (0..1) */
  bubbleAlpha: number;
  dialogueSpeaker: SubwayDialogueSpeaker;
  dialogueText: string;
  dialogueAnchorX: number;
  dialogueAnchorZ: number;
  canAdvanceDialogue: boolean;
  dialogueTurnIndex: number;
  dialogueTurnCount: number;
  elapsed: number;
  /** True while the combined Richard+Evelyn lighting strip replaces Richard's sprite */
  hidePlayer: boolean;
  /** Warm lighter flame glow intensity (0..1) on frames 2..4 of the lighting strip */
  flameIntensity: number;
}

/**
 * Coordinates Evelyn's atmospheric Neo-Noir encounter at the end of the subway line
 * (`subway_exit_platform`, District 3 Station Platform):
 * - Starts completely still leaning against the steel I-beam girder (`x ≈ 776, z ≈ 490`)
 *   when Richard steps off the train.
 * - Only once Richard starts moving toward her does she reach into her coat, put the
 *   cigarette in her mouth (`evelynCigSheet`), ask "Got a light?", and wait on frame 7.
 * - Blocks Richard from passing her until her cigarette is lit and their conversation finishes.
 * - When Richard gets close enough after she asks, the HUD swaps Smoke Heal for a Bic
 *   Lighter button; activating it plays the 8-frame combined lighting & step-back animation
 *   (`evelynLightSheet`), then runs their 6-balloon conversation (3 turns each, tap/press to advance),
 *   and finally unlocks passage in front of Evelyn and the steel post up the exit steps.
 */
export class EvelynSubwayEventSystem {
  private active = false;
  private phase: EvelynSubwayPhase = 'inactive';
  private elapsed = 0;
  private phaseTimer = 0;
  private frameIndex = 0;
  private facing: -1 | 1 = -1;
  private bubbleAlpha = 0;
  private initialPlayerX: number | null = null;
  private approachStartX = 0;
  private approachStartZ = 0;
  private flickPlayed = false;
  private exhalePlayed = false;
  private ambientSmokeTimer = 0;
  private dialogueIndex = 0;
  private dialogueCooldown = 0;
  private richardAnchorX = EvelynSubwayEventSystem.STEP_BACK_END_X;
  private richardAnchorZ = EvelynSubwayEventSystem.FOREGROUND_PASS_Z;

  /** Positioned right against the left side of the steel girder (girder occupies x=804..848, base y=486) */
  static readonly POS_X = 776;
  static readonly POS_Z = 490;
  /** Minimum Z while passing Evelyn and the steel girder so Richard always walks cleanly in front of both */
  static readonly FOREGROUND_PASS_Z = 502;
  /** Maximum X Richard can reach before lighting Evelyn's cigarette and finishing the conversation */
  static readonly PLAYER_BLOCK_X = 688;
  /** Minimum X for the Bic Lighter button to replace Smoke Heal once Evelyn has asked */
  static readonly LIGHTER_PROMPT_MIN_X = 560;
  /** Ideal X/Z where Richard stands right in front of Evelyn during the lighting animation */
  static readonly LIGHT_ACTOR_X = 686;
  /** Stepped-back X where Richard stands facing Evelyn during the post-lighting conversation */
  static readonly STEP_BACK_END_X = 664;

  static readonly CIG_FPS = 6.8;
  static readonly LIGHT_FPS = 5.6;
  static readonly APPROACH_DURATION = 0.24;

  /**
   * Computes a smooth foreground-lane minimum Z across Evelyn (`x=776, z=490`) and the steel
   * I-beam girder (`x=804..848, z=486`) so the player always walks IN FRONT of Evelyn and the
   * post rather than clipping behind them, while opening back up cleanly for the exit steps.
   */
  static getForegroundMinZForX(x: number): number | null {
    const rampStart = 696;
    const flatStart = 728;
    const flatEnd = 866;
    const rampEnd = 898;
    const baseMinZ = 462;
    const passMinZ = EvelynSubwayEventSystem.FOREGROUND_PASS_Z;

    if (x <= rampStart || x >= rampEnd) return null;
    if (x >= flatStart && x <= flatEnd) return passMinZ;
    if (x < flatStart) {
      const t = (x - rampStart) / (flatStart - rampStart);
      return baseMinZ + (passMinZ - baseMinZ) * t;
    }
    const t = (rampEnd - x) / (rampEnd - flatEnd);
    return baseMinZ + (passMinZ - baseMinZ) * t;
  }

  reset(isSubwayPlatformStage: boolean): void {
    this.active = isSubwayPlatformStage;
    this.elapsed = 0;
    this.phaseTimer = 0;
    this.frameIndex = 0;
    this.facing = -1;
    this.bubbleAlpha = 0;
    this.initialPlayerX = null;
    this.approachStartX = 0;
    this.approachStartZ = 0;
    this.flickPlayed = false;
    this.exhalePlayed = false;
    this.ambientSmokeTimer = 0;
    this.dialogueIndex = 0;
    this.dialogueCooldown = 0;
    this.richardAnchorX = EvelynSubwayEventSystem.STEP_BACK_END_X;
    this.richardAnchorZ = EvelynSubwayEventSystem.FOREGROUND_PASS_Z;
    this.phase = isSubwayPlatformStage ? 'leaning' : 'inactive';
  }

  isActive(): boolean {
    return this.active;
  }

  /** True once Evelyn's cigarette is lit AND their brief conversation has finished */
  isLit(): boolean {
    return !this.active || this.phase === 'lit';
  }

  /** True while the post-lighting back-and-forth conversation is active */
  isInDialogue(): boolean {
    return this.active && this.phase === 'dialogue';
  }

  /** True while Richard is stepping in, lighting her cigarette, or talking with Evelyn */
  isControlLocked(): boolean {
    return (
      this.active &&
      (this.phase === 'approaching' || this.phase === 'lighting' || this.phase === 'dialogue')
    );
  }

  /** Blocks Richard from walking past Evelyn until her cigarette is lit and the conversation ends */
  getPlayerMaxX(): number | null {
    if (!this.active || this.phase === 'lit') return null;
    return EvelynSubwayEventSystem.PLAYER_BLOCK_X;
  }

  /** True when Evelyn has asked for a light and Richard is close enough to show the Bic Lighter button */
  canOfferLight(player: GameEntity | null): boolean {
    if (!this.active || !player) return false;
    if (this.phase !== 'waiting' && !(this.phase === 'pulling_cig' && this.frameIndex >= 5)) {
      return false;
    }
    return (
      player.position.x >= EvelynSubwayEventSystem.LIGHTER_PROMPT_MIN_X &&
      player.position.x <= EvelynSubwayEventSystem.POS_X + 20
    );
  }

  /** Starts the lighting animation sequence when the player presses the Bic Lighter button */
  triggerLightSequence(player: GameEntity | null): boolean {
    if (!this.canOfferLight(player) || !player) return false;

    this.facing = -1;
    this.flickPlayed = false;
    this.exhalePlayed = false;
    this.phaseTimer = 0;
    this.approachStartX = player.position.x;
    this.approachStartZ = player.position.z;
    player.facing = FacingDirection.Right;
    player.velocity.x = 0;
    player.velocity.z = 0;

    const dist = Math.hypot(
      EvelynSubwayEventSystem.LIGHT_ACTOR_X - player.position.x,
      EvelynSubwayEventSystem.POS_Z - player.position.z
    );
    if (dist > 14) {
      this.phase = 'approaching';
      this.frameIndex = 7;
    } else {
      player.position.x = EvelynSubwayEventSystem.LIGHT_ACTOR_X;
      player.position.z = EvelynSubwayEventSystem.POS_Z;
      this.phase = 'lighting';
      this.frameIndex = 0;
    }
    return true;
  }

  /** Advances the post-lighting conversation by one speech balloon on tap or button press */
  advanceDialogue(): boolean {
    if (!this.isInDialogue() || this.dialogueCooldown > 0) return false;

    this.dialogueIndex += 1;
    this.dialogueCooldown = 0.2;
    this.phaseTimer = 0;

    if (this.dialogueIndex >= SUBWAY_CONVERSATION_LINES.length) {
      this.phase = 'lit';
      this.bubbleAlpha = 0;
      this.dialogueIndex = SUBWAY_CONVERSATION_LINES.length - 1;
      return true;
    }

    // Pop the next speaker's speech balloon in crisply
    this.bubbleAlpha = 0.14;
    return true;
  }

  update(
    dt: number,
    player: GameEntity | null,
    callbacks?: EvelynSubwayCallbacks
  ): void {
    if (!this.active) return;

    this.elapsed += dt;
    this.phaseTimer += dt;
    if (this.dialogueCooldown > 0) {
      this.dialogueCooldown = Math.max(0, this.dialogueCooldown - dt);
    }

    if (this.phase === 'leaning') {
      // Completely motionless leaning against the steel post when Richard gets off the train
      this.facing = -1;
      this.frameIndex = 0;
      this.bubbleAlpha = 0;

      if (player) {
        if (this.initialPlayerX === null) {
          this.initialPlayerX = player.position.x;
        }
        const movedTowardHer =
          (player.velocity.x > 16 && player.position.x >= this.initialPlayerX + 34) ||
          player.position.x >= this.initialPlayerX + 84;
        if (movedTowardHer) {
          this.phase = 'pulling_cig';
          this.phaseTimer = 0;
          this.frameIndex = 0;
        }
      }
      return;
    }

    if (this.phase === 'pulling_cig') {
      this.facing = -1;
      // Fade in the "Got a light?" speech bubble as she puts the cigarette in her mouth
      this.bubbleAlpha = Math.min(1, this.bubbleAlpha + dt * 3.8);

      const rawFrame = Math.floor(this.phaseTimer * EvelynSubwayEventSystem.CIG_FPS);
      if (rawFrame >= 7) {
        this.frameIndex = 7;
        this.phase = 'waiting';
        this.phaseTimer = 0;
      } else {
        this.frameIndex = rawFrame;
      }
      return;
    }

    if (this.phase === 'waiting') {
      this.facing = -1;
      this.frameIndex = 7;
      this.bubbleAlpha = Math.min(1, this.bubbleAlpha + dt * 3.2);
      return;
    }

    if (this.phase === 'approaching') {
      this.facing = -1;
      this.frameIndex = 7;
      this.bubbleAlpha = Math.max(0, this.bubbleAlpha - dt * 5.2);

      const t = Math.min(1, this.phaseTimer / EvelynSubwayEventSystem.APPROACH_DURATION);
      const ease = 1 - (1 - t) * (1 - t);
      if (player) {
        player.position.x =
          this.approachStartX +
          (EvelynSubwayEventSystem.LIGHT_ACTOR_X - this.approachStartX) * ease;
        player.position.z =
          this.approachStartZ +
          (EvelynSubwayEventSystem.POS_Z - this.approachStartZ) * ease;
        player.facing = FacingDirection.Right;
        player.velocity.x = 0;
        player.velocity.z = 0;
      }
      if (t >= 1) {
        this.phase = 'lighting';
        this.phaseTimer = 0;
        this.frameIndex = 0;
      }
      return;
    }

    if (this.phase === 'lighting') {
      this.facing = -1;
      this.bubbleAlpha = Math.max(0, this.bubbleAlpha - dt * 5.5);

      const rawFrame = Math.floor(this.phaseTimer * EvelynSubwayEventSystem.LIGHT_FPS);
      const clampedFrame = Math.min(7, rawFrame);
      this.frameIndex = clampedFrame;

      if (clampedFrame >= 2 && !this.flickPlayed) {
        this.flickPlayed = true;
        callbacks?.onLighterFlick();
      }
      if (clampedFrame >= 6 && !this.exhalePlayed) {
        this.exhalePlayed = true;
        callbacks?.onSmokeExhale(
          EvelynSubwayEventSystem.POS_X - 18,
          168,
          EvelynSubwayEventSystem.POS_Z + 2
        );
      }

      if (player) {
        // Track Richard's step-back across frames 5 -> 7 and ease slightly into the foreground lane
        const stepProgress =
          clampedFrame < 5
            ? 0
            : Math.min(1, (this.phaseTimer * EvelynSubwayEventSystem.LIGHT_FPS - 5) / 2.2);
        player.position.x =
          EvelynSubwayEventSystem.LIGHT_ACTOR_X +
          (EvelynSubwayEventSystem.STEP_BACK_END_X - EvelynSubwayEventSystem.LIGHT_ACTOR_X) *
            stepProgress;
        player.position.z =
          EvelynSubwayEventSystem.POS_Z +
          (EvelynSubwayEventSystem.FOREGROUND_PASS_Z - EvelynSubwayEventSystem.POS_Z) * stepProgress;
        player.facing = FacingDirection.Right;
        player.velocity.x = 0;
        player.velocity.z = 0;
      }

      // Hold final stepped-back frame briefly before opening the conversation
      const totalLightingDuration = 8 / EvelynSubwayEventSystem.LIGHT_FPS + 0.16;
      if (this.phaseTimer >= totalLightingDuration) {
        this.phase = 'dialogue';
        this.phaseTimer = 0;
        this.frameIndex = 7;
        this.dialogueIndex = 0;
        this.dialogueCooldown = 0.24;
        this.bubbleAlpha = 0.08;
        this.ambientSmokeTimer = 1.6;
        if (player) {
          player.position.x = EvelynSubwayEventSystem.STEP_BACK_END_X;
          player.position.z = EvelynSubwayEventSystem.FOREGROUND_PASS_Z;
          player.facing = FacingDirection.Right;
          player.velocity.x = 0;
          player.velocity.z = 0;
          this.richardAnchorX = player.position.x;
          this.richardAnchorZ = player.position.z;
        }
        callbacks?.onLightingComplete();
      }
      return;
    }

    if (this.phase === 'dialogue') {
      this.frameIndex = 7;
      this.facing = -1;
      this.bubbleAlpha = Math.min(1, this.bubbleAlpha + dt * 5.8);

      if (player) {
        player.position.x = EvelynSubwayEventSystem.STEP_BACK_END_X;
        player.position.z = EvelynSubwayEventSystem.FOREGROUND_PASS_Z;
        player.facing = FacingDirection.Right;
        player.velocity.x = 0;
        player.velocity.z = 0;
        this.richardAnchorX = player.position.x;
        this.richardAnchorZ = player.position.z;
      }

      this.ambientSmokeTimer -= dt;
      if (this.ambientSmokeTimer <= 0) {
        this.ambientSmokeTimer = 2.0 + Math.random() * 1.4;
        callbacks?.onSmokeExhale(
          EvelynSubwayEventSystem.POS_X - 18,
          166,
          EvelynSubwayEventSystem.POS_Z + 2
        );
      }
      return;
    }

    if (this.phase === 'lit') {
      this.frameIndex = 7;
      this.bubbleAlpha = 0;
      this.facing = -1;
      // Subtle ambient smoke wisp rising from Evelyn's lit cigarette while she relaxes
      this.ambientSmokeTimer -= dt;
      if (this.ambientSmokeTimer <= 0) {
        this.ambientSmokeTimer = 2.1 + Math.random() * 1.4;
        callbacks?.onSmokeExhale(
          EvelynSubwayEventSystem.POS_X - 18,
          166,
          EvelynSubwayEventSystem.POS_Z + 2
        );
      }
    }
  }

  getRenderView(): EvelynSubwayRenderView {
    const assetId =
      this.phase === 'leaning'
        ? STAGE_ASSET_IDS.evelynLeanSheet
        : this.phase === 'lighting' || this.phase === 'dialogue' || this.phase === 'lit'
          ? STAGE_ASSET_IDS.evelynLightSheet
          : STAGE_ASSET_IDS.evelynCigSheet;

    const flameIntensity =
      this.phase === 'lighting'
        ? this.frameIndex === 2
          ? 0.72
          : this.frameIndex === 3
            ? 1
            : this.frameIndex === 4
              ? 0.92
              : 0
        : 0;

    const inConversation = this.phase === 'dialogue';
    const currentLine = inConversation
      ? SUBWAY_CONVERSATION_LINES[
          Math.max(0, Math.min(this.dialogueIndex, SUBWAY_CONVERSATION_LINES.length - 1))
        ]
      : null;

    const dialogueSpeaker: SubwayDialogueSpeaker = currentLine ? currentLine.speaker : 'evelyn';
    const dialogueText = currentLine ? currentLine.text : 'Got a light?';
    const dialogueAnchorX =
      dialogueSpeaker === 'richard' ? this.richardAnchorX : EvelynSubwayEventSystem.POS_X;
    const dialogueAnchorZ =
      dialogueSpeaker === 'richard' ? this.richardAnchorZ : EvelynSubwayEventSystem.POS_Z;

    return {
      active: this.active,
      phase: this.phase,
      assetId,
      frameIndex: this.frameIndex,
      frameCount: 8,
      x: EvelynSubwayEventSystem.POS_X,
      z: EvelynSubwayEventSystem.POS_Z,
      facing: this.facing,
      bubbleAlpha: this.bubbleAlpha,
      dialogueSpeaker,
      dialogueText,
      dialogueAnchorX,
      dialogueAnchorZ,
      canAdvanceDialogue: inConversation,
      dialogueTurnIndex: inConversation ? this.dialogueIndex : 0,
      dialogueTurnCount: SUBWAY_CONVERSATION_LINES.length,
      elapsed: this.elapsed,
      hidePlayer: this.phase === 'lighting',
      flameIntensity,
    };
  }
}
