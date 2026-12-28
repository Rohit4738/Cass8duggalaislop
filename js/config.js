// Exact repository asset paths (11 @duggalsaab007 Shorts cuts + 4 normalized old Screenrecording clips).
export const ASSETS = {
  bots: {
    horror: {
      id: 'horror',
      label: 'Horror',
      image: 'RDT_20261228_0021018730463568127509992.webp',
      aspect: 1080 / 1506,
      height: 3.05,
      tint: 0xffffff,
    },
    freaky: {
      id: 'freaky',
      label: 'Freaky',
      image: 'file_0000000015c482118aadd123cc5e1536.png',
      aspect: 1523 / 1033,
      height: 2.25,
      tint: 0xffffff,
    },
  },
  // Legacy alias kept for compatibility
  chaserImage: 'RDT_20261228_0021018730463568127509992.webp',
  chaserAspect: 1080 / 1506,
  voiceClips: [
    'audio/epic_1.mp3',
    'audio/epic_2.mp3',
    'audio/epic_4.mp3',
    'audio/epic_game.mp3',
    'audio/epic_games_1.mp3',
    'audio/epic_games_2.mp3',
    'audio/mystery_game_1.mp3',
    'audio/mystery_game_2.mp3',
    'audio/mystery_game_3.mp3',
    'audio/epic_mystery_game.mp3',
    'audio/epic_free_mystery_game.mp3',
    'audio/old_1.mp3',
    'audio/old_2.mp3',
    'audio/old_3.mp3',
    'audio/old_4.mp3',
  ],
};

export const MAPS = [
  {
    id: 'hotel',
    label: 'Hotel',
    shortDesc: '3-story liminal atrium hotel',
    bgColor: 0x1b110f,
    fogColor: 0x2c1b16,
    fogDensity: 0.025,
    hemiSky: 0xffd7a8,
    hemiGround: 0x3b1d1c,
    hemiIntensity: 0.94,
    exposure: 1.16,
    grade: 'contrast(1.06) saturate(1.08) sepia(0.08)',
  },
  {
    id: 'backrooms',
    label: 'Backrooms',
    shortDesc: 'Huge mono-yellow labyrinth',
    bgColor: 0x2a2415,
    fogColor: 0x4b4227,
    fogDensity: 0.029,
    hemiSky: 0xf3e4b2,
    hemiGround: 0x3b3421,
    hemiIntensity: 0.9,
    exposure: 1.1,
    grade: 'contrast(1.08) saturate(0.9) sepia(0.14)',
  },
  {
    id: 'mall',
    label: 'Mall',
    shortDesc: '2-floor cross-wing shopping plaza',
    bgColor: 0x1b2426,
    fogColor: 0x334548,
    fogDensity: 0.022,
    hemiSky: 0xd9f2f2,
    hemiGround: 0x313c3e,
    hemiIntensity: 0.98,
    exposure: 1.12,
    grade: 'contrast(1.05) saturate(0.88) hue-rotate(-6deg)',
  },
  {
    id: 'garage',
    label: 'Garage',
    shortDesc: '2-deck concrete parking lot',
    bgColor: 0x191815,
    fogColor: 0x2c2a24,
    fogDensity: 0.026,
    hemiSky: 0xf0d6a3,
    hemiGround: 0x262522,
    hemiIntensity: 0.88,
    exposure: 1.14,
    grade: 'contrast(1.1) saturate(0.86) sepia(0.06)',
  },
];

// Source / Nico's Nextbots inspired movement constants (meters/second scale).
export const PHYSICS = {
  gravity: 21.5,
  playerRadius: 0.42,
  standHeight: 1.72,
  crouchHeight: 0.86,
  eyeStand: 1.56,
  eyeCrouch: 0.72,
  walkSpeed: 6.4,
  sprintSpeed: 9.8,
  crouchSpeed: 3.6,
  slideMinSpeed: 7.2,
  slideBoost: 4.8,
  slideMaxSpeed: 17.5,
  slideFriction: 3.1,
  slideEndSlow: 0.82,
  slideDurationMax: 1.05,
  slideCooldown: 0.28,
  groundAccel: 13.5,
  groundFriction: 7.2,
  stopSpeed: 2.6,
  airAccel: 16.0,
  airWishCap: 1.38, // Tight cap for genuine Source air-strafe speed gains.
  jumpSpeed: 8.6,
  bhopGraceWindow: 0.14, // Skip friction right on landing when hopping cleanly.
  bhopBonusSpeed: 0.55,
  bhopMaxSpeed: 23.0,
  coyoteTime: 0.09,
  jumpBuffer: 0.13,
  trimpBoost: 1.18,
  stepHeight: 0.42,
  unitsPerMeter: 36, // Display speedometer in Source-like u/s.
};

export const MAP = {
  cellSize: 4.0,
  floorHeight: 4.0,
  wallHeight: 4.0,
  ductClearance: 1.32, // Must slide/crouch underneath (eyeCrouch = 0.72).
  railingHeight: 1.05, // Low balcony rail — can jump over to drop down floors!
};

export const DIFFICULTIES = {
  chill: {
    id: 'chill',
    label: 'Chill',
    baseSpeed: 6.9,
    maxSpeed: 8.9,
    rampRate: 0.018,
    catchDist: 1.22,
    voiceVolume: 0.9,
  },
  classic: {
    id: 'classic',
    label: 'Classic',
    baseSpeed: 8.4,
    maxSpeed: 11.4,
    rampRate: 0.032,
    catchDist: 1.32,
    voiceVolume: 1.0,
  },
  relentless: {
    id: 'relentless',
    label: 'Relentless',
    baseSpeed: 9.8,
    maxSpeed: 13.6,
    rampRate: 0.048,
    catchDist: 1.4,
    voiceVolume: 1.0,
  },
};

export const DEFAULT_SETTINGS = {
  mapId: 'hotel',
  botMode: 'horror', // 'horror' | 'freaky' | 'both'
  difficulty: 'classic',
  graphics: 'auto', // 'auto' | 'cinematic' | 'performance'
  mouseSensitivity: 1.0,
  touchSensitivity: 1.0,
  autoBhop: true,
  autoSprint: false,
  autoFullscreen: true,
  eventsEnabled: true,
  threatArrow: true,
  fov: 82,
  showSpeedometer: true,
  showRadar: false,
  soundEnabled: true,
  voiceVolume: 0.95,
  sfxVolume: 0.55,
};
