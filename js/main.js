import * as THREE from '../vendor/three.module.js';
import { DEFAULT_SETTINGS, DIFFICULTIES } from './config.js';
import { createTextures } from './textures.js';
import { buildArena } from './map.js';
import { PlayerPhysics } from './physics.js';
import { NextbotChaser } from './chaser.js';
import { GameAudio } from './audio.js';
import { InputController } from './controls.js';

const STORAGE_KEY = 'chase_rdt_settings_v1';
const BEST_KEY = 'chase_rdt_best_v1';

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

class GameApp {
  constructor() {
    this.state = 'title'; // 'title' | 'playing' | 'paused' | 'dead'
    this.settings = loadJSON(STORAGE_KEY, DEFAULT_SETTINGS);
    this.best = loadJSON(BEST_KEY, { time: 0, speed: 0, bhop: 0 });

    this.survivalTime = 0;
    this.elapsedTime = 0;
    this.deathTimer = 0;
    this.flashlightOn = false;
    this.quickTurnRemaining = 0;
    this.trimpToastTimer = 0;
    this.lastFrameTime = performance.now();
    this.accumulator = 0;

    this._cacheDOM();
    this._initRenderer();
    this._initWorld();
    this._initControlsAndAudio();
    this._bindUI();
    this._applySettingsToUI();

    window.addEventListener('resize', () => this._handleResize());
    requestAnimationFrame((t) => this._loop(t));
  }

  _cacheDOM() {
    this.canvas = document.getElementById('game-canvas');
    this.titleScreen = document.getElementById('title-screen');
    this.pauseScreen = document.getElementById('pause-screen');
    this.deathScreen = document.getElementById('death-screen');
    this.hud = document.getElementById('hud');
    this.mobileControls = document.getElementById('mobile-controls');

    this.hudTimer = document.getElementById('hud-timer');
    this.hudSpeedWrap = document.getElementById('hud-speed-wrap');
    this.hudSpeed = document.getElementById('hud-speed');
    this.hudBhop = document.getElementById('hud-bhop');
    this.hudToast = document.getElementById('hud-toast');
    this.hudDist = document.getElementById('hud-dist');
    this.hudLightDot = document.getElementById('hud-light-dot');
    this.proxVignette = document.getElementById('prox-vignette');
    this.staticOverlay = document.getElementById('static-overlay');
    this.flashOverlay = document.getElementById('flash-overlay');
    this.radarCanvas = document.getElementById('radar-canvas');
    this.radarCtx = this.radarCanvas ? this.radarCanvas.getContext('2d') : null;

    this.deathTime = document.getElementById('death-time');
    this.deathBest = document.getElementById('death-best');
    this.deathSpeed = document.getElementById('death-speed');
    this.deathBhop = document.getElementById('death-bhop');
    this.deathNewBest = document.getElementById('death-new-best');
    this.titleBest = document.getElementById('title-best');

    this.btnPlay = document.getElementById('btn-play');
    this.btnResume = document.getElementById('btn-resume');
    this.btnPauseRestart = document.getElementById('btn-pause-restart');
    this.btnPauseTitle = document.getElementById('btn-pause-title');
    this.btnRetry = document.getElementById('btn-retry');
    this.btnDeathTitle = document.getElementById('btn-death-title');
    this.btnHudPause = document.getElementById('btn-hud-pause');
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !window.matchMedia('(pointer: coarse)').matches,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x2a2415);
    this.scene.fog = new THREE.FogExp2(0x4b4227, 0.036);

    this.camera = new THREE.PerspectiveCamera(
      this.settings.fov,
      window.innerWidth / window.innerHeight,
      0.1,
      96
    );
    this.camera.rotation.order = 'YXZ';

    // Handheld flashlight attached to camera
    this.flashlight = new THREE.SpotLight(0xfff4d6, 0, 32, Math.PI * 0.24, 0.55, 1.35);
    this.flashlight.position.set(0.18, -0.14, 0);
    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, -0.05, -8);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;
    this.scene.add(this.camera);
  }

  _initWorld() {
    const textures = createTextures(this.renderer);
    this.arena = buildArena(this.scene, textures);
    this.audio = new GameAudio();
    this.audio.setSettings(this.settings);

    this.player = new PlayerPhysics(this.arena, {
      onFootstep: (sp, isConc) => this.audio.playFootstep(sp, isConc),
      onLand: (impact, isConc) => this.audio.playLand(impact, isConc),
      onJump: () => this.audio.playJump(),
      onSlide: () => this.audio.playSlide(),
      onBhop: (chain, fromSlide) => {
        this.audio.playBhopTick(chain);
        if (fromSlide) this._showToast('REDIRECT');
      },
      onTrimp: () => {
        this.audio.playTrimpWhoosh();
        this._showToast('TRIMP');
      },
      onDoorKick: (slid) => this.audio.playDoorKick(slid),
    });

    this.chaser = new NextbotChaser(this.scene, this.arena);
    this._setupTitlePose();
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
        this.startGame();
      }
    };
    this.controls.onPointerLockLost = () => {
      if (this.state === 'playing' && !this.controls.isTouchDevice) {
        this.pauseGame();
      }
    };
  }

  _bindUI() {
    this.btnPlay.addEventListener('click', () => this.startGame());
    this.btnResume.addEventListener('click', () => this.resumeGame());
    this.btnPauseRestart.addEventListener('click', () => this.startGame());
    this.btnPauseTitle.addEventListener('click', () => this.goTitle());
    this.btnRetry.addEventListener('click', () => this.startGame());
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
    });
    syncFs();

    // Difficulty buttons (both title & pause share sync)
    document.querySelectorAll('[data-difficulty]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settings.difficulty = btn.dataset.difficulty;
        saveJSON(STORAGE_KEY, this.settings);
        this._applySettingsToUI();
      });
    });

    // Settings inputs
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
    bindToggle('set-speedo', 'showSpeedometer');
    bindToggle('set-radar', 'showRadar');
    bindToggle('set-sound', 'soundEnabled');
  }

  _applySettingsToUI() {
    this.controls.mouseSensitivity = this.settings.mouseSensitivity;
    this.controls.touchSensitivity = this.settings.touchSensitivity;
    this.audio.setSettings(this.settings);

    document.querySelectorAll('[data-difficulty]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.difficulty === this.settings.difficulty);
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
    setCheck('set-speedo', this.settings.showSpeedometer);
    setCheck('set-radar', this.settings.showRadar);
    setCheck('set-sound', this.settings.soundEnabled);

    if (this.hudSpeedWrap) {
      this.hudSpeedWrap.style.display = this.settings.showSpeedometer ? '' : 'none';
    }
    if (this.radarCanvas) {
      this.radarCanvas.style.display = this.settings.showRadar ? 'block' : 'none';
    }
    if (this.titleBest) {
      this.titleBest.textContent =
        this.best.time > 0 ? `BEST ${formatTime(this.best.time)}` : 'FIRST RUN';
    }
  }

  _setupTitlePose() {
    const cx = this.arena.toWorldX(13.5);
    const cz = this.arena.toWorldZ(16.8);
    this.camera.position.set(cx, 1.9, cz);
    this.camera.rotation.set(-0.04, 0.08, 0);
    // Ominous chaser standing at far end of atrium near catwalk
    this.chaser.placeForTitlePreview(cx + 0.5, cz - 21, cx, cz);
  }

  _setScreens(mode) {
    this.state = mode;
    this.titleScreen.classList.toggle('is-visible', mode === 'title');
    this.pauseScreen.classList.toggle('is-visible', mode === 'paused');
    this.deathScreen.classList.toggle('is-visible', mode === 'dead');
    this.hud.classList.toggle('is-visible', mode === 'playing');
    this.mobileControls.classList.toggle('is-visible', mode === 'playing');
  }

  async startGame() {
    await this.audio.unlock();
    this.player.reset();
    this.chaser.reset(this.player.x, this.player.z);
    this.audio.resetScheduler();
    this.survivalTime = 0;
    this.deathTimer = 0;
    this.quickTurnRemaining = 0;
    this.trimpToastTimer = 0;
    this.accumulator = 0;
    this.proxVignette.style.opacity = '0';
    this.staticOverlay.style.opacity = '0';
    this.flashOverlay.style.opacity = '0';
    this.hudBhop.textContent = '';
    this.hudToast.textContent = '';
    this._setScreens('playing');
    if (!this.controls.isTouchDevice) {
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
    this.proxVignette.style.opacity = '0';
    this.staticOverlay.style.opacity = '0';
    this._setupTitlePose();
    this._applySettingsToUI();
    this._setScreens('title');
  }

  toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    this.flashlight.intensity = this.flashlightOn ? 48 : 0;
    if (this.hudLightDot) {
      this.hudLightDot.classList.toggle('is-on', this.flashlightOn);
    }
    this.audio.playFlashlightClick(this.flashlightOn);
  }

  async toggleFullscreen() {
    const doc = document;
    const el = document.documentElement;
    const isFs = !!(doc.fullscreenElement || doc.webkitFullscreenElement);

    try {
      if (isFs) {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
        if (screen.orientation && screen.orientation.unlock) {
          try { screen.orientation.unlock(); } catch {}
        }
      } else {
        if (el.requestFullscreen) {
          try {
            await el.requestFullscreen({ navigationUI: 'hide' });
          } catch {
            await el.requestFullscreen();
          }
        } else if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
        } else {
          // iOS Safari non-PWA fallback hint
          if (this.state === 'title' && this.btnTitleFs) {
            this.btnTitleFs.textContent = 'ADD TO HOME';
            setTimeout(() => {
              const fsNow = !!(document.fullscreenElement || document.webkitFullscreenElement);
              this.btnTitleFs.textContent = fsNow ? 'EXIT FULL' : 'FULLSCREEN';
            }, 2200);
          } else {
            this._showToast('ADD TO HOME SCREEN');
          }
          return;
        }
        // Best-effort landscape lock on supported mobile browsers (e.g. Android Chrome)
        if (this.controls.isTouchDevice && screen.orientation && screen.orientation.lock) {
          try {
            await screen.orientation.lock('landscape');
          } catch {
            // Silently ignore if browser/platform restricts orientation locking
          }
        }
      }
    } catch {
      this._showToast('FULLSCREEN UNAVAILABLE');
    }
  }

  _showToast(label) {
    this.hudToast.textContent = label;
    this.hudToast.classList.add('is-shown');
    this.trimpToastTimer = 0.72;
  }

  _triggerDeath() {
    this.state = 'dead';
    this.deathTimer = 0.68;
    this.controls.exitPointerLock();
    this.audio.playJumpscare();

    const pose = this.player.getCameraPose();
    this.chaser.snapForJumpscare(pose);
    this.flashOverlay.style.opacity = '0.9';
    this.proxVignette.style.opacity = '0.92';

    const topSp = this.player.getDisplaySpeed();
    const peakSp = Math.round(this.player.topSpeed * 36);
    const isNewBest = this.survivalTime > this.best.time;
    if (isNewBest) this.best.time = this.survivalTime;
    if (Math.max(topSp, peakSp) > this.best.speed) {
      this.best.speed = Math.max(topSp, peakSp);
    }
    if (this.player.bestBhopChain > this.best.bhop) {
      this.best.bhop = this.player.bestBhopChain;
    }
    saveJSON(BEST_KEY, this.best);

    this.deathTime.textContent = formatTime(this.survivalTime);
    this.deathBest.textContent = formatTime(this.best.time);
    this.deathSpeed.textContent = `${peakSp} u/s`;
    this.deathBhop.textContent = `x${this.player.bestBhopChain}`;
    this.deathNewBest.style.display = isNewBest ? 'inline-block' : 'none';

    // Briefly show the jumpscare face before revealing summary card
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

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(18, 16, 11, 0.78)';
    ctx.fillRect(0, 0, w, h);

    // Draw walls
    for (let r = 0; r < N; r++) {
      const row = this.arena.layout[r] || '';
      for (let c = 0; c < N; c++) {
        const ch = row[c];
        if (ch === '#' || ch === 'C') {
          ctx.fillStyle = ch === 'C' ? 'rgba(165, 158, 138, 0.52)' : 'rgba(198, 178, 112, 0.42)';
          ctx.fillRect(c * cs, r * cs, cs, cs);
        } else if (ch === 'D') {
          ctx.fillStyle = 'rgba(205, 162, 56, 0.45)';
          ctx.fillRect(c * cs + 1, r * cs + 1, cs - 2, cs - 2);
        }
      }
    }

    const toPx = (wx, wz) => [
      ((wx + this.arena.halfWorld) / (N * this.arena.cellSize)) * w,
      ((wz + this.arena.halfWorld) / (N * this.arena.cellSize)) * h,
    ];

    // Chaser blip
    const [cx, cy] = toPx(this.chaser.x, this.chaser.z);
    ctx.fillStyle = '#e04233';
    ctx.beginPath();
    ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
    ctx.fill();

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

  _handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    this.elapsedTime += dt;

    this.arena.updateFlicker(this.elapsedTime);

    if (this.state === 'title') {
      const cx = this.arena.toWorldX(11.0);
      const cz = this.arena.toWorldZ(17.5);
      const swayX = Math.sin(this.elapsedTime * 0.35) * 1.1;
      const swayY = Math.sin(this.elapsedTime * 0.7) * 0.07;
      this.camera.position.set(cx + swayX, 1.85 + swayY, cz);
      this.camera.rotation.set(-0.015, swayX * -0.04, Math.sin(this.elapsedTime * 0.4) * 0.01);
      this.chaser.placeForTitlePreview(
        cx - 0.8 + Math.sin(this.elapsedTime * 0.5) * 1.4,
        cz - 20,
        this.camera.position.x,
        this.camera.position.z
      );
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

    // Smooth camera look & 180° quick-turn (for slide-redirects & checking behind!)
    if (input.turn180) {
      this.quickTurnRemaining = Math.PI;
    }
    if (this.quickTurnRemaining > 0) {
      const stepTurn = Math.min(this.quickTurnRemaining, dt * 15.5);
      this.player.yaw += stepTurn;
      this.quickTurnRemaining -= stepTurn;
    }
    this.player.yaw -= input.lookDeltaX;
    this.player.pitch = Math.max(-1.42, Math.min(1.42, this.player.pitch - input.lookDeltaY));

    // Fixed-timestep physics (120Hz substeps for buttery consistent bhop timing!)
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

    // Update Chaser AI
    const caught = this.chaser.update(dt, this.player, diff, this.survivalTime);
    if (caught) {
      this._triggerDeath();
      this.renderer.render(this.scene, this.camera);
      return;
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

    // Update 3D spatial uncanny voice audio
    this.audio.updateSpatial(pose, this.chaser, diff, true);

    // Proximity horror tension feedback (subtle vignette & analog static grain)
    const dist = this.chaser.distanceToPlayer;
    const threat = Math.max(0, Math.min(1, 1 - dist / 20));
    const pulse = 0.85 + Math.sin(this.elapsedTime * (4.5 + threat * 7)) * 0.15;
    this.proxVignette.style.opacity = String((threat * threat * 0.72 * pulse).toFixed(3));
    this.staticOverlay.style.opacity = String((Math.max(0, threat - 0.35) * 0.32).toFixed(3));

    // HUD updates
    this.hudTimer.textContent = formatTime(this.survivalTime);
    this.hudSpeed.textContent = String(this.player.getDisplaySpeed());
    this.hudDist.textContent = `${Math.max(1, Math.round(dist))}m`;
    this.hudDist.classList.toggle('is-danger', dist < 10);
    if (this.player.bhopChain >= 2) {
      this.hudBhop.textContent = `BHOP x${this.player.bhopChain}`;
      this.hudBhop.classList.add('is-shown');
    } else {
      this.hudBhop.classList.remove('is-shown');
    }
    if (this.trimpToastTimer > 0) {
      this.trimpToastTimer -= dt;
      if (this.trimpToastTimer <= 0) {
        this.hudToast.classList.remove('is-shown');
      }
    }

    this._drawRadar();
    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new GameApp();
});
