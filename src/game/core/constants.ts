export const GAME_CONFIG = {
  /** Logical 16:9 rendering resolution */
  LOGICAL_WIDTH: 1280,
  LOGICAL_HEIGHT: 720,
  ASPECT_RATIO: 16 / 9,

  /** Fixed simulation timestep (60 Hz) with clamped delta time */
  FIXED_DT: 1 / 60,
  MAX_FRAME_DT: 0.05,

  /** 2.5D physics constants */
  GRAVITY: 2150,
  DEFAULT_MOVE_SPEED_X: 340,
  DEFAULT_MOVE_SPEED_Z: 210,
  DEFAULT_JUMP_VELOCITY: 537,
  GROUND_FRICTION: 14,

  /** Input responsiveness */
  INPUT_BUFFER_SECONDS: 0.14,

  /** Default stage floor band in screen-projected Y coordinates */
  DEFAULT_FLOOR_Z_MIN: 455,
  DEFAULT_FLOOR_Z_MAX: 655,

  /** Camera tuning */
  CAMERA_FOLLOW_SMOOTHING: 7.5,
  CAMERA_LOOKAHEAD_X: 95,
  CAMERA_DEADZONE_X: 48,
  CAMERA_SHAKE_DECAY: 2.8,

  /** Palette tokens used by the rendering environment */
  PALETTE: {
    backdropDeep: '#0d0c0f',
    backdropMid: '#151318',
    horizonTint: '#231d24',
    floorBase: '#18151b',
    floorLine: 'rgba(242, 236, 228, 0.08)',
    floorBoundLine: 'rgba(201, 162, 91, 0.34)',
    guideGrid: 'rgba(242, 236, 228, 0.055)',
    crimson: '#c83a32',
    crimsonSoft: 'rgba(200, 58, 50, 0.28)',
    gold: '#c9a25b',
    goldSoft: 'rgba(201, 162, 91, 0.24)',
    parchment: '#f2ece4',
    parchmentMuted: 'rgba(242, 236, 228, 0.45)',
    shadow: 'rgba(5, 4, 7, 0.62)',
  },
} as const;
