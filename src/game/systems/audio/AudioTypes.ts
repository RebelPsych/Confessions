export type AudioChannel = 'sfx' | 'music';

export interface AudioCueDefinition {
  id: string;
  channel: AudioChannel;
  /** Optional external audio file URL for future recorded SFX/music */
  src?: string;
  defaultVolume?: number;
}

export interface AudioVolumeSettings {
  muted: boolean;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
}
