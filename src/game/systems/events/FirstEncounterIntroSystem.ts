import { GameEntity } from '../../core/Entity';
import { FacingDirection } from '../../core/types';
import { AnimationSystem } from '../animation/AnimationSystem';

export type FirstEncounterIntroPhase = 'idle' | 'walk_in' | 'dialogue' | 'done';

export type FirstEncounterSpeaker = 'girl' | 'punk';

export interface FirstEncounterDialogueLine {
  speaker: FirstEncounterSpeaker;
  tag: string;
  text: string;
}

export const FIRST_ENCOUNTER_LINES: readonly FirstEncounterDialogueLine[] = [
  {
    speaker: 'girl',
    tag: 'GIRL',
    text: "That's the guy?",
  },
  {
    speaker: 'punk',
    tag: 'PUNK',
    text: "That's him alright. I recognize the pale skin. That money is ours!",
  },
];

export interface FirstEncounterIntroRenderView {
  active: boolean;
  phase: FirstEncounterIntroPhase;
  bubbleAlpha: number;
  speaker: FirstEncounterSpeaker;
  speakerTag: string;
  dialogueText: string;
  anchorX: number;
  anchorZ: number;
  elapsed: number;
}

/**
 * Coordinates Richard's opening alley enemy encounter cutscene (`zone_loading_dock`):
 * - Freezes Richard in place as he walks into the area.
 * - Walks the Girl and Punk in from off-screen right until they pause together at
 *   one third of the screen from the right edge.
 * - Displays their 2-balloon Neo-Noir exchange (tap screen or press button to advance),
 *   then releases everyone seamlessly into combat.
 */
export class FirstEncounterIntroSystem {
  private phase: FirstEncounterIntroPhase = 'idle';
  private played = false;
  private elapsed = 0;
  private settleTimer = 0;
  private dialogueIndex = 0;
  private dialogueCooldown = 0;
  private bubbleAlpha = 0;

  private frozenPlayerX = 0;
  private frozenPlayerZ = 0;
  private girlId: string | null = null;
  private punkId: string | null = null;
  private girlStopX = 2070;
  private punkStopX = 2138;
  private girlAnchorX = 2070;
  private girlAnchorZ = 674;
  private punkAnchorX = 2138;
  private punkAnchorZ = 626;

  static readonly WALK_IN_SPEED = 205;

  reset(): void {
    this.phase = 'idle';
    this.played = false;
    this.elapsed = 0;
    this.settleTimer = 0;
    this.dialogueIndex = 0;
    this.dialogueCooldown = 0;
    this.bubbleAlpha = 0;
    this.girlId = null;
    this.punkId = null;
  }

  hasPlayed(): boolean {
    return this.played;
  }

  isActive(): boolean {
    return this.phase === 'walk_in' || this.phase === 'dialogue';
  }

  isWalkingIn(): boolean {
    return this.phase === 'walk_in';
  }

  isInDialogue(): boolean {
    return this.phase === 'dialogue';
  }

  isActorEntity(entityId: string): boolean {
    return this.isActive() && (entityId === this.girlId || entityId === this.punkId);
  }

  begin(
    player: GameEntity,
    spawnedEnemies: GameEntity[],
    cameraLockMaxX: number,
    animation: AnimationSystem
  ): boolean {
    if (this.played) return false;

    const girl = spawnedEnemies.find((e) => e.ai?.archetypeId === 'the_girl') ?? null;
    const punk = spawnedEnemies.find((e) => e.ai?.archetypeId === 'the_greaser') ?? null;
    if (!girl || !punk) return false;

    this.played = true;
    this.phase = 'walk_in';
    this.elapsed = 0;
    this.settleTimer = 0;
    this.dialogueIndex = 0;
    this.dialogueCooldown = 0;
    this.bubbleAlpha = 0;

    // Freeze Richard at his current spot facing the arriving enemies
    this.frozenPlayerX = player.position.x;
    this.frozenPlayerZ = player.position.z;
    player.velocity.x = 0;
    player.velocity.z = 0;
    player.facing = FacingDirection.Right;
    animation.play(player, 'idle', true);

    // Pause both enemies together at one third of the screen from the right edge
    const thirdFromRightX = Math.round(cameraLockMaxX - 1280 / 3);
    this.girlId = girl.id;
    this.punkId = punk.id;
    this.girlStopX = thirdFromRightX - 24;
    this.punkStopX = thirdFromRightX + 44;

    // Stage them just off-screen right with active walk velocity so their walk cycles animate immediately
    girl.position.x = cameraLockMaxX + 54;
    girl.position.z = 674;
    girl.velocity.x = -FirstEncounterIntroSystem.WALK_IN_SPEED;
    girl.velocity.z = 0;
    girl.facing = FacingDirection.Left;
    animation.play(girl, 'walk', true);

    punk.position.x = cameraLockMaxX + 124;
    punk.position.z = 626;
    punk.velocity.x = -FirstEncounterIntroSystem.WALK_IN_SPEED;
    punk.velocity.z = 0;
    punk.facing = FacingDirection.Left;
    animation.play(punk, 'walk', true);

    this.girlAnchorX = girl.position.x;
    this.girlAnchorZ = girl.position.z;
    this.punkAnchorX = punk.position.x;
    this.punkAnchorZ = punk.position.z;
    return true;
  }

  advanceDialogue(): boolean {
    if (this.phase !== 'dialogue' || this.dialogueCooldown > 0) return false;

    this.dialogueIndex += 1;
    this.dialogueCooldown = 0.18;

    if (this.dialogueIndex >= FIRST_ENCOUNTER_LINES.length) {
      this.phase = 'done';
      this.bubbleAlpha = 0;
      this.dialogueIndex = FIRST_ENCOUNTER_LINES.length - 1;
      return true;
    }

    this.bubbleAlpha = 0.14;
    return true;
  }

  update(
    dt: number,
    player: GameEntity | null,
    entities: GameEntity[],
    animation: AnimationSystem
  ): void {
    if (!this.isActive()) return;

    this.elapsed += dt;
    if (this.dialogueCooldown > 0) {
      this.dialogueCooldown = Math.max(0, this.dialogueCooldown - dt);
    }

    // Keep Richard completely frozen at his spot
    if (player) {
      player.position.x = this.frozenPlayerX;
      player.position.z = this.frozenPlayerZ;
      player.velocity.x = 0;
      player.velocity.z = 0;
      player.facing = FacingDirection.Right;
      if (player.animation.clipId !== 'idle') {
        animation.play(player, 'idle', true);
      }
    }

    const girl = entities.find((e) => e.id === this.girlId) ?? null;
    const punk = entities.find((e) => e.id === this.punkId) ?? null;
    if (!girl || !punk) {
      this.phase = 'done';
      this.bubbleAlpha = 0;
      return;
    }

    if (this.phase === 'walk_in') {
      // Position is integrated by GameEngine.integratePhysics using velocity.x so
      // AnimationSystem.syncLocomotionClip drives full walk cycles, bob, lean & footsteps
      let girlArrived = false;
      if (girl.position.x > this.girlStopX) {
        girl.facing = FacingDirection.Left;
        girl.velocity.x = -FirstEncounterIntroSystem.WALK_IN_SPEED;
        girl.velocity.z = 0;
      } else {
        girl.position.x = this.girlStopX;
        girl.facing = FacingDirection.Left;
        girl.velocity.x = 0;
        girl.velocity.z = 0;
        girlArrived = true;
      }

      let punkArrived = false;
      if (punk.position.x > this.punkStopX) {
        punk.facing = FacingDirection.Left;
        punk.velocity.x = -FirstEncounterIntroSystem.WALK_IN_SPEED;
        punk.velocity.z = 0;
      } else {
        punk.position.x = this.punkStopX;
        punk.facing = FacingDirection.Left;
        punk.velocity.x = 0;
        punk.velocity.z = 0;
        punkArrived = true;
      }

      this.girlAnchorX = girl.position.x;
      this.girlAnchorZ = girl.position.z;
      this.punkAnchorX = punk.position.x;
      this.punkAnchorZ = punk.position.z;

      if (girlArrived && punkArrived) {
        this.settleTimer += dt;
        if (this.settleTimer >= 0.16) {
          this.phase = 'dialogue';
          this.dialogueIndex = 0;
          this.dialogueCooldown = 0.2;
          this.bubbleAlpha = 0.08;
        }
      }
      return;
    }

    if (this.phase === 'dialogue') {
      girl.velocity.x = 0;
      girl.velocity.z = 0;
      girl.facing = FacingDirection.Left;

      punk.velocity.x = 0;
      punk.velocity.z = 0;
      punk.facing = FacingDirection.Left;

      this.girlAnchorX = girl.position.x;
      this.girlAnchorZ = girl.position.z;
      this.punkAnchorX = punk.position.x;
      this.punkAnchorZ = punk.position.z;
      this.bubbleAlpha = Math.min(1, this.bubbleAlpha + dt * 6.0);
    }
  }

  getRenderView(): FirstEncounterIntroRenderView {
    const line =
      FIRST_ENCOUNTER_LINES[
        Math.max(0, Math.min(this.dialogueIndex, FIRST_ENCOUNTER_LINES.length - 1))
      ];
    const isGirl = line.speaker === 'girl';
    return {
      active: this.isActive(),
      phase: this.phase,
      bubbleAlpha: this.phase === 'dialogue' ? this.bubbleAlpha : 0,
      speaker: line.speaker,
      speakerTag: line.tag,
      dialogueText: line.text,
      anchorX: isGirl ? this.girlAnchorX : this.punkAnchorX,
      anchorZ: isGirl ? this.girlAnchorZ : this.punkAnchorZ,
      elapsed: this.elapsed,
    };
  }
}
