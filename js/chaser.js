import * as THREE from '../vendor/three.module.js';
import { ASSETS } from './config.js?v=4';

// Custom GLSL ShaderMaterial for creepy ordered-dither glitch materialize effect!
// When uProgress goes 0 -> 1, the PNG literally dithers out of thin air with horizontal
// CRT slice jitter and subtle RGB edge flicker before locking crisp & solid at 1.0.
function createDitherMaterial(texture, tintHex = 0xffffff, baseOpacity = 1.0) {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: texture },
      uProgress: { value: 1.0 },
      uTime: { value: 0.0 },
      uTint: { value: new THREE.Color(tintHex) },
      uBaseOpacity: { value: baseOpacity },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uProgress;
      uniform float uTime;
      uniform vec3 uTint;
      uniform float uBaseOpacity;
      varying vec2 vUv;

      float hash(float n) {
        return fract(sin(n) * 43758.5453123);
      }

      // 4x4 Bayer ordered dither threshold
      float bayer4(vec2 p) {
        vec2 f = floor(mod(p, 4.0));
        float i = f.x + f.y * 4.0;
        if (i < 0.5) return 0.0 / 16.0;
        if (i < 1.5) return 8.0 / 16.0;
        if (i < 2.5) return 2.0 / 16.0;
        if (i < 3.5) return 10.0 / 16.0;
        if (i < 4.5) return 12.0 / 16.0;
        if (i < 5.5) return 4.0 / 16.0;
        if (i < 6.5) return 14.0 / 16.0;
        if (i < 7.5) return 6.0 / 16.0;
        if (i < 8.5) return 3.0 / 16.0;
        if (i < 9.5) return 11.0 / 16.0;
        if (i < 10.5) return 1.0 / 16.0;
        if (i < 11.5) return 9.0 / 16.0;
        if (i < 12.5) return 15.0 / 16.0;
        if (i < 13.5) return 7.0 / 16.0;
        if (i < 14.5) return 13.0 / 16.0;
        return 5.0 / 16.0;
      }

      void main() {
        float glitchAmt = 1.0 - clamp(uProgress, 0.0, 1.0);
        vec2 uv = vUv;

        if (glitchAmt > 0.02) {
          // Horizontal scanline slice jitter while materializing
          float band = floor(uv.y * 28.0 + uTime * 22.0);
          float n = hash(band + floor(uTime * 18.0));
          float shift = (n - 0.5) * 0.24 * glitchAmt * glitchAmt;
          if (n > 0.62) uv.x += shift;
          // Ordered pixel-grid dither dissolve out of thin air
          float threshold = bayer4(gl_FragCoord.xy * 0.5);
          float noiseMix = hash(floor(uv.y * 64.0) * 13.1 + floor(uv.x * 64.0) * 7.7 + floor(uTime * 12.0)) * 0.22;
          if (uProgress < threshold + noiseMix * glitchAmt) discard;
        }

        vec4 col = texture2D(uMap, clamp(uv, 0.0, 1.0));
        if (glitchAmt > 0.04) {
          // Brief faint chromatic fringe during glitch materialize
          float off = 0.016 * glitchAmt;
          float r = texture2D(uMap, clamp(uv + vec2(off, 0.0), 0.0, 1.0)).r;
          float b = texture2D(uMap, clamp(uv - vec2(off, 0.0), 0.0, 1.0)).b;
          col.r = mix(col.r, r, 0.65);
          col.b = mix(col.b, b, 0.65);
          // Subtle pale cyan/white static pulse right as pixels materialize
          col.rgb = mix(col.rgb, vec3(0.95, 0.96, 1.0), glitchAmt * 0.22);
        }

        gl_FragColor = vec4(col.rgb * uTint, col.a * uBaseOpacity);
      }
    `,
  });
}

export class NextbotChaser {
  constructor(scene, arena, options = {}) {
    this.scene = scene;
    this.arena = arena;
    this.botId = options.botId || 'horror'; // 'horror' | 'freaky'
    this.speedScale = options.speedScale ?? 1.0;
    this.tint = options.tint ?? 0xffffff;
    this.onGlitchMaterialize = options.onGlitchMaterialize || null;
    this.aoTexture = options.aoTexture || null;

    this.mesh = null;
    this.material = null;
    this.shadowMesh = null;
    this.shadowMat = null;
    this.ready = false;
    this.active = true;

    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.vx = 0;
    this.vz = 0;
    this.height = 3.05;
    this.width = 2.18;

    this.path = [];
    this.repathTimer = 0;
    this.bobPhase = this.botId === 'freaky' ? 2.1 : 0;
    this.distanceToPlayer = 999;
    this.hasLOS = false;

    // Anti-stuck watchdog for tight corners & stair bottoms
    this.stuckTimer = 0;
    this.stuckAnchorX = 0;
    this.stuckAnchorY = 0;
    this.stuckAnchorZ = 0;

    // Glitch / dither materialize ambush state
    this.glitchState = 'normal'; // 'normal' | 'materializing'
    this.glitchProgress = 1.0;
    this.farTimer = 0;
    this.glitchCooldown = 8.0;
    this.shaderTime = 0;

    this.textureCache = {};
    this._initContactShadow();
    this._applyBotAppearance(this.botId);
  }

  _initContactShadow() {
    if (!this.aoTexture) return;
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.aoTexture,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(this.width * 0.9, this.width * 0.65), this.shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.set(this.x, this.y + 0.04, this.z);
    this.shadowMesh.visible = this.active;
    this.scene.add(this.shadowMesh);
  }

  _applyBotAppearance(botId) {
    this.botId = botId;
    const def = ASSETS.bots[botId] || ASSETS.bots.horror;
    // Cap landscape freaky image width cleanly so it moves naturally through 4m corridors
    if (def.aspect > 1.2) {
      this.width = 3.18;
      this.height = this.width / def.aspect;
    } else {
      this.height = def.height;
      this.width = this.height * def.aspect;
    }

    if (this.shadowMesh) {
      this.shadowMesh.geometry.dispose();
      this.shadowMesh.geometry = new THREE.PlaneGeometry(this.width * 0.9, this.width * 0.65);
    }

    const buildWithTex = (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      if (this.mesh) {
        this.scene.remove(this.mesh);
        this.mesh.geometry.dispose();
        if (this.material) this.material.dispose();
      }
      this.material = createDitherMaterial(tex, this.tint, 1.0);
      this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.width, this.height), this.material);
      this.mesh.visible = this.active;
      this.mesh.position.set(this.x, this.y + this.height / 2 + 0.08, this.z);
      this.scene.add(this.mesh);
      this.ready = true;
    };

    if (this.textureCache[botId]) {
      buildWithTex(this.textureCache[botId]);
      return;
    }

    const loader = new THREE.TextureLoader();
    loader.load(
      './' + encodeURI(def.image),
      (tex) => {
        this.textureCache[botId] = tex;
        if (this.botId === botId) buildWithTex(tex);
      },
      undefined,
      () => {
        // Fallback white quad if image fails
        if (!this.mesh) {
          this.material = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
          this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.width, this.height), this.material);
          this.mesh.visible = this.active;
          this.scene.add(this.mesh);
          this.ready = true;
        }
      }
    );
  }

  setBotType(botId) {
    if (botId !== this.botId) {
      this._applyBotAppearance(botId);
    }
  }

  setArena(arena) {
    this.arena = arena;
    this.path = [];
    this.repathTimer = 0;
  }

  setActive(active) {
    this.active = active;
    if (this.mesh) this.mesh.visible = active;
    if (this.shadowMesh) this.shadowMesh.visible = active;
    if (!active) this.distanceToPlayer = 999;
  }

  reset(playerX, playerY, playerZ, otherExclusions = []) {
    // True random spawn anywhere on the map (any floor!), far from player & other chaser!
    const exclusions = [{ x: playerX, z: playerZ }, ...otherExclusions];
    const sp = this.arena.getRandomSpawn(exclusions, 28);
    this.x = sp.x;
    this.y = sp.y;
    this.z = sp.z;
    this.vx = 0;
    this.vz = 0;
    this.path = [];
    this.repathTimer = 0;
    this.stuckTimer = 0;
    this.stuckAnchorX = this.x;
    this.stuckAnchorY = this.y;
    this.stuckAnchorZ = this.z;
    this.glitchState = 'normal';
    this.glitchProgress = 1.0;
    this.farTimer = 0;
    this.glitchCooldown = 10.0;
    this.distanceToPlayer = Math.hypot(this.x - playerX, this.y - playerY, this.z - playerZ);
    this.hasLOS = false;
    if (this.material && this.material.uniforms) {
      this.material.uniforms.uProgress.value = 1.0;
    }
    if (this.mesh) {
      this.mesh.visible = this.active;
      this.mesh.position.set(this.x, this.y + this.height / 2 + 0.08, this.z);
      this.mesh.scale.set(1, 1, 1);
    }
    if (this.shadowMesh) {
      this.shadowMesh.visible = this.active;
      this.shadowMesh.position.set(this.x, this.y + 0.04, this.z);
      this.shadowMat.opacity = 0.62;
    }
  }

  placeForTitlePreview(x, y, z, camX, camY, camZ) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.glitchState = 'normal';
    this.glitchProgress = 1.0;
    if (this.material && this.material.uniforms) {
      this.material.uniforms.uProgress.value = 1.0;
    }
    if (this.mesh) {
      this.mesh.position.set(x, y + this.height / 2 + 0.1, z);
      this.mesh.lookAt(camX, y + this.height / 2 + 0.1, camZ);
    }
    if (this.shadowMesh) {
      this.shadowMesh.visible = this.active;
      this.shadowMesh.position.set(x, y + 0.04, z);
      this.shadowMat.opacity = 0.62;
    }
  }

  // Trigger dramatic Glitch/Dither Materialize right in front of the player!
  _tryGlitchInFrontOfPlayer(player) {
    const spot = this.arena.getGlitchSpotAhead(player, 12.5, 19.5);
    if (!spot) return false;
    this.x = spot.x;
    this.y = spot.y;
    this.z = spot.z;
    this.vx = 0;
    this.vz = 0;
    this.path = [];
    this.repathTimer = 0.4;
    this.glitchState = 'materializing';
    this.glitchProgress = 0.02;
    this.farTimer = 0;
    this.glitchCooldown = 16.0;
    if (this.onGlitchMaterialize) this.onGlitchMaterialize(this);
    return true;
  }

  // True 3D multi-floor A* pathfinding using stairPortals!
  _computePath(startX, startY, startZ, goalX, goalY, goalZ) {
    const N = this.arena.gridSize;
    const F = this.arena.numFloors;
    const sf = this.arena.toFloor(startY);
    const sc = Math.max(0, Math.min(N - 1, this.arena.toCol(startX)));
    const sr = Math.max(0, Math.min(N - 1, this.arena.toRow(startZ)));
    const gf = this.arena.toFloor(goalY);
    const gc = Math.max(0, Math.min(N - 1, this.arena.toCol(goalX)));
    const gr = Math.max(0, Math.min(N - 1, this.arena.toRow(goalZ)));

    if (sf === gf && sc === gc && sr === gr) {
      return [{ x: goalX, y: goalY, z: goalZ }];
    }

    const total = F * N * N;
    const key = (f, c, r) => (f * N + r) * N + c;
    const gScore = new Float32Array(total);
    const fScore = new Float32Array(total);
    const closed = new Uint8Array(total);
    const inOpen = new Uint8Array(total);
    const cameFrom = new Int32Array(total);
    const cameFromPortal = new Array(total).fill(null);
    gScore.fill(1e9);
    fScore.fill(1e9);
    cameFrom.fill(-1);

    const startK = key(sf, sc, sr);
    const goalK = key(gf, gc, gr);
    gScore[startK] = 0;
    fScore[startK] = Math.abs(gc - sc) + Math.abs(gr - sr) + Math.abs(gf - sf) * 6;

    const open = [startK];
    inOpen[startK] = 1;

    // Pre-index bidirectional stair portals with full geometry for centerline waypoint generation!
    const portalMap = new Map();
    for (const sp of this.arena.stairPortals) {
      const kLow = key(sp.fLow, sp.cLow, sp.rLow);
      const kHigh = key(sp.fHigh, sp.cHigh, sp.rHigh);
      if (!portalMap.has(kLow)) portalMap.set(kLow, []);
      if (!portalMap.has(kHigh)) portalMap.set(kHigh, []);
      portalMap.get(kLow).push({ nk: kHigh, portal: sp, ascending: true });
      portalMap.get(kHigh).push({ nk: kLow, portal: sp, ascending: false });
    }

    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [1, -1], [-1, 1], [-1, -1],
    ];

    let iterations = 0;
    const maxIter = F > 1 ? 1400 : 800;
    while (open.length > 0 && iterations++ < maxIter) {
      let bestIdx = 0;
      let bestF = fScore[open[0]];
      for (let i = 1; i < open.length; i++) {
        if (fScore[open[i]] < bestF) {
          bestF = fScore[open[i]];
          bestIdx = i;
        }
      }
      const cur = open[bestIdx];
      if (cur === goalK) {
        const pts = [];
        let node = cur;
        while (node !== -1 && node !== startK) {
          const cf = Math.floor(node / (N * N));
          const rem = node % (N * N);
          const cr = Math.floor(rem / N);
          const cc = rem % N;
          pts.push({
            x: this.arena.toWorldX(cc),
            y: cf * this.arena.floorHeight,
            z: this.arena.toWorldZ(cr),
          });
          // If this transition crossed a staircase portal, splice 5 dead-center climb waypoints!
          const cp = cameFromPortal[node];
          if (cp && cp.portal) {
            const sp = cp.portal;
            for (let s = 0; s <= 4; s++) {
              const t = cp.ascending ? 1 - s / 4 : s / 4;
              pts.push({
                x: sp.cx,
                y: sp.yLow + (sp.yHigh - sp.yLow) * t,
                z: sp.zLow + (sp.zHigh - sp.zLow) * t,
                isStair: true,
              });
            }
          }
          node = cameFrom[node];
        }
        pts.reverse();
        return pts;
      }

      open.splice(bestIdx, 1);
      inOpen[cur] = 0;
      closed[cur] = 1;

      const cf = Math.floor(cur / (N * N));
      const rem = cur % (N * N);
      const cr = Math.floor(rem / N);
      const cc = rem % N;

      // Same-floor neighbors
      for (let d = 0; d < dirs.length; d++) {
        const dc = dirs[d][0];
        const dr = dirs[d][1];
        const nc = cc + dc;
        const nr = cr + dr;
        if (!this.arena.isWalkableCell(cf, nc, nr)) continue;
        if (dc !== 0 && dr !== 0) {
          if (
            !this.arena.isWalkableCell(cf, cc + dc, cr) ||
            !this.arena.isWalkableCell(cf, cc, cr + dr)
          ) {
            continue;
          }
        }
        const nk = key(cf, nc, nr);
        if (closed[nk]) continue;
        const tent = gScore[cur] + (dc !== 0 && dr !== 0 ? 1.414 : 1.0);
        if (tent < gScore[nk]) {
          cameFrom[nk] = cur;
          cameFromPortal[nk] = null;
          gScore[nk] = tent;
          fScore[nk] = tent + Math.hypot(gc - nc, gr - nr) + Math.abs(gf - cf) * 5.0;
          if (!inOpen[nk]) {
            open.push(nk);
            inOpen[nk] = 1;
          }
        }
      }

      // Vertical staircase portals!
      const portals = portalMap.get(cur);
      if (portals) {
        for (let p = 0; p < portals.length; p++) {
          const edge = portals[p];
          const nk = edge.nk;
          if (closed[nk]) continue;
          const tent = gScore[cur] + 2.8;
          if (tent < gScore[nk]) {
            cameFrom[nk] = cur;
            cameFromPortal[nk] = edge;
            gScore[nk] = tent;
            const nf = Math.floor(nk / (N * N));
            const nrem = nk % (N * N);
            const nr = Math.floor(nrem / N);
            const nc = nrem % N;
            fScore[nk] = tent + Math.hypot(gc - nc, gr - nr) + Math.abs(gf - nf) * 5.0;
            if (!inOpen[nk]) {
              open.push(nk);
              inOpen[nk] = 1;
            }
          }
        }
      }
    }

    return [{ x: goalX, y: goalY, z: goalZ }];
  }

  update(dt, player, difficulty, survivalTime, speedMult = 1.0) {
    if (!this.active) {
      this.distanceToPlayer = 999;
      return false;
    }

    this.shaderTime += dt;
    if (this.glitchCooldown > 0) this.glitchCooldown -= dt;

    const dist = Math.hypot(player.x - this.x, (player.y - this.y) * 1.15, player.z - this.z);
    this.distanceToPlayer = dist;
    this.hasLOS = this.arena.hasLineOfSight(this.x, this.y, this.z, player.x, player.y, player.z);

    // Check if player got too far away -> trigger eerie glitch/dither materialize ambush ahead!
    if (this.glitchState === 'normal' && this.glitchCooldown <= 0 && survivalTime > 5.0) {
      const floorGap = Math.abs(player.y - this.y);
      const tooFar = dist > 48 || (floorGap > 6.5 && dist > 26);
      if (tooFar || dist > 36) {
        this.farTimer += dt * (tooFar ? 2.4 : 1.0);
      } else {
        this.farTimer = Math.max(0, this.farTimer - dt * 1.5);
      }
      if (this.farTimer >= 4.2) {
        this._tryGlitchInFrontOfPlayer(player);
      }
    }

    // Compute current movement speed (SLOW while materializing out of thin air, then normal speed!)
    let speed =
      Math.min(
        difficulty.maxSpeed,
        difficulty.baseSpeed + survivalTime * difficulty.rampRate
      ) *
      this.speedScale *
      speedMult;

    if (this.glitchState === 'materializing') {
      this.glitchProgress = Math.min(1.0, this.glitchProgress + dt / 1.45);
      // Creep slowly while glitch-forming so player has a tense reaction window!
      speed *= 0.16 + this.glitchProgress * 0.24;
      if (this.glitchProgress >= 1.0) {
        this.glitchState = 'normal';
        this.glitchProgress = 1.0;
      }
    } else if (dist > 34) {
      speed *= 1.16;
    }

    if (this.material && this.material.uniforms) {
      this.material.uniforms.uProgress.value = this.glitchProgress;
      this.material.uniforms.uTime.value = this.shaderTime;
    }

    // Keep active stair waypoints locked until completed so the bot never turns around mid-stair!
    const onStairPath = this.path.length > 0 && this.path[0].isStair;
    this.repathTimer -= dt;
    if (this.repathTimer <= 0 && !this.hasLOS && !onStairPath) {
      this.path = this._computePath(this.x, this.y, this.z, player.x, player.y, player.z);
      this.repathTimer = dist < 18 ? 0.2 : 0.42;
    }

    let targetX = player.x;
    let targetY = player.y;
    let targetZ = player.z;
    if ((onStairPath || !this.hasLOS) && this.path.length > 0) {
      while (this.path.length > 1) {
        const wp = this.path[0];
        const xyTol = wp.isStair ? 0.95 : 1.6;
        const yTol = wp.isStair ? 1.45 : 3.0;
        if (
          Math.hypot(wp.x - this.x, wp.z - this.z) < xyTol &&
          Math.abs(wp.y - this.y) < yTol
        ) {
          this.path.shift();
        } else {
          break;
        }
      }
      targetX = this.path[0].x;
      targetY = this.path[0].y;
      targetZ = this.path[0].z;
    }

    const tx = targetX - this.x;
    const tz = targetZ - this.z;
    const tdist = Math.hypot(tx, tz);
    if (tdist > 0.05) {
      const desiredVx = (tx / tdist) * speed;
      const desiredVz = (tz / tdist) * speed;
      const blend = Math.min(1, dt * (onStairPath ? 12.0 : 8.2));
      this.vx += (desiredVx - this.vx) * blend;
      this.vz += (desiredVz - this.vz) * blend;
    }

    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // Gentle wall repulsion on same floor
    const r = 0.56;
    const footY = this.y + 0.35;
    const headY = this.y + 2.4;
    const cols = this.arena.colliders;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (c.kind === 'door' || c.kind === 'railing') continue;
      if (headY <= c.minY || footY >= c.maxY) continue;
      const cx = Math.max(c.minX, Math.min(c.maxX, this.x));
      const cz = Math.max(c.minZ, Math.min(c.maxZ, this.z));
      const dx = this.x - cx;
      const dz = this.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const pen = r - d;
        this.x += (dx / d) * pen;
        this.z += (dz / d) * pen;
      }
    }

    // Smooth vertical stair & floor elevation tracking (snappy 12x blend on stairs so bots never lag under treads!)
    const floorTarget = this.arena.getFloorHeight(this.x, this.z, Math.max(this.y, onStairPath ? targetY - 0.5 : this.y));
    let desiredY = floorTarget;
    if (onStairPath && Math.abs(targetY - floorTarget) > 1.2 && tdist < 3.2) {
      desiredY = targetY;
    }
    const yBlend = onStairPath ? 12.0 : desiredY > this.y ? 9.5 : 10.5;
    this.y += (desiredY - this.y) * Math.min(1, dt * yBlend);

    // Anti-stuck detector: if bot moved < 0.25m in 0.65s while chasing, nudge cleanly toward target & repath!
    if (this.glitchState === 'normal' && speed > 2.0) {
      this.stuckTimer += dt;
      if (this.stuckTimer >= 0.65) {
        const moved = Math.hypot(
          this.x - this.stuckAnchorX,
          this.y - this.stuckAnchorY,
          this.z - this.stuckAnchorZ
        );
        if (moved < 0.25 && tdist > 0.35) {
          this.x += (tx / tdist) * 0.38;
          this.z += (tz / tdist) * 0.38;
          if (onStairPath) {
            this.y += (targetY - this.y) * 0.35;
          }
          this.repathTimer = 0;
          if (this.path.length > 0 && this.path[0].isStair) {
            this.path = this._computePath(this.x, this.y, this.z, player.x, player.y, player.z);
          }
        }
        this.stuckTimer = 0;
        this.stuckAnchorX = this.x;
        this.stuckAnchorY = this.y;
        this.stuckAnchorZ = this.z;
      }
    } else {
      this.stuckTimer = 0;
      this.stuckAnchorX = this.x;
      this.stuckAnchorY = this.y;
      this.stuckAnchorZ = this.z;
    }

    // Update upright 2D billboard sprite & Contact AO shadow decal
    if (this.mesh) {
      this.bobPhase += dt * (4.0 + speed * 0.32);
      const bob = Math.sin(this.bobPhase) * 0.075;
      const closeness = Math.max(0, 1 - dist / 9.0);
      const glitchJit = this.glitchState === 'materializing' ? (1 - this.glitchProgress) * 0.25 : 0;
      const jx = (Math.random() - 0.5) * (0.14 * closeness + glitchJit);
      const jy = (Math.random() - 0.5) * (0.08 * closeness + glitchJit * 0.5);

      this.mesh.position.set(this.x + jx, this.y + this.height / 2 + 0.06 + bob + jy, this.z);
      this.mesh.lookAt(player.x, this.y + this.height / 2 + 0.06 + bob + jy, player.z);
    }
    if (this.shadowMesh) {
      this.shadowMesh.position.set(this.x, this.y + 0.04, this.z);
      this.shadowMat.opacity = 0.62 * this.glitchProgress;
    }

    // Don't insta-kill while barely materialized (< 0.45 progress)
    if (this.glitchState === 'materializing' && this.glitchProgress < 0.45) {
      return false;
    }

    const horizDist = Math.hypot(player.x - this.x, player.z - this.z);
    const verticalGap = Math.abs(player.y - this.y);
    return horizDist <= difficulty.catchDist && verticalGap < 2.2;
  }

  snapForJumpscare(camPose) {
    if (!this.mesh) return;
    this.glitchState = 'normal';
    this.glitchProgress = 1.0;
    if (this.material && this.material.uniforms) {
      this.material.uniforms.uProgress.value = 1.0;
    }
    const dist = 1.25;
    const fx = -Math.sin(camPose.yaw);
    const fz = -Math.cos(camPose.yaw);
    this.mesh.position.set(camPose.x + fx * dist, camPose.y - 0.06, camPose.z + fz * dist);
    this.mesh.lookAt(camPose.x, camPose.y, camPose.z);
    this.mesh.scale.set(1.2, 1.2, 1.2);
  }
}
