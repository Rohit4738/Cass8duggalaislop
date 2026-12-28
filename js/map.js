import * as THREE from '../vendor/three.module.js';
import { MAP } from './config.js';

// Map cell legend:
//   ' ' = open void (atrium/shaft/stairwell — NO floor slab here on floors > 0!)
//   '.' = primary floor (carpet / hallway)
//   ',' = secondary floor (marble / tile / plaza / concrete bay)
//   '#' = full-height primary wall (for this floor)
//   'C' = full-height secondary wall / pillar
//   'R' = low balcony railing (height 1.05m — can jump over to drop down floors!)
//   'D' = low slide-under duct / security shutter (clearance 1.32m)
//   'H' = E-W swinging door
//   'V' = N-S swinging door

function makeGrid(n, fill = '.') {
  return Array.from({ length: n }, () => Array(n).fill(fill));
}

function setRect(g, c0, r0, c1, r1, ch) {
  const n = g.length;
  for (let r = Math.max(0, r0); r <= Math.min(n - 1, r1); r++) {
    for (let c = Math.max(0, c0); c <= Math.min(n - 1, c1); c++) {
      g[r][c] = ch;
    }
  }
}

function border(g, ch = '#') {
  const n = g.length;
  setRect(g, 0, 0, n - 1, 0, ch);
  setRect(g, 0, n - 1, n - 1, n - 1, ch);
  setRect(g, 0, 0, 0, n - 1, ch);
  setRect(g, n - 1, 0, n - 1, n - 1, ch);
}

// ---------- 1. GRAND 3-STORY LIMINAL HOTEL (36x36 = 144m x 144m) ----------
function generateHotel() {
  const N = 36;
  const f0 = makeGrid(N, '.'); // Ground Lobby, Ballroom, Room Corridors
  const f1 = makeGrid(N, '.'); // 2nd Floor Wraparound Balcony + Guest Suites
  const f2 = makeGrid(N, '.'); // 3rd Floor Penthouse Mezzanine

  [f0, f1, f2].forEach((g) => border(g, '#'));

  // Outer perimeter guest-room walls separating hallway ring (1..5 / 30..34) from inner balcony ring (6..9 / 26..29)
  [f0, f1, f2].forEach((g, fi) => {
    // Inner dividing wall ring with plenty of doorways & wide openings
    for (let i = 6; i <= 29; i++) {
      g[6][i] = '#';
      g[29][i] = '#';
      g[i][6] = '#';
      g[i][29] = '#';
    }
    // Kick-open mahogany doors connecting outer corridor to balcony/lobby on every side
    const doors = [9, 14, 17, 18, 21, 26];
    doors.forEach((d) => {
      g[6][d] = d === 17 || d === 18 ? ',' : 'H';
      g[29][d] = d === 17 || d === 18 ? ',' : 'H';
      g[d][6] = d === 17 || d === 18 ? ',' : 'V';
      g[d][29] = d === 17 || d === 18 ? ',' : 'V';
    });
    // Corner cross-walls & room partitions on outer corridor ring (unique per floor!)
    if (fi === 0) {
      setRect(g, 1, 13, 4, 13, '#'); g[13][2] = 'H'; g[13][5] = '.';
      setRect(g, 31, 22, 34, 22, '#'); g[22][33] = 'H';
      setRect(g, 13, 1, 13, 4, '#'); g[3][13] = 'V';
      setRect(g, 22, 31, 22, 34, '#'); g[32][22] = 'V';
      // Low service baggage ducts for awesome slide jukes
      g[13][3] = 'D'; g[22][31] = 'D'; g[3][22] = 'D'; g[32][13] = 'D';
    } else if (fi === 1) {
      setRect(g, 1, 19, 4, 19, '#'); g[19][3] = 'H';
      setRect(g, 31, 12, 34, 12, '#'); g[12][32] = 'H';
      setRect(g, 24, 1, 24, 4, '#'); g[2][24] = 'V';
      setRect(g, 11, 31, 11, 34, '#'); g[33][11] = 'V';
      g[19][1] = 'D'; g[12][34] = 'D';
    } else {
      // Penthouse suites on 3rd floor
      setRect(g, 1, 16, 4, 16, '#'); g[16][3] = 'H';
      setRect(g, 31, 16, 34, 16, '#'); g[16][32] = 'H';
      setRect(g, 16, 1, 16, 4, '#'); g[3][16] = 'V';
      setRect(g, 19, 31, 19, 34, '#'); g[32][19] = 'V';
      g[16][1] = 'D'; g[16][34] = 'D';
    }
    // Marble floor along the inner grand balcony ring
    setRect(g, 7, 7, 28, 28, ',');
  });

  // Ground Floor Lobby features (open marble grand court + elevator core + reception + columns!)
  setRect(f0, 10, 10, 25, 25, ',');
  // 4 grand lobby columns supporting the soaring atrium
  [[11, 11], [24, 11], [11, 24], [24, 24]].forEach(([c, r]) => (f0[r][c] = 'C'));
  // Iconic central reception desk counter (low wall / obstacle you can run around or vault!)
  setRect(f0, 15, 20, 20, 20, 'R');
  // North Elevator bank pillar core
  setRect(f0, 16, 10, 19, 10, 'C');
  // Lobby decorative pillars along side edges
  [[14, 15], [21, 15], [14, 19], [21, 19]].forEach(([c, r]) => (f0[r][c] = 'C'));

  // Floors 1 & 2: Carve HUGE open soaring central atrium void (10..25 x 10..25)!
  [f1, f2].forEach((g) => {
    setRect(g, 10, 10, 25, 25, ' ');
    // Wrap-around brass/walnut safety railings along the open atrium edge
    for (let i = 10; i <= 25; i++) {
      g[9][i] = 'R';
      g[26][i] = 'R';
      g[i][9] = 'R';
      g[i][26] = 'R';
    }
    // Leave 4 dramatic JUMP-DROP gaps (vault straight down into the Atrium to juke Nextbots!)
    [17, 18].forEach((k) => {
      g[9][k] = ',';
      g[26][k] = ',';
      g[k][9] = ',';
      g[k][26] = ',';
    });
    // Corner atrium pillars extending cleanly upward
    [[9, 9], [26, 9], [9, 26], [26, 26]].forEach(([c, r]) => (g[r][c] = 'C'));
  });

  // Grand N/S Staircases connecting Floor 0 -> Floor 1 -> Floor 2 (2-cell wide = 8m? No, 1.8m? Use 1-cell+2-cell = 2 cells wide = 8m grand stairs!)
  const stairs = [
    // F0 -> F1 West Grand Stair (climbs North, r: 21 -> 18)
    { fLow: 0, fHigh: 1, c0: 7, c1: 8, rLow: 21, rHigh: 18 },
    // F0 -> F1 East Grand Stair (climbs South, r: 14 -> 17)
    { fLow: 0, fHigh: 1, c0: 27, c1: 28, rLow: 14, rHigh: 17 },
    // F1 -> F2 West Upper Stair (climbs North, r: 14 -> 11)
    { fLow: 1, fHigh: 2, c0: 7, c1: 8, rLow: 14, rHigh: 11 },
    // F1 -> F2 East Upper Stair (climbs South, r: 21 -> 24)
    { fLow: 1, fHigh: 2, c0: 27, c1: 28, rLow: 21, rHigh: 24 },
  ];

  // Carve stair openings cleanly in upper floor slabs & ensure approaches are clear
  stairs.forEach((st) => {
    const rMin = Math.min(st.rLow, st.rHigh);
    const rMax = Math.max(st.rLow, st.rHigh);
    const gLow = [f0, f1, f2][st.fLow];
    const gHigh = [f0, f1, f2][st.fHigh];
    setRect(gLow, st.c0, rMin - 1, st.c1, rMax + 1, ',');
    setRect(gHigh, st.c0, rMin, st.c1, rMax, ' ');
    // Keep top landing open
    if (st.rHigh < st.rLow) {
      setRect(gHigh, st.c0, st.rHigh - 1, st.c1, st.rHigh - 1, ',');
    } else {
      setRect(gHigh, st.c0, st.rHigh + 1, st.c1, st.rHigh + 1, ',');
    }
  });

  // Extra scenic interior sky-bridge on Floor 2 crossing the north atrium? No, keep atrium dramatically open!

  return {
    gridSize: N,
    floors: [f0, f1, f2],
    ceilingHeight: 14.0, // Soaring hotel skylight ceiling over open atrium!
    stairs,
    playerSpawn: { floor: 0, col: 17.5, row: 23.0, yaw: 0 },
    titleCam: { floor: 0, col: 17.5, row: 23.5, chaserFloor: 0, chaserCol: 17.5, chaserRow: 13.0 },
    lights: [
      { col: 17.5, row: 17.5, y: 12.2, color: 0xffd089, intensity: 110, dist: 62, flicker: false },
      { col: 17.5, row: 12.0, y: 3.5, color: 0xffbd72, intensity: 40, dist: 34, flicker: false },
      { col: 17.5, row: 23.0, y: 3.5, color: 0xffbd72, intensity: 40, dist: 34, flicker: true },
      { col: 3.5, row: 17.5, y: 7.4, color: 0xffb86c, intensity: 34, dist: 36, flicker: true },
      { col: 32.5, row: 17.5, y: 7.4, color: 0xffb86c, intensity: 34, dist: 36, flicker: false },
    ],
  };
}

// ---------- 2. SPRAWLING BACKROOMS LABYRINTH (42x42 = 168m x 168m, 1 Floor) ----------
function generateBackrooms() {
  const N = 42;
  const g = makeGrid(N, '.');
  border(g, '#');

  // NW Sector (1..19, 1..19): Tight asymmetrical twisting mono-yellow office maze
  for (let r = 3; r <= 19; r += 4) {
    setRect(g, 1, r, 19, r, '#');
    g[r][2 + ((r * 3) % 5)] = '.';
    g[r][10 + ((r * 2) % 4)] = 'H';
    g[r][17 - (r % 3)] = '.';
  }
  for (let c = 4; c <= 18; c += 5) {
    setRect(g, c, 2, c, 18, '#');
    g[4 + (c % 4)][c] = '.';
    g[11 + (c % 3)][c] = 'V';
    g[16][c] = '.';
  }

  // NE Sector (21..40, 1..19): Giant cavernous concrete pillar warehouse hall
  setRect(g, 21, 1, 40, 19, ',');
  for (let r = 4; r <= 17; r += 4) {
    for (let c = 24; c <= 37; c += 4) {
      g[r][c] = 'C';
    }
  }
  // Divider with multiple wide openings
  setRect(g, 20, 1, 20, 19, '#');
  [4, 9, 14, 18].forEach((r) => (g[r][20] = ','));
  g[6][20] = 'D';
  g[12][20] = 'V';

  // SW Sector (1..19, 21..40): Long parallel infinite corridors for huge bhop chains!
  setRect(g, 1, 20, 19, 20, '#');
  [3, 8, 13, 18].forEach((c) => (g[20][c] = '.'));
  for (let c = 5; c <= 17; c += 4) {
    setRect(g, c, 23, c, 37, '#');
    // Cross cutouts so you never get trapped
    g[29][c] = '.';
    g[30][c] = 'V';
    g[25][c] = 'D';
  }
  // Open cross-hallways top & bottom
  setRect(g, 1, 21, 19, 22, '.');
  setRect(g, 1, 38, 19, 40, '.');

  // SE Sector (21..40, 21..40): HVAC Duct Shortcut Complex
  setRect(g, 21, 21, 40, 40, ',');
  setRect(g, 20, 21, 20, 40, '#');
  [24, 31, 37].forEach((r) => (g[r][20] = ','));
  setRect(g, 21, 20, 40, 20, '#');
  [24, 30, 36].forEach((c) => (g[20][c] = ','));

  // Low yellow hazard ducts criss-crossing SE room (player slides under, chaser detours!)
  setRect(g, 24, 24, 36, 24, '#'); g[24][27] = 'D'; g[24][33] = 'D'; g[24][30] = ',';
  setRect(g, 24, 33, 36, 33, '#'); g[33][26] = 'D'; g[33][34] = 'D'; g[33][30] = ',';
  setRect(g, 28, 25, 28, 32, '#'); g[28][28] = 'D'; g[30][28] = 'V';
  setRect(g, 33, 25, 33, 32, '#'); g[29][33] = 'D'; g[26][33] = ',';

  // Ensure NW spawn zone is wide and clear and seal 3 isolated 1x1 divider pockets
  setRect(g, 28, 11, 34, 15, ',');
  g[11][9] = '#';
  g[19][4] = '#';
  g[20][20] = '#';

  // Fun standalone kick-ramp in the big NE Warehouse Hall (climbs North onto small platform? No, ground-to-low-deck!)
  const stairs = [
    { fLow: 0, fHigh: 0, c0: 29, c1: 31, rLow: 16, rHigh: 13, isKickRamp: true, yHigh: 1.5 },
  ];

  return {
    gridSize: N,
    floors: [g],
    ceilingHeight: 4.3,
    stairs,
    playerSpawn: { floor: 0, col: 30, row: 10, yaw: 0 },
    titleCam: { floor: 0, col: 10, row: 36, chaserFloor: 0, chaserCol: 10, chaserRow: 24 },
    lights: [
      { col: 10, row: 10, y: 3.6, color: 0xffe8aa, intensity: 36, dist: 32, flicker: true },
      { col: 30, row: 10, y: 3.6, color: 0xfff0c8, intensity: 52, dist: 42, flicker: false },
      { col: 10, row: 30, y: 3.6, color: 0xffdf99, intensity: 38, dist: 34, flicker: true },
      { col: 30, row: 30, y: 3.6, color: 0xe6e8dc, intensity: 40, dist: 34, flicker: false },
    ],
  };
}

// ---------- 3. GRAND 2-STORY CROSS-WING SHOPPING MALL (38x38 = 152m x 152m) ----------
function generateMall() {
  const N = 38;
  const f0 = makeGrid(N, ','); // Bright terrazzo concourse
  const f1 = makeGrid(N, ' '); // Open cross atrium with 2nd-floor perimeter ring gallery

  border(f0, '#');
  // Floor 1 outer mall shell
  border(f1, '#');

  // 4 huge corner department-store blocks on Floor 0 creating a bold '+' CROSS CONCOURSE (cols 14..23, rows 14..23)!
  const wings = [
    [1, 1, 12, 12],
    [25, 1, 36, 12],
    [1, 25, 12, 36],
    [25, 25, 36, 36],
  ];
  wings.forEach(([c0, r0, c1, r1]) => {
    // Storefront perimeter wall facing concourse
    for (let c = c0; c <= c1; c++) {
      if (r0 === 1) f0[r1][c] = '#';
      if (r1 === 36) f0[r0][c] = '#';
    }
    for (let r = r0; r <= r1; r++) {
      if (c0 === 1) f0[r][c1] = '#';
      if (c1 === 36) f0[r][c0] = '#';
    }
    // Open interior store rooms with rolling security shutters ('D') to slide under & doors!
    const midC = Math.floor((c0 + c1) / 2);
    const midR = Math.floor((r0 + r1) / 2);
    f0[r0 === 1 ? r1 : r0][midC] = 'D';
    f0[r0 === 1 ? r1 : r0][midC + 2] = 'H';
    f0[midR][c0 === 1 ? c1 : c0] = 'D';
    f0[midR - 2][c0 === 1 ? c1 : c0] = 'V';
    // Interior mall store pillars & display walls
    f0[midR][midC] = 'C';
    f0[r0 + 3][c0 + 3] = 'C';
    f0[r1 - 3][c1 - 3] = 'C';
  });

  // Central food court pillars framing the sunlit rotunda
  [[14, 14], [23, 14], [14, 23], [23, 23]].forEach(([c, r]) => (f0[r][c] = 'C'));

  // Build Floor 1 2nd-story ring gallery overlooking the entire cross concourse!
  setRect(f1, 1, 1, 36, 12, ',');
  setRect(f1, 1, 25, 36, 36, ',');
  setRect(f1, 1, 1, 12, 36, ',');
  setRect(f1, 25, 1, 36, 36, ',');
  // Re-border cleanly
  border(f1, '#');
  // Safety glass/steel railings overlooking the bright food court & cross wings
  for (let i = 13; i <= 24; i++) {
    f1[12][i] = 'R';
    f1[25][i] = 'R';
    f1[i][12] = 'R';
    f1[i][25] = 'R';
  }
  // Drop-down jump gaps straight into the Food Court!
  [18, 19].forEach((k) => {
    f1[12][k] = ',';
    f1[25][k] = ',';
    f1[k][12] = ',';
    f1[k][25] = ',';
  });
  // Perimeter upper-floor mall storefront pillars
  wings.forEach(([c0, r0, c1, r1]) => {
    const midC = Math.floor((c0 + c1) / 2);
    const midR = Math.floor((r0 + r1) / 2);
    f1[midR][midC] = 'C';
    f1[midR][c0 + 2] = 'C';
    f1[midR][c1 - 2] = 'C';
  });

  // 4 wide escalator ramps connecting Ground Cross-Concourse -> 2nd Floor Gallery!
  const stairs = [
    { fLow: 0, fHigh: 1, c0: 15, c1: 16, rLow: 16, rHigh: 13 }, // North Escalator (climbs North)
    { fLow: 0, fHigh: 1, c0: 21, c1: 22, rLow: 21, rHigh: 24 }, // South Escalator (climbs South)
    { fLow: 0, fHigh: 1, c0: 13, c1: 14, rLow: 21, rHigh: 24 }, // SW Gallery Escalator
    { fLow: 0, fHigh: 1, c0: 23, c1: 24, rLow: 16, rHigh: 13 }, // NE Gallery Escalator
  ];
  stairs.forEach((st) => {
    const rMin = Math.min(st.rLow, st.rHigh);
    const rMax = Math.max(st.rLow, st.rHigh);
    setRect(f0, st.c0, rMin - 1, st.c1, rMax + 1, ',');
    setRect(f1, st.c0, rMin, st.c1, rMax, ' ');
    if (st.rHigh < st.rLow) setRect(f1, st.c0, st.rHigh - 1, st.c1, st.rHigh - 1, ',');
    else setRect(f1, st.c0, st.rHigh + 1, st.c1, st.rHigh + 1, ',');
  });

  return {
    gridSize: N,
    floors: [f0, f1],
    ceilingHeight: 9.2, // Bright open mall skylight atrium!
    stairs,
    playerSpawn: { floor: 0, col: 18.5, row: 31, yaw: 0 },
    titleCam: { floor: 0, col: 18.5, row: 30, chaserFloor: 0, chaserCol: 18.5, chaserRow: 17 },
    lights: [
      { col: 18.5, row: 18.5, y: 8.2, color: 0xf2ffff, intensity: 86, dist: 58, flicker: false },
      { col: 18.5, row: 6, y: 7.8, color: 0xe6fafa, intensity: 46, dist: 38, flicker: false },
      { col: 18.5, row: 31, y: 7.8, color: 0xe6fafa, intensity: 46, dist: 38, flicker: true },
      { col: 6, row: 18.5, y: 7.8, color: 0xe6fafa, intensity: 46, dist: 38, flicker: false },
      { col: 31, row: 18.5, y: 7.8, color: 0xe6fafa, intensity: 46, dist: 38, flicker: true },
    ],
  };
}

// ---------- 4. GIANT 2-DECK PARKING GARAGE (38x38 = 152m x 152m) ----------
function generateGarage() {
  const N = 38;
  const f0 = makeGrid(N, ','); // Lower Deck B2
  const f1 = makeGrid(N, ','); // Upper Deck B1

  [f0, f1].forEach((g) => {
    border(g, 'C');
    // Structural chunky concrete pillar grid leaving huge wide driving drift lanes
    for (let r = 6; r <= 31; r += 6) {
      for (let c = 7; c <= 30; c += 6) {
        g[r][c] = 'C';
      }
    }
    // Concrete elevator stairwell cores
    setRect(g, 17, 17, 20, 20, 'C');
    g[17][18] = 'V';
    g[20][19] = 'H';
  });

  // Low HVAC duct barriers for slide shortcuts on B2
  f0[12][10] = 'D'; f0[12][27] = 'D'; f0[24][10] = 'D'; f0[24][27] = 'D';
  // Open central lightwell shafts flanking the elevator core on B1
  setRect(f1, 13, 14, 16, 23, ' ');
  setRect(f1, 21, 14, 24, 23, ' ');
  for (let r = 14; r <= 23; r++) {
    f1[r][12] = 'R';
    f1[r][25] = 'R';
  }
  // Open jump-down gaps!
  f1[18][12] = ','; f1[19][12] = ',';
  f1[18][25] = ','; f1[19][25] = ',';

  // Two MASSIVE wide concrete car-ramp driveways connecting Deck B2 <-> Deck B1!
  const stairs = [
    { fLow: 0, fHigh: 1, c0: 2, c1: 4, rLow: 22, rHigh: 17 }, // West Driveway Ramp (3 cells wide = 12m!)
    { fLow: 0, fHigh: 1, c0: 33, c1: 35, rLow: 15, rHigh: 20 }, // East Driveway Ramp (12m wide!)
  ];
  stairs.forEach((st) => {
    const rMin = Math.min(st.rLow, st.rHigh);
    const rMax = Math.max(st.rLow, st.rHigh);
    setRect(f0, st.c0, rMin - 1, st.c1, rMax + 1, ',');
    setRect(f1, st.c0, rMin, st.c1, rMax, ' ');
    if (st.rHigh < st.rLow) setRect(f1, st.c0, st.rHigh - 1, st.c1, st.rHigh - 1, ',');
    else setRect(f1, st.c0, st.rHigh + 1, st.c1, st.rHigh + 1, ',');
  });

  return {
    gridSize: N,
    floors: [f0, f1],
    ceilingHeight: 8.6,
    stairs,
    playerSpawn: { floor: 0, col: 10, row: 28, yaw: 0 },
    titleCam: { floor: 0, col: 10, row: 28, chaserFloor: 0, chaserCol: 10, chaserRow: 16 },
    lights: [
      { col: 10, row: 10, y: 3.4, color: 0xffc66e, intensity: 40, dist: 38, flicker: true },
      { col: 28, row: 10, y: 3.4, color: 0xffc66e, intensity: 40, dist: 38, flicker: false },
      { col: 10, row: 28, y: 3.4, color: 0xffc66e, intensity: 40, dist: 38, flicker: false },
      { col: 28, row: 28, y: 3.4, color: 0xffc66e, intensity: 40, dist: 38, flicker: true },
      { col: 10, row: 18, y: 7.4, color: 0xffd288, intensity: 46, dist: 42, flicker: false },
      { col: 28, row: 18, y: 7.4, color: 0xffd288, intensity: 46, dist: 42, flicker: true },
    ],
  };
}

const GENERATORS = {
  hotel: generateHotel,
  backrooms: generateBackrooms,
  mall: generateMall,
  garage: generateGarage,
};

export function buildArena(scene, textures, mapId = 'hotel') {
  const gen = GENERATORS[mapId] || GENERATORS.hotel;
  const def = gen();
  const N = def.gridSize;
  const S = MAP.cellSize;
  const FH = MAP.floorHeight;
  const ceilH = def.ceilingHeight;
  const numFloors = def.floors.length;
  const halfWorld = (N * S) / 2;

  const toWorldX = (col) => (col + 0.5) * S - halfWorld;
  const toWorldZ = (row) => (row + 0.5) * S - halfWorld;
  const toCol = (x) => Math.floor((x + halfWorld) / S);
  const toRow = (z) => Math.floor((z + halfWorld) / S);
  const toFloor = (y) => Math.max(0, Math.min(numFloors - 1, Math.floor((y + 0.6) / FH)));

  const group = new THREE.Group();
  scene.add(group);

  const colliders = [];
  const doors = [];
  const ramps = [];
  const stairPortals = []; // Bidirectional floor transitions for 3D A* pathfinding!
  const walkableCells = []; // Every valid { floor, c, r, x, y, z } for true random spawns & glitch teleports!
  const flickeringLights = [];
  const concreteFloorCells = new Set();

  // Theme textures
  let primaryWallTex = textures.wallpaper;
  let secondaryWallTex = textures.concrete;
  let primaryFloorTex = textures.carpet;
  let secondaryFloorTex = textures.tile;
  let ceilTex = textures.ceiling;
  let doorTex = textures.door;
  let railColor = 0x5c574e;
  let panelColor = 0xfff3cb;

  if (mapId === 'hotel') {
    primaryWallTex = textures.hotelWall;
    secondaryWallTex = textures.hotelWall;
    primaryFloorTex = textures.hotelCarpet;
    secondaryFloorTex = textures.hotelMarble;
    ceilTex = textures.hotelCeiling;
    doorTex = textures.hotelDoor;
    railColor = 0xb8913d;
    panelColor = 0xffdca0;
  } else if (mapId === 'mall') {
    primaryWallTex = textures.mallWall;
    secondaryWallTex = textures.concrete;
    primaryFloorTex = textures.mallFloor;
    secondaryFloorTex = textures.mallFloor;
    ceilTex = textures.ceiling;
    doorTex = textures.door;
    railColor = 0x8ea7aa;
    panelColor = 0xf0ffff;
  } else if (mapId === 'garage') {
    primaryWallTex = textures.concrete;
    secondaryWallTex = textures.concrete;
    primaryFloorTex = textures.garageFloor;
    secondaryFloorTex = textures.garageFloor;
    ceilTex = textures.concrete;
    doorTex = textures.door;
    railColor = 0xc29b38;
    panelColor = 0xffdf99;
  }

  // Clone materials using fast MeshLambertMaterial (4-6x faster than PBR Standard on mobile & software GL
  // while preserving crisp lighting, flashlight, fog, and Blood Moon color tinting!)
  const wallMat = new THREE.MeshLambertMaterial({ map: primaryWallTex });
  const concMat = new THREE.MeshLambertMaterial({ map: secondaryWallTex });
  const floorBaseGeo = new THREE.PlaneGeometry(N * S, N * S);
  const floorBaseTex = primaryFloorTex.clone();
  floorBaseTex.needsUpdate = true;
  floorBaseTex.repeat.set(Math.round(N / 2.2), Math.round(N / 2.2));
  const floorBaseMat = new THREE.MeshLambertMaterial({ map: floorBaseTex });

  const slabPrimaryTex = primaryFloorTex.clone();
  slabPrimaryTex.needsUpdate = true;
  slabPrimaryTex.repeat.set(1, 1);
  const slabSecondaryTex = secondaryFloorTex.clone();
  slabSecondaryTex.needsUpdate = true;
  slabSecondaryTex.repeat.set(1, 1);

  const slabPrimaryMat = new THREE.MeshLambertMaterial({ map: slabPrimaryTex });
  const slabSecondaryMat = new THREE.MeshLambertMaterial({ map: slabSecondaryTex });
  const ceilMat = new THREE.MeshLambertMaterial({ map: ceilTex });
  const rampMat = new THREE.MeshLambertMaterial({ map: textures.ramp });
  const ductMat = new THREE.MeshLambertMaterial({ map: textures.duct });
  const doorMat = new THREE.MeshLambertMaterial({ map: doorTex });
  const railMat = new THREE.MeshLambertMaterial({ color: railColor });
  const panelMat = new THREE.MeshBasicMaterial({ color: panelColor });
  const exitMat = new THREE.MeshBasicMaterial({ map: textures.exitSign });

  // Single 2-triangle ground floor plane (massive speedup vs 1,300+ 6-sided boxes!)
  const groundPlane = new THREE.Mesh(floorBaseGeo, floorBaseMat);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.y = 0;
  group.add(groundPlane);

  // High overarching roof ceiling
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(N * S, N * S), ceilMat);
  roof.rotation.x = Math.PI / 2;
  roof.position.y = ceilH;
  group.add(roof);

  // Per-floor nav grids: 0 = walkable, 1 = blocked
  const navGrids = Array.from({ length: numFloors }, () =>
    Array.from({ length: N }, () => new Uint8Array(N))
  );

  // Pre-build instanced matrices for crisp 60fps mobile rendering even on huge 42x42 / 3-story maps!
  const wallGeo = new THREE.BoxGeometry(S, FH, S);
  const slabGeo = new THREE.BoxGeometry(S, 0.24, S);
  const tileGeo = new THREE.PlaneGeometry(S, S);
  const railGeo = new THREE.BoxGeometry(S, MAP.railingHeight, 0.34);
  const railGeoV = new THREE.BoxGeometry(0.34, MAP.railingHeight, S);
  const ductGeo = new THREE.BoxGeometry(S, FH - MAP.ductClearance, S);
  const doorWidth = S - 0.16;
  const doorHeight = 2.65;
  const doorGeo = new THREE.BoxGeometry(doorWidth, doorHeight, 0.2);
  const transomGeo = new THREE.BoxGeometry(S, FH - doorHeight, S * 0.45);
  const lightGeo =
    mapId === 'hotel'
      ? new THREE.CylinderGeometry(0.45, 0.55, 0.14, 8)
      : new THREE.BoxGeometry(1.5, 0.08, 0.46);

  const wallMats = [];
  const concMats = [];
  const groundTileMats = [];
  const slab1Mats = [];
  const slab2Mats = [];
  const ductMats = [];
  const railHMats = [];
  const railVMats = [];
  const lightMats = [];
  const dummy = new THREE.Object3D();

  for (let fi = 0; fi < numFloors; fi++) {
    const grid = def.floors[fi];
    const yBase = fi * FH;

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const ch = grid[r][c];
        const x = toWorldX(c);
        const z = toWorldZ(r);

        // Open void: no floor slab, impassable in horizontal A*
        if (ch === ' ') {
          navGrids[fi][r][c] = 1;
          continue;
        }

        // Floor slabs: ground floor uses 1 merged plane + thin secondary accent tiles;
        // upper floors use solid thick BoxGeometry slabs visible from both above and below!
        if (fi === 0) {
          if (ch === ',' && secondaryFloorTex !== primaryFloorTex) {
            dummy.position.set(x, 0.015, z);
            dummy.rotation.set(-Math.PI / 2, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            groundTileMats.push(dummy.matrix.clone());
            concreteFloorCells.add(`0,${c},${r}`);
          } else if (mapId === 'mall' || mapId === 'garage') {
            concreteFloorCells.add(`0,${c},${r}`);
          }
        } else {
          dummy.position.set(x, yBase - 0.12, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          if (ch === ',') {
            slab2Mats.push(dummy.matrix.clone());
            concreteFloorCells.add(`${fi},${c},${r}`);
          } else {
            slab1Mats.push(dummy.matrix.clone());
            if (mapId === 'mall' || mapId === 'garage') concreteFloorCells.add(`${fi},${c},${r}`);
          }
        }

        if (ch === '#') {
          navGrids[fi][r][c] = 1;
          dummy.position.set(x, yBase + FH / 2, z);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          wallMats.push(dummy.matrix.clone());
          colliders.push({
            minX: x - S / 2, maxX: x + S / 2,
            minY: yBase, maxY: yBase + FH,
            minZ: z - S / 2, maxZ: z + S / 2,
            kind: 'wall',
          });
        } else if (ch === 'C') {
          navGrids[fi][r][c] = 1;
          dummy.position.set(x, yBase + FH / 2, z);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          concMats.push(dummy.matrix.clone());
          colliders.push({
            minX: x - S / 2, maxX: x + S / 2,
            minY: yBase, maxY: yBase + FH,
            minZ: z - S / 2, maxZ: z + S / 2,
            kind: 'wall',
          });
        } else if (ch === 'R') {
          // Low balcony railing: instanced for low draw calls!
          navGrids[fi][r][c] = 1;
          const northVoid = r > 0 && grid[r - 1][c] === ' ';
          const southVoid = r < N - 1 && grid[r + 1][c] === ' ';
          const horizRail =
            northVoid ||
            southVoid ||
            !((c > 0 && grid[r][c - 1] === ' ') || (c < N - 1 && grid[r][c + 1] === ' '));
          dummy.position.set(x, yBase + MAP.railingHeight / 2, z);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          if (horizRail) railHMats.push(dummy.matrix.clone());
          else railVMats.push(dummy.matrix.clone());
          colliders.push({
            minX: horizRail ? x - S / 2 : x - 0.17,
            maxX: horizRail ? x + S / 2 : x + 0.17,
            minY: yBase,
            maxY: yBase + MAP.railingHeight,
            minZ: horizRail ? z - 0.17 : z - S / 2,
            maxZ: horizRail ? z + 0.17 : z + S / 2,
            kind: 'railing',
          });
        } else if (ch === 'D') {
          navGrids[fi][r][c] = 1;
          const ductH = FH - MAP.ductClearance;
          dummy.position.set(x, yBase + MAP.ductClearance + ductH / 2, z);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          ductMats.push(dummy.matrix.clone());
          colliders.push({
            minX: x - S / 2, maxX: x + S / 2,
            minY: yBase + MAP.ductClearance, maxY: yBase + FH,
            minZ: z - S / 2, maxZ: z + S / 2,
            kind: 'duct',
          });
        } else if (ch === 'H' || ch === 'V') {
          const isVert = ch === 'V';
          const pivot = new THREE.Group();
          if (isVert) {
            pivot.position.set(x, yBase, z - doorWidth / 2);
            pivot.rotation.y = Math.PI / 2;
          } else {
            pivot.position.set(x - doorWidth / 2, yBase, z);
          }
          const mesh = new THREE.Mesh(doorGeo, doorMat);
          mesh.position.set(doorWidth / 2, doorHeight / 2, 0);
          pivot.add(mesh);
          group.add(pivot);

          const transom = new THREE.Mesh(transomGeo, wallMat);
          transom.position.set(x, yBase + doorHeight + (FH - doorHeight) / 2, z);
          if (isVert) transom.rotation.y = Math.PI / 2;
          group.add(transom);

          const baseRot = isVert ? Math.PI / 2 : 0;
          const doorObj = {
            pivot, mesh, x, y: yBase, z, isVert, baseRot,
            angle: 0, angVel: 0, openDir: 1, openTimer: 0, isOpen: false,
            collider: {
              minX: isVert ? x - 0.16 : x - doorWidth / 2,
              maxX: isVert ? x + 0.16 : x + doorWidth / 2,
              minY: yBase,
              maxY: yBase + doorHeight,
              minZ: isVert ? z - doorWidth / 2 : z - 0.16,
              maxZ: isVert ? z + doorWidth / 2 : z + 0.16,
              kind: 'door',
              active: true,
            },
          };
          colliders.push(doorObj.collider);
          doors.push(doorObj);

          const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.34), exitMat);
          sign.position.set(x, yBase + doorHeight + 0.34, z + (isVert ? 0 : 0.94));
          if (isVert) {
            sign.position.x = x + 0.94;
            sign.rotation.y = Math.PI / 2;
          }
          group.add(sign);
          walkableCells.push({ floor: fi, c, r, x, y: yBase, z });
        } else {
          // Open walkable floor cell!
          walkableCells.push({ floor: fi, c, r, x, y: yBase, z });
          if (r % 5 === 2 && c % 5 === 2 && (fi === numFloors - 1 || def.floors[fi + 1][r][c] !== ' ')) {
            dummy.position.set(x, yBase + FH - 0.28, z);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            lightMats.push(dummy.matrix.clone());
          }
        }
      }
    }
  }

  // Helper to commit InstancedMeshes cleanly
  const addInstanced = (geo, mat, mats) => {
    if (!mats.length) return;
    const inst = new THREE.InstancedMesh(geo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) inst.setMatrixAt(i, mats[i]);
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  };

  addInstanced(wallGeo, wallMat, wallMats);
  addInstanced(wallGeo, concMat, concMats);
  addInstanced(tileGeo, slabSecondaryMat, groundTileMats);
  addInstanced(slabGeo, slabPrimaryMat, slab1Mats);
  addInstanced(slabGeo, slabSecondaryMat, slab2Mats);
  addInstanced(ductGeo, ductMat, ductMats);
  addInstanced(railGeo, railMat, railHMats);
  addInstanced(railGeoV, railMat, railVMats);
  addInstanced(lightGeo, panelMat, lightMats);

  // Build Grand Staircases / Ramps & 3D pathfinding portals!
  def.stairs.forEach((st) => {
    const cx = toWorldX((st.c0 + st.c1) / 2);
    const width = (st.c1 - st.c0 + 1) * S;
    const yLow = st.fLow * FH;
    const yHigh = st.isKickRamp ? st.yHigh : st.fHigh * FH;
    const zLow = toWorldZ(st.rLow) + (st.rHigh > st.rLow ? -S / 2 : S / 2);
    const zHigh = toWorldZ(st.rHigh) + (st.rHigh > st.rLow ? S / 2 : -S / 2);
    const length = Math.abs(zHigh - zLow);
    const height = yHigh - yLow;
    const slopeLen = Math.hypot(length, height);
    const pitch = Math.atan2(height, length);
    const dir = zHigh > zLow ? 1 : -1;

    const geo = new THREE.BoxGeometry(width, 0.24, slopeLen);
    const mesh = new THREE.Mesh(geo, rampMat);
    mesh.position.set(cx, (yLow + yHigh) / 2 - 0.1, (zLow + zHigh) / 2);
    mesh.rotation.x = dir > 0 ? -pitch : pitch;
    group.add(mesh);

    ramps.push({
      minX: cx - width / 2,
      maxX: cx + width / 2,
      minZ: Math.min(zLow, zHigh),
      maxZ: Math.max(zLow, zHigh),
      zLow,
      zHigh,
      yLow,
      yHigh,
      dir,
      slope: height / length,
    });

    if (!st.isKickRamp) {
      const cMid = Math.round((st.c0 + st.c1) / 2);
      const rLowApproach = st.rHigh > st.rLow ? st.rLow - 1 : st.rLow + 1;
      const rHighLanding = st.rHigh > st.rLow ? st.rHigh + 1 : st.rHigh - 1;
      stairPortals.push({
        fLow: st.fLow, cLow: cMid, rLow: Math.max(0, Math.min(N - 1, rLowApproach)),
        fHigh: st.fHigh, cHigh: cMid, rHigh: Math.max(0, Math.min(N - 1, rHighLanding)),
      });
      // Make stair shaft cells walkable on lower floor so AI walks smoothly onto the ramp!
      const rMin = Math.min(st.rLow, st.rHigh);
      const rMax = Math.max(st.rLow, st.rHigh);
      for (let r = rMin; r <= rMax; r++) {
        for (let c = st.c0; c <= st.c1; c++) {
          navGrids[st.fLow][r][c] = 0;
        }
      }
    }
  });

  // Hotel iconic glowing brass elevator bay on Floor 0 north wall
  if (mapId === 'hotel') {
    const elevMat = new THREE.MeshLambertMaterial({ color: 0x3b2c20 });
    const elevDoor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.9, 0.2), elevMat);
    elevDoor.position.set(toWorldX(17.5), 1.45, toWorldZ(10.65));
    group.add(elevDoor);
    const dialMat = new THREE.MeshBasicMaterial({ color: 0xffa442 });
    const dial = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.34), dialMat);
    dial.position.set(toWorldX(17.5), 3.25, toWorldZ(10.76));
    group.add(dial);
  }

  // Lighting rig
  const allLights = [];
  def.lights.forEach((s, i) => {
    const pt = new THREE.PointLight(s.color, s.intensity, s.dist, 1.45);
    pt.position.set(toWorldX(s.col), s.y, toWorldZ(s.row));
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

  function getFloorHeight(x, z, footY) {
    let best = -999;

    // 1. Check all staircases/ramps
    for (let i = 0; i < ramps.length; i++) {
      const rp = ramps[i];
      if (x >= rp.minX && x <= rp.maxX && z >= rp.minZ && z <= rp.maxZ) {
        const t = (z - rp.zLow) / (rp.zHigh - rp.zLow);
        const h = rp.yLow + Math.max(0, Math.min(1, t)) * (rp.yHigh - rp.yLow);
        if (h <= footY + 0.95 && h > best) best = h;
      }
    }

    // 2. Check all solid floor slabs beneath footY (skips open atrium voids!)
    const c = toCol(x);
    const r = toRow(z);
    if (c >= 0 && c < N && r >= 0 && r < N) {
      for (let fi = 0; fi < numFloors; fi++) {
        const ySlab = fi * FH;
        if (ySlab > footY + 0.65) continue;
        if (def.floors[fi][r][c] !== ' ') {
          if (ySlab > best) best = ySlab;
        }
      }
    }

    return best === -999 ? 0 : best;
  }

  function getRampAt(x, z, footY) {
    for (let i = 0; i < ramps.length; i++) {
      const rp = ramps[i];
      if (x >= rp.minX && x <= rp.maxX && z >= rp.minZ && z <= rp.maxZ) {
        const t = (z - rp.zLow) / (rp.zHigh - rp.zLow);
        const h = rp.yLow + Math.max(0, Math.min(1, t)) * (rp.yHigh - rp.yLow);
        if (Math.abs(footY - h) < 0.55) return rp;
      }
    }
    return null;
  }

  function isWalkableCell(floor, c, r) {
    if (floor < 0 || floor >= numFloors || c < 0 || c >= N || r < 0 || r >= N) return false;
    return navGrids[floor][r][c] === 0;
  }

  function isConcreteAt(x, z, y = 0) {
    const f = toFloor(y);
    return concreteFloorCells.has(`${f},${toCol(x)},${toRow(z)}`);
  }

  function hasLineOfSight(ax, ay, az, bx, by, bz) {
    if (Math.abs(ay - by) > 2.4) return false;
    const dx = bx - ax;
    const dz = bz - az;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.2) return true;
    const f = toFloor((ay + by) / 2);
    const grid = def.floors[f];
    const steps = Math.ceil(dist / 0.85);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const c = toCol(ax + dx * t);
      const r = toRow(az + dz * t);
      if (c < 0 || c >= N || r < 0 || r >= N) return false;
      const ch = grid[r][c];
      if (ch === '#' || ch === 'C') return false;
    }
    return true;
  }

  // Pick a genuine RANDOM walkable spawn anywhere across the map (any floor!), far from exclusions
  function getRandomSpawn(excludePoints = [], minDist = 26) {
    const candidates = walkableCells.filter((w) => {
      for (const ex of excludePoints) {
        if (Math.hypot(w.x - ex.x, w.z - ex.z) < minDist) return false;
      }
      return true;
    });
    const pool = candidates.length > 0 ? candidates : walkableCells;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // Pick a clear walkable floor spot in front of the player for the Glitch / Dither ambush!
  function getGlitchSpotAhead(player, minAhead = 12.5, maxAhead = 19.5) {
    const f = toFloor(player.y);
    const grid = def.floors[f];
    const fx = -Math.sin(player.yaw);
    const fz = -Math.cos(player.yaw);
    // Try straight ahead first, then subtle cone offsets
    const angles = [0, 0.22, -0.22, 0.45, -0.45, 0.72, -0.72];
    const dists = [16.5, 14.0, 19.0, 12.5];
    for (const d of dists) {
      for (const a of angles) {
        const ca = Math.cos(a), sa = Math.sin(a);
        const dirX = fx * ca - fz * sa;
        const dirZ = fx * sa + fz * ca;
        const tx = player.x + dirX * d;
        const tz = player.z + dirZ * d;
        const c = toCol(tx);
        const r = toRow(tz);
        if (c < 1 || c >= N - 1 || r < 1 || r >= N - 1) continue;
        if (navGrids[f][r][c] !== 0) continue;
        const ch = grid[r][c];
        if (ch !== '.' && ch !== ',' && ch !== 'H' && ch !== 'V') continue;
        // Prefer spots visible in front of player (even across corridors!)
        if (d >= minAhead && d <= maxAhead) {
          return { x: toWorldX(c), y: f * FH, z: toWorldZ(r), floor: f };
        }
      }
    }
    return null;
  }

  function tryKickDoor(playerX, playerY, playerZ, playerVx, playerVz, isSliding, onKick) {
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (d.openTimer > 0.4) continue;
      if (Math.abs(playerY - d.y) > 2.2) continue;
      const dist = Math.hypot(playerX - d.x, playerZ - d.z);
      const speed = Math.hypot(playerVx, playerVz);
      if (dist < 2.2 && (speed > 4.2 || isSliding)) {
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
    stairPortals,
    navGrids,
    numFloors,
    floorHeight: FH,
    gridSize: N,
    cellSize: S,
    halfWorld,
    toWorldX,
    toWorldZ,
    toCol,
    toRow,
    toFloor,
    isWalkableCell,
    isConcreteAt,
    getFloorHeight,
    getRampAt,
    hasLineOfSight,
    getRandomSpawn,
    getGlitchSpotAhead,
    tryKickDoor,
    updateDoors,
    updateFlicker,
    dispose,
    playerSpawn: {
      x: toWorldX(def.playerSpawn.col),
      y: def.playerSpawn.floor * FH,
      z: toWorldZ(def.playerSpawn.row),
      yaw: def.playerSpawn.yaw,
    },
    titleCam: {
      x: toWorldX(def.titleCam.col),
      y: def.titleCam.floor * FH + 1.85,
      z: toWorldZ(def.titleCam.row),
      chaserX: toWorldX(def.titleCam.chaserCol),
      chaserY: def.titleCam.chaserFloor * FH,
      chaserZ: toWorldZ(def.titleCam.chaserRow),
    },
    floors: def.floors,
    layout: def.floors[0], // Legacy alias for ground floor radar fallback
  };
}
