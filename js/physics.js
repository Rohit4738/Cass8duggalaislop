import { PHYSICS } from './config.js?v=4';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export class PlayerPhysics {
  constructor(arena, callbacks = {}) {
    this.arena = arena;
    this.callbacks = callbacks;
    this.reset();
  }

  reset() {
    const sp = this.arena.playerSpawn;
    this.x = sp.x;
    this.y = sp.y;
    this.z = sp.z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.yaw = sp.yaw;
    this.pitch = 0;

    this.grounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.landTimer = 0; // Small window right after landing to skip friction on bhop.
    this.justLanded = false;

    this.isCrouching = false;
    this.isSliding = false;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.slideDirX = 0;
    this.slideDirZ = 0;

    this.eyeHeight = PHYSICS.eyeStand;
    this.currentHeight = PHYSICS.standHeight;
    this.roll = 0;
    this.bobPhase = 0;
    this.bobOffset = 0;
    this.landDip = 0;

    this.bhopChain = 0;
    this.bestBhopChain = 0;
    this.topSpeed = 0;
    this.stepDist = 0;
    this.trimpCooldown = 0;
    this.lastGroundY = 0;
    this.lastTrimpTime = -10;
  }

  getHorizontalSpeed() {
    return Math.hypot(this.vx, this.vz);
  }

  getDisplaySpeed() {
    return Math.round(this.getHorizontalSpeed() * PHYSICS.unitsPerMeter);
  }

  // Check if player can stand up without bonking their head on a low duct
  canStandUp() {
    const r = PHYSICS.playerRadius * 0.85;
    const minY = this.y + PHYSICS.crouchHeight;
    const maxY = this.y + PHYSICS.standHeight + 0.04;
    const cols = this.arena.colliders;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (c.kind === 'door' && !c.active) continue;
      if (c.kind === 'platform') continue;
      if (
        this.x + r > c.minX &&
        this.x - r < c.maxX &&
        this.z + r > c.minZ &&
        this.z - r < c.maxZ &&
        maxY > c.minY &&
        minY < c.maxY
      ) {
        return false;
      }
    }
    return true;
  }

  // Classic Quake / Source ground & air acceleration
  accelerate(wishX, wishZ, wishSpeed, accel, dt) {
    const currentSpeed = this.vx * wishX + this.vz * wishZ;
    const addSpeed = wishSpeed - currentSpeed;
    if (addSpeed <= 0) return;
    let accelSpeed = accel * wishSpeed * dt;
    if (accelSpeed > addSpeed) accelSpeed = addSpeed;
    this.vx += accelSpeed * wishX;
    this.vz += accelSpeed * wishZ;
  }

  applyFriction(friction, dt) {
    const speed = Math.hypot(this.vx, this.vz);
    if (speed < 0.01) {
      this.vx = 0;
      this.vz = 0;
      return;
    }
    const control = speed < PHYSICS.stopSpeed ? PHYSICS.stopSpeed : speed;
    const drop = control * friction * dt;
    let newSpeed = speed - drop;
    if (newSpeed < 0) newSpeed = 0;
    const scale = newSpeed / speed;
    this.vx *= scale;
    this.vz *= scale;
  }

  resolveHorizontalCollisions() {
    const r = PHYSICS.playerRadius;
    const footY = this.y + 0.25;
    const headY = this.y + this.currentHeight;
    const cols = this.arena.colliders;

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        if (c.kind === 'door' && !c.active) continue;
        // Skip platform if we are clearly on top or jumping past
        if (c.kind === 'platform' && this.y >= c.maxY - 0.55) continue;
        // Vertical overlap check (crucial for sliding under low ducts!)
        if (headY <= c.minY || footY >= c.maxY) continue;

        const closestX = clamp(this.x, c.minX, c.maxX);
        const closestZ = clamp(this.z, c.minZ, c.maxZ);
        const dx = this.x - closestX;
        const dz = this.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < r * r) {
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const nz = dz / dist;
            const pen = r - dist;
            this.x += nx * pen;
            this.z += nz * pen;
            const vn = this.vx * nx + this.vz * nz;
            if (vn < 0) {
              this.vx -= vn * nx;
              this.vz -= vn * nz;
            }
          } else {
            // Inside box fallback: push along shallowest axis
            const ox1 = this.x - c.minX;
            const ox2 = c.maxX - this.x;
            const oz1 = this.z - c.minZ;
            const oz2 = c.maxZ - this.z;
            const minO = Math.min(ox1, ox2, oz1, oz2);
            if (minO === ox1) { this.x = c.minX - r; if (this.vx > 0) this.vx = 0; }
            else if (minO === ox2) { this.x = c.maxX + r; if (this.vx < 0) this.vx = 0; }
            else if (minO === oz1) { this.z = c.minZ - r; if (this.vz > 0) this.vz = 0; }
            else { this.z = c.maxZ + r; if (this.vz < 0) this.vz = 0; }
          }
        }
      }
    }
  }

  step(dt, input, settings, elapsedTime) {
    // Decrement timers
    if (this.coyoteTimer > 0) this.coyoteTimer -= dt;
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.landTimer > 0) this.landTimer -= dt;
    if (this.slideCooldown > 0) this.slideCooldown -= dt;
    if (this.trimpCooldown > 0) this.trimpCooldown -= dt;

    if (input.jumpPressed) {
      this.jumpBufferTimer = PHYSICS.jumpBuffer;
    }

    // Wish direction relative to camera yaw
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const fwdInput = input.forward; // [-1, 1]
    const strInput = input.strafe;  // [-1, 1]
    let wishX = -sinY * fwdInput + cosY * strInput;
    let wishZ = -cosY * fwdInput - sinY * strInput;
    const wishMag = Math.hypot(wishX, wishZ);
    if (wishMag > 0.001) {
      const clampedMag = Math.min(1, wishMag);
      wishX /= wishMag;
      wishZ /= wishMag;
      // Scale analog joystick gently if partial push
      if (clampedMag < 0.99 && !input.isKeyboard) {
        // Keep unit direction for acceleration target speed scaling
      }
    }

    const moving = wishMag > 0.08;
    const wantsSprint =
      (input.sprint || settings.autoSprint) && moving && !input.crouchHeld;
    const wantsCrouch = input.crouchHeld || input.slidePressed;
    const horizSpeed = Math.hypot(this.vx, this.vz);

    // Slide entry (Nico's Nextbots signature: crouch while moving fast on ground)
    if (
      this.grounded &&
      !this.isSliding &&
      this.slideCooldown <= 0 &&
      (input.slidePressed || (input.crouchPressed && horizSpeed >= PHYSICS.slideMinSpeed)) &&
      horizSpeed >= PHYSICS.slideMinSpeed
    ) {
      this.isSliding = true;
      this.slideTimer = PHYSICS.slideDurationMax;
      const dirLen = Math.max(0.01, horizSpeed);
      this.slideDirX = this.vx / dirLen;
      this.slideDirZ = this.vz / dirLen;
      const boosted = Math.min(PHYSICS.slideMaxSpeed, horizSpeed + PHYSICS.slideBoost);
      this.vx = this.slideDirX * boosted;
      this.vz = this.slideDirZ * boosted;
      this.callbacks.onSlide?.(boosted);
    }

    // Crouch / standing height state
    if (this.isSliding) {
      this.slideTimer -= dt;
      this.isCrouching = true;
      const elapsedSlide = PHYSICS.slideDurationMax - this.slideTimer;
      const minLockActive = elapsedSlide < 0.34;
      // Check if player ends slide (released crouch after brief tap commit, or timed out)
      if ((!wantsCrouch && !minLockActive) || this.slideTimer <= 0 || !this.grounded) {
        if (this.grounded && this.slideTimer <= 0) {
          // Slight classic Nico's end-of-slide slowdown if held all the way
          this.vx *= PHYSICS.slideEndSlow;
          this.vz *= PHYSICS.slideEndSlow;
        }
        this.isSliding = false;
        this.slideCooldown = PHYSICS.slideCooldown;
      }
    } else {
      if (wantsCrouch) {
        this.isCrouching = true;
      } else if (this.isCrouching && this.canStandUp()) {
        this.isCrouching = false;
      }
    }

    this.currentHeight = this.isCrouching ? PHYSICS.crouchHeight : PHYSICS.standHeight;
    const targetEye = this.isCrouching ? PHYSICS.eyeCrouch : PHYSICS.eyeStand;
    this.eyeHeight += (targetEye - this.eyeHeight) * Math.min(1, dt * 15);

    // Jump execution (buffer + coyote + optional Auto-Bhop)
    const wantsJump =
      this.jumpBufferTimer > 0 || (settings.autoBhop && input.jumpHeld && this.grounded);
    const canJump = this.grounded || this.coyoteTimer > 0;

    if (wantsJump && canJump) {
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      const wasSliding = this.isSliding;
      this.isSliding = false;

      // Slide-Redirect / Bhop bonus momentum!
      if (wasSliding || this.landTimer > 0) {
        this.bhopChain += 1;
        if (this.bhopChain > this.bestBhopChain) this.bestBhopChain = this.bhopChain;

        // If player rotated toward wish direction during a slide-jump, gently redirect!
        const sp = Math.hypot(this.vx, this.vz);
        if (wasSliding && moving) {
          const blend = 0.58; // Crisp 180° / corner slide-redirect feel
          const rx = this.vx * (1 - blend) + wishX * sp * blend;
          const rz = this.vz * (1 - blend) + wishZ * sp * blend;
          const rn = Math.hypot(rx, rz);
          if (rn > 0.01) {
            const newSp = Math.min(PHYSICS.bhopMaxSpeed, sp + PHYSICS.bhopBonusSpeed * 1.15);
            this.vx = (rx / rn) * newSp;
            this.vz = (rz / rn) * newSp;
          }
        } else if (moving) {
          const boostSp = Math.min(PHYSICS.bhopMaxSpeed, sp + PHYSICS.bhopBonusSpeed);
          if (sp > 0.1) {
            this.vx = (this.vx / sp) * boostSp;
            this.vz = (this.vz / sp) * boostSp;
          }
        }
        this.callbacks.onBhop?.(this.bhopChain, wasSliding);
      } else {
        this.bhopChain = 0;
      }

      // Slope Trimping Check: jumping/sliding while going up a ramp flings you upward!
      const ramp = this.arena.getRampAt(this.x, this.z, this.y);
      if (ramp && this.trimpCooldown <= 0) {
        const upDot = this.vz * ramp.dir;
        if (upDot > 4.2) {
          const totalSp = Math.hypot(this.vx, this.vz);
          const launchY = Math.max(PHYSICS.jumpSpeed, totalSp * ramp.slope * 2.15 + 3.4);
          this.vy = clamp(launchY, PHYSICS.jumpSpeed, 15.2);
          this.vx *= PHYSICS.trimpBoost;
          this.vz *= PHYSICS.trimpBoost;
          const capSp = Math.hypot(this.vx, this.vz);
          if (capSp > PHYSICS.bhopMaxSpeed) {
            const s = PHYSICS.bhopMaxSpeed / capSp;
            this.vx *= s;
            this.vz *= s;
          }
          this.trimpCooldown = 0.45;
          this.lastTrimpTime = elapsedTime;
          this.callbacks.onTrimp?.(capSp);
        } else {
          this.vy = PHYSICS.jumpSpeed;
        }
      } else {
        this.vy = PHYSICS.jumpSpeed;
      }

      this.grounded = false;
      this.landTimer = 0;
      this.callbacks.onJump?.();
    }

    // Horizontal acceleration & friction
    if (this.grounded) {
      if (this.isSliding) {
        // Low sliding friction + very gentle steering control
        this.applyFriction(PHYSICS.slideFriction, dt);
        if (moving) {
          this.accelerate(wishX, wishZ, PHYSICS.sprintSpeed * 0.65, 3.2, dt);
        }
      } else {
        // Skip friction on the exact bhop landing grace window!
        if (this.landTimer <= 0) {
          this.applyFriction(PHYSICS.groundFriction, dt);
        }
        let targetSpeed = wantsSprint ? PHYSICS.sprintSpeed : PHYSICS.walkSpeed;
        if (this.isCrouching) targetSpeed = PHYSICS.crouchSpeed;
        if (!input.isKeyboard && wishMag > 0.08 && wishMag < 0.7) {
          targetSpeed *= clamp(wishMag / 0.7, 0.35, 1.0);
        }
        if (moving) {
          this.accelerate(wishX, wishZ, targetSpeed, PHYSICS.groundAccel, dt);
        }
      }
    } else {
      // Source-style air strafing: tight wishSpeed cap allows curving to gain speed!
      if (moving) {
        this.accelerate(wishX, wishZ, PHYSICS.airWishCap, PHYSICS.airAccel, dt);
        // Clamp extreme speed
        const airSp = Math.hypot(this.vx, this.vz);
        if (airSp > PHYSICS.bhopMaxSpeed) {
          const s = PHYSICS.bhopMaxSpeed / airSp;
          this.vx *= s;
          this.vz *= s;
        }
      }
    }

    // Slope auto-trimp while sliding fast up a ramp (even without jumping!)
    if (this.grounded && this.isSliding && this.trimpCooldown <= 0) {
      const ramp = this.arena.getRampAt(this.x, this.z, this.y);
      if (ramp) {
        const upDot = this.vz * ramp.dir;
        if (upDot > 8.2) {
          this.vy = clamp(upDot * ramp.slope * 1.95 + 2.8, 7.6, 13.8);
          this.vx *= 1.08;
          this.vz *= 1.08;
          this.grounded = false;
          this.isSliding = false;
          this.trimpCooldown = 0.55;
          this.lastTrimpTime = elapsedTime;
          this.callbacks.onTrimp?.(Math.hypot(this.vx, this.vz));
        }
      }
    }

    // Integrate position
    const prevGround = this.grounded;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.resolveHorizontalCollisions();

    // Kick open swinging hallway doors on the player's current floor!
    this.arena.tryKickDoor(this.x, this.y, this.z, this.vx, this.vz, this.isSliding, (slid, dx, dz) => {
      this.callbacks.onDoorKick?.(slid, dx, dz);
    });

    // Vertical motion & ground snapping
    if (!this.grounded) {
      this.vy -= PHYSICS.gravity * dt;
    }
    this.y += this.vy * dt;

    const floorY = this.arena.getFloorHeight(this.x, this.z, this.y);
    const snapDown = prevGround && this.vy <= 0 && this.y - floorY <= PHYSICS.stepHeight;

    if (this.y <= floorY || snapDown) {
      if (!prevGround && this.vy < -3.5) {
        // Landed from air!
        this.landTimer = PHYSICS.bhopGraceWindow;
        this.landDip = clamp(-this.vy * 0.02, 0.04, 0.2);
        this.callbacks.onLand?.(-this.vy, this.arena.isConcreteAt(this.x, this.z, this.y));
      }
      this.y = floorY;
      this.vy = 0;
      this.grounded = true;
      this.coyoteTimer = PHYSICS.coyoteTime;
      this.lastGroundY = floorY;
    } else {
      this.grounded = false;
    }

    // Decay bhop chain if player stands grounded too long without hopping
    if (this.grounded && !this.isSliding && this.landTimer <= 0 && this.bhopChain > 0) {
      this.bhopChain = 0;
    }

    // Hard world bounds clamp safety
    const maxB = this.arena.halfWorld - this.arena.cellSize * 1.1;
    this.x = clamp(this.x, -maxB, maxB);
    this.z = clamp(this.z, -maxB, maxB);

    // Track stats & footsteps
    const curSp = Math.hypot(this.vx, this.vz);
    if (curSp > this.topSpeed) this.topSpeed = curSp;

    if (this.grounded && !this.isSliding && curSp > 1.8) {
      this.stepDist += curSp * dt;
      const stride = this.isCrouching ? 2.4 : curSp > 8.2 ? 2.75 : 2.3;
      if (this.stepDist >= stride) {
        this.stepDist = 0;
        this.callbacks.onFootstep?.(curSp, this.arena.isConcreteAt(this.x, this.z, this.y));
      }
      this.bobPhase += dt * (curSp * 1.25);
      this.bobOffset = Math.sin(this.bobPhase) * clamp(curSp * 0.0055, 0.01, 0.055);
    } else {
      this.bobOffset += (0 - this.bobOffset) * Math.min(1, dt * 8);
    }

    // Camera landing dip recovery
    this.landDip += (0 - this.landDip) * Math.min(1, dt * 10);

    // Subtle dynamic strafe & slide roll
    const targetRoll = this.isSliding
      ? 0.048
      : clamp(-strInput * (moving ? 0.024 : 0), -0.035, 0.035);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 9);
  }

  getCameraPose() {
    return {
      x: this.x,
      y: this.y + this.eyeHeight + this.bobOffset - this.landDip,
      z: this.z,
      yaw: this.yaw,
      pitch: this.pitch,
      roll: this.roll,
    };
  }
}
