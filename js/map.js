import * as THREE from '../vendor/three.module.js';
import { MAP } from './config.js';

// Four hand-crafted 28x28 interconnected liminal maps:
//  '.' = Primary floor (carpet / hallway)   ',' = Secondary floor (marble / tile / plaza)
//  '#' = Primary wall                       'C' = Secondary wall / pillar
//  'D' = Low slide-under duct / shutter     'H'/'V' = Swinging doors (kick/slide open!)

const BACKROOMS_LAYOUT = [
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

// Iconic Liminal Hotel (nn_hotel / gm_liminal_hotel inspired):
// Long symmetrical burgundy room-door corridors, grand marble lobby with mezzanine ramps,
// side ballroom wing, and baggage-pass low ducts you can slide through!
const HOTEL_LAYOUT = [
  '############################',
  '#............##............#',
  '#.###.H.###..##..###.H.###.#',
  '#.#...#...#..##..#...#...#.#',
  '#.#.#...#.#......#.#...#.#.#',
  '#...#####.#..CC..#.#####...#',
  '###.#.....V,,,,,,V.....#.###',
  '#...#.###.#,,,,,,#.###.#...#',
  '#.#.#.#...#,,D,,,#...#.#.#.#',
  '#.#...#.#.,,,,,,,,,#.#...#.#',
  '#.#####.#.,,,,,,,,,#.#####.#',
  '#.......V.,,,,,,,,,V.......#',
  '###H###.#.,,,,,,,,,#.###H###',
  '#.......#.,,,,,,,,,#.......#',
  '#..#.##.#.,,,,,,,,,#.##.#..#',
  '#..#....V.,,,,,,,,,V....#..#',
  '#.#####.#.,,,,,,,,,#.#####.#',
  '#.#...#.#.,,,,,,,,,#.#...#.#',
  '#.#.#...#,,C,,,,C,,#...#.#.#',
  '#...#####.#,,,,,,#.#####...#',
  '###.#.....V,,,,,,V.....#.###',
  '#...#.###.#..D...#.###.#...#',
  '#.#.#...#.#......#.#...#.#.#',
  '#.#.###.#.###H####.#.###.#.#',
  '#.#.....#...#..#...#.....#.#',
  '#.#####.###.#..#.###.#####.#',
  '#...........#..#...........#',
  '############################',
];

// Abandoned 90s Liminal Mall: Wide open terrazzo food court for insane bhop chains,
// shuttered perimeter wing stores with swinging exit doors, and rolling shutters to slide under!
const MALL_LAYOUT = [
  '############################',
  '#,,,,,,,,,##,,,,##,,,,,,,,,#',
  '#,C,C,C,,,##,C,,##,,,C,C,C,#',
  '#,,,,,,,,,H,,,,,,H,,,,,,,,,#',
  '#,,,###,,,C,,,,,,C,,,###,,,#',
  '#,,,,,,,,,D,,,,,,D,,,,,,,,,#',
  '#,,,C,,,,,#,,,,,,#,,,,,C,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '####V####,,,,,,,,,,####V####',
  '#.......#,,,,,,,,,,#.......#',
  '#.#.#.#.#,,,,,,,,,,#.#.#.#.#',
  '#...D...V,,,,,,,,,,V...D...#',
  '#.#####.#,,,,,,,,,,#.#####.#',
  '#.......#,,,,,,,,,,#.......#',
  '#.......#,,,,,,,,,,#.......#',
  '#.#####.#,,,,,,,,,,#.#####.#',
  '#...D...V,,,,,,,,,,V...D...#',
  '#.#.#.#.#,,,,,,,,,,#.#.#.#.#',
  '#.......#,,,,,,,,,,#.......#',
  '####V####,,,,,,,,,,####V####',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,C,,,,,#,,,,,,#,,,,,C,,,#',
  '#,,,,,,,,,D,,,,,,D,,,,,,,,,#',
  '#,,,###,,,C,,,,,,C,,,###,,,#',
  '#,,,,,,,,,H,,,,,,H,,,,,,,,,#',
  '#,C,C,C,,,##,C,,##,,,C,C,C,#',
  '#,,,,,,,,,##,,,,##,,,,,,,,,#',
  '############################',
];

// Underground Concrete Parking Garage: huge wide drift lanes, sturdy concrete columns,
// long straightaways for massive bhop momentum, double trimp ramps, and duct shortcuts!
const GARAGE_LAYOUT = [
  '############################',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,C,,,C,,,C,,,,C,,,C,,,C,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,C,,,C,,,CCCCCC,,,C,,,C,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,,,,D,,,,,,,,,,,,D,,,,,,#',
  '#,,C,,,C,,,C,,,,C,,,C,,,C,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,CCCCC,,,C,,,,C,,,CCCCC,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,C,,,D,,,,,,,,,,,,D,,,C,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,C,,,D,,,,,,,,,,,,D,,,C,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,CCCCC,,,C,,,,C,,,CCCCC,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,C,,,C,,,C,,,,C,,,C,,,C,,#',
  '#,,,,,,D,,,,,,,,,,,,D,,,,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,C,,,C,,,CCCCCC,,,C,,,C,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,C,,,C,,,C,,,,C,,,C,,,C,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '############################',
];

const MAP_DEFS = {
  backrooms: {
    layout: BACKROOMS_LAYOUT,
    deck: { col: 13.5, row: 13.5, w: 4.6, d: 8.4, y: 1.6 },
    ramps: [
      { col: 13.5, rowLow: 11.1, rowHigh: 12.45, w: 4.6, yLow: 0, yHigh: 1.6, dir: 1 }, // generated below
    ],
    useCustomRamps: true,
    playerSpawn: { col: 11.0, row: 17.5, yaw: 0 },
    titleCam: { col: 11.0, row: 17.5, chaserCol: 10.7, chaserRow: 12.2 },
    chaserSpawns: [
      { col: 1, row: 5 },
      { col: 24, row: 3 },
      { col: 25, row: 25 },
      { col: 3, row: 25 },
    ],
    lights: [
      { col: 4, row: 5, color: 0xffe8aa, intensity: 28, dist: 24, flicker: true },
      { col: 13.5, row: 13.5, color: 0xfff0c8, intensity: 44, dist: 34, flicker: false },
      { col: 22.5, row: 13, color: 0xe6e8dc, intensity: 36, dist: 30, flicker: false },
      { col: 22.5, row: 23, color: 0xffe2a0, intensity: 28, dist: 26, flicker: true },
      { col: 4, row: 22, color: 0xffdf99, intensity: 24, dist: 22, flicker: true },
    ],
  },
  hotel: {
    layout: HOTEL_LAYOUT,
    deck: { col: 13.5, row: 13.5, w: 4.4, d: 7.2, y: 1.6 },
    playerSpawn: { col: 11.2, row: 16.5, yaw: 0 },
    titleCam: { col: 11.2, row: 16.8, chaserCol: 11.2, chaserRow: 11.2 },
    chaserSpawns: [
      { col: 1, row: 1 },
      { col: 26, row: 1 },
      { col: 26, row: 26 },
      { col: 1, row: 26 },
    ],
    lights: [
      { col: 13.5, row: 13.5, color: 0xffce8a, intensity: 46, dist: 36, flicker: false },
      { col: 6, row: 3, color: 0xffba73, intensity: 26, dist: 24, flicker: true },
      { col: 21, row: 3, color: 0xffba73, intensity: 26, dist: 24, flicker: false },
      { col: 6, row: 24, color: 0xffba73, intensity: 26, dist: 24, flicker: true },
      { col: 21, row: 24, color: 0xffba73, intensity: 26, dist: 24, flicker: false },
    ],
  },
  mall: {
    layout: MALL_LAYOUT,
    deck: { col: 13.5, row: 13.5, w: 5.2, d: 8.8, y: 1.65 },
    playerSpawn: { col: 10.6, row: 17.5, yaw: 0 },
    titleCam: { col: 10.6, row: 17.5, chaserCol: 10.6, chaserRow: 11.5 },
    chaserSpawns: [
      { col: 2, row: 1 },
      { col: 25, row: 1 },
      { col: 25, row: 26 },
      { col: 2, row: 26 },
    ],
    lights: [
      { col: 13.5, row: 13.5, color: 0xeaf8f8, intensity: 54, dist: 42, flicker: false },
      { col: 5, row: 5, color: 0xdff2f2, intensity: 30, dist: 28, flicker: true },
      { col: 22, row: 5, color: 0xdff2f2, intensity: 30, dist: 28, flicker: false },
      { col: 5, row: 22, color: 0xdff2f2, intensity: 30, dist: 28, flicker: false },
      { col: 22, row: 22, color: 0xdff2f2, intensity: 30, dist: 28, flicker: true },
    ],
  },
  garage: {
    layout: GARAGE_LAYOUT,
    deck: { col: 13.5, row: 13.5, w: 5.2, d: 8.4, y: 1.6 },
    playerSpawn: { col: 9.8, row: 17.0, yaw: 0 },
    titleCam: { col: 9.8, row: 17.0, chaserCol: 9.8, chaserRow: 11.0 },
    chaserSpawns: [
      { col: 1, row: 1 },
      { col: 26, row: 1 },
      { col: 26, row: 26 },
      { col: 1, row: 26 },
    ],
    lights: [
      { col: 13.5, row: 13.5, color: 0xffd288, intensity: 44, dist: 38, flicker: true },
      { col: 5, row: 5, color: 0xffc166, intensity: 28, dist: 28, flicker: false },
      { col: 22, row: 5, color: 0xffc166, intensity: 28, dist: 28, flicker: true },
      { col: 5, row: 22, color: 0xffc166, intensity: 28, dist: 28, flicker: false },
      { col: 22, row: 22, color: 0xffc166, intensity: 28, dist: 28, flicker: false },
    ],
  },
};

export function getMapLayouts() {
  return Object.fromEntries(Object.entries(MAP_DEFS).map(([k, v]) => [k, v.layout]));
}

export function buildArena(scene, textures, mapId = 'hotel') {
  const def = MAP_DEFS[mapId] || MAP_DEFS.hotel;
  const LAYOUT = def.layout;
  const S = MAP.cellSize;
  const H = MAP.wallHeight;
  const N = MAP.gridSize;
  const halfWorld = (N * S) / 2;

  const toWorldX = (col) => (col + 0.5) * S - halfWorld;
  const toWorldZ = (row) => (row + 0.5) * S - halfWorld;
  const toCol = (x) => Math.floor((x + halfWorld) / S);
  const toRow = (z) => Math.floor((z + halfWorld) / S);

  // Everything built for this map lives inside a single group for instant clean switching!
  const group = new THREE.Group();
  scene.add(group);

  const colliders = [];
  const doors = [];
  const ramps = [];
  const flickeringLights = [];
  const concreteFloorCells = new Set();

  // Per-map material palette
  let primaryWallTex = textures.wallpaper;
  let secondaryWallTex = textures.concrete;
  let primaryFloorTex = textures.carpet;
  let secondaryFloorTex = textures.tile;
  let ceilTex = textures.ceiling;
  let doorTex = textures.door;
  let panelColor = 0xfff3cb;
  let panelDimColor = 0xd9cfa8;

  if (mapId === 'hotel') {
    primaryWallTex = textures.hotelWall;
    secondaryWallTex = textures.hotelWall;
    primaryFloorTex = textures.hotelCarpet;
    secondaryFloorTex = textures.hotelMarble;
    ceilTex = textures.hotelCeiling;
    doorTex = textures.hotelDoor;
    panelColor = 0xffdca0;
    panelDimColor = 0x9c6e42;
  } else if (mapId === 'mall') {
    primaryWallTex = textures.mallWall;
    secondaryWallTex = textures.concrete;
    primaryFloorTex = textures.mallFloor;
    secondaryFloorTex = textures.mallFloor;
    ceilTex = textures.ceiling;
    doorTex = textures.door;
    panelColor = 0xf0ffff;
    panelDimColor = 0xa8c8c8;
  } else if (mapId === 'garage') {
    primaryWallTex = textures.concrete;
    secondaryWallTex = textures.concrete;
    primaryFloorTex = textures.garageFloor;
    secondaryFloorTex = textures.garageFloor;
    ceilTex = textures.concrete;
    doorTex = textures.door;
    panelColor = 0xffdf99;
    panelDimColor = 0xa68344;
  }

  const wallpaperMat = new THREE.MeshStandardMaterial({
    map: primaryWallTex,
    roughness: 0.9,
    metalness: 0.03,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: secondaryWallTex,
    roughness: 0.85,
    metalness: 0.06,
  });
  const floorBaseMat = new THREE.MeshStandardMaterial({
    map: primaryFloorTex,
    roughness: mapId === 'mall' ? 0.56 : 0.94,
    metalness: mapId === 'mall' ? 0.1 : 0.02,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    map: secondaryFloorTex,
    roughness: mapId === 'hotel' ? 0.42 : 0.72,
    metalness: mapId === 'hotel' ? 0.14 : 0.08,
  });
  const ceilMat = new THREE.MeshStandardMaterial({
    map: ceilTex,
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
    map: doorTex,
    roughness: 0.66,
    metalness: 0.14,
  });
  const panelMat = new THREE.MeshBasicMaterial({ color: panelColor });
  const panelDimMat = new THREE.MeshBasicMaterial({ color: panelDimColor });
  const exitMat = new THREE.MeshBasicMaterial({ map: textures.exitSign });

  // Global floor & ceiling
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(N * S, N * S), floorBaseMat);
  floorMesh.rotation.x = -Math.PI / 2;
  group.add(floorMesh);

  const ceilMesh = new THREE.Mesh(new THREE.PlaneGeometry(N * S, N * S), ceilMat);
  ceilMesh.rotation.x = Math.PI / 2;
  ceilMesh.position.y = H;
  group.add(ceilMesh);

  // Walkability grid (1 = blocked for AI)
  const navGrid = Array.from({ length: N }, () => new Uint8Array(N));

  const wallGeo = new THREE.BoxGeometry(S, H, S);
  const ductGeo = new THREE.BoxGeometry(S, H - MAP.ductClearance, S);
  const doorThick = 0.2;
  const doorWidth = S - 0.16;
  const doorHeight = 2.65;
  const doorGeo = new THREE.BoxGeometry(doorWidth, doorHeight, doorThick);
  const frameTopGeo = new THREE.BoxGeometry(S, H - doorHeight, S * 0.45);
  const lightGeo =
    mapId === 'hotel'
      ? new THREE.CylinderGeometry(0.45, 0.55, 0.14, 12)
      : new THREE.BoxGeometry(1.5, 0.08, 0.46);
  const tileCellGeo = new THREE.PlaneGeometry(S, S);

  const wallMatrices = [];
  const concreteMatrices = [];
  const tilePositions = [];
  const dummy = new THREE.Object3D();

  for (let r = 0; r < N; r++) {
    const rowStr = LAYOUT[r] || '';
    for (let c = 0; c < N; c++) {
      const ch = rowStr[c] || '#';
      const x = toWorldX(c);
      const z = toWorldZ(r);

      if (ch === ',' || mapId === 'mall' || mapId === 'garage') {
        if (ch === ',') {
          concreteFloorCells.add(`${c},${r}`);
          if (secondaryFloorTex !== primaryFloorTex) {
            tilePositions.push(new THREE.Vector3(x, 0.012, z));
          }
        }
        if (mapId === 'mall' || mapId === 'garage') {
          concreteFloorCells.add(`${c},${r}`);
        }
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
        navGrid[r][c] = 1;
        const ductH = H - MAP.ductClearance;
        const ductMesh = new THREE.Mesh(ductGeo, ductMat);
        ductMesh.position.set(x, MAP.ductClearance + ductH / 2, z);
        group.add(ductMesh);
        colliders.push({
          minX: x - S / 2, maxX: x + S / 2,
          minY: MAP.ductClearance, maxY: H,
          minZ: z - S / 2, maxZ: z + S / 2,
          kind: 'duct',
        });
      } else if (ch === 'H' || ch === 'V') {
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
        group.add(pivot);

        const transom = new THREE.Mesh(frameTopGeo, wallpaperMat);
        transom.position.set(x, doorHeight + (H - doorHeight) / 2, z);
        if (isVert) transom.rotation.y = Math.PI / 2;
        group.add(transom);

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

        const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.34), exitMat);
        sign.position.set(x, doorHeight + 0.34, z + (isVert ? 0 : 0.94));
        if (isVert) {
          sign.position.x = x + 0.94;
          sign.rotation.y = Math.PI / 2;
        }
        group.add(sign);
      }

      if (ch !== '#' && ch !== 'C' && r % 3 === 1 && c % 3 === 1) {
        const panel = new THREE.Mesh(lightGeo, (r + c) % 6 === 0 ? panelDimMat : panelMat);
        panel.position.set(x, H - 0.06, z);
        if (mapId !== 'hotel' && c > 18) panel.rotation.y = Math.PI / 2;
        group.add(panel);
      }
    }
  }

  if (wallMatrices.length) {
    const inst = new THREE.InstancedMesh(wallGeo, wallpaperMat, wallMatrices.length);
    wallMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }
  if (concreteMatrices.length) {
    const inst = new THREE.InstancedMesh(wallGeo, concreteMat, concreteMatrices.length);
    concreteMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }
  if (tilePositions.length) {
    const inst = new THREE.InstancedMesh(tileCellGeo, tileMat, tilePositions.length);
    tilePositions.forEach((pos, i) => {
      dummy.position.copy(pos);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  // Elevated central mezzanine / catwalk + 2 opposing trimp ramps
  const dk = def.deck;
  const deckY = dk.y;
  const deckCX = toWorldX(dk.col);
  const deckCZ = toWorldZ(dk.row);
  const deckW = dk.w;
  const deckD = dk.d;

  const deckMesh = new THREE.Mesh(
    new THREE.BoxGeometry(deckW, 0.34, deckD),
    mapId === 'hotel' ? wallpaperMat : concreteMat
  );
  deckMesh.position.set(deckCX, deckY - 0.17, deckCZ);
  group.add(deckMesh);
  colliders.push({
    minX: deckCX - deckW / 2, maxX: deckCX + deckW / 2,
    minY: 0, maxY: deckY,
    minZ: deckCZ - deckD / 2, maxZ: deckCZ + deckD / 2,
    kind: 'platform',
  });

  // Corner posts
  const postGeo = new THREE.BoxGeometry(0.18, 0.72, 0.18);
  const postMat = mapId === 'hotel' ? new THREE.MeshStandardMaterial({ color: 0xb8913d, roughness: 0.35, metalness: 0.7 }) : ductMat;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(postGeo, postMat);
      p.position.set(deckCX + sx * (deckW / 2 - 0.16), deckY + 0.36, deckCZ + sz * (deckD / 2 - 0.16));
      group.add(p);
    }
  }

  function addRamp({ cx, zLow, zHigh, width, yLow, yHigh }) {
    const length = Math.abs(zHigh - zLow);
    const height = yHigh - yLow;
    const slopeLen = Math.hypot(length, height);
    const pitch = Math.atan2(height, length);
    const dir = zHigh > zLow ? 1 : -1;

    const geo = new THREE.BoxGeometry(width, 0.22, slopeLen);
    const mesh = new THREE.Mesh(geo, rampMat);
    mesh.position.set(cx, (yLow + yHigh) / 2 - 0.08, (zLow + zHigh) / 2);
    mesh.rotation.x = dir > 0 ? -pitch : pitch;
    group.add(mesh);

    const minZ = Math.min(zLow, zHigh);
    const maxZ = Math.max(zLow, zHigh);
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
      slope: height / length,
    });
  }

  // North & South main trimp ramps up to central deck
  addRamp({
    cx: deckCX,
    zLow: deckCZ - deckD / 2 - 5.0,
    zHigh: deckCZ - deckD / 2,
    width: deckW,
    yLow: 0,
    yHigh: deckY,
  });
  addRamp({
    cx: deckCX,
    zLow: deckCZ + deckD / 2 + 5.0,
    zHigh: deckCZ + deckD / 2,
    width: deckW,
    yLow: 0,
    yHigh: deckY,
  });

  // Backrooms extra side kick-trimp ramp in the wide Service Hall
  if (mapId === 'backrooms') {
    addRamp({
      cx: toWorldX(23.5),
      zLow: toWorldZ(16.2),
      zHigh: toWorldZ(13.8),
      width: 4.8,
      yLow: 0,
      yHigh: 1.55,
    });
  }

  // Hotel iconic glowing elevator bay marker at the north grand wall
  if (mapId === 'hotel') {
    const elevMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.35, metalness: 0.68 });
    const elevDoor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 0.14), elevMat);
    elevDoor.position.set(toWorldX(13.5), 1.4, toWorldZ(0.62));
    group.add(elevDoor);
    const dialMat = new THREE.MeshBasicMaterial({ color: 0xff9d3b });
    const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.28), dialMat);
    dial.position.set(toWorldX(13.5), 3.1, toWorldZ(0.7));
    group.add(dial);
  }

  // Lighting rig
  const allLights = [];
  def.lights.forEach((s, i) => {
    const pt = new THREE.PointLight(s.color, s.intensity, s.dist, 1.5);
    pt.position.set(toWorldX(s.col), H - 0.65, toWorldZ(s.row));
    group.add(pt);
    allLights.push({ light: pt, baseColor: s.color, base: s.intensity });
    if (s.flicker) {
      flickeringLights.push({
        light: pt,
        base: s.intensity,
        phase: i * 2.1,
        speed: 3.5 + i * 1.9,
      });
    }
  });

  // Red emergency accent glow
  const redExitLight = new THREE.PointLight(0xd94332, 16, 16, 1.8);
  redExitLight.position.set(toWorldX(15.5), 2.8, toWorldZ(11.5));
  group.add(redExitLight);

  function getFloorHeight(x, z, footY) {
    let best = 0;
    for (let i = 0; i < ramps.length; i++) {
      const rp = ramps[i];
      if (x >= rp.minX && x <= rp.maxX && z >= rp.minZ && z <= rp.maxZ) {
        const t = (z - rp.zLow) / (rp.zHigh - rp.zLow);
        const h = rp.yLow + Math.max(0, Math.min(1, t)) * (rp.yHigh - rp.yLow);
        if (h <= footY + 0.85 && h > best) best = h;
      }
    }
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

  function hasLineOfSight(ax, az, bx, bz) {
    const dx = bx - ax;
    const dz = bz - az;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.2) return true;
    const steps = Math.ceil(dist / 0.85);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const c = toCol(ax + dx * t);
      const r = toRow(az + dz * t);
      if (c < 0 || c >= N || r < 0 || r >= N) return false;
      const ch = (LAYOUT[r] || '')[c];
      if (ch === '#' || ch === 'C') return false;
    }
    return true;
  }

  function tryKickDoor(playerX, playerZ, playerVx, playerVz, isSliding, onKick) {
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (d.openTimer > 0.4) continue;
      const dist = Math.hypot(playerX - d.x, playerZ - d.z);
      const speed = Math.hypot(playerVx, playerVz);
      if (dist < 2.15 && (speed > 4.2 || isSliding)) {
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
        if (d.openTimer <= 0) d.isOpen = false;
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

  function updateFlicker(time, bloodMoon = false) {
    for (let i = 0; i < allLights.length; i++) {
      const entry = allLights[i];
      if (bloodMoon) {
        entry.light.color.setHex(0xd92f28);
        entry.light.intensity = entry.base * 0.72;
      } else {
        entry.light.color.setHex(entry.baseColor);
        entry.light.intensity = entry.base;
      }
    }
    for (let i = 0; i < flickeringLights.length; i++) {
      const f = flickeringLights[i];
      const wave = Math.sin(time * f.speed + f.phase) * Math.sin(time * (f.speed * 2.7 + 1.1));
      if (wave > 0.84) f.light.intensity *= 0.42;
    }
  }

  function dispose() {
    scene.remove(group);
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }

  return {
    id: mapId,
    group,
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
    dispose,
    playerSpawn: {
      x: toWorldX(def.playerSpawn.col),
      y: 0,
      z: toWorldZ(def.playerSpawn.row),
      yaw: def.playerSpawn.yaw,
    },
    titleCam: {
      x: toWorldX(def.titleCam.col),
      z: toWorldZ(def.titleCam.row),
      chaserX: toWorldX(def.titleCam.chaserCol),
      chaserZ: toWorldZ(def.titleCam.chaserRow),
    },
    chaserSpawns: def.chaserSpawns.map((s) => ({
      x: toWorldX(s.col),
      z: toWorldZ(s.row),
    })),
    layout: LAYOUT,
  };
}
