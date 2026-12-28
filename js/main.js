import * as THREE from '../vendor/three.module.js';
import { DEFAULT_SETTINGS, DIFFICULTIES, MAPS } from './config.js?v=4';
import { createTextures } from './textures.js?v=4';
import { buildArena } from './map.js?v=4';
import { PlayerPhysics } from './physics.js?v=4';
import { NextbotChaser } from './chaser.js?v=4';
import { GameAudio } from './audio.js?v=4';
import { InputController } from './controls.js?v=4';

const STORAGE_KEY = 'chase_rdt_settings_v2';
const BEST_KEY = 'chase_rdt_best_v2';

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : { ...fallback };
  } catch {
    return { ...fallback };
  }
}

function saveJSON(key, obj) {
  try {
    localStorage.setItem(key, JSON.stringify(obj));
  } catch {}
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

function getMapPreset(mapId) {
  return MAPS.find((m) => m.id === mapId) || MAPS[0];
}

class GameApp {
  constructor() {
    this.state = 'title'; // 'title' | 'playing' | 'paused' | 'dead'
    this.settings = loadJSON(STORAGE_KEY, DEFAULT_SETTINGS);
    if (!MAPS.some((m) => m.id === this.settings.mapId)) {
      this.settings.mapId = 'hotel';
    }
    if (!['horror', 'freaky', 'both'].includes(this.settings.botMode)) {
      this.settings.botMode = 'horror';
    }
    if (!['auto', 'cinematic', 'performance'].includes(this.settings.graphics)) {
      this.settings.graphics = 'auto';
    }
    this.effectiveQuality = this._resolveQuality();
    this.bestByMap = loadJSON(BEST_KEY, {});

    this.survivalTime = 0;
    this.elapsedTime = 0;
    this.deathTimer = 0;
    this.flashlightOn = false;
    this.quickTurnRemaining = 0;
    this.toastTimer = 0;
    this.score = 0;
    this.nextSurvivalBonusAt = 10;
    this.closeCallCooldown = 0;
    this.bloodMoonActive = false;
    this.bloodMoonTimer = 0;
    this.nextEventAt = 38;
    this.heartbeatTimer = 0;
    this.eventBannerTimer = 0;
    this.glitchFlashTimer = 0;
    this.currentMotionBlur = 0;

    this.lastFrameTime = performance.now();
    this.accumulator = 0;

    this._cacheDOM();
    this._syncViewportHeight();
    this._initRenderer();
    this._initWorld();
    this._initControlsAndAudio();
    this._bindUI();
    this._applySettingsToUI();

    window.addEventListener('resize', () => this._handleResize());
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => this._handleResize());
    }
    requestAnimationFrame((t) => this._loop(t));
  }

  _resolveQuality() {
    if (this.settings.graphics === 'cinematic' || this.settings.graphics === 'performance') {
      return this.settings.graphics;
    }
    return window.matchMedia('(pointer: coarse)').matches ? 'performance' : 'cinematic';
  }

  _getMapBest(mapId = this.settings.mapId) {
    return this.bestByMap[mapId] || { time: 0, score: 0, speed: 0, bhop: 0 };
  }

  _cacheDOM() {
    this.canvas = document.getElementById('game-canvas');
    this.titleScreen = document.getElementById('title-screen');
    this.pauseScreen = document.getElementById('pause-screen');
    this.deathScreen = document.getElementById('death-screen');
    this.iosHint = document.getElementById('ios-fs-hint');
    this.hud = document.getElementById('hud');
    this.mobileControls = document.getElementById('mobile-controls');

    this.hudTimer = document.getElementById('hud-timer');
    this.hudScore = document.getElementById('hud-score');
    this.hudSpeedWrap = document.getElementById('hud-speed-wrap');
    this.hudSpeed = document.getElementById('hud-speed');
    this.hudBhop = document.getElementById('hud-bhop');
    this.hudToast = document.getElementById('hud-toast');
    this.hudEvent = document.getElementById('hud-event');
    this.hudDist = document.getElementById('hud-dist');
    this.hudFloor = document.getElementById('hud-floor');
    this.hudMapLabel = document.getElementById('hud-map-label');
    this.hudLightDot = document.getElementById('hud-light-dot');
    this.threatArrow = document.getElementById('threat-arrow');
    this.speedLines = document.getElementById('speed-lines');
    this.motionBlur = document.getElementById('motion-blur');
    this.filmGrain = document.getElementById('film-grain');
    this.proxVignette = document.getElementById('prox-vignette');
    this.bloodVignette = document.getElementById('blood-vignette');
    this.staticOverlay = document.getElementById('static-overlay');
    this.flashOverlay = document.getElementById('flash-overlay');
    this.radarCanvas = document.getElementById('radar-canvas');
    this.radarCtx = this.radarCanvas ? this.radarCanvas.getContext('2d') : null;

    this.deathTime = document.getElementById('death-time');
    this.deathBest = document.getElementById('death-best');
    this.deathScore = document.getElementById('death-score');
    this.deathSpeed = document.getElementById('death-speed');
    this.deathBhop = document.getElementById('death-bhop');
    this.deathNewBest = document.getElementById('death-new-best');
    this.deathMapName = document.getElementById('death-map-name');
    this.titleBest = document.getElementById('title-best');

    this.btnPlay = document.getElementById('btn-play');
    this.btnResume = document.getElementById('btn-resume');
    this.btnPauseRestart = document.getElementById('btn-pause-restart');
    this.btnPauseTitle = document.getElementById('btn-pause-title');
    this.btnRetry = document.getElementById('btn-retry');
    this.btnDeathTitle = document.getElementById('btn-death-title');
    this.btnHudPause = document.getElementById('btn-hud-pause');
    this.btnHudFs = document.getElementById('btn-hud-fs');
    this.btnTitleFs = document.getElementById('btn-title-fs');
    this.btnIosClose = document.getElementById('btn-ios-close');
  }

  _syncViewportHeight() {
    const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    document.documentElement.style.setProperty('--app-height', `${Math.round(h)}px`);
  }

  _initRenderer() {
    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !isCoarse,
      powerPreference: 'high-performance',
    });
    const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarse ? 1.5 : 2));
    this.renderer.setSize(vw, vh);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = this.effectiveQuality === 'cinematic';
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1b1210);
    this.scene.fog = new THREE.FogExp2(0x2d1c17, 0.025);

    this.camera = new THREE.PerspectiveCamera(
      this.settings.fov,
      vw / Math.max(1, vh),
      0.1,
      120
    );
    this.camera.rotation.order = 'YXZ';

    this.hemiLight = new THREE.HemisphereLight(0xffd7a8, 0x3b1d1c, 0.92);
    this.scene.add(this.hemiLight);

    // Handheld flashlight attached to camera
    this.flashlight = new THREE.SpotLight(0xfff4d6, 0, 38, Math.PI * 0.25, 0.55, 1.25);
    this.flashlight.position.set(0.18, -0.14, 0);
    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, -0.05, -8);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;
    this.scene.add(this.camera);
  }

  _initWorld() {
    this.textures = createTextures(this.renderer);
    this.audio = new GameAudio();
    this.audio.setSettings(this.settings);

    const preset = getMapPreset(this.settings.mapId);
    this._applyMapAtmosphere(preset, false);
    this.arena = buildArena(this.scene, this.textures, preset.id, { quality: this.effectiveQuality });
    this.renderer.shadowMap.needsUpdate = this.effectiveQuality === 'cinematic';

    this.player = new PlayerPhysics(this.arena, {
      onFootstep: (sp, isConc) => this.audio.playFootstep(sp, isConc),
      onLand: (impact, isConc) => this.audio.playLand(impact, isConc),
      onJump: () => this.audio.playJump(),
      onSlide: () => this.audio.playSlide(),
      onBhop: (chain, fromSlide) => {
        this.audio.playBhopTick(chain);
        if (fromSlide) {
          this._addScore(15, 'REDIRECT', 2);
        } else if (chain > 0 && chain % 5 === 0) {
          this._addScore(Math.min(50, chain * 2), `BHOP x${chain}`, 3);
        }
      },
      onTrimp: () => {
        this.audio.playTrimpWhoosh();
        this._addScore(25, 'TRIMP', 4);
      },
      onDoorKick: (slid) => {
        this.audio.playDoorKick(slid);
        this._addScore(slid ? 20 : 15, slid ? 'DOOR SMASH' : 'DOOR KICK', 1);
      },
    });

    const onGlitch = () => {
      this.audio.playGlitchMaterialize();
      this.glitchFlashTimer = 0.55;
    };

    this.chaser = new NextbotChaser(this.scene, this.arena, {
      botId: this.settings.botMode === 'freaky' ? 'freaky' : 'horror',
      speedScale: 1.0,
      onGlitchMaterialize: onGlitch,
      aoTexture: this.textures.aoShadow,
    });
    this.secondaryChaser = new NextbotChaser(this.scene, this.arena, {
      botId: 'freaky',
      speedScale: 0.94,
      onGlitchMaterialize: onGlitch,
      aoTexture: this.textures.aoShadow,
    });
    this._syncBotMode(false);
    this._setupTitlePose();
  }

  _syncBotMode(respawnInPlay = true) {
    const mode = this.settings.botMode;
    if (mode === 'horror') {
      this.chaser.setBotType('horror');
      this.chaser.setActive(true);
      this.secondaryChaser.setActive(false);
    } else if (mode === 'freaky') {
      this.chaser.setBotType('freaky');
      this.chaser.setActive(true);
      this.secondaryChaser.setActive(false);
    } else {
      this.chaser.setBotType('horror');
      this.chaser.setActive(true);
      this.secondaryChaser.setBotType('freaky');
      this.secondaryChaser.setActive(true);
      if (respawnInPlay && this.state === 'playing') {
        this.secondaryChaser.reset(this.player.x, this.player.y, this.player.z, [
          { x: this.chaser.x, z: this.chaser.z },
        ]);
      }
    }
  }

  _applyMapAtmosphere(preset, bloodMoon) {
    if (bloodMoon) {
      this.scene.background.setHex(0x1a0808);
      this.scene.fog.color.setHex(0x3a0e0d);
      this.scene.fog.density = preset.fogDensity + 0.01;
      this.hemiLight.color.setHex(0xff7766);
      this.hemiLight.groundColor.setHex(0x280808);
      this.hemiLight.intensity = preset.hemiIntensity * 0.72;
      this.canvas.style.filter = 'contrast(1.16) saturate(1.18) hue-rotate(-14deg)';
    } else {
      this.scene.background.setHex(preset.bgColor);
      this.scene.fog.color.setHex(preset.fogColor);
      this.scene.fog.density = preset.fogDensity;
      this.hemiLight.color.setHex(preset.hemiSky);
      this.hemiLight.groundColor.setHex(preset.hemiGround);
      this.hemiLight.intensity = preset.hemiIntensity;
      this.renderer.toneMappingExposure = preset.exposure;
      this.canvas.style.filter = preset.grade || '';
    }
  }

  setGraphics(mode) {
    if (!['auto', 'cinematic', 'performance'].includes(mode)) return;
    if (mode === this.settings.graphics) return;
    this.settings.graphics = mode;
    saveJSON(STORAGE_KEY, this.settings);
    const nextQuality = this._resolveQuality();
    if (nextQuality !== this.effectiveQuality) {
      this.effectiveQuality = nextQuality;
      this.renderer.shadowMap.enabled = this.effectiveQuality === 'cinematic';
      this.renderer.shadowMap.needsUpdate = true;

      const preset = getMapPreset(this.settings.mapId);
      if (this.arena) this.arena.dispose();
      this.arena = buildArena(this.scene, this.textures, preset.id, { quality: this.effectiveQuality });
      this.renderer.shadowMap.needsUpdate = this.effectiveQuality === 'cinematic';
      this._applyMapAtmosphere(preset, this.bloodMoonActive);
      this.player.arena = this.arena;
      this.chaser.setArena(this.arena);
      this.secondaryChaser.setArena(this.arena);
      if (this.state === 'title') {
        this._setupTitlePose();
      }
    }
    this._applySettingsToUI();
  }

  switchMap(mapId) {
    if (!MAPS.some((m) => m.id === mapId)) return;
    if (mapId === this.settings.mapId) return;
    this.settings.mapId = mapId;
    saveJSON(STORAGE_KEY, this.settings);

    const preset = getMapPreset(mapId);
    if (this.arena) this.arena.dispose();
    this.arena = buildArena(this.scene, this.textures, mapId, { quality: this.effectiveQuality });
    this.renderer.shadowMap.needsUpdate = this.effectiveQuality === 'cinematic';
    this._applyMapAtmosphere(preset, false);
    this.player.arena = this.arena;
    this.player.reset();
    this.chaser.setArena(this.arena);
    this.secondaryChaser.setArena(this.arena);
    this.chaser.reset(this.player.x, this.player.y, this.player.z);
    this.secondaryChaser.reset(this.player.x, this.player.y, this.player.z, [
      { x: this.chaser.x, z: this.chaser.z },
    ]);
    this._syncBotMode(false);
    this._applySettingsToUI();

    if (this.state === 'title') {
      this._setupTitlePose();
    } else if (this.state === 'paused') {
      this.startGame(false);
    }
  }

  _initControlsAndAudio() {
    this.controls = new InputController(this.canvas, {
      joyZone: document.getElementById('joy-zone'),
      joyBase: document.getElementById('joy-base'),
      joyKnob: document.getElementById('joy-knob'),
      lookZone: document.getElementById('look-zone'),
      btnJump: document.getElementById('btn-jump'),
      btnSlide: document.getElementById('btn-slide'),
      btnLight: document.getElementById('btn-light'),
      btnFlip: document.getElementById('btn-flip'),
    });
    this.controls.isPlaying = () => this.state === 'playing';
    this.controls.onFlashlight = () => this.toggleFlashlight();
    this.controls.onPauseToggle = () => {
      if (this.state === 'playing') this.pauseGame();
      else if (this.state === 'paused') this.resumeGame();
    };
    this.controls.onRestart = () => {
      if (this.state === 'playing' || this.state === 'paused' || this.state === 'dead') {
        this.startGame(false);
      }
    };
    this.controls.onPointerLockLost = () => {
      if (this.state === 'playing' && !this.controls.isTouchDevice) {
        this.pauseGame();
      }
    };
  }

  _bindUI() {
    // CRITICAL mobile Chrome fix: call fullscreen SYNCHRONOUSLY inside click handler
    // before any await so transient user activation is preserved!
    this.btnPlay.addEventListener('click', () => {
      if (this.controls.isTouchDevice && this.settings.autoFullscreen) {
        this._requestFullscreenSync(true);
      }
      this.startGame(true);
    });
    this.btnResume.addEventListener('click', () => {
      if (this.controls.isTouchDevice && this.settings.autoFullscreen) {
        this._requestFullscreenSync(true);
      }
      this.resumeGame();
    });
    this.btnPauseRestart.addEventListener('click', () => this.startGame(false));
    this.btnPauseTitle.addEventListener('click', () => this.goTitle());
    this.btnRetry.addEventListener('click', () => this.startGame(false));
    this.btnDeathTitle.addEventListener('click', () => this.goTitle());
    this.btnHudPause.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.state === 'playing') this.pauseGame();
    });
    if (this.btnHudFs) {
      this.btnHudFs.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleFullscreen();
      });
    }
    if (this.btnTitleFs) {
      this.btnTitleFs.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleFullscreen();
      });
    }
    if (this.btnIosClose && this.iosHint) {
      this.btnIosClose.addEventListener('click', () => {
        this.iosHint.classList.remove('is-visible');
      });
    }

    const syncFs = () => {
      const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      document.body.classList.toggle('is-fullscreen', isFs);
      if (this.btnTitleFs) {
        this.btnTitleFs.textContent = isFs ? 'EXIT FULL' : 'FULLSCREEN';
      }
      this._handleResize();
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    window.addEventListener('orientationchange', () => {
      setTimeout(() => this._handleResize(), 120);
      setTimeout(() => this._handleResize(), 320);
    });
    syncFs();

    // Difficulty buttons
    document.querySelectorAll('[data-difficulty]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settings.difficulty = btn.dataset.difficulty;
        saveJSON(STORAGE_KEY, this.settings);
        this._applySettingsToUI();
      });
    });

    // Map selector buttons (Title + Pause)
    document.querySelectorAll('[data-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.switchMap(btn.dataset.map);
      });
    });

    // Nextbot mode selector (Horror | Freaky | Both)
    document.querySelectorAll('[data-bot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settings.botMode = btn.dataset.bot;
        saveJSON(STORAGE_KEY, this.settings);
        this._syncBotMode(true);
        if (this.state === 'title') this._setupTitlePose();
        this._applySettingsToUI();
      });
    });

    // Graphics quality selector (Auto | Cinematic | Performance)
    document.querySelectorAll('[data-graphics]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setGraphics(btn.dataset.graphics);
      });
    });

    const bindRange = (id, key, fmtId, fmtFn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', () => {
        this.settings[key] = parseFloat(el.value);
        saveJSON(STORAGE_KEY, this.settings);
        this._applySettingsToUI();
        if (fmtId && fmtFn) {
          const out = document.getElementById(fmtId);
          if (out) out.textContent = fmtFn(this.settings[key]);
        }
      });
    };
    const bindToggle = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', () => {
        this.settings[key] = el.checked;
        saveJSON(STORAGE_KEY, this.settings);
        this._applySettingsToUI();
      });
    };

    bindRange('set-mouse', 'mouseSensitivity', 'val-mouse', (v) => `${v.toFixed(1)}x`);
    bindRange('set-touch', 'touchSensitivity', 'val-touch', (v) => `${v.toFixed(1)}x`);
    bindRange('set-fov', 'fov', 'val-fov', (v) => `${Math.round(v)}°`);
    bindRange('set-voice', 'voiceVolume', 'val-voice', (v) => `${Math.round(v * 100)}%`);
    bindToggle('set-autobhop', 'autoBhop');
    bindToggle('set-autosprint', 'autoSprint');
    bindToggle('set-autofull', 'autoFullscreen');
    bindToggle('set-events', 'eventsEnabled');
    bindToggle('set-threat', 'threatArrow');
    bindToggle('set-speedo', 'showSpeedometer');
    bindToggle('set-radar', 'showRadar');
    bindToggle('set-sound', 'soundEnabled');
  }

  _applySettingsToUI() {
    this.controls.mouseSensitivity = this.settings.mouseSensitivity;
    this.controls.touchSensitivity = this.settings.touchSensitivity;
    this.audio.setSettings(this.settings);
    document.body.classList.toggle('gfx-cinematic', this.effectiveQuality === 'cinematic');

    document.querySelectorAll('[data-difficulty]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.difficulty === this.settings.difficulty);
    });
    document.querySelectorAll('[data-map]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.map === this.settings.mapId);
    });
    document.querySelectorAll('[data-bot]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.bot === this.settings.botMode);
    });
    document.querySelectorAll('[data-graphics]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.graphics === this.settings.graphics);
    });

    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = String(v);
    };
    const setCheck = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.checked = !!v;
    };
    const setTxt = (id, t) => {
      const el = document.getElementById(id);
      if (el) el.textContent = t;
    };

    setVal('set-mouse', this.settings.mouseSensitivity);
    setTxt('val-mouse', `${this.settings.mouseSensitivity.toFixed(1)}x`);
    setVal('set-touch', this.settings.touchSensitivity);
    setTxt('val-touch', `${this.settings.touchSensitivity.toFixed(1)}x`);
    setVal('set-fov', this.settings.fov);
    setTxt('val-fov', `${Math.round(this.settings.fov)}°`);
    setVal('set-voice', this.settings.voiceVolume);
    setTxt('val-voice', `${Math.round(this.settings.voiceVolume * 100)}%`);
    setCheck('set-autobhop', this.settings.autoBhop);
    setCheck('set-autosprint', this.settings.autoSprint);
    setCheck('set-autofull', this.settings.autoFullscreen);
    setCheck('set-events', this.settings.eventsEnabled);
    setCheck('set-threat', this.settings.threatArrow);
    setCheck('set-speedo', this.settings.showSpeedometer);
    setCheck('set-radar', this.settings.showRadar);
    setCheck('set-sound', this.settings.soundEnabled);

    if (this.hudSpeedWrap) {
      this.hudSpeedWrap.style.display = this.settings.showSpeedometer ? '' : 'none';
    }
    if (this.radarCanvas) {
      this.radarCanvas.style.display = this.settings.showRadar ? 'block' : 'none';
    }
    const preset = getMapPreset(this.settings.mapId);
    if (this.hudMapLabel) {
      this.hudMapLabel.textContent = preset.label.toUpperCase();
    }
    if (this.hudFloor) {
      this.hudFloor.style.display = this.arena.numFloors > 1 ? '' : 'none';
    }
    const best = this._getMapBest(this.settings.mapId);
    if (this.titleBest) {
      this.titleBest.textContent =
        best.time > 0
          ? `${preset.label.toUpperCase()} · BEST ${formatTime(best.time)}`
          : `${preset.label.toUpperCase()} · FIRST RUN`;
    }
  }

  _setupTitlePose() {
    const tc = this.arena.titleCam;
    this.camera.position.set(tc.x, tc.y, tc.z);
    this.camera.rotation.set(-0.02, 0.04, 0);
    if (this.settings.botMode === 'both') {
      this.chaser.placeForTitlePreview(tc.chaserX - 2.6, tc.chaserY, tc.chaserZ, tc.x, tc.y, tc.z);
      this.secondaryChaser.setActive(true);
      this.secondaryChaser.placeForTitlePreview(
        tc.chaserX + 2.6,
        tc.chaserY,
        tc.chaserZ - 1.5,
        tc.x,
        tc.y,
        tc.z
      );
    } else {
      this.chaser.placeForTitlePreview(tc.chaserX, tc.chaserY, tc.chaserZ, tc.x, tc.y, tc.z);
      this.secondaryChaser.setActive(false);
    }
  }

  _setScreens(mode) {
    this.state = mode;
    this.titleScreen.classList.toggle('is-visible', mode === 'title');
    this.pauseScreen.classList.toggle('is-visible', mode === 'paused');
    this.deathScreen.classList.toggle('is-visible', mode === 'dead');
    this.hud.classList.toggle('is-visible', mode === 'playing');
    this.mobileControls.classList.toggle('is-visible', mode === 'playing');
  }

  startGame(tryLockPointer = true) {
    this.audio.unlock();
    this.player.reset();
    this._syncBotMode(false);
    this.chaser.reset(this.player.x, this.player.y, this.player.z);
    if (this.secondaryChaser.active) {
      this.secondaryChaser.reset(this.player.x, this.player.y, this.player.z, [
        { x: this.chaser.x, z: this.chaser.z },
      ]);
    }
    this.audio.resetScheduler();

    this.survivalTime = 0;
    this.score = 0;
    this.nextSurvivalBonusAt = 10;
    this.closeCallCooldown = 0;
    this.bloodMoonActive = false;
    this.bloodMoonTimer = 0;
    this.nextEventAt = 38;
    this.eventBannerTimer = 0;
    this.glitchFlashTimer = 0;
    this.deathTimer = 0;
    this.quickTurnRemaining = 0;
    this.toastTimer = 0;
    this.heartbeatTimer = 0;
    this.accumulator = 0;

    this._applyMapAtmosphere(getMapPreset(this.settings.mapId), false);
    this.proxVignette.style.opacity = '0';
    this.bloodVignette.style.opacity = '0';
    this.staticOverlay.style.opacity = '0';
    this.flashOverlay.style.opacity = '0';
    this.speedLines.style.opacity = '0';
    this.currentMotionBlur = 0;
    if (this.motionBlur) this.motionBlur.style.opacity = '0';
    this.hudBhop.textContent = '';
    this.hudToast.textContent = '';
    this.hudEvent.classList.remove('is-shown');
    this.hudScore.textContent = '0';
    this._setScreens('playing');
    if (tryLockPointer && !this.controls.isTouchDevice) {
      this.controls.requestPointerLock();
    }
  }

  pauseGame() {
    this.audio.stopChaserVoices();
    this.controls.exitPointerLock();
    this._setScreens('paused');
  }

  resumeGame() {
    this.audio.unlock();
    this._setScreens('playing');
    if (!this.controls.isTouchDevice) {
      this.controls.requestPointerLock();
    }
  }

  goTitle() {
    this.audio.stopChaserVoices();
    this.controls.exitPointerLock();
    this.bloodMoonActive = false;
    this._applyMapAtmosphere(getMapPreset(this.settings.mapId), false);
    this.proxVignette.style.opacity = '0';
    this.bloodVignette.style.opacity = '0';
    this.staticOverlay.style.opacity = '0';
    this.speedLines.style.opacity = '0';
    this.currentMotionBlur = 0;
    if (this.motionBlur) this.motionBlur.style.opacity = '0';
    this.threatArrow.style.opacity = '0';
    this._setupTitlePose();
    this._applySettingsToUI();
    this._setScreens('title');
  }

  toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    this.flashlight.intensity = this.flashlightOn ? 52 : 0;
    if (this.hudLightDot) {
      this.hudLightDot.classList.toggle('is-on', this.flashlightOn);
    }
    this.audio.playFlashlightClick(this.flashlightOn);
  }

  _isIOS() {
    return (
      /iPad|iPhone|iPod/.test(navigator.userAgent) &&
      !window.MSStream &&
      !window.navigator.standalone
    );
  }

  // Must be called SYNCHRONOUSLY inside user gesture handlers for mobile Chrome!
  _requestFullscreenSync(silent = false) {
    const doc = document;
    if (doc.fullscreenElement || doc.webkitFullscreenElement) return true;
    const candidates = [doc.documentElement, document.getElementById('app')];
    for (const el of candidates) {
      if (!el) continue;
      if (el.requestFullscreen) {
        try {
          const p = el.requestFullscreen({ navigationUI: 'hide' });
          if (p && typeof p.then === 'function') {
            p.then(() => {
              this._tryLockLandscape();
            }).catch(() => {
              // Fallback without options dict (older Android WebViews)
              try {
                const p2 = el.requestFullscreen();
                if (p2 && typeof p2.then === 'function') {
                  p2.then(() => this._tryLockLandscape()).catch(() => {});
                }
              } catch {}
            });
          }
          return true;
        } catch {
          try {
            el.requestFullscreen();
            return true;
          } catch {}
        }
      }
      if (el.webkitRequestFullscreen) {
        try {
          el.webkitRequestFullscreen();
          return true;
        } catch {}
      }
    }
    if (!silent) {
      if (this._isIOS() && this.iosHint) {
        this.iosHint.classList.add('is-visible');
      } else {
        this._showToast('FULLSCREEN UNAVAILABLE');
      }
    }
    return false;
  }

  _tryLockLandscape() {
    if (this.controls.isTouchDevice && screen.orientation && screen.orientation.lock) {
      try {
        const p = screen.orientation.lock('landscape');
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {}
    }
  }

  toggleFullscreen() {
    const doc = document;
    const isFs = !!(doc.fullscreenElement || doc.webkitFullscreenElement);
    if (isFs) {
      try {
        if (doc.exitFullscreen) doc.exitFullscreen().catch?.(() => {});
        else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
      } catch {}
      if (screen.orientation && screen.orientation.unlock) {
        try { screen.orientation.unlock(); } catch {}
      }
    } else {
      this._requestFullscreenSync(false);
    }
  }

  _addScore(points, label, chimeBoost = 0) {
    this.score += points;
    this.hudScore.textContent = String(this.score);
    this.audio.playBonusChime(chimeBoost);
    this._showToast(`+${points} ${label}`);
  }

  _showToast(label) {
    this.hudToast.textContent = label;
    this.hudToast.classList.add('is-shown');
    this.toastTimer = 0.85;
  }

  _showEventBanner(text) {
    this.hudEvent.textContent = text;
    this.hudEvent.classList.add('is-shown');
    this.eventBannerTimer = 2.8;
  }

  _triggerDeath(killer) {
    this.state = 'dead';
    this.deathTimer = 0.68;
    this.controls.exitPointerLock();
    this.audio.playJumpscare();

    const pose = this.player.getCameraPose();
    killer.snapForJumpscare(pose);
    this.flashOverlay.style.opacity = '0.9';
    this.proxVignette.style.opacity = '0.92';
    this.threatArrow.style.opacity = '0';
    this.speedLines.style.opacity = '0';
    this.currentMotionBlur = 0;
    if (this.motionBlur) this.motionBlur.style.opacity = '0';

    const peakSp = Math.round(this.player.topSpeed * 36);
    const prev = this._getMapBest(this.settings.mapId);
    const isNewBest = this.survivalTime > prev.time;
    this.bestByMap[this.settings.mapId] = {
      time: Math.max(prev.time, this.survivalTime),
      score: Math.max(prev.score || 0, this.score),
      speed: Math.max(prev.speed || 0, peakSp),
      bhop: Math.max(prev.bhop || 0, this.player.bestBhopChain),
    };
    saveJSON(BEST_KEY, this.bestByMap);

    const preset = getMapPreset(this.settings.mapId);
    this.deathMapName.textContent = preset.label.toUpperCase();
    this.deathTime.textContent = formatTime(this.survivalTime);
    this.deathBest.textContent = formatTime(this.bestByMap[this.settings.mapId].time);
    this.deathScore.textContent = String(this.score);
    this.deathSpeed.textContent = `${peakSp} u/s`;
    this.deathBhop.textContent = `x${this.player.bestBhopChain}`;
    this.deathNewBest.style.display = isNewBest ? 'inline-block' : 'none';

    setTimeout(() => {
      if (this.state === 'dead') {
        this._setScreens('dead');
      }
    }, 360);
  }

  _drawRadar() {
    if (!this.settings.showRadar || !this.radarCtx || !this.radarCanvas) return;
    const ctx = this.radarCtx;
    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;
    const N = this.arena.gridSize;
    const cs = w / N;
    const curFloor = this.arena.toFloor(this.player.y);
    const grid = this.arena.floors[curFloor] || this.arena.layout;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(18, 16, 11, 0.84)';
    ctx.fillRect(0, 0, w, h);

    for (let r = 0; r < N; r++) {
      const row = grid[r];
      for (let c = 0; c < N; c++) {
        const ch = row[c];
        if (ch === ' ') {
          ctx.fillStyle = 'rgba(8, 7, 5, 0.65)';
          ctx.fillRect(c * cs, r * cs, cs, cs);
        } else if (ch === '#' || ch === 'C') {
          ctx.fillStyle = ch === 'C' ? 'rgba(165, 158, 138, 0.6)' : 'rgba(198, 178, 112, 0.48)';
          ctx.fillRect(c * cs, r * cs, cs, cs);
        } else if (ch === 'R') {
          ctx.fillStyle = 'rgba(227, 200, 114, 0.25)';
          ctx.fillRect(c * cs, r * cs, cs, cs);
        } else if (ch === 'D') {
          ctx.fillStyle = 'rgba(205, 162, 56, 0.56)';
          ctx.fillRect(c * cs + 1, r * cs + 1, Math.max(1, cs - 1), Math.max(1, cs - 1));
        }
      }
    }

    const toPx = (wx, wz) => [
      ((wx + this.arena.halfWorld) / (N * this.arena.cellSize)) * w,
      ((wz + this.arena.halfWorld) / (N * this.arena.cellSize)) * h,
    ];

    // Primary chaser blip
    if (this.chaser.active) {
      const [cx, cy] = toPx(this.chaser.x, this.chaser.z);
      ctx.fillStyle = this.chaser.botId === 'freaky' ? '#f278b6' : '#e04233';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Secondary chaser blip (Both mode)
    if (this.secondaryChaser.active) {
      const [ex, ey] = toPx(this.secondaryChaser.x, this.secondaryChaser.z);
      ctx.fillStyle = '#f278b6';
      ctx.beginPath();
      ctx.arc(ex, ey, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player arrow
    const [px, py] = toPx(this.player.x, this.player.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-this.player.yaw);
    ctx.fillStyle = '#fff5cf';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.8, 4);
    ctx.lineTo(0, 2);
    ctx.lineTo(-3.8, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _updateThreatArrow(nearest) {
    if (!this.settings.threatArrow || !nearest || nearest.distanceToPlayer > 15) {
      this.threatArrow.style.opacity = '0';
      return;
    }
    const dx = nearest.x - this.player.x;
    const dz = nearest.z - this.player.z;
    // Camera forward vector is (-sin(yaw), -cos(yaw)), right is (cos(yaw), -sin(yaw))
    const sinY = Math.sin(this.player.yaw);
    const cosY = Math.cos(this.player.yaw);
    const localFwd = -dx * sinY - dz * cosY;
    const localRight = dx * cosY - dz * sinY;
    const angle = Math.atan2(localRight, localFwd); // 0 = ahead, PI = behind
    // Fade in only when near/behind/side
    const closeness = Math.max(0, 1 - nearest.distanceToPlayer / 15);
    this.threatArrow.style.opacity = String((0.35 + closeness * 0.65).toFixed(2));
    this.threatArrow.style.transform = `translate(-50%, -50%) rotate(${angle}rad)`;
  }

  _handleResize() {
    this._syncViewportHeight();
    const w = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    this.elapsedTime += dt;

    this.arena.updateFlicker(this.elapsedTime, this.bloodMoonActive);

    if (this.state === 'title') {
      const tc = this.arena.titleCam;
      const swayX = Math.sin(this.elapsedTime * 0.35) * 1.1;
      const swayY = Math.sin(this.elapsedTime * 0.7) * 0.07;
      this.camera.position.set(tc.x + swayX, tc.y + swayY, tc.z);
      this.camera.rotation.set(-0.015, swayX * -0.04, Math.sin(this.elapsedTime * 0.4) * 0.01);
      if (this.settings.botMode === 'both') {
        this.chaser.placeForTitlePreview(
          tc.chaserX - 2.6 + Math.sin(this.elapsedTime * 0.5) * 0.6,
          tc.chaserY,
          tc.chaserZ,
          this.camera.position.x,
          this.camera.position.y,
          this.camera.position.z
        );
        this.secondaryChaser.placeForTitlePreview(
          tc.chaserX + 2.6 - Math.sin(this.elapsedTime * 0.5) * 0.6,
          tc.chaserY,
          tc.chaserZ - 1.5,
          this.camera.position.x,
          this.camera.position.y,
          this.camera.position.z
        );
      } else {
        this.chaser.placeForTitlePreview(
          tc.chaserX + Math.sin(this.elapsedTime * 0.5) * 1.1,
          tc.chaserY,
          tc.chaserZ,
          this.camera.position.x,
          this.camera.position.y,
          this.camera.position.z
        );
      }
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.state === 'paused') {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.state === 'dead') {
      if (this.deathTimer > 0) {
        this.deathTimer -= dt;
        const shake = Math.max(0, this.deathTimer) * 0.28;
        const pose = this.player.getCameraPose();
        this.camera.position.set(
          pose.x + (Math.random() - 0.5) * shake,
          pose.y + (Math.random() - 0.5) * shake,
          pose.z + (Math.random() - 0.5) * shake
        );
        this.flashOverlay.style.opacity = String(Math.max(0, this.deathTimer * 1.1));
      } else {
        this.flashOverlay.style.opacity = '0';
      }
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // --- PLAYING STATE ---
    const input = this.controls.sample();
    const diff = DIFFICULTIES[this.settings.difficulty] || DIFFICULTIES.classic;

    if (input.turn180) this.quickTurnRemaining = Math.PI;
    if (this.quickTurnRemaining > 0) {
      const stepTurn = Math.min(this.quickTurnRemaining, dt * 15.5);
      this.player.yaw += stepTurn;
      this.quickTurnRemaining -= stepTurn;
    }
    this.player.yaw -= input.lookDeltaX;
    this.player.pitch = Math.max(-1.42, Math.min(1.42, this.player.pitch - input.lookDeltaY));

    // Fixed-timestep physics (120Hz substeps for consistent bhop feel)
    const fixedDt = 1 / 120;
    this.accumulator = Math.min(0.08, this.accumulator + dt);
    let firstStep = true;
    while (this.accumulator >= fixedDt) {
      this.player.step(
        fixedDt,
        firstStep
          ? input
          : {
              ...input,
              jumpPressed: false,
              crouchPressed: false,
              slidePressed: false,
            },
        this.settings,
        this.elapsedTime
      );
      firstStep = false;
      this.accumulator -= fixedDt;
    }

    this.arena.updateDoors(dt);
    this.survivalTime += dt;

    // Periodic survival bonus (Nico's Nextbots style!)
    if (this.survivalTime >= this.nextSurvivalBonusAt) {
      this.nextSurvivalBonusAt += 10;
      this._addScore(20, 'SURVIVED', 0);
    }

    // Blood Moon mid-run event
    if (this.settings.eventsEnabled) {
      if (!this.bloodMoonActive && this.survivalTime >= this.nextEventAt) {
        this.bloodMoonActive = true;
        this.bloodMoonTimer = 18;
        this.nextEventAt = this.survivalTime + 55;
        this._applyMapAtmosphere(getMapPreset(this.settings.mapId), true);
        this.audio.playEventSting();
        this._showEventBanner('BLOOD MOON');
      } else if (this.bloodMoonActive) {
        this.bloodMoonTimer -= dt;
        if (this.bloodMoonTimer <= 0) {
          this.bloodMoonActive = false;
          this._applyMapAtmosphere(getMapPreset(this.settings.mapId), false);
          this._showEventBanner('CLEAR');
        }
      }
    }

    const speedMult = this.bloodMoonActive ? 1.12 : 1.0;
    const caughtMain = this.chaser.update(dt, this.player, diff, this.survivalTime, speedMult);
    const caughtSec = this.secondaryChaser.update(dt, this.player, diff, this.survivalTime, speedMult);
    if (caughtMain || caughtSec) {
      this._triggerDeath(caughtMain ? this.chaser : this.secondaryChaser);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Closest active threat for HUD, heartbeat, spatial audio, and threat chevron
    const nearest =
      this.secondaryChaser.active &&
      this.secondaryChaser.distanceToPlayer < this.chaser.distanceToPlayer
        ? this.secondaryChaser
        : this.chaser;
    const dist = nearest.distanceToPlayer;

    // Close-call dodge bonus!
    if (this.closeCallCooldown > 0) this.closeCallCooldown -= dt;
    if (dist < 4.8 && this.closeCallCooldown <= 0 && this.player.getHorizontalSpeed() > 7.5) {
      this.closeCallCooldown = 6.5;
      this._addScore(10, 'CLOSE CALL', 5);
    }

    // Camera pose + speed-reactive FOV kick
    const pose = this.player.getCameraPose();
    const horizSpeed = this.player.getHorizontalSpeed();
    const fovKick = Math.min(20, Math.max(0, (horizSpeed - 6.8) * 1.45));
    const slideKick = this.player.isSliding ? 4.5 : 0;
    const targetFov = this.settings.fov + fovKick + slideKick;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 10);
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.set(pose.x, pose.y, pose.z);
    this.camera.rotation.set(pose.pitch, pose.yaw, pose.roll);

    // Uncanny 3D spatial voice audio (attached to closest chaser!)
    this.audio.updateSpatial(pose, nearest, diff, true);

    // Proximity heartbeat audio pulse when within 12.5m
    if (dist < 12.5) {
      this.heartbeatTimer -= dt;
      const intensity = Math.max(0, Math.min(1, 1 - dist / 12.5));
      if (this.heartbeatTimer <= 0) {
        this.audio.playHeartbeat(intensity);
        this.heartbeatTimer = 1.02 - intensity * 0.52;
      }
    } else {
      this.heartbeatTimer = 0.25;
    }

    // Speed lines & subtle velocity/turn-driven motion blur FX
    const speedNorm = Math.max(0, Math.min(1, (horizSpeed - 10.5) / 7.5));
    this.speedLines.style.opacity = String((speedNorm * 0.55).toFixed(2));
    if (this.motionBlur) {
      const turnRate = Math.abs(input.lookDeltaX) / Math.max(0.008, dt);
      const speedBlur = Math.max(0, Math.min(1, (horizSpeed - 10.0) / 10.0));
      const turnBlur = Math.max(0, Math.min(1, (turnRate - 1.4) / 4.5));
      const targetBlur = Math.min(0.42, speedBlur * 0.26 + turnBlur * 0.22);
      this.currentMotionBlur += (targetBlur - this.currentMotionBlur) * Math.min(1, dt * 11);
      this.motionBlur.style.opacity = String(this.currentMotionBlur.toFixed(3));
    }

    // Brief analog static spike when Nextbot glitches/dithers in front of player!
    if (this.glitchFlashTimer > 0) this.glitchFlashTimer -= dt;
    const glitchStatic = Math.max(0, this.glitchFlashTimer) * 0.55;

    // Proximity & Blood Moon vignette FX
    const threat = Math.max(0, Math.min(1, 1 - dist / 20));
    const pulse = 0.85 + Math.sin(this.elapsedTime * (4.5 + threat * 7)) * 0.15;
    this.proxVignette.style.opacity = String((threat * threat * 0.72 * pulse).toFixed(3));
    this.bloodVignette.style.opacity = this.bloodMoonActive ? '0.42' : '0';
    this.staticOverlay.style.opacity = String(
      Math.min(0.65, Math.max(0, threat - 0.35) * 0.34 + glitchStatic).toFixed(3)
    );

    // HUD updates
    this.hudTimer.textContent = formatTime(this.survivalTime);
    this.hudSpeed.textContent = String(this.player.getDisplaySpeed());
    this.hudDist.textContent = `${Math.max(1, Math.round(dist))}m`;
    this.hudDist.classList.toggle('is-danger', dist < 10);
    if (this.hudFloor && this.arena.numFloors > 1) {
      this.hudFloor.textContent = `F${this.arena.toFloor(this.player.y) + 1}`;
    }
    if (this.player.bhopChain >= 2) {
      this.hudBhop.textContent = `BHOP x${this.player.bhopChain}`;
      this.hudBhop.classList.add('is-shown');
    } else {
      this.hudBhop.classList.remove('is-shown');
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.hudToast.classList.remove('is-shown');
    }
    if (this.eventBannerTimer > 0) {
      this.eventBannerTimer -= dt;
      if (this.eventBannerTimer <= 0) this.hudEvent.classList.remove('is-shown');
    }

    this._updateThreatArrow(nearest);
    this._drawRadar();
    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new GameApp();
});
