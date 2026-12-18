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
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainTargetActive = false;
  private rainTargetVolume = 0.28;
  private musicEl: HTMLAudioElement | null = null;
  private musicTargetSrc: string | null = null;
  private musicTargetVolume = 0.55;
  private musicPaused = false;
  private musicFadeRaf: number | null = null;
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
      { id: 'knife_glint_ting', channel: 'sfx', defaultVolume: 0.62 },
      { id: 'lighter_flick', channel: 'sfx', defaultVolume: 0.5 },
      { id: 'smoke_inhale', channel: 'sfx', defaultVolume: 0.36 },
      { id: 'smoke_exhale', channel: 'sfx', defaultVolume: 0.32 },
      { id: 'breather_hum', channel: 'music', defaultVolume: 0.26 },
      { id: 'neon_buzz', channel: 'sfx', defaultVolume: 0.22 },
      { id: 'subway_brake', channel: 'sfx', defaultVolume: 0.58 },
      { id: 'subway_chime', channel: 'sfx', defaultVolume: 0.65 },
      { id: 'pistol_shot', channel: 'sfx', defaultVolume: 0.58 },
      { id: 'subway_door_slide', channel: 'sfx', defaultVolume: 0.45 },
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
      this.bus.on('animation:event', ({ eventName }) => {
        if (
          eventName === 'lighter_flick' ||
          eventName === 'smoke_inhale' ||
          eventName === 'smoke_exhale' ||
          eventName === 'pistol_shot'
        ) {
          this.playCue(eventName);
        }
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
      this.context
        .resume()
        .then(() => {
          if (this.rainTargetActive) {
            this.ensureRainLoopRunning();
          }
        })
        .catch(() => {
          // Ignore resume errors prior to gesture
        });
    } else if (this.context && this.context.state === 'running' && this.rainTargetActive) {
      this.ensureRainLoopRunning();
    }

    if (this.musicTargetSrc && !this.musicPaused) {
      this.ensureMusicPlayback();
    }
  }

  /**
   * Starts, switches, or smoothly fades out a looping external music track (such as the
   * subway MP4 soundtrack). Volume follows masterVolume * musicVolume and mute settings.
   */
  setMusicTrack(src: string | null, targetVolume = 0.55): void {
    if (typeof window === 'undefined') return;
    this.musicTargetSrc = src;
    this.musicTargetVolume = targetVolume;

    if (!src) {
      this.fadeMusicTo(0, 420, () => {
        if (!this.musicTargetSrc && this.musicEl) {
          this.musicEl.pause();
        }
      });
      return;
    }

    if (!this.musicEl) {
      const el = new Audio();
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      el.setAttribute('playsinline', '');
      this.musicEl = el;
    }

    const currentSrc = this.musicEl.getAttribute('data-src');
    if (currentSrc !== src) {
      this.musicEl.pause();
      this.musicEl.src = src;
      this.musicEl.setAttribute('data-src', src);
      this.musicEl.currentTime = 0;
      this.musicEl.volume = 0;
    }

    if (!this.musicPaused) {
      this.ensureMusicPlayback();
    }
  }

  setMusicPaused(paused: boolean): void {
    this.musicPaused = paused;
    if (!this.musicEl) return;
    if (paused) {
      this.fadeMusicTo(0, 180, () => {
        if (this.musicPaused && this.musicEl) {
          this.musicEl.pause();
        }
      });
    } else if (this.musicTargetSrc) {
      this.ensureMusicPlayback();
    }
  }

  private getEffectiveMusicVolume(): number {
    if (this.settings.muted || !this.musicTargetSrc || this.musicPaused) return 0;
    return Math.max(
      0,
      Math.min(1, this.settings.masterVolume * this.settings.musicVolume * this.musicTargetVolume)
    );
  }

  private ensureMusicPlayback(): void {
    if (!this.musicEl || !this.musicTargetSrc || this.musicPaused) return;
    const targetVol = this.getEffectiveMusicVolume();
    if (this.musicEl.paused) {
      const playPromise = this.musicEl.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (!this.musicPaused && this.musicTargetSrc) {
              this.fadeMusicTo(this.getEffectiveMusicVolume(), 650);
            }
          })
          .catch(() => {
            // Autoplay blocked until next user gesture; unlock() will retry
          });
      } else {
        this.fadeMusicTo(targetVol, 650);
      }
    } else {
      this.fadeMusicTo(targetVol, 220);
    }
  }

  private fadeMusicTo(targetVol: number, durationMs: number, onComplete?: () => void): void {
    if (this.musicFadeRaf !== null) {
      cancelAnimationFrame(this.musicFadeRaf);
      this.musicFadeRaf = null;
    }
    const el = this.musicEl;
    if (!el) {
      onComplete?.();
      return;
    }
    const clampedTarget = Math.max(0, Math.min(1, targetVol));
    const startVol = el.volume;
    if (Math.abs(startVol - clampedTarget) < 0.005 || durationMs <= 0) {
      el.volume = clampedTarget;
      onComplete?.();
      return;
    }
    const startTime = performance.now();
    const tick = (now: number) => {
      if (this.musicEl !== el) return;
      const t = Math.min(1, (now - startTime) / durationMs);
      el.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * t));
      if (t < 1) {
        this.musicFadeRaf = requestAnimationFrame(tick);
      } else {
        this.musicFadeRaf = null;
        onComplete?.();
      }
    };
    this.musicFadeRaf = requestAnimationFrame(tick);
  }

  /**
   * Starts or smoothly fades out the procedural rainfall ambience used on the Opening Title screen.
   */
  setRainAmbience(active: boolean, targetVolume = 0.32): void {
    this.rainTargetActive = active;
    this.rainTargetVolume = targetVolume;

    if (!active) {
      if (this.context && this.rainGain) {
        const now = this.context.currentTime;
        this.rainGain.gain.cancelScheduledValues(now);
        this.rainGain.gain.setTargetAtTime(0.0001, now, 0.28);
      }
      return;
    }

    if (!this.context) {
      this.unlock();
    }
    if (this.context && this.context.state === 'running') {
      this.ensureRainLoopRunning();
    }
  }

  private ensureRainLoopRunning(): void {
    if (!this.context || !this.musicGain || this.context.state !== 'running') return;
    const ctx = this.context;
    const now = ctx.currentTime;

    if (!this.rainSource || !this.rainGain) {
      // Synthesize a 3.5-second seamless rainfall loop (pink-filtered steady wash + soft droplet patters)
      const duration = 3.5;
      const sampleCount = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(2, sampleCount, ctx.sampleRate);

      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < sampleCount; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.95 * b2 + white * 0.048;
          let sample = (b0 + b1 + b2 + white * 0.065) * 0.45;
          // Sparse crisp raindrop patters
          if (Math.random() < 0.0012) {
            sample += (Math.random() * 2 - 1) * 0.34;
          }
          data[i] = sample;
        }
        // Crossfade last 2048 samples into first 2048 for click-free looping
        const xf = Math.min(2048, Math.floor(sampleCount * 0.1));
        for (let i = 0; i < xf; i++) {
          const t = i / xf;
          data[i] = data[i] * t + data[sampleCount - xf + i] * (1 - t);
        }
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(2400, now);

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.setValueAtTime(180, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);

      source.connect(lowpass);
      lowpass.connect(highpass);
      highpass.connect(gain);
      gain.connect(this.musicGain);
      source.start(now);

      this.rainSource = source;
      this.rainGain = gain;
    }

    if (this.rainGain) {
      this.rainGain.gain.cancelScheduledValues(now);
      this.rainGain.gain.setTargetAtTime(
        this.rainTargetActive ? this.rainTargetVolume : 0.0001,
        now,
        0.55
      );
    }
  }

  updateSettings(settings: AudioVolumeSettings): void {
    this.settings = { ...settings };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (this.context && this.masterGain && this.sfxGain && this.musicGain) {
      const now = this.context.currentTime;
      const master = this.settings.muted ? 0 : this.settings.masterVolume;
      this.masterGain.gain.setTargetAtTime(master, now, 0.015);
      this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.015);
      this.musicGain.gain.setTargetAtTime(this.settings.musicVolume, now, 0.015);
    }
    if (this.musicEl) {
      this.fadeMusicTo(this.getEffectiveMusicVolume(), 120);
    }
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
    this.musicTargetSrc = null;
    if (this.musicFadeRaf !== null) {
      cancelAnimationFrame(this.musicFadeRaf);
      this.musicFadeRaf = null;
    }
    if (this.musicEl) {
      try {
        this.musicEl.pause();
        this.musicEl.src = '';
      } catch {
        // Ignore cleanup errors
      }
      this.musicEl = null;
    }
  }

  dispose(): void {
    this.stopMusic();
    if (this.rainSource) {
      try {
        this.rainSource.stop();
      } catch {
        // Already stopped
      }
      this.rainSource = null;
      this.rainGain = null;
    }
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
      case 'subway_brake': {
        // Metallic decelerating rail squeal + subtle low rumble
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(1480, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 1.15);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(volume * 0.22, now + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
        osc.start(now);
        osc.stop(now + 1.28);

        const hiss = ctx.createOscillator();
        const hissGain = ctx.createGain();
        hiss.type = 'triangle';
        hiss.frequency.setValueAtTime(220, now);
        hiss.frequency.exponentialRampToValueAtTime(58, now + 1.1);
        hiss.connect(hissGain);
        hissGain.connect(this.sfxGain);
        hissGain.gain.setValueAtTime(volume * 0.26, now);
        hissGain.gain.exponentialRampToValueAtTime(0.001, now + 1.18);
        hiss.start(now);
        hiss.stop(now + 1.2);
        break;
      }
      case 'subway_chime': {
        // Iconic two-tone descending subway station arrival chime (E5 -> C5)
        osc.type = 'sine';
        osc.frequency.setValueAtTime(659.25, now);
        osc.frequency.setValueAtTime(523.25, now + 0.22);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(volume * 0.52, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(volume * 0.16, now + 0.21);
        gain.gain.linearRampToValueAtTime(volume * 0.5, now + 0.235);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
        osc.start(now);
        osc.stop(now + 0.75);
        break;
      }
      case 'knife_glint_ting': {
        // Razor-crisp, high-pitched metallic steel ting (fundamental + inharmonic shimmer overtones)
        osc.type = 'sine';
        osc.frequency.setValueAtTime(3680, now);
        osc.frequency.exponentialRampToValueAtTime(3540, now + 0.2);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(volume * 0.52, now + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.21);
        osc.start(now);
        osc.stop(now + 0.22);

        // Sparkling upper steel overtone (~5520 Hz)
        const overtone1 = ctx.createOscillator();
        const overtone1Gain = ctx.createGain();
        overtone1.type = 'triangle';
        overtone1.frequency.setValueAtTime(5520, now);
        overtone1.frequency.exponentialRampToValueAtTime(5390, now + 0.16);
        overtone1.connect(overtone1Gain);
        overtone1Gain.connect(this.sfxGain);
        overtone1Gain.gain.setValueAtTime(0.0001, now);
        overtone1Gain.gain.linearRampToValueAtTime(volume * 0.3, now + 0.002);
        overtone1Gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.17);
        overtone1.start(now);
        overtone1.stop(now + 0.18);

        // Brilliant crisp high-end metallic ping (~7410 Hz)
        const overtone2 = ctx.createOscillator();
        const overtone2Gain = ctx.createGain();
        overtone2.type = 'sine';
        overtone2.frequency.setValueAtTime(7410, now);
        overtone2.connect(overtone2Gain);
        overtone2Gain.connect(this.sfxGain);
        overtone2Gain.gain.setValueAtTime(0.0001, now);
        overtone2Gain.gain.linearRampToValueAtTime(volume * 0.18, now + 0.002);
        overtone2Gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);
        overtone2.start(now);
        overtone2.stop(now + 0.12);
        break;
      }
      case 'lighter_flick': {
        // Metallic Zippo clink + crisp flint spark hiss
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(2480, now);
        osc.frequency.exponentialRampToValueAtTime(1180, now + 0.045);
        gain.gain.setValueAtTime(volume * 0.42, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        osc.start(now);
        osc.stop(now + 0.07);
        this.playFilteredNoise(now + 0.025, 0.09, 3200, 'bandpass', volume * 0.45);
        break;
      }
      case 'smoke_inhale': {
        // Soft warm ember crackle & slow draw
        osc.type = 'sine';
        osc.frequency.setValueAtTime(110, now);
        gain.gain.setValueAtTime(0.0001, now);
        osc.start(now);
        osc.stop(now + 0.02);
        this.playFilteredNoise(now, 0.28, 1650, 'bandpass', volume * 0.32);
        break;
      }
      case 'smoke_exhale': {
        // Quiet airy breath release into the night air
        osc.type = 'sine';
        osc.frequency.setValueAtTime(95, now);
        gain.gain.setValueAtTime(0.0001, now);
        osc.start(now);
        osc.stop(now + 0.02);
        this.playFilteredNoise(now, 0.38, 780, 'lowpass', volume * 0.34);
        break;
      }
      case 'pistol_shot': {
        // Crisp tactical semi-auto crack + low chest punch + metallic slide snap
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
        gain.gain.setValueAtTime(volume * 0.85, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.start(now);
        osc.stop(now + 0.12);
        this.playFilteredNoise(now, 0.09, 2600, 'bandpass', volume * 0.9);
        this.playFilteredNoise(now + 0.04, 0.14, 1100, 'lowpass', volume * 0.45);
        break;
      }
      case 'subway_door_slide': {
        // Pneumatic metro door latch click + brief steel rail slide swoosh
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(210, now + 0.08);
        gain.gain.setValueAtTime(volume * 0.32, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.1);
        this.playFilteredNoise(now + 0.02, 0.24, 920, 'bandpass', volume * 0.36);
        break;
      }
      case 'breather_hum': {
        // Low moody noir ambient swell giving the player a calm breather beat between brawls
        osc.type = 'sine';
        osc.frequency.setValueAtTime(73.42, now); // Low D2
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(volume * 0.38, now + 0.45);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 2.35);
        osc.start(now);
        osc.stop(now + 2.4);

        const fifth = ctx.createOscillator();
        const fifthGain = ctx.createGain();
        fifth.type = 'triangle';
        fifth.frequency.setValueAtTime(110, now); // A2 noir fifth
        fifth.connect(fifthGain);
        fifthGain.connect(this.musicGain ?? this.sfxGain);
        fifthGain.gain.setValueAtTime(0.001, now);
        fifthGain.gain.linearRampToValueAtTime(volume * 0.16, now + 0.65);
        fifthGain.gain.exponentialRampToValueAtTime(0.001, now + 2.35);
        fifth.start(now);
        fifth.stop(now + 2.4);
        break;
      }
      case 'neon_buzz': {
        // Subtle neon sign electrical sputter flicker
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(120, now);
        gain.gain.setValueAtTime(volume * 0.24, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        osc.start(now);
        osc.stop(now + 0.08);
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

  private playFilteredNoise(
    startTime: number,
    duration: number,
    frequency: number,
    filterType: BiquadFilterType,
    volume: number
  ): void {
    if (!this.context || !this.sfxGain) return;
    const ctx = this.context;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(frequency, startTime);
    filter.Q.setValueAtTime(filterType === 'bandpass' ? 2.2 : 0.8, startTime);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, startTime);
    nGain.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.05, duration * 0.25));
    nGain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);

    noise.start(startTime);
    noise.stop(startTime + duration + 0.02);
  }
}
