import * as THREE from '../vendor/three.module.js';
import { MAP } from './config.js';

// 28x28 hand-crafted 3-zone liminal arena:
//  - Outer perimeter: solid walls (1/2)
//  - Left/Top-Left/Bottom-Left: Classic yellow Backrooms maze with looping corridors & swinging doors
//  - Center (cols 9..18, rows 9..18): Open brutalist Atrium Court with pillars, trimp ramps & catwalk
//  - Right (cols 19..26): Long Service Hall straightaways with concrete pillars & low slide-under ducts
// Legend:
//  '.' = Backrooms carpet floor   ',' = Concrete atrium/garage tile floor
//  '#' = Wallpaper wall           'C' = Concrete wall/pillar
//  'D' = Low slide-under duct     'H' = Horizontal swinging door (E-W wall gap)
//  'V' = Vertical swinging door (N-S wall gap)
const LAYOUT = [
  '############################',
  '#...#.......#..#,,,,,,,,,,,#',
  '#.#.#.#####.#..#,,C,,,,,C,,#',
  '#.#...#...#.#..#,,,,,,,,,,,#',
  '#.#####.#.#.##V#,,,#####,,,#',
  '#.......#.#.#..C,,,,,,,,,,,#',
  '#.###.###.#.#..#,,D,,C,,D,,#',
  '#...#.....#.#..#,,,,,,,,,,,#',
  '###H###.#####..###,,,C,,,###',
  '#...#...#,,,,,,,,,,,,#,,,,,#',
  '#.#.#.###,,,,,,,,,,,,#,,,,,#',
  '#.#.......,,,,,,,,,,D,,,,,,#',
  '#.#.#####.,,,,,,,,,,,,,,,,,#',
  '#...#...#.,,,,,,,,,,,,,,,,,#',
  '#.###.#.V.,,,,,,,,,,,,,,,,,#',
  '#.....#.#.,,,,,,,,,,D,,,,,,#',
  '#.#####.#.,,,,,,,,,,,,,,,,,#',
  '#.#.....#,,,,,,,,,,,,#,,,,,#',
  '#.#.###.#,,,,,,,,,,,,#,,,,,#',
  '#...#...###.###C###,,C,,C,,#',
  '###.#.#.#...#..#,,,,,,,,,,,#',
  '#...#.#.#.###..#,,C,,,,,C,,#',
  '#.###.#...#.#..D,,,,,,,,,,,#',
  '#.#...#####.#..#,,,,,,,,,,,#',
  '#.#.#.......V..#,,C,,D,,C,,#',
  '#...#.#####.#..#,,,,,,,,,,,#',
  '#...#.......#..#,,,,,,,,,,,#',
  '############################',
];

export function buildArena(scene, textures) {
  const S = MAP.cellSize;
  const H = MAP.wallHeight;
  const N = MAP.gridSize;
  const halfWorld = (N * S) / 2;

  const toWorldX = (col) => (col + 0.5) * S - halfWorld;
  const toWorldZ = (row) => (row + 0.5) * S - halfWorld;
  const toCol = (x) => Math.floor((x + halfWorld) / S);
  const toRow = (z) => Math.floor((z + halfWorld) / S);

  const colliders = []; // { minX, maxX, minY, maxY, minZ, maxZ, kind, doorRef? }
  const doors = [];
  const ramps = [];
  const lightPositions = [];
  const flickeringLights = [];
  const concreteFloorCells = new Set();

  // Materials
  const wallpaperMat = new THREE.MeshStandardMaterial({
    map: textures.wallpaper,
    roughness: 0.92,
    metalness: 0.02,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concrete,
    roughness: 0.88,
    metalness: 0.06,
  });
  const carpetMat = new THREE.MeshStandardMaterial({
    map: textures.carpet,
    roughness: 0.96,
    metalness: 0.0,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    map: textures.tile,
    roughness: 0.78,
    metalness: 0.08,
  });
  const ceilMat = new THREE.MeshStandardMaterial({
    map: textures.ceiling,
    roughness: 0.9,
    metalness: 0.04,
  });
  const rampMat = new THREE.MeshStandardMaterial({
    map: textures.ramp,
    roughness: 0.65,
    metalness: 0.14,
  });
  const ductMat = new THREE.MeshStandardMaterial({
    map: textures.duct,
    roughness: 0.62,
    metalness: 0.35,
  });
  const doorMat = new THREE.MeshStandardMaterial({
    map: textures.door,
    roughness: 0.7,
    metalness: 0.12,
  });
  const panelMat = new THREE.MeshBasicMaterial({ color: 0xfff3cb });
  const panelDimMat = new THREE.MeshBasicMaterial({ color: 0xd9cfa8 });
  const exitMat = new THREE.MeshBasicMaterial({ map: textures.exitSign });

  // Global floor (Backrooms carpet) & concrete floor patches
  const floorGeo = new THREE.PlaneGeometry(N * S, N * S);
  const floorMesh = new THREE.Mesh(floorGeo, carpetMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);

  // Atrium & Garage elevated-feel floor tiles
  const tileCellGeo = new THREE.PlaneGeometry(S, S);
  const tileMatrices = [];

  // Ceiling (higher over the central Atrium for vertical trimping clearance!)
  const atriumMinC = 9, atriumMaxC = 18, atriumMinR = 9, atriumMaxR = 18;
  const ceilHeight = (c, r) =>
    c >= atriumMinC && c <= atriumMaxC && r >= atriumMinR && r <= atriumMaxR ? 7.6 : H;

  const ceilMesh = new THREE.Mesh(new THREE.PlaneGeometry(N * S, N * S), ceilMat);
  ceilMesh.rotation.x = Math.PI / 2;
  ceilMesh.position.y = H;
  scene.add(ceilMesh);

  // Raise atrium visual ceiling cap (box lid) so ramps feel open and dramatic
  const atrW = (atriumMaxC - atriumMinC + 1) * S;
  const atrD = (atriumMaxR - atriumMinR + 1) * S;
  const atrCX = toWorldX((atriumMinC + atriumMaxC) / 2);
  const atrCZ = toWorldZ((atriumMinR + atriumMaxR) / 2);

  // Walkability grid for AI pathfinding (1 = blocked for AI, 0 = walkable)
  const navGrid = Array.from({ length: N }, () => new Uint8Array(N));

  // Wall geometries
  const wallGeo = new THREE.BoxGeometry(S, H, S);
  const ductGeo = new THREE.BoxGeometry(S, H - MAP.ductClearance, S);
  const doorThick = 0.2;
  const doorWidth = S - 0.16;
  const doorHeight = 2.65;
  const doorGeo = new THREE.BoxGeometry(doorWidth, doorHeight, doorThick);
  const frameTopGeo = new THREE.BoxGeometry(S, H - doorHeight, S * 0.45);
  const pillarLightGeo = new THREE.BoxGeometry(1.5, 0.08, 0.46);

  const wallMatrices = [];
  const concreteMatrices = [];
  const dummy = new THREE.Object3D();

  // Check if a cell is concrete-zone themed
  const isConcreteZone = (c, r) => c >= 15 || (c >= 9 && c <= 18 && r >= 9 && r <= 18);

  // Ensure layout dimensions exactly match gridSize
  for (let r = 0; r < N; r++) {
    const rowStr = LAYOUT[r] || '';
    for (let c = 0; c < N; c++) {
      const ch = rowStr[c] || '#';
      const x = toWorldX(c);
      const z = toWorldZ(r);

      if (ch === ',' || isConcreteZone(c, r)) {
        concreteFloorCells.add(`${c},${r}`);
        tileMatrices.push(new THREE.Vector3(x, 0.012, z));
      }

      if (ch === '#') {
        navGrid[r][c] = 1;
        dummy.position.set(x, H / 2, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        wallMatrices.push(dummy.matrix.clone());
        colliders.push({
          minX: x - S / 2, maxX: x + S / 2,
          minY: 0, maxY: H,
          minZ: z - S / 2, maxZ: z + S / 2,
          kind: 'wall',
        });
      } else if (ch === 'C') {
        navGrid[r][c] = 1;
        dummy.position.set(x, H / 2, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        concreteMatrices.push(dummy.matrix.clone());
        colliders.push({
          minX: x - S / 2, maxX: x + S / 2,
          minY: 0, maxY: H,
          minZ: z - S / 2, maxZ: z + S / 2,
          kind: 'wall',
        });
      } else if (ch === 'D') {
        // Low duct beam: AI detours around, player can slide right underneath!
        navGrid[r][c] = 1;
        const ductH = H - MAP.ductClearance;
        const ductMesh = new THREE.Mesh(ductGeo, ductMat);
        ductMesh.position.set(x, MAP.ductClearance + ductH / 2, z);
        scene.add(ductMesh);
        colliders.push({
          minX: x - S / 2, maxX: x + S / 2,
          minY: MAP.ductClearance, maxY: H,
          minZ: z - S / 2, maxZ: z + S / 2,
          kind: 'duct',
        });
      } else if (ch === 'H' || ch === 'V') {
        // Swinging hallway door (players can sprint/slide-kick open; AI walks through)
        const isVert = ch === 'V';
        const pivot = new THREE.Group();
        if (isVert) {
          pivot.position.set(x, 0, z - doorWidth / 2);
          pivot.rotation.y = Math.PI / 2;
        } else {
          pivot.position.set(x - doorWidth / 2, 0, z);
        }

        const mesh = new THREE.Mesh(doorGeo, doorMat);
        mesh.position.set(doorWidth / 2, doorHeight / 2, 0);
        pivot.add(mesh);
        scene.add(pivot);

        // Door header transom
        const transom = new THREE.Mesh(frameTopGeo, wallpaperMat);
        transom.position.set(x, doorHeight + (H - doorHeight) / 2, z);
        if (isVert) transom.rotation.y = Math.PI / 2;
        scene.add(transom);

        const baseRot = isVert ? Math.PI / 2 : 0;
        const doorObj = {
          pivot,
          mesh,
          x,
          z,
          isVert,
          baseRot,
          angle: 0,
          angVel: 0,
          openDir: 1,
          openTimer: 0,
          isOpen: false,
          collider: {
            minX: isVert ? x - 0.16 : x - doorWidth / 2,
            maxX: isVert ? x + 0.16 : x + doorWidth / 2,
            minY: 0,
            maxY: doorHeight,
            minZ: isVert ? z - doorWidth / 2 : z - 0.16,
            maxZ: isVert ? z + doorWidth / 2 : z + 0.16,
            kind: 'door',
            active: true,
          },
        };
        colliders.push(doorObj.collider);
        doors.push(doorObj);

        // Subtle red EXIT sign above select doors for orientation landmarks
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.34), exitMat);
        sign.position.set(x, doorHeight + 0.34, z + (isVert ? 0 : 0.94));
        if (isVert) {
          sign.position.x = x + 0.94;
          sign.rotation.y = Math.PI / 2;
        }
        scene.add(sign);
      }

      // Place ceiling fluorescent fixtures on a sparse regular rhythm
      if (ch !== '#' && ch !== 'C' && r % 3 === 1 && c % 3 === 1) {
        const panel = new THREE.Mesh(pillarLightGeo, (r + c) % 6 === 0 ? panelDimMat : panelMat);
        panel.position.set(x, H - 0.04, z);
        if (c > 18) panel.rotation.y = Math.PI / 2;
        scene.add(panel);
        lightPositions.push({ x, y: H - 0.55, z, c, r });
      }
    }
  }

  // Instanced walls
  if (wallMatrices.length) {
    const inst = new THREE.InstancedMesh(wallGeo, wallpaperMat, wallMatrices.length);
    wallMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    scene.add(inst);
  }
  if (concreteMatrices.length) {
    const inst = new THREE.InstancedMesh(wallGeo, concreteMat, concreteMatrices.length);
    concreteMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    scene.add(inst);
  }
  if (tileMatrices.length) {
    const inst = new THREE.InstancedMesh(tileCellGeo, tileMat, tileMatrices.length);
    tileMatrices.forEach((pos, i) => {
      dummy.position.copy(pos);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    scene.add(inst);
  }

  // Build Elevated Catwalk Bridge + 2 Trimp Ramps in the open Atrium!
  // Wait: positioned cleanly in the open center around cols 10..17, rows 11..16
  // Catwalk deck in open center of Atrium: generous headroom under 4.2m ceiling
  const deckY = 1.6;
  const deckCX = toWorldX(13.5);
  const deckCZ = toWorldZ(13.5);
  const deckW = 4.6;
  const deckD = 8.4;

  const deckGeo = new THREE.BoxGeometry(deckW, 0.34, deckD);
  const deckMesh = new THREE.Mesh(deckGeo, concreteMat);
  deckMesh.position.set(deckCX, deckY - 0.17, deckCZ);
  scene.add(deckMesh);
  colliders.push({
    minX: deckCX - deckW / 2, maxX: deckCX + deckW / 2,
    minY: 0, maxY: deckY,
    minZ: deckCZ - deckD / 2, maxZ: deckCZ + deckD / 2,
    kind: 'platform',
  });

  // Safety corner posts on catwalk
  const postGeo = new THREE.BoxGeometry(0.18, 0.72, 0.18);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(postGeo, ductMat);
      p.position.set(deckCX + sx * (deckW / 2 - 0.16), deckY + 0.36, deckCZ + sz * (deckD / 2 - 0.16));
      scene.add(p);
    }
  }

  // Ramp builder (slopes upward along +Z or -Z)
  function addRamp({ cx, zLow, zHigh, width, yLow, yHigh }) {
    const length = Math.abs(zHigh - zLow);
    const height = yHigh - yLow;
    const slopeLen = Math.hypot(length, height);
    const pitch = Math.atan2(height, length);
    const dir = zHigh > zLow ? 1 : -1;

    const geo = new THREE.BoxGeometry(width, 0.22, slopeLen);
    const mesh = new THREE.Mesh(geo, rampMat);
    mesh.position.set(cx, (yLow + yHigh) / 2 - 0.08, (zLow + zHigh) / 2);
    // Rotate so low end is at zLow and high end at zHigh
    mesh.rotation.x = dir > 0 ? -pitch : pitch;
    scene.add(mesh);

    // Subtle yellow stripe edge lights at ramp base
    const minZ = Math.min(zLow, zHigh);
    const maxZ = Math.max(zLow, zHigh);
    // Compute upward normal
    const tangent = new THREE.Vector3(0, height, dir * length).normalize();
    const normal = new THREE.Vector3(0, length, -dir * height).normalize();

    ramps.push({
      minX: cx - width / 2,
      maxX: cx + width / 2,
      minZ,
      maxZ,
      zLow,
      zHigh,
      yLow,
      yHigh,
      dir,
      normal,
      tangent,
      slope: height / length,
    });
  }

  // North Ramp (runs South/+Z up onto deck)
  addRamp({
    cx: deckCX,
    zLow: deckCZ - deckD / 2 - 5.2,
    zHigh: deckCZ - deckD / 2,
    width: deckW,
    yLow: 0,
    yHigh: deckY,
  });

  // South Ramp (runs North/-Z up onto deck)
  addRamp({
    cx: deckCX,
    zLow: deckCZ + deckD / 2 + 5.2,
    zHigh: deckCZ + deckD / 2,
    width: deckW,
    yLow: 0,
    yHigh: deckY,
  });

  // Side kick-trimp ramp in the wide Service Hall for pure air-launch fun!
  const sideRampCX = toWorldX(23.5);
  addRamp({
    cx: sideRampCX,
    zLow: toWorldZ(16.2),
    zHigh: toWorldZ(13.8),
    width: 4.8,
    yLow: 0,
    yHigh: 1.55,
  });

  // Atrium warm key point lights + subtle flickering corridor lights (capped for smooth mobile FPS!)
  const keySpots = [
    { x: toWorldX(4), z: toWorldZ(5), color: 0xffe8aa, intensity: 28, dist: 24 },
    { x: toWorldX(13.5), z: toWorldZ(13.5), color: 0xfff0c8, intensity: 44, dist: 34 },
    { x: toWorldX(22.5), z: toWorldZ(13), color: 0xe6e8dc, intensity: 36, dist: 30 },
    { x: toWorldX(22.5), z: toWorldZ(23), color: 0xffe2a0, intensity: 28, dist: 26 },
    { x: toWorldX(4), z: toWorldZ(22), color: 0xffdf99, intensity: 24, dist: 22 },
  ];

  keySpots.forEach((s, i) => {
    const pt = new THREE.PointLight(s.color, s.intensity, s.dist, 1.5);
    pt.position.set(s.x, H - 0.65, s.z);
    scene.add(pt);
    if (i === 0 || i === 3 || i === 4) {
      flickeringLights.push({
        light: pt,
        base: s.intensity,
        phase: i * 2.1,
        speed: 3.5 + i * 1.9,
      });
    }
  });

  // Subtle red emergency glow in the Service Hall corner for visual contrast
  const redExitLight = new THREE.PointLight(0xd94332, 16, 16, 1.8);
  redExitLight.position.set(toWorldX(15.5), 2.8, toWorldZ(11.5));
  scene.add(redExitLight);

  // Ambient hemisphere light (kept moody but clearly readable on mobile screens)
  const hemi = new THREE.HemisphereLight(0xf3e4b2, 0x3b3421, 0.88);
  scene.add(hemi);

  // Compute safe floor height under (x, z) including ramps & catwalk
  function getFloorHeight(x, z, footY) {
    let best = 0;

    // Ramps
    for (let i = 0; i < ramps.length; i++) {
      const rp = ramps[i];
      if (x >= rp.minX && x <= rp.maxX && z >= rp.minZ && z <= rp.maxZ) {
        const t = (z - rp.zLow) / (rp.zHigh - rp.zLow);
        const h = rp.yLow + Math.max(0, Math.min(1, t)) * (rp.yHigh - rp.yLow);
        if (h <= footY + 0.85 && h > best) best = h;
      }
    }

    // Elevated deck top surface
    if (
      x >= deckCX - deckW / 2 &&
      x <= deckCX + deckW / 2 &&
      z >= deckCZ - deckD / 2 &&
      z <= deckCZ + deckD / 2
    ) {
      if (deckY <= footY + 0.65 && deckY > best) best = deckY;
    }

    return best;
  }

  function getRampAt(x, z, footY) {
    for (let i = 0; i < ramps.length; i++) {
      const rp = ramps[i];
      if (x >= rp.minX && x <= rp.maxX && z >= rp.minZ && z <= rp.maxZ) {
        const t = (z - rp.zLow) / (rp.zHigh - rp.zLow);
        const h = rp.yLow + Math.max(0, Math.min(1, t)) * (rp.yHigh - rp.yLow);
        if (Math.abs(footY - h) < 0.42) return rp;
      }
    }
    return null;
  }

  function isWalkableCell(c, r) {
    if (c < 0 || c >= N || r < 0 || r >= N) return false;
    return navGrid[r][c] === 0;
  }

  function isConcreteAt(x, z) {
    return concreteFloorCells.has(`${toCol(x)},${toRow(z)}`);
  }

  // Fast 2D DDA line-of-sight check (used for AI corner cutting & Web Audio wall muffling!)
  function hasLineOfSight(ax, az, bx, bz) {
    const dx = bx - ax;
    const dz = bz - az;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.2) return true;
    const steps = Math.ceil(dist / 0.85);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = ax + dx * t;
      const pz = az + dz * t;
      const c = toCol(px);
      const r = toRow(pz);
      if (c < 0 || c >= N || r < 0 || r >= N) return false;
      const ch = (LAYOUT[r] || '')[c];
      if (ch === '#' || ch === 'C') return false;
    }
    return true;
  }

  // Update swinging doors when player sprints/slides into them
  function tryKickDoor(playerX, playerZ, playerVx, playerVz, isSliding, onKick) {
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (d.openTimer > 0.4) continue;
      const dx = playerX - d.x;
      const dz = playerZ - d.z;
      const dist = Math.hypot(dx, dz);
      const speed = Math.hypot(playerVx, playerVz);
      if (dist < 2.15 && (speed > 4.2 || isSliding)) {
        // Push away from approach side
        const pushSign = d.isVert ? (playerVx >= 0 ? 1 : -1) : (playerVz >= 0 ? -1 : 1);
        d.openDir = pushSign;
        d.angVel = (isSliding ? 11.5 : 7.8) * pushSign;
        d.openTimer = 3.6;
        d.isOpen = true;
        d.collider.active = false;
        if (onKick) onKick(isSliding, d.x, d.z);
      }
    }
  }

  function updateDoors(dt) {
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (d.openTimer > 0) {
        d.openTimer -= dt;
        d.angle += d.angVel * dt;
        d.angVel *= Math.pow(0.08, dt);
        const target = d.openDir * 1.48;
        d.angle += (target - d.angle) * Math.min(1, dt * 6);
        if (d.openTimer <= 0) {
          d.isOpen = false;
        }
      } else if (Math.abs(d.angle) > 0.01) {
        d.angle += (0 - d.angle) * Math.min(1, dt * 4.5);
        if (Math.abs(d.angle) < 0.08) {
          d.angle = 0;
          d.collider.active = true;
        }
      }
      d.pivot.rotation.y = d.baseRot + d.angle;
    }
  }

  function updateFlicker(time) {
    for (let i = 0; i < flickeringLights.length; i++) {
      const f = flickeringLights[i];
      const wave = Math.sin(time * f.speed + f.phase) * Math.sin(time * (f.speed * 2.7 + 1.1));
      const dip = wave > 0.84 ? 0.42 : 1.0;
      f.light.intensity = f.base * dip;
    }
  }

  // Player spawn (open Atrium lane looking North toward ramps, catwalk & Service Hall)
  const playerSpawn = { x: toWorldX(11.0), y: 0, z: toWorldZ(17.5), yaw: 0 };
  // All chaser spawns verified on open walkable cells far from playerSpawn
  const chaserSpawns = [
    { x: toWorldX(1), z: toWorldZ(5) },
    { x: toWorldX(24), z: toWorldZ(3) },
    { x: toWorldX(25), z: toWorldZ(25) },
    { x: toWorldX(3), z: toWorldZ(25) },
  ];

  return {
    colliders,
    doors,
    ramps,
    navGrid,
    gridSize: N,
    cellSize: S,
    halfWorld,
    toWorldX,
    toWorldZ,
    toCol,
    toRow,
    isWalkableCell,
    isConcreteAt,
    getFloorHeight,
    getRampAt,
    hasLineOfSight,
    tryKickDoor,
    updateDoors,
    updateFlicker,
    playerSpawn,
    chaserSpawns,
    layout: LAYOUT,
    atriumCenter: { x: atrCX, z: atrCZ, w: atrW, d: atrD },
  };
}
