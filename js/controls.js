export class InputController {
  constructor(canvas, ui = {}) {
    this.canvas = canvas;
    this.ui = ui;

    this.keys = new Set();
    this.pointerLocked = false;
    this.isTouchDevice =
      'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 900;

    // One-frame edge triggers
    this._jumpQueued = false;
    this._crouchQueued = false;
    this._slideQueued = false;
    this._turn180Queued = false;

    // Held states
    this.touchJumpHeld = false;
    this.touchSlideHeld = false;
    this.mouseDragActive = false;
    this.mouseLastX = 0;
    this.mouseLastY = 0;

    // Accumulated look delta (radians)
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;

    // Mobile virtual joystick state
    this.joyPointerId = null;
    this.joyOriginX = 0;
    this.joyOriginY = 0;
    this.joyX = 0;
    this.joyY = 0;
    this.joyActive = false;

    // Mobile look drag state
    this.lookPointerId = null;
    this.lookLastX = 0;
    this.lookLastY = 0;

    this.mouseSensitivity = 1.0;
    this.touchSensitivity = 1.0;
    this.onPauseToggle = null;
    this.onRestart = null;
    this.onFlashlight = null;
    this.onPointerLockLost = null;
    this.isPlaying = () => false;

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        if (this.isPlaying()) e.preventDefault();
      }
      if (!this.keys.has(e.code)) {
        if (e.code === 'Space') this._jumpQueued = true;
        if (e.code === 'KeyC' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
          this._crouchQueued = true;
        }
        if (e.code === 'KeyF' && this.isPlaying()) this.onFlashlight?.();
        if (e.code === 'KeyR' && !e.repeat) this.onRestart?.();
        if (e.code === 'KeyP' || (e.code === 'Escape' && !this.pointerLocked)) {
          this.onPauseToggle?.();
        }
        if (e.code === 'KeyQ' && this.isPlaying()) this._turn180Queued = true;
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.touchJumpHeld = false;
      this.touchSlideHeld = false;
      this.joyActive = false;
      this.joyX = 0;
      this.joyY = 0;
    });

    // Pointer lock tracking
    document.addEventListener('pointerlockchange', () => {
      const wasLocked = this.pointerLocked;
      this.pointerLocked = document.pointerLockElement === this.canvas;
      if (wasLocked && !this.pointerLocked && this.isPlaying()) {
        this.onPointerLockLost?.();
      }
    });

    // Desktop mouse look (works with Pointer Lock AND seamless drag fallback)
    window.addEventListener('mousemove', (e) => {
      if (!this.isPlaying()) return;
      const sens = 0.0022 * this.mouseSensitivity;
      if (this.pointerLocked) {
        this.lookDeltaX += e.movementX * sens;
        this.lookDeltaY += e.movementY * sens;
      } else if (this.mouseDragActive) {
        const dx = e.clientX - this.mouseLastX;
        const dy = e.clientY - this.mouseLastY;
        this.mouseLastX = e.clientX;
        this.mouseLastY = e.clientY;
        this.lookDeltaX += dx * sens * 1.35;
        this.lookDeltaY += dy * sens * 1.35;
      }
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.isPlaying()) return;
      if (e.button === 0 && !this.pointerLocked) {
        this.mouseDragActive = true;
        this.mouseLastX = e.clientX;
        this.mouseLastY = e.clientY;
        if (!this.isTouchDevice) {
          this.requestPointerLock();
        }
      }
    });
    window.addEventListener('mouseup', () => {
      this.mouseDragActive = false;
    });

    // Mobile / Touch camera drag & floating left thumbstick
    if (this.ui.joyZone) {
      this.ui.joyZone.addEventListener('pointerdown', (e) => {
        if (!this.isPlaying()) return;
        e.preventDefault();
        if (this.joyPointerId !== null) return;
        this.joyPointerId = e.pointerId;
        this.ui.joyZone.setPointerCapture?.(e.pointerId);
        this.joyOriginX = e.clientX;
        this.joyOriginY = e.clientY;
        this.joyActive = true;
        this.joyX = 0;
        this.joyY = 0;
        this._updateJoyVisual(0, 0, true);
      });
      this.ui.joyZone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.joyPointerId) return;
        e.preventDefault();
        const maxR = 54;
        let dx = e.clientX - this.joyOriginX;
        let dy = e.clientY - this.joyOriginY;
        const d = Math.hypot(dx, dy);
        if (d > maxR) {
          dx = (dx / d) * maxR;
          dy = (dy / d) * maxR;
        }
        this.joyX = dx / maxR;
        this.joyY = dy / maxR;
        this._updateJoyVisual(dx, dy, true);
      });
      const endJoy = (e) => {
        if (e.pointerId !== this.joyPointerId) return;
        this.joyPointerId = null;
        this.joyActive = false;
        this.joyX = 0;
        this.joyY = 0;
        this._updateJoyVisual(0, 0, false);
      };
      this.ui.joyZone.addEventListener('pointerup', endJoy);
      this.ui.joyZone.addEventListener('pointercancel', endJoy);
    }

    if (this.ui.lookZone) {
      this.ui.lookZone.addEventListener('pointerdown', (e) => {
        if (!this.isPlaying()) return;
        e.preventDefault();
        if (this.lookPointerId !== null) return;
        this.lookPointerId = e.pointerId;
        this.lookLastX = e.clientX;
        this.lookLastY = e.clientY;
        this.ui.lookZone.setPointerCapture?.(e.pointerId);
      });
      this.ui.lookZone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.lookPointerId) return;
        e.preventDefault();
        const dx = e.clientX - this.lookLastX;
        const dy = e.clientY - this.lookLastY;
        this.lookLastX = e.clientX;
        this.lookLastY = e.clientY;
        const sens = 0.0056 * this.touchSensitivity;
        this.lookDeltaX += dx * sens;
        this.lookDeltaY += dy * sens;
      });
      const endLook = (e) => {
        if (e.pointerId !== this.lookPointerId) return;
        this.lookPointerId = null;
      };
      this.ui.lookZone.addEventListener('pointerup', endLook);
      this.ui.lookZone.addEventListener('pointercancel', endLook);
    }

    // Mobile action buttons
    const bindHoldBtn = (btn, onDown, onUp) => {
      if (!btn) return;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.add('is-pressed');
        onDown();
      });
      const release = (e) => {
        e.preventDefault();
        btn.classList.remove('is-pressed');
        onUp();
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    };

    bindHoldBtn(
      this.ui.btnJump,
      () => {
        this._jumpQueued = true;
        this.touchJumpHeld = true;
      },
      () => {
        this.touchJumpHeld = false;
      }
    );

    bindHoldBtn(
      this.ui.btnSlide,
      () => {
        this._slideQueued = true;
        this.touchSlideHeld = true;
      },
      () => {
        this.touchSlideHeld = false;
      }
    );

    if (this.ui.btnLight) {
      this.ui.btnLight.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.onFlashlight?.();
      });
    }

    if (this.ui.btnFlip) {
      this.ui.btnFlip.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._turn180Queued = true;
      });
    }

    // Detect actual touch use dynamically
    window.addEventListener(
      'touchstart',
      () => {
        this.isTouchDevice = true;
        document.body.classList.add('is-touch');
      },
      { passive: true, once: true }
    );
    if (this.isTouchDevice) {
      document.body.classList.add('is-touch');
    }
  }

  _updateJoyVisual(dx, dy, active) {
    if (!this.ui.joyBase || !this.ui.joyKnob) return;
    if (active) {
      this.ui.joyBase.style.opacity = '1';
      this.ui.joyBase.style.left = `${this.joyOriginX}px`;
      this.ui.joyBase.style.top = `${this.joyOriginY}px`;
      this.ui.joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    } else {
      this.ui.joyBase.style.opacity = '0.45';
      this.ui.joyBase.style.left = '';
      this.ui.joyBase.style.top = '';
      this.ui.joyKnob.style.transform = 'translate(-50%, -50%)';
    }
  }

  requestPointerLock() {
    if (this.isTouchDevice) return;
    try {
      const p = this.canvas.requestPointerLock?.();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {}
  }

  exitPointerLock() {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {}
    }
  }

  sample() {
    let kf = 0;
    let ks = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kf += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kf -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ks += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ks -= 1;

    const isKeyboard = kf !== 0 || ks !== 0;
    let forward = kf;
    let strafe = ks;
    let touchSprint = false;

    if (!isKeyboard && this.joyActive) {
      forward = -this.joyY;
      strafe = this.joyX;
      // Push thumbstick past 65% to auto-sprint cleanly on mobile!
      touchSprint = Math.hypot(this.joyX, this.joyY) > 0.65;
    }

    const input = {
      forward,
      strafe,
      isKeyboard,
      sprint:
        this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || touchSprint,
      jumpHeld: this.keys.has('Space') || this.touchJumpHeld,
      jumpPressed: this._jumpQueued,
      crouchHeld:
        this.keys.has('KeyC') ||
        this.keys.has('ControlLeft') ||
        this.keys.has('ControlRight') ||
        this.touchSlideHeld,
      crouchPressed: this._crouchQueued,
      slidePressed: this._slideQueued,
      turn180: this._turn180Queued,
      lookDeltaX: this.lookDeltaX,
      lookDeltaY: this.lookDeltaY,
    };

    this._jumpQueued = false;
    this._crouchQueued = false;
    this._slideQueued = false;
    this._turn180Queued = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;

    return input;
  }
}
