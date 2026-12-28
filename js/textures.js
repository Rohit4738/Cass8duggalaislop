import * as THREE from '../vendor/three.module.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Fast tileable 2D value noise for organic erosion, water damage, and PBR roughness/bump maps
function makeNoiseField(size, seed) {
  const rng = seededRandom(seed);
  const grid = new Float32Array(size * size);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  const sample = (x, y) => {
    const ix = Math.floor(x) % size;
    const iy = Math.floor(y) % size;
    const ix1 = (ix + 1) % size;
    const iy1 = (iy + 1) % size;
    const fx = x - Math.floor(x);
    const fy = y - Math.floor(y);
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const a = grid[iy * size + ix];
    const b = grid[iy * size + ix1];
    const c = grid[iy1 * size + ix];
    const d = grid[iy1 * size + ix1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return (u, v) =>
    sample(u * 4, v * 4) * 0.52 +
    sample(u * 8, v * 8) * 0.28 +
    sample(u * 16, v * 16) * 0.14 +
    sample(u * 32, v * 32) * 0.06;
}

function configureTexture(canvas, repeatX = 1, repeatY = 1, maxAniso = 4, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(maxAniso, 8);
  tex.needsUpdate = true;
  return tex;
}

// Bake procedural erosion streaks & peeling patches + AO corner darkening into albedo, bump, and roughness canvases
function applyErosionAndAO(ctx, bCtx, rCtx, w, h, seed, opts = {}) {
  const rng = seededRandom(seed);
  const fbm = makeNoiseField(32, seed + 7);
  const img = ctx.getImageData(0, 0, w, h);
  const bImg = bCtx.getImageData(0, 0, w, h);
  const rImg = rCtx.getImageData(0, 0, w, h);
  const d = img.data;
  const bd = bImg.data;
  const rd = rImg.data;
  const erosionStrength = opts.erosion ?? 0.34;
  const aoTop = opts.aoTop ?? 0.28;
  const aoBot = opts.aoBot ?? 0.36;
  const baseRough = opts.baseRough ?? 0.84;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    // Ambient occlusion vertical band (top ceiling cornice + bottom floor baseboard junction)
    const topAO = v < 0.2 ? (1 - v / 0.2) * (1 - v / 0.2) * aoTop : 0;
    const botAO = v > 0.78 ? ((v - 0.78) / 0.22) * ((v - 0.78) / 0.22) * aoBot : 0;
    const sideAO = 0;
    const ao = 1 - Math.min(0.65, topAO + botAO + sideAO);

    for (let x = 0; x < w; x++) {
      const u = x / w;
      const n = fbm(u, v);
      // Edge/corner horizontal AO darkening subtly frames architectural bays
      const edgeU = Math.min(u, 1 - u);
      const colAO = edgeU < 0.08 ? 1 - (1 - edgeU / 0.08) * 0.14 : 1.0;

      // Vertical water/grime erosion drips originating from upper edges
      const drip = Math.max(0, n - 0.58) * (1 - v * 0.82) * erosionStrength;
      const scuff = Math.max(0, n - 0.64) * erosionStrength * 0.8;

      const idx = (y * w + x) * 4;
      const mul = ao * colAO * (1 - drip * 0.58 - scuff * 0.32);
      d[idx] = Math.max(0, Math.min(255, d[idx] * mul));
      d[idx + 1] = Math.max(0, Math.min(255, d[idx + 1] * mul));
      d[idx + 2] = Math.max(0, Math.min(255, d[idx + 2] * (mul * 0.98)));

      // Bump height dips where erosion/scuffs eat into the surface
      const bVal = Math.max(0, Math.min(255, bd[idx] + (n - 0.5) * 90 - drip * 85));
      bd[idx] = bd[idx + 1] = bd[idx + 2] = bVal;

      // Roughness: damp leak streaks turn slightly glossier; eroded plaster turns chalkier matte
      const rough = Math.max(
        0.14,
        Math.min(0.98, baseRough + (n - 0.5) * 0.24 - drip * 0.34 + scuff * 0.18)
      );
      const rVal = Math.round(rough * 255);
      rd[idx] = rd[idx + 1] = rd[idx + 2] = rVal;
    }
  }

  // Faint peeling water stain streaks
  ctx.putImageData(img, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  if (opts.waterStreaks) {
    for (let i = 0; i < opts.waterStreaks; i++) {
      const sx = rng() * w;
      const len = h * (0.18 + rng() * 0.45);
      const sw = 2 + rng() * 6;
      const g = ctx.createLinearGradient(sx, 0, sx, len);
      g.addColorStop(0, 'rgba(32, 24, 14, 0.34)');
      g.addColorStop(1, 'rgba(32, 24, 14, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx, 0, sw, len);

      const rg = rCtx.createLinearGradient(sx, 0, sx, len);
      rg.addColorStop(0, 'rgba(70, 70, 70, 0.55)');
      rg.addColorStop(1, 'rgba(70, 70, 70, 0)');
      rCtx.fillStyle = rg;
      rCtx.fillRect(sx, 0, sw, len);
    }
  }
}

export function createTextures(renderer) {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const S = 256;

  // ========== BACKROOMS WALL (PBR Albedo + Bump + Roughness + Erosion + AO) ==========
  const wC = makeCanvas(S, S), wB = makeCanvas(S, S), wR = makeCanvas(S, S);
  const wctx = wC.getContext('2d'), wbctx = wB.getContext('2d'), wrctx = wR.getContext('2d');
  wctx.fillStyle = '#dec97f';
  wctx.fillRect(0, 0, S, S);
  wbctx.fillStyle = '#888888';
  wbctx.fillRect(0, 0, S, S);
  wrctx.fillStyle = '#e0e0e0';
  wrctx.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 16) {
    wctx.fillStyle = x % 32 === 0 ? 'rgba(130, 108, 46, 0.24)' : 'rgba(248, 232, 174, 0.16)';
    wctx.fillRect(x, 0, 7, S);
    wbctx.fillStyle = x % 32 === 0 ? '#a0a0a0' : '#747474';
    wbctx.fillRect(x, 0, 7, S);
  }
  // Wallpaper seam
  wctx.fillStyle = 'rgba(72, 58, 26, 0.34)';
  wctx.fillRect(127, 0, 2, S);
  wbctx.fillStyle = '#404040';
  wbctx.fillRect(127, 0, 2, S);
  // Subtle crown molding + dark crisp baseboard so walls anchor firmly to floor & ceiling
  wctx.fillStyle = '#7c6b3a';
  wctx.fillRect(0, 0, S, 8);
  wctx.fillStyle = '#493a1e';
  wctx.fillRect(0, S - 20, S, 20);
  wctx.fillStyle = '#6c582e';
  wctx.fillRect(0, S - 20, S, 3);
  wbctx.fillStyle = '#c8c8c8';
  wbctx.fillRect(0, S - 20, S, 20);
  applyErosionAndAO(wctx, wbctx, wrctx, S, S, 42, {
    erosion: 0.26, aoTop: 0.2, aoBot: 0.32, baseRough: 0.86, waterStreaks: 7,
  });

  // ========== BACKROOMS CARPET ==========
  const cC = makeCanvas(S, S), cB = makeCanvas(S, S), cR = makeCanvas(S, S);
  const cctx = cC.getContext('2d'), cbctx = cB.getContext('2d'), crctx = cR.getContext('2d');
  const crng = seededRandom(1337);
  cctx.fillStyle = '#8b7745';
  cctx.fillRect(0, 0, S, S);
  cbctx.fillStyle = '#808080';
  cbctx.fillRect(0, 0, S, S);
  crctx.fillStyle = '#eaeaea';
  crctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 6500; i++) {
    const x = crng() * S, y = crng() * S;
    cctx.fillStyle = crng() > 0.5 ? 'rgba(52, 42, 20, 0.32)' : 'rgba(176, 156, 98, 0.26)';
    cctx.fillRect(x, y, 2, 2);
    cbctx.fillStyle = crng() > 0.5 ? '#606060' : '#a4a4a4';
    cbctx.fillRect(x, y, 2, 2);
  }
  applyErosionAndAO(cctx, cbctx, crctx, S, S, 1338, {
    erosion: 0.2, aoTop: 0, aoBot: 0, baseRough: 0.94,
  });

  // ========== HOTEL WALL (Antique Damask + Dark Walnut Wainscoting + Erosion + AO) ==========
  const hwC = makeCanvas(S, S), hwB = makeCanvas(S, S), hwR = makeCanvas(S, S);
  const hw = hwC.getContext('2d'), hwb = hwB.getContext('2d'), hwr = hwR.getContext('2d');
  hw.fillStyle = '#be9f75';
  hw.fillRect(0, 0, S, 166);
  hwb.fillStyle = '#828282';
  hwb.fillRect(0, 0, S, S);
  hwr.fillStyle = '#cccccc';
  hwr.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 32) {
    hw.fillStyle = 'rgba(122, 74, 48, 0.2)';
    hw.fillRect(x, 0, 13, 166);
    hwb.fillStyle = '#929292';
    hwb.fillRect(x, 0, 13, 166);
    hw.fillStyle = 'rgba(248, 226, 188, 0.14)';
    for (let y = 10; y < 156; y += 32) {
      hw.beginPath();
      hw.moveTo(x + 16, y); hw.lineTo(x + 24, y + 12); hw.lineTo(x + 16, y + 24); hw.lineTo(x + 8, y + 12);
      hw.closePath(); hw.fill();
    }
  }
  // Chair rail + sculpted dark walnut wainscoting
  hw.fillStyle = '#382012'; hw.fillRect(0, 162, S, 10);
  hw.fillStyle = '#9a713c'; hw.fillRect(0, 162, S, 2);
  hw.fillStyle = '#4c2c1b'; hw.fillRect(0, 172, S, 84);
  hwb.fillStyle = '#d4d4d4'; hwb.fillRect(0, 162, S, 10);
  hwr.fillStyle = '#707070'; hwr.fillRect(0, 172, S, 84); // Semi-gloss lacquered walnut wood!
  for (let x = 9; x < S; x += 64) {
    hw.strokeStyle = '#29150b'; hw.lineWidth = 3; hw.strokeRect(x, 182, 46, 54);
    hw.strokeStyle = '#75492c'; hw.lineWidth = 1.5; hw.strokeRect(x + 3, 185, 40, 48);
    hwb.strokeStyle = '#484848'; hwb.lineWidth = 3; hwb.strokeRect(x, 182, 46, 54);
  }
  applyErosionAndAO(hw, hwb, hwr, S, S, 1977, {
    erosion: 0.34, aoTop: 0.36, aoBot: 0.44, baseRough: 0.72, waterStreaks: 7,
  });

  // ========== HOTEL BURGUNDY CARPET ==========
  const hcC = makeCanvas(S, S), hcB = makeCanvas(S, S), hcR = makeCanvas(S, S);
  const hc = hcC.getContext('2d'), hcb = hcB.getContext('2d'), hcr = hcR.getContext('2d');
  const hcrng = seededRandom(555);
  hc.fillStyle = '#561b1d'; hc.fillRect(0, 0, S, S);
  hcb.fillStyle = '#7c7c7c'; hcb.fillRect(0, 0, S, S);
  hcr.fillStyle = '#eaeaea'; hcr.fillRect(0, 0, S, S);
  hc.strokeStyle = 'rgba(196, 152, 70, 0.34)'; hc.lineWidth = 3;
  for (let y = 0; y < S; y += 64) {
    for (let x = 0; x < S; x += 64) {
      hc.strokeRect(x + 8, y + 8, 48, 48);
      hc.beginPath();
      hc.moveTo(x + 32, y + 12); hc.lineTo(x + 52, y + 32); hc.lineTo(x + 32, y + 52); hc.lineTo(x + 12, y + 32);
      hc.closePath(); hc.stroke();
    }
  }
  for (let i = 0; i < 4000; i++) {
    hc.fillStyle = hcrng() > 0.5 ? 'rgba(24,6,8,0.22)' : 'rgba(145,54,48,0.12)';
    hc.fillRect(hcrng() * S, hcrng() * S, 2, 2);
  }
  applyErosionAndAO(hc, hcb, hcr, S, S, 556, {
    erosion: 0.24, aoTop: 0, aoBot: 0, baseRough: 0.92,
  });

  // ========== HOTEL POLISHED CHECKERED MARBLE (Glossy PBR!) ==========
  const hmC = makeCanvas(S, S), hmB = makeCanvas(S, S), hmR = makeCanvas(S, S);
  const hm = hmC.getContext('2d'), hmb = hmB.getContext('2d'), hmr = hmR.getContext('2d');
  for (let y = 0; y < S; y += 64) {
    for (let x = 0; x < S; x += 64) {
      const dark = ((x + y) / 64) % 2 === 0;
      hm.fillStyle = dark ? '#342c28' : '#bfb098';
      hm.fillRect(x, y, 64, 64);
      hm.strokeStyle = 'rgba(20, 14, 12, 0.42)'; hm.lineWidth = 2;
      hm.strokeRect(x, y, 64, 64);
      hmb.fillStyle = '#a0a0a0'; hmb.fillRect(x, y, 64, 64);
      hmb.strokeStyle = '#383838'; hmb.lineWidth = 2; hmb.strokeRect(x, y, 64, 64);
      hmr.fillStyle = dark ? '#3a3a3a' : '#4a4a4a'; // Glossy reflective stone!
      hmr.fillRect(x, y, 64, 64);
    }
  }
  applyErosionAndAO(hm, hmb, hmr, S, S, 707, {
    erosion: 0.16, aoTop: 0, aoBot: 0, baseRough: 0.28,
  });

  // ========== MALL WALL (Shuttered Retro Teal/Coral Storefronts + Erosion) ==========
  const mwC = makeCanvas(S, S), mwB = makeCanvas(S, S), mwR = makeCanvas(S, S);
  const mw = mwC.getContext('2d'), mwb = mwB.getContext('2d'), mwr = mwR.getContext('2d');
  mw.fillStyle = '#cbd2ce'; mw.fillRect(0, 0, S, S);
  mwb.fillStyle = '#888'; mwb.fillRect(0, 0, S, S);
  mwr.fillStyle = '#aaa'; mwr.fillRect(0, 0, S, S);
  mw.fillStyle = '#477c7e'; mw.fillRect(0, 105, S, 12);
  mw.fillStyle = '#c47b6e'; mw.fillRect(0, 117, S, 5);
  mw.fillStyle = '#b4bcb8'; mw.fillRect(0, 160, S, 96);
  mw.strokeStyle = 'rgba(65,78,78,0.28)'; mw.lineWidth = 1.5;
  for (let x = 0; x <= S; x += 32) { mw.beginPath(); mw.moveTo(x, 160); mw.lineTo(x, S); mw.stroke(); }
  for (let y = 160; y <= S; y += 32) { mw.beginPath(); mw.moveTo(0, y); mw.lineTo(S, y); mw.stroke(); }
  mw.fillStyle = '#2d3b3d'; mw.fillRect(20, 24, S - 40, 72);
  mwb.fillStyle = '#505050'; mwb.fillRect(20, 24, S - 40, 72);
  for (let y = 32; y < 94; y += 8) {
    mw.fillStyle = '#627375'; mw.fillRect(20, y, S - 40, 2);
    mwb.fillStyle = '#b0b0b0'; mwb.fillRect(20, y, S - 40, 2);
  }
  applyErosionAndAO(mw, mwb, mwr, S, S, 809, {
    erosion: 0.24, aoTop: 0.28, aoBot: 0.34, baseRough: 0.54, waterStreaks: 4,
  });

  // ========== MALL TERRAZZO FLOOR ==========
  const mfC = makeCanvas(S, S), mfB = makeCanvas(S, S), mfR = makeCanvas(S, S);
  const mf = mfC.getContext('2d'), mfb = mfB.getContext('2d'), mfr = mfR.getContext('2d');
  mf.fillStyle = '#c4cac4'; mf.fillRect(0, 0, S, S);
  mfb.fillStyle = '#909090'; mfb.fillRect(0, 0, S, S);
  mfr.fillStyle = '#484848'; mfr.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 64) {
    for (let x = 0; x < S; x += 64) {
      mf.fillStyle = ((x + y) / 64) % 2 === 0 ? '#cdd2cd' : '#b7bfba';
      mf.fillRect(x + 1, y + 1, 62, 62);
      mfb.strokeStyle = '#404040'; mfb.strokeRect(x, y, 64, 64);
    }
  }
  applyErosionAndAO(mf, mfb, mfr, S, S, 811, {
    erosion: 0.14, aoTop: 0, aoBot: 0, baseRough: 0.3,
  });

  // ========== CONCRETE (Garage & Atrium Eroded Brutalist Concrete!) ==========
  const kC = makeCanvas(S, S), kB = makeCanvas(S, S), kR = makeCanvas(S, S);
  const kctx = kC.getContext('2d'), kbctx = kB.getContext('2d'), krctx = kR.getContext('2d');
  kctx.fillStyle = '#77746a'; kctx.fillRect(0, 0, S, S);
  kbctx.fillStyle = '#808080'; kbctx.fillRect(0, 0, S, S);
  krctx.fillStyle = '#d4d4d4'; krctx.fillRect(0, 0, S, S);
  kctx.strokeStyle = 'rgba(38,36,30,0.42)'; kctx.lineWidth = 2;
  kctx.strokeRect(0, 0, S, 128); kctx.strokeRect(0, 128, S, 128);
  kbctx.strokeStyle = '#383838'; kbctx.lineWidth = 2;
  kbctx.strokeRect(0, 0, S, 128); kbctx.strokeRect(0, 128, S, 128);
  // Weathered industrial hazard band
  kctx.fillStyle = '#3c3932'; kctx.fillRect(0, 222, S, 34);
  kctx.fillStyle = '#b99335'; kctx.fillRect(0, 217, S, 5);
  applyErosionAndAO(kctx, kbctx, krctx, S, S, 9001, {
    erosion: 0.44, aoTop: 0.32, aoBot: 0.42, baseRough: 0.84, waterStreaks: 10,
  });

  // ========== GARAGE FLOOR (Damp Concrete with Painted Bay Stripes & Puddle Gloss!) ==========
  const gfC = makeCanvas(S, S), gfB = makeCanvas(S, S), gfR = makeCanvas(S, S);
  const gf = gfC.getContext('2d'), gfb = gfB.getContext('2d'), gfr = gfR.getContext('2d');
  gf.fillStyle = '#3e3c38'; gf.fillRect(0, 0, S, S);
  gfb.fillStyle = '#828282'; gfb.fillRect(0, 0, S, S);
  gfr.fillStyle = '#c4c4c4'; gfr.fillRect(0, 0, S, S);
  gf.fillStyle = 'rgba(218, 178, 72, 0.4)';
  gf.fillRect(6, 0, 6, S);
  gf.fillRect(124, 0, 6, 86);
  applyErosionAndAO(gf, gfb, gfr, S, S, 303, {
    erosion: 0.42, aoTop: 0, aoBot: 0, baseRough: 0.72,
  });

  // ========== BACKROOMS CONCRETE / UTILITY TILE ==========
  const btC = makeCanvas(S, S), btB = makeCanvas(S, S), btR = makeCanvas(S, S);
  const bt = btC.getContext('2d'), btb = btB.getContext('2d'), btr = btR.getContext('2d');
  bt.fillStyle = '#5c584e'; bt.fillRect(0, 0, S, S);
  btb.fillStyle = '#8a8a8a'; btb.fillRect(0, 0, S, S);
  btr.fillStyle = '#c8c8c8'; btr.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 64) {
    for (let x = 0; x < S; x += 64) {
      bt.fillStyle = ((x + y) / 64) % 2 === 0 ? '#656054' : '#585449';
      bt.fillRect(x + 2, y + 2, 60, 60);
      bt.strokeStyle = 'rgba(28, 25, 19, 0.48)'; bt.lineWidth = 2;
      bt.strokeRect(x + 1, y + 1, 62, 62);
      btb.strokeStyle = '#3c3c3c'; btb.lineWidth = 2;
      btb.strokeRect(x + 1, y + 1, 62, 62);
    }
  }
  applyErosionAndAO(bt, btb, btr, S, S, 404, {
    erosion: 0.36, aoTop: 0, aoBot: 0, baseRough: 0.78,
  });

  // ========== CEILINGS ==========
  const fC = makeCanvas(S, S);
  const fctx = fC.getContext('2d');
  fctx.fillStyle = '#c2b68e'; fctx.fillRect(0, 0, S, S);
  const frng = seededRandom(777);
  for (let i = 0; i < 1600; i++) {
    fctx.fillStyle = frng() > 0.5 ? 'rgba(84,74,48,0.12)' : 'rgba(240,232,196,0.12)';
    fctx.fillRect(frng() * S, frng() * S, 2, 2);
  }
  fctx.strokeStyle = '#62593e'; fctx.lineWidth = 4;
  for (let p = 0; p <= S; p += 64) {
    fctx.beginPath(); fctx.moveTo(p, 0); fctx.lineTo(p, S); fctx.stroke();
    fctx.beginPath(); fctx.moveTo(0, p); fctx.lineTo(S, p); fctx.stroke();
  }

  const hclC = makeCanvas(S, S);
  const hcl = hclC.getContext('2d');
  hcl.fillStyle = '#806852'; hcl.fillRect(0, 0, S, S);
  hcl.strokeStyle = '#3b281b'; hcl.lineWidth = 10;
  hcl.strokeRect(5, 5, S - 10, S - 10);
  hcl.beginPath(); hcl.moveTo(128, 0); hcl.lineTo(128, S); hcl.moveTo(0, 128); hcl.lineTo(S, 128); hcl.stroke();

  // ========== STAIR TREAD, DUCT, DOORS, EXIT ==========
  const stairC = makeCanvas(128, 128);
  const stx = stairC.getContext('2d');
  stx.fillStyle = '#47433c'; stx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    stx.fillStyle = 'rgba(20,16,12,0.38)';
    stx.fillRect(0, y, 128, 4);
  }
  stx.fillStyle = '#d1aa45';
  stx.fillRect(0, 114, 128, 10); // Grip nosing strip

  const ductC = makeCanvas(256, 64);
  const dctx = ductC.getContext('2d');
  dctx.fillStyle = '#4a4740'; dctx.fillRect(0, 0, 256, 64);
  dctx.fillStyle = '#c89e32';
  for (let x = -64; x < 320; x += 24) {
    dctx.beginPath();
    dctx.moveTo(x, 64); dctx.lineTo(x + 12, 64); dctx.lineTo(x + 24, 48); dctx.lineTo(x + 12, 48);
    dctx.closePath(); dctx.fill();
  }

  const doorC = makeCanvas(128, 256);
  const octx = doorC.getContext('2d');
  octx.fillStyle = '#6c5f42'; octx.fillRect(0, 0, 128, 256);
  octx.strokeStyle = '#38301e'; octx.lineWidth = 7; octx.strokeRect(4, 4, 120, 248);
  octx.fillStyle = '#202422'; octx.fillRect(36, 37, 56, 66);
  octx.fillStyle = '#8b887b'; octx.fillRect(12, 206, 104, 38);
  octx.fillStyle = '#a6a395'; octx.fillRect(14, 132, 100, 9);

  const hdC = makeCanvas(128, 256);
  const hd = hdC.getContext('2d');
  hd.fillStyle = '#5a321e'; hd.fillRect(0, 0, 128, 256);
  hd.strokeStyle = '#2b1409'; hd.lineWidth = 7; hd.strokeRect(4, 4, 120, 248);
  hd.strokeStyle = '#7b492e'; hd.lineWidth = 3;
  hd.strokeRect(18, 24, 92, 88); hd.strokeRect(18, 134, 92, 88);
  hd.fillStyle = '#cca046'; hd.fillRect(46, 56, 36, 18);
  hd.fillStyle = '#25170b'; hd.font = 'bold 11px monospace'; hd.textAlign = 'center'; hd.textBaseline = 'middle';
  hd.fillText('217', 64, 65);
  hd.fillStyle = '#e4bc5e'; hd.beginPath(); hd.arc(102, 134, 5.5, 0, Math.PI * 2); hd.fill();

  const exitC = makeCanvas(128, 48);
  const ectx = exitC.getContext('2d');
  ectx.fillStyle = '#181412'; ectx.fillRect(0, 0, 128, 48);
  ectx.fillStyle = '#ff4b3a'; ectx.font = 'bold 28px monospace'; ectx.textAlign = 'center'; ectx.textBaseline = 'middle';
  ectx.fillText('EXIT', 64, 25);

  // Soft Contact AO shadow decal (under chasers & furniture)
  const aoC = makeCanvas(128, 128);
  const actx = aoC.getContext('2d');
  const ag = actx.createRadialGradient(64, 64, 6, 64, 64, 60);
  ag.addColorStop(0, 'rgba(0,0,0,0.72)');
  ag.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  ag.addColorStop(1, 'rgba(0,0,0,0)');
  actx.fillStyle = ag;
  actx.fillRect(0, 0, 128, 128);

  // Soft Volumetric Smoke / Dust puff sprite
  const smC = makeCanvas(128, 128);
  const sctx = smC.getContext('2d');
  const srng = seededRandom(99);
  for (let i = 0; i < 6; i++) {
    const px = 42 + srng() * 44;
    const py = 42 + srng() * 44;
    const rad = 28 + srng() * 24;
    const sg = sctx.createRadialGradient(px, py, 2, px, py, rad);
    sg.addColorStop(0, 'rgba(255,248,232,0.16)');
    sg.addColorStop(0.6, 'rgba(255,248,232,0.06)');
    sg.addColorStop(1, 'rgba(255,248,232,0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 128, 128);
  }

  return {
    wallpaper: configureTexture(wC, 1, 1, maxAniso, true),
    wallpaperBump: configureTexture(wB, 1, 1, maxAniso, false),
    wallpaperRough: configureTexture(wR, 1, 1, maxAniso, false),

    carpet: configureTexture(cC, 1, 1, maxAniso, true),
    carpetBump: configureTexture(cB, 1, 1, maxAniso, false),
    carpetRough: configureTexture(cR, 1, 1, maxAniso, false),

    hotelWall: configureTexture(hwC, 1, 1, maxAniso, true),
    hotelWallBump: configureTexture(hwB, 1, 1, maxAniso, false),
    hotelWallRough: configureTexture(hwR, 1, 1, maxAniso, false),

    hotelCarpet: configureTexture(hcC, 1, 1, maxAniso, true),
    hotelCarpetBump: configureTexture(hcB, 1, 1, maxAniso, false),
    hotelCarpetRough: configureTexture(hcR, 1, 1, maxAniso, false),

    hotelMarble: configureTexture(hmC, 1, 1, maxAniso, true),
    hotelMarbleBump: configureTexture(hmB, 1, 1, maxAniso, false),
    hotelMarbleRough: configureTexture(hmR, 1, 1, maxAniso, false),

    mallWall: configureTexture(mwC, 1, 1, maxAniso, true),
    mallWallBump: configureTexture(mwB, 1, 1, maxAniso, false),
    mallWallRough: configureTexture(mwR, 1, 1, maxAniso, false),

    mallFloor: configureTexture(mfC, 1, 1, maxAniso, true),
    mallFloorBump: configureTexture(mfB, 1, 1, maxAniso, false),
    mallFloorRough: configureTexture(mfR, 1, 1, maxAniso, false),

    concrete: configureTexture(kC, 1, 1, maxAniso, true),
    concreteBump: configureTexture(kB, 1, 1, maxAniso, false),
    concreteRough: configureTexture(kR, 1, 1, maxAniso, false),

    garageFloor: configureTexture(gfC, 1, 1, maxAniso, true),
    garageFloorBump: configureTexture(gfB, 1, 1, maxAniso, false),
    garageFloorRough: configureTexture(gfR, 1, 1, maxAniso, false),

    tile: configureTexture(btC, 1, 1, maxAniso, true),
    tileBump: configureTexture(btB, 1, 1, maxAniso, false),
    tileRough: configureTexture(btR, 1, 1, maxAniso, false),

    ceiling: configureTexture(fC, 18, 18, maxAniso, true),
    hotelCeiling: configureTexture(hclC, 16, 16, maxAniso, true),
    stairTread: configureTexture(stairC, 1, 1, maxAniso, true),
    duct: configureTexture(ductC, 1, 1, maxAniso, true),
    door: configureTexture(doorC, 1, 1, maxAniso, true),
    hotelDoor: configureTexture(hdC, 1, 1, maxAniso, true),
    exitSign: configureTexture(exitC, 1, 1, maxAniso, true),
    aoShadow: configureTexture(aoC, 1, 1, maxAniso, true),
    smoke: configureTexture(smC, 1, 1, maxAniso, true),
  };
}
