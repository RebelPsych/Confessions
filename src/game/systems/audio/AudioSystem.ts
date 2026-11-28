import { EventBus } from '../../core/EventBus';
import { AudioCueDefinition, AudioVolumeSettings } from './AudioTypes';

/**
 * Modular Web Audio API engine supporting both future recorded AudioBuffers
 * (music stems & foley SFX) and procedural fallback synthesis for immediate
 * responsive feedback across menus, movement, and combat.
 */
export class AudioSystem {
  private bus: EventBus;
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private cueRegistry = new Map<string, AudioCueDefinition>();
  private decodedBuffers = new Map<string, AudioBuffer>();
  private activeMusicSource: AudioBufferSourceNode | null = null;
  private settings: AudioVolumeSettings = {
    muted: false,
    masterVolume: 0.75,
    sfxVolume: 0.85,
    musicVolume: 0.6,
  };

  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus) {
    this.bus = bus;
    this.registerDefaultCues();
    this.bindEvents();
  }

  private registerDefaultCues(): void {
    const defaults: AudioCueDefinition[] = [
      { id: 'ui_select', channel: 'sfx', defaultVolume: 0.35 },
      { id: 'ui_confirm', channel: 'sfx', defaultVolume: 0.42 },
      { id: 'ui_pause', channel: 'sfx', defaultVolume: 0.35 },
      { id: 'jump', channel: 'sfx', defaultVolume: 0.32 },
      { id: 'land', channel: 'sfx', defaultVolume: 0.28 },
      { id: 'attack_light', channel: 'sfx', defaultVolume: 0.38 },
      { id: 'attack_heavy', channel: 'sfx', defaultVolume: 0.48 },
      { id: 'attack_special', channel: 'sfx', defaultVolume: 0.52 },
      { id: 'hit_light', channel: 'sfx', defaultVolume: 0.5 },
      { id: 'hit_heavy', channel: 'sfx', defaultVolume: 0.65 },
      { id: 'enemy_ko', channel: 'sfx', defaultVolume: 0.6 },
      { id: 'raccoon_rustle', channel: 'sfx', defaultVolume: 0.36 },
      { id: 'camera_lock', channel: 'sfx', defaultVolume: 0.35 },
      { id: 'ball_pickup', channel: 'sfx', defaultVolume: 0.42 },
      { id: 'ball_bounce', channel: 'sfx', defaultVolume: 0.42 },
      { id: 'ball_deflect', channel: 'sfx', defaultVolume: 0.6 },
      { id: 'ball_swish', channel: 'sfx', defaultVolume: 0.68 },
      { id: 'ball_clank', channel: 'sfx', defaultVolume: 0.56 },
      { id: 'ball_puncture', channel: 'sfx', defaultVolume: 0.72 },
      { id: 'knife_draw', channel: 'sfx', defaultVolume: 0.55 },
    ];
    for (const cue of defaults) {
      this.cueRegistry.set(cue.id, cue);
    }
  }

  private bindEvents(): void {
    this.unsubscribers.push(
      this.bus.on('audio:cue', ({ cueId, volume }) => {
        this.playCue(cueId, volume);
      }),
      this.bus.on('combat:attackStarted', ({ moveId, isHeavy }) => {
        if (moveId.includes('special')) {
          this.playCue('attack_special');
        } else {
          this.playCue(isHeavy ? 'attack_heavy' : 'attack_light');
        }
      }),
      this.bus.on('combat:hit', ({ damage }) => {
        this.playCue(damage >= 18 ? 'hit_heavy' : 'hit_light');
      }),
      this.bus.on('combat:ko', () => {
        this.playCue('enemy_ko');
      }),
      this.bus.on('entity:jumped', () => {
        this.playCue('jump');
      }),
      this.bus.on('entity:landed', () => {
        this.playCue('land');
      }),
      this.bus.on('camera:locked', () => {
        this.playCue('camera_lock');
      })
    );
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.context) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.context = new AudioCtx();
      this.masterGain = this.context.createGain();
      this.sfxGain = this.context.createGain();
      this.musicGain = this.context.createGain();

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.context.destination);
      this.applyVolumes();
    }

    if (this.context && this.context.state === 'suspended') {
      this.context.resume().catch(() => {
        // Ignore resume errors prior to gesture
      });
    }
  }

  updateSettings(settings: AudioVolumeSettings): void {
    this.settings = { ...settings };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.context || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.context.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.015);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.015);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume, now, 0.015);
  }

  async registerCue(cue: AudioCueDefinition): Promise<void> {
    this.cueRegistry.set(cue.id, cue);
    if (cue.src && this.context) {
      try {
        const res = await fetch(cue.src);
        const arrayBuf = await res.arrayBuffer();
        const decoded = await this.context.decodeAudioData(arrayBuf);
        this.decodedBuffers.set(cue.id, decoded);
      } catch {
        // Keep cue registered; falls back to synth if audio file unavailable
      }
    }
  }

  playCue(cueId: string, volumeOverride?: number): void {
    if (this.settings.muted) return;
    this.unlock();
    if (!this.context || !this.sfxGain || this.context.state !== 'running') return;

    const cue = this.cueRegistry.get(cueId);
    const vol = volumeOverride ?? cue?.defaultVolume ?? 0.4;
    const buffer = this.decodedBuffers.get(cueId);

    if (buffer) {
      const source = this.context.createBufferSource();
      const gain = this.context.createGain();
      source.buffer = buffer;
      gain.gain.value = vol;
      source.connect(gain);
      gain.connect(cue?.channel === 'music' && this.musicGain ? this.musicGain : this.sfxGain);
      source.start();
      return;
    }

    this.playProceduralCue(cueId, vol);
  }

  stopMusic(): void {
    if (this.activeMusicSource) {
      try {
        this.activeMusicSource.stop();
      } catch {
        // Already stopped
      }
      this.activeMusicSource = null;
    }
  }

  dispose(): void {
    this.stopMusic();
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    if (this.context) {
      this.context.close().catch(() => {});
      this.context = null;
    }
  }

  private playProceduralCue(cueId: string, volume: number): void {
    if (!this.context || !this.sfxGain) return;
    const ctx = this.context;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(this.sfxGain);

    switch (cueId) {
      case 'ui_confirm': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(480, now + 0.09);
        gain.gain.setValueAtTime(volume * 0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.start(now);
        osc.stop(now + 0.14);
        break;
      }
      case 'ui_select':
      case 'ui_pause': {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(cueId === 'ui_pause' ? 240 : 410, now);
        osc.frequency.exponentialRampToValueAtTime(cueId === 'ui_pause' ? 180 : 340, now + 0.06);
        gain.gain.setValueAtTime(volume * 0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.09);
        break;
      }
      case 'jump': {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(170, now);
        osc.frequency.exponentialRampToValueAtTime(330, now + 0.11);
        gain.gain.setValueAtTime(volume * 0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.13);
        break;
      }
      case 'land': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(115, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.07);
        gain.gain.setValueAtTime(volume * 0.55, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.09);
        break;
      }
      case 'attack_light': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.07);
        gain.gain.setValueAtTime(volume * 0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.09);
        break;
      }
      case 'attack_heavy':
      case 'attack_special': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(cueId === 'attack_special' ? 210 : 165, now);
        osc.frequency.exponentialRampToValueAtTime(62, now + 0.15);
        gain.gain.setValueAtTime(volume * 0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        osc.start(now);
        osc.stop(now + 0.18);
        break;
      }
      case 'hit_light':
      case 'hit_heavy': {
        osc.type = 'square';
        const isHeavy = cueId === 'hit_heavy';
        osc.frequency.setValueAtTime(isHeavy ? 150 : 210, now);
        osc.frequency.exponentialRampToValueAtTime(45, now + (isHeavy ? 0.14 : 0.09));
        gain.gain.setValueAtTime(volume * (isHeavy ? 0.5 : 0.36), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.16 : 0.1));
        osc.start(now);
        osc.stop(now + (isHeavy ? 0.17 : 0.11));
        break;
      }
      case 'enemy_ko': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.24);
        gain.gain.setValueAtTime(volume * 0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.start(now);
        osc.stop(now + 0.27);
        break;
      }
      case 'raccoon_rustle': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.setValueAtTime(165, now + 0.05);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.14);
        gain.gain.setValueAtTime(volume * 0.42, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.16);
        break;
      }
      case 'camera_lock': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.setValueAtTime(255, now + 0.07);
        gain.gain.setValueAtTime(volume * 0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
        break;
      }
      case 'ball_pickup':
      case 'ball_bounce': {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(cueId === 'ball_pickup' ? 210 : 185, now);
        osc.frequency.exponentialRampToValueAtTime(76, now + 0.085);
        gain.gain.setValueAtTime(volume * 0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
      }
      case 'ball_deflect': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.07);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.13);
        gain.gain.setValueAtTime(volume * 0.65, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.16);
        break;
      }
      case 'ball_swish': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.07);
        osc.frequency.setValueAtTime(783.99, now + 0.14);
        gain.gain.setValueAtTime(volume * 0.55, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.start(now);
        osc.stop(now + 0.35);
        break;
      }
      case 'ball_clank': {
        osc.type = 'square';
        osc.frequency.setValueAtTime(560, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.11);
        gain.gain.setValueAtTime(volume * 0.36, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.start(now);
        osc.stop(now + 0.14);
        break;
      }
      case 'ball_puncture': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(920, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.32);
        gain.gain.setValueAtTime(volume * 0.52, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.start(now);
        osc.stop(now + 0.37);
        break;
      }
      case 'knife_draw': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(1420, now + 0.11);
        gain.gain.setValueAtTime(volume * 0.32, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.15);
        break;
      }
      default: {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(300, now);
        gain.gain.setValueAtTime(volume * 0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.09);
      }
    }
  }
}
