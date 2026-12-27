// Exact repository asset paths (the 0-byte 003218 clip is intentionally excluded).
export const ASSETS = {
  chaserImage: 'RDT_20261228_0021018730463568127509992.webp',
  chaserAspect: 1080 / 1506,
  voiceClips: [
    'Screenrecording_20261228_003205 (trimmed by happyscribe.com).mp3',
    'Screenrecording_20261228_003231-[AudioTrimmer.com].mp3',
    'Screenrecording_20261228_003257-[AudioTrimmer.com].mp3',
    'Screenrecording_20261228_003313-[AudioTrimmer.com].mp3',
  ],
};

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
  jumpSpeed: 8.2,
  bhopGraceWindow: 0.14, // Skip friction right on landing when hopping cleanly.
  bhopBonusSpeed: 0.55,
  bhopMaxSpeed: 22.5,
  coyoteTime: 0.09,
  jumpBuffer: 0.13,
  trimpBoost: 1.18,
  stepHeight: 0.36,
  unitsPerMeter: 36, // Display speedometer in Source-like u/s.
};

export const MAP = {
  cellSize: 4.0,
  wallHeight: 4.2,
  gridSize: 28,
  ductClearance: 1.32, // Must slide/crouch underneath (eyeCrouch = 0.72).
  catwalkHeight: 2.4,
};

export const DIFFICULTIES = {
  chill: {
    id: 'chill',
    label: 'Chill',
    baseSpeed: 6.9,
    maxSpeed: 8.9,
    rampRate: 0.018,
    catchDist: 1.18,
    voiceVolume: 0.9,
  },
  classic: {
    id: 'classic',
    label: 'Classic',
    baseSpeed: 8.4,
    maxSpeed: 11.4,
    rampRate: 0.032,
    catchDist: 1.28,
    voiceVolume: 1.0,
  },
  relentless: {
    id: 'relentless',
    label: 'Relentless',
    baseSpeed: 9.8,
    maxSpeed: 13.6,
    rampRate: 0.048,
    catchDist: 1.36,
    voiceVolume: 1.0,
  },
};

export const DEFAULT_SETTINGS = {
  difficulty: 'classic',
  mouseSensitivity: 1.0,
  touchSensitivity: 1.0,
  autoBhop: true,
  autoSprint: false,
  fov: 82,
  showSpeedometer: true,
  showRadar: false,
  soundEnabled: true,
  voiceVolume: 0.95,
  sfxVolume: 0.55,
};
