export const GAME_CONFIG = {
  /** Logical 16:9 rendering resolution & 40 virtual-pixel UI safe zone margin */
  LOGICAL_WIDTH: 1280,
  LOGICAL_HEIGHT: 720,
  ASPECT_RATIO: 16 / 9,
  SAFE_ZONE_MARGIN_PX: 40,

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
  CAMERA_LOCK_SMOOTHING: 10.5,
  CAMERA_LOOKAHEAD_X: 95,
  CAMERA_DEADZONE_X: 48,
  CAMERA_SHAKE_DECAY: 3.6,

  /** Unified Neo-Noir Dark & Neon palette tokens */
  PALETTE: {
    backdropDeep: '#05050a',
    backdropMid: '#0b0c16',
    horizonTint: '#161124',
    floorBase: '#0d0c16',
    floorLine: 'rgba(0, 229, 255, 0.09)',
    floorBoundLine: 'rgba(255, 46, 168, 0.36)',
    guideGrid: 'rgba(148, 163, 184, 0.06)',
    crimson: '#ff1e56',
    crimsonSoft: 'rgba(255, 30, 86, 0.32)',
    magenta: '#ff2ea8',
    cyan: '#00e5ff',
    gold: '#f5b841',
    goldSoft: 'rgba(245, 184, 65, 0.28)',
    parchment: '#eef2f8',
    parchmentMuted: 'rgba(203, 213, 225, 0.56)',
    shadow: 'rgba(3, 3, 9, 0.72)',
  },
} as const;
