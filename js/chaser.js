import * as THREE from '../vendor/three.module.js';
import { ASSETS } from './config.js';

export class NextbotChaser {
  constructor(scene, arena, options = {}) {
    this.scene = scene;
    this.arena = arena;
    this.isEcho = !!options.isEcho;
    this.speedScale = options.speedScale ?? 1.0;
    this.spawnOffset = options.spawnOffset ?? 0;
    this.mesh = null;
    this.ready = false;
    this.active = true;

    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.vx = 0;
    this.vz = 0;
    this.height = this.isEcho ? 2.85 : 3.05;
    this.width = this.height * ASSETS.chaserAspect;

    this.path = [];
    this.repathTimer = 0;
    this.bobPhase = this.isEcho ? 2.2 : 0;
    this.jitterOffset = { x: 0, y: 0 };
    this.distanceToPlayer = 999;
    this.hasLOS = false;

    this._loadSprite();
  }

  setArena(arena) {
    this.arena = arena;
    this.path = [];
    this.repathTimer = 0;
  }

  setActive(active) {
    this.active = active;
    if (this.mesh) this.mesh.visible = active;
  }

  _loadSprite() {
    const loader = new THREE.TextureLoader();
    loader.load(
      './' + ASSETS.chaserImage,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        const mat = new THREE.MeshBasicMaterial({
          map: tex,
          transparent: this.isEcho,
          opacity: this.isEcho ? 0.72 : 1.0,
          color: this.isEcho ? 0xffa69e : 0xffffff,
          side: THREE.DoubleSide,
        });
        const geo = new THREE.PlaneGeometry(this.width, this.height);
        this.mesh = new THREE.Mesh(geo, mat);
        this.mesh.visible = this.active;
        this.mesh.position.set(this.x, this.height / 2 + 0.08, this.z);
        this.scene.add(this.mesh);
        this.ready = true;
      },
      undefined,
      () => {
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
        this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.width, this.height), mat);
        this.mesh.visible = this.active;
        this.scene.add(this.mesh);
        this.ready = true;
      }
    );
  }

  reset(playerX, playerZ) {
    // Pick farthest spawn points from player (offset allows 2nd chaser to flank from another corner!)
    const sorted = [...this.arena.chaserSpawns].sort(
      (a, b) =>
        Math.hypot(b.x - playerX, b.z - playerZ) - Math.hypot(a.x - playerX, a.z - playerZ)
    );
    const best = sorted[this.spawnOffset % sorted.length] || sorted[0];
    this.x = best.x;
    this.y = 0;
    this.z = best.z;
    this.vx = 0;
    this.vz = 0;
    this.path = [];
    this.repathTimer = 0;
    this.distanceToPlayer = Math.hypot(best.x - playerX, best.z - playerZ);
    this.hasLOS = false;
    if (this.mesh) {
      this.mesh.visible = this.active;
      this.mesh.position.set(this.x, this.height / 2 + 0.08, this.z);
      this.mesh.scale.set(1, 1, 1);
    }
  }

  placeForTitlePreview(x, z, camX, camZ) {
    this.x = x;
    this.z = z;
    this.y = 0;
    if (this.mesh) {
      this.mesh.position.set(x, this.height / 2 + 0.1, z);
      this.mesh.lookAt(camX, this.height / 2 + 0.1, camZ);
    }
  }

  // Fast A* on the 28x28 grid
  _computePath(startX, startZ, goalX, goalZ) {
    const N = this.arena.gridSize;
    const sc = Math.max(0, Math.min(N - 1, this.arena.toCol(startX)));
    const sr = Math.max(0, Math.min(N - 1, this.arena.toRow(startZ)));
    const gc = Math.max(0, Math.min(N - 1, this.arena.toCol(goalX)));
    const gr = Math.max(0, Math.min(N - 1, this.arena.toRow(goalZ)));

    if (sc === gc && sr === gr) return [{ x: goalX, z: goalZ }];

    const key = (c, r) => r * N + c;
    const gScore = new Float32Array(N * N);
    const fScore = new Float32Array(N * N);
    const closed = new Uint8Array(N * N);
    const cameFrom = new Int32Array(N * N);
    gScore.fill(1e9);
    fScore.fill(1e9);
    cameFrom.fill(-1);

    const startK = key(sc, sr);
    const goalK = key(gc, gr);
    gScore[startK] = 0;
    fScore[startK] = Math.abs(gc - sc) + Math.abs(gr - sr);

    const open = [startK];
    const inOpen = new Uint8Array(N * N);
    inOpen[startK] = 1;

    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [1, -1], [-1, 1], [-1, -1],
    ];

    let iterations = 0;
    while (open.length > 0 && iterations++ < 480) {
      // Find lowest fScore
      let bestIdx = 0;
      let bestF = fScore[open[0]];
      for (let i = 1; i < open.length; i++) {
        const f = fScore[open[i]];
        if (f < bestF) {
          bestF = f;
          bestIdx = i;
        }
      }
      const cur = open[bestIdx];
      if (cur === goalK) {
        const pts = [];
        let node = cur;
        while (node !== -1 && node !== startK) {
          const r = Math.floor(node / N);
          const c = node % N;
          pts.push({ x: this.arena.toWorldX(c), z: this.arena.toWorldZ(r) });
          node = cameFrom[node];
        }
        pts.reverse();
        return pts;
      }

      open.splice(bestIdx, 1);
      inOpen[cur] = 0;
      closed[cur] = 1;

      const cr = Math.floor(cur / N);
      const cc = cur % N;

      for (let d = 0; d < dirs.length; d++) {
        const dc = dirs[d][0];
        const dr = dirs[d][1];
        const nc = cc + dc;
        const nr = cr + dr;
        if (!this.arena.isWalkableCell(nc, nr)) continue;
        // Prevent corner clipping on diagonal steps
        if (dc !== 0 && dr !== 0) {
          if (!this.arena.isWalkableCell(cc + dc, cr) || !this.arena.isWalkableCell(cc, cr + dr)) {
            continue;
          }
        }
        const nk = key(nc, nr);
        if (closed[nk]) continue;
        const stepCost = dc !== 0 && dr !== 0 ? 1.414 : 1.0;
        const tentative = gScore[cur] + stepCost;
        if (tentative < gScore[nk]) {
          cameFrom[nk] = cur;
          gScore[nk] = tentative;
          fScore[nk] = tentative + Math.hypot(gc - nc, gr - nr);
          if (!inOpen[nk]) {
            open.push(nk);
            inOpen[nk] = 1;
          }
        }
      }
    }

    return [{ x: goalX, z: goalZ }];
  }

  update(dt, player, difficulty, survivalTime, speedMult = 1.0) {
    if (!this.active) {
      this.distanceToPlayer = 999;
      return false;
    }
    const dxToP = player.x - this.x;
    const dzToP = player.z - this.z;
    const dist = Math.hypot(dxToP, dzToP);
    this.distanceToPlayer = dist;
    this.hasLOS = this.arena.hasLineOfSight(this.x, this.z, player.x, player.z);

    // Gentle speed ramp over survival time so tension steadily builds
    let speed =
      Math.min(
        difficulty.maxSpeed,
        difficulty.baseSpeed + survivalTime * difficulty.rampRate
      ) *
      this.speedScale *
      speedMult;
    // Slight subtle catch-up only when very far away so the chase never goes completely dead
    if (dist > 34) {
      speed *= 1.18;
    }

    // Recompute A* path regularly (faster when close)
    this.repathTimer -= dt;
    if (this.repathTimer <= 0 && !this.hasLOS) {
      this.path = this._computePath(this.x, this.z, player.x, player.z);
      this.repathTimer = dist < 16 ? 0.16 : 0.34;
    }

    let targetX = player.x;
    let targetZ = player.z;
    if (!this.hasLOS && this.path.length > 0) {
      while (
        this.path.length > 1 &&
        Math.hypot(this.path[0].x - this.x, this.path[0].z - this.z) < 1.35
      ) {
        this.path.shift();
      }
      targetX = this.path[0].x;
      targetZ = this.path[0].z;
    }

    const tx = targetX - this.x;
    const tz = targetZ - this.z;
    const tdist = Math.hypot(tx, tz);
    if (tdist > 0.05) {
      const desiredVx = (tx / tdist) * speed;
      const desiredVz = (tz / tdist) * speed;
      // Snappy Nextbot glide inertia
      const blend = Math.min(1, dt * 8.5);
      this.vx += (desiredVx - this.vx) * blend;
      this.vz += (desiredVz - this.vz) * blend;
    }

    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // Gentle wall repulsion so the PNG never clips weirdly inside walls
    const r = 0.56;
    const cols = this.arena.colliders;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (c.kind === 'door' || c.kind === 'platform') continue;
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

    // Track floor / ramp elevation smoothly
    const targetY = this.arena.getFloorHeight(this.x, this.z, this.y);
    this.y += (targetY - this.y) * Math.min(1, dt * 10);

    // Update 2D billboard visual (classic upright facing camera!)
    if (this.mesh) {
      this.bobPhase += dt * (4.2 + speed * 0.35);
      const bob = Math.sin(this.bobPhase) * 0.075;
      // Restrained micro-shudder only when dangerously close (< 9m)
      const closeness = Math.max(0, 1 - dist / 9.0);
      const jx = (Math.random() - 0.5) * 0.14 * closeness;
      const jy = (Math.random() - 0.5) * 0.09 * closeness;

      this.mesh.position.set(this.x + jx, this.y + this.height / 2 + 0.06 + bob + jy, this.z);
      // Cylindrical billboard lookAt (stays upright)
      this.mesh.lookAt(player.x, this.y + this.height / 2 + 0.06 + bob + jy, player.z);
    }

    // Catch check (3D vertical check so jumping high over its head / catwalk can narrowly save you!)
    const verticalGap = Math.abs(player.y - this.y);
    return dist <= difficulty.catchDist && verticalGap < 2.25;
  }

  snapForJumpscare(camPose) {
    if (!this.mesh) return;
    const dist = 1.15;
    const fx = -Math.sin(camPose.yaw);
    const fz = -Math.cos(camPose.yaw);
    this.mesh.position.set(
      camPose.x + fx * dist,
      camPose.y - 0.08,
      camPose.z + fz * dist
    );
    this.mesh.lookAt(camPose.x, camPose.y, camPose.z);
    this.mesh.scale.set(1.22, 1.22, 1.22);
  }
}
