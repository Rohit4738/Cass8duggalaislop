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

function configureTexture(canvas, repeatX = 1, repeatY = 1, maxAniso = 4) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAniso, 8);
  tex.needsUpdate = true;
  return tex;
}

export function createTextures(renderer) {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // ========== BACKROOMS TEXTURES ==========
  const wallCanvas = makeCanvas(512, 512);
  const wctx = wallCanvas.getContext('2d');
  const wrng = seededRandom(42);
  wctx.fillStyle = '#c5b170';
  wctx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 32) {
    wctx.fillStyle = x % 64 === 0 ? 'rgba(130, 112, 55, 0.14)' : 'rgba(225, 208, 148, 0.08)';
    wctx.fillRect(x, 0, 14, 512);
    wctx.fillStyle = 'rgba(108, 92, 42, 0.09)';
    for (let y = 0; y < 512; y += 64) {
      wctx.beginPath();
      wctx.moveTo(x + 16, y + 10);
      wctx.lineTo(x + 24, y + 32);
      wctx.lineTo(x + 16, y + 54);
      wctx.lineTo(x + 8, y + 32);
      wctx.closePath();
      wctx.fill();
    }
  }
  wctx.fillStyle = 'rgba(70, 58, 28, 0.18)';
  wctx.fillRect(0, 0, 2, 512);
  wctx.fillRect(256, 0, 2, 512);
  for (let i = 0; i < 1600; i++) {
    const a = wrng() * 0.06;
    wctx.fillStyle = wrng() > 0.5 ? `rgba(75,62,28,${a})` : `rgba(245,232,175,${a})`;
    wctx.fillRect(wrng() * 512, wrng() * 512, 2 + wrng() * 5, 2 + wrng() * 8);
  }
  const topGrad = wctx.createLinearGradient(0, 0, 0, 96);
  topGrad.addColorStop(0, 'rgba(72, 60, 28, 0.34)');
  topGrad.addColorStop(1, 'rgba(72, 60, 28, 0)');
  wctx.fillStyle = topGrad;
  wctx.fillRect(0, 0, 512, 96);
  const botGrad = wctx.createLinearGradient(0, 412, 0, 512);
  botGrad.addColorStop(0, 'rgba(65, 52, 22, 0)');
  botGrad.addColorStop(1, 'rgba(54, 43, 18, 0.42)');
  wctx.fillStyle = botGrad;
  wctx.fillRect(0, 412, 512, 100);
  wctx.fillStyle = '#4a3d24';
  wctx.fillRect(0, 476, 512, 36);
  wctx.fillStyle = '#635231';
  wctx.fillRect(0, 474, 512, 4);

  const carpetCanvas = makeCanvas(512, 512);
  const cctx = carpetCanvas.getContext('2d');
  const crng = seededRandom(1337);
  cctx.fillStyle = '#6c603c';
  cctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    const shade = crng();
    cctx.fillStyle =
      shade < 0.4
        ? 'rgba(42, 36, 20, 0.24)'
        : shade < 0.8
          ? 'rgba(130, 118, 72, 0.19)'
          : 'rgba(92, 80, 46, 0.22)';
    cctx.fillRect(crng() * 512, crng() * 512, 2 + crng() * 2, 2 + crng() * 2);
  }
  cctx.strokeStyle = 'rgba(40, 34, 18, 0.22)';
  cctx.lineWidth = 2;
  cctx.strokeRect(1, 1, 510, 510);

  // ========== HOTEL TEXTURES (Classic Liminal / Terror Hotel!) ==========
  const hWallCanvas = makeCanvas(512, 512);
  const hw = hWallCanvas.getContext('2d');
  const hrng = seededRandom(1977);
  // Warm antique cream damask wallpaper upper
  hw.fillStyle = '#b99d76';
  hw.fillRect(0, 0, 512, 332);
  for (let x = 0; x < 512; x += 64) {
    hw.fillStyle = 'rgba(126, 78, 52, 0.16)';
    hw.fillRect(x, 0, 26, 332);
    hw.fillStyle = 'rgba(245, 224, 188, 0.12)';
    for (let y = 18; y < 312; y += 64) {
      hw.beginPath();
      hw.moveTo(x + 32, y);
      hw.lineTo(x + 48, y + 24);
      hw.lineTo(x + 32, y + 48);
      hw.lineTo(x + 16, y + 24);
      hw.closePath();
      hw.fill();
    }
  }
  // Aging stain at ceiling
  const hTop = hw.createLinearGradient(0, 0, 0, 90);
  hTop.addColorStop(0, 'rgba(48, 28, 18, 0.42)');
  hTop.addColorStop(1, 'rgba(48, 28, 18, 0)');
  hw.fillStyle = hTop;
  hw.fillRect(0, 0, 512, 90);
  // Chair rail molding
  hw.fillStyle = '#3b2416';
  hw.fillRect(0, 326, 512, 16);
  hw.fillStyle = '#8b683b';
  hw.fillRect(0, 326, 512, 4);
  // Rich dark walnut wainscoting lower
  hw.fillStyle = '#4b2d1d';
  hw.fillRect(0, 342, 512, 170);
  for (let x = 18; x < 512; x += 128) {
    hw.strokeStyle = '#2c180e';
    hw.lineWidth = 6;
    hw.strokeRect(x, 362, 92, 108);
    hw.strokeStyle = '#6c452b';
    hw.lineWidth = 2;
    hw.strokeRect(x + 6, 368, 80, 96);
  }
  hw.fillStyle = '#24140c';
  hw.fillRect(0, 486, 512, 26);
  for (let i = 0; i < 1200; i++) {
    hw.fillStyle = hrng() > 0.5 ? 'rgba(30,18,12,0.08)' : 'rgba(255,232,196,0.05)';
    hw.fillRect(hrng() * 512, hrng() * 512, 3, 6);
  }

  // Deep burgundy vintage hotel carpet with gold geometric border motif
  const hCarpetCanvas = makeCanvas(512, 512);
  const hc = hCarpetCanvas.getContext('2d');
  const hcrng = seededRandom(555);
  hc.fillStyle = '#531b1d';
  hc.fillRect(0, 0, 512, 512);
  hc.strokeStyle = 'rgba(186, 146, 68, 0.28)';
  hc.lineWidth = 6;
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      hc.strokeRect(x + 16, y + 16, 96, 96);
      hc.beginPath();
      hc.moveTo(x + 64, y + 24);
      hc.lineTo(x + 104, y + 64);
      hc.lineTo(x + 64, y + 104);
      hc.lineTo(x + 24, y + 64);
      hc.closePath();
      hc.stroke();
    }
  }
  for (let i = 0; i < 10000; i++) {
    hc.fillStyle = hcrng() > 0.5 ? 'rgba(25,6,8,0.22)' : 'rgba(145,55,48,0.12)';
    hc.fillRect(hcrng() * 512, hcrng() * 512, 2, 2);
  }

  // Hotel lobby checkerboard marble
  const hMarbleCanvas = makeCanvas(512, 512);
  const hm = hMarbleCanvas.getContext('2d');
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      const dark = ((x + y) / 128) % 2 === 0;
      hm.fillStyle = dark ? '#342c28' : '#b8aa94';
      hm.fillRect(x, y, 128, 128);
      hm.strokeStyle = 'rgba(20, 14, 12, 0.35)';
      hm.lineWidth = 2;
      hm.strokeRect(x, y, 128, 128);
    }
  }

  // Hotel panelled mahogany room door with brass number plaque
  const hDoorCanvas = makeCanvas(256, 512);
  const hd = hDoorCanvas.getContext('2d');
  hd.fillStyle = '#5a321e';
  hd.fillRect(0, 0, 256, 512);
  hd.strokeStyle = '#2d160b';
  hd.lineWidth = 14;
  hd.strokeRect(7, 7, 242, 498);
  hd.strokeStyle = '#75442b';
  hd.lineWidth = 5;
  hd.strokeRect(36, 46, 184, 178);
  hd.strokeRect(36, 268, 184, 178);
  // Brass room plaque
  hd.fillStyle = '#cca046';
  hd.fillRect(92, 114, 72, 34);
  hd.fillStyle = '#25170b';
  hd.font = 'bold 20px monospace';
  hd.textAlign = 'center';
  hd.textBaseline = 'middle';
  hd.fillText('217', 128, 132);
  // Brass doorknob
  hd.fillStyle = '#e0b85a';
  hd.beginPath();
  hd.arc(204, 268, 11, 0, Math.PI * 2);
  hd.fill();

  // Hotel warm ornate coffered ceiling
  const hCeilCanvas = makeCanvas(512, 512);
  const hcl = hCeilCanvas.getContext('2d');
  hcl.fillStyle = '#6f5c4a';
  hcl.fillRect(0, 0, 512, 512);
  hcl.strokeStyle = '#3b2b20';
  hcl.lineWidth = 18;
  hcl.strokeRect(9, 9, 494, 494);
  hcl.strokeRect(256, 0, 0, 512);
  hcl.strokeRect(0, 256, 512, 0);
  hcl.fillStyle = '#7e6a55';
  hcl.fillRect(28, 28, 200, 200);
  hcl.fillRect(284, 28, 200, 200);
  hcl.fillRect(28, 284, 200, 200);
  hcl.fillRect(284, 284, 200, 200);

  // ========== MALL TEXTURES (Abandoned 90s Liminal Mall!) ==========
  const mWallCanvas = makeCanvas(512, 512);
  const mw = mWallCanvas.getContext('2d');
  mw.fillStyle = '#cfd5d1';
  mw.fillRect(0, 0, 512, 512);
  // Pastel teal / dusty coral retro mall trim bands
  mw.fillStyle = '#4e7e80';
  mw.fillRect(0, 210, 512, 22);
  mw.fillStyle = '#c47b6e';
  mw.fillRect(0, 232, 512, 10);
  // Lower ceramic square tile wainscot
  mw.fillStyle = '#b9c0bc';
  mw.fillRect(0, 320, 512, 192);
  mw.strokeStyle = 'rgba(70, 82, 82, 0.25)';
  mw.lineWidth = 2;
  for (let x = 0; x <= 512; x += 64) {
    mw.beginPath();
    mw.moveTo(x, 320);
    mw.lineTo(x, 512);
    mw.stroke();
  }
  for (let y = 320; y <= 512; y += 64) {
    mw.beginPath();
    mw.moveTo(0, y);
    mw.lineTo(512, y);
    mw.stroke();
  }
  // Shuttered dark storefront glass bay
  mw.fillStyle = '#334244';
  mw.fillRect(42, 46, 428, 146);
  mw.strokeStyle = '#6c7c7d';
  mw.lineWidth = 4;
  for (let y = 62; y < 190; y += 16) {
    mw.beginPath();
    mw.moveTo(42, y);
    mw.lineTo(470, y);
    mw.stroke();
  }

  const mFloorCanvas = makeCanvas(512, 512);
  const mf = mFloorCanvas.getContext('2d');
  const mrng = seededRandom(808);
  mf.fillStyle = '#c7cbc6';
  mf.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      mf.fillStyle = ((x + y) / 128) % 2 === 0 ? '#cdd1cc' : '#bbc2bd';
      mf.fillRect(x + 1, y + 1, 126, 126);
    }
  }
  for (let i = 0; i < 4500; i++) {
    mf.fillStyle = mrng() > 0.5 ? 'rgba(60,82,82,0.12)' : 'rgba(255,255,255,0.18)';
    mf.fillRect(mrng() * 512, mrng() * 512, 2, 2);
  }

  // ========== GARAGE TEXTURES (Underground Concrete Lot) ==========
  const gFloorCanvas = makeCanvas(512, 512);
  const gf = gFloorCanvas.getContext('2d');
  const grng = seededRandom(303);
  gf.fillStyle = '#3f3d39';
  gf.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 11000; i++) {
    const v = 50 + Math.floor(grng() * 38);
    gf.fillStyle = `rgba(${v},${v - 1},${v - 4},0.22)`;
    gf.fillRect(grng() * 512, grng() * 512, 3, 3);
  }
  // Subtle painted parking bay stripes
  gf.fillStyle = 'rgba(218, 178, 72, 0.34)';
  gf.fillRect(10, 0, 12, 512);
  gf.fillRect(248, 0, 12, 160);

  // ========== SHARED / ARCHITECTURAL TEXTURES ==========
  const ceilCanvas = makeCanvas(512, 512);
  const fctx = ceilCanvas.getContext('2d');
  const frng = seededRandom(77);
  fctx.fillStyle = '#9c9273';
  fctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    fctx.fillStyle = frng() > 0.5 ? 'rgba(62,56,42,0.16)' : 'rgba(210,200,170,0.12)';
    fctx.fillRect(frng() * 512, frng() * 512, 2, 2);
  }
  fctx.strokeStyle = '#5c5540';
  fctx.lineWidth = 8;
  for (let p = 0; p <= 512; p += 128) {
    fctx.beginPath();
    fctx.moveTo(p, 0);
    fctx.lineTo(p, 512);
    fctx.stroke();
    fctx.beginPath();
    fctx.moveTo(0, p);
    fctx.lineTo(512, p);
    fctx.stroke();
  }

  const concCanvas = makeCanvas(512, 512);
  const kctx = concCanvas.getContext('2d');
  const krng = seededRandom(9001);
  kctx.fillStyle = '#7b786d';
  kctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 10000; i++) {
    const v = 90 + Math.floor(krng() * 55);
    kctx.fillStyle = `rgba(${v},${v - 2},${v - 8},0.16)`;
    kctx.fillRect(krng() * 512, krng() * 512, 3, 3);
  }
  kctx.strokeStyle = 'rgba(42,40,36,0.34)';
  kctx.lineWidth = 3;
  kctx.strokeRect(0, 0, 512, 256);
  kctx.strokeRect(0, 256, 512, 256);
  kctx.fillStyle = '#3f3d36';
  kctx.fillRect(0, 444, 512, 68);
  kctx.fillStyle = '#b4923b';
  kctx.fillRect(0, 434, 512, 10);

  const tileCanvas = makeCanvas(512, 512);
  const tctx = tileCanvas.getContext('2d');
  const trng = seededRandom(2026);
  tctx.fillStyle = '#5e5b52';
  tctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      const shift = Math.floor(trng() * 14) - 7;
      tctx.fillStyle = `rgb(${94 + shift},${90 + shift},${80 + shift})`;
      tctx.fillRect(x + 2, y + 2, 124, 124);
    }
  }
  for (let i = 0; i < 5000; i++) {
    tctx.fillStyle = trng() > 0.5 ? 'rgba(30,28,24,0.16)' : 'rgba(175,170,152,0.1)';
    tctx.fillRect(trng() * 512, trng() * 512, 3, 3);
  }

  const rampCanvas = makeCanvas(256, 512);
  const rctx = rampCanvas.getContext('2d');
  rctx.fillStyle = '#4e4c44';
  rctx.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 64) {
    rctx.fillStyle = 'rgba(205, 166, 62, 0.48)';
    rctx.beginPath();
    rctx.moveTo(40, y + 48);
    rctx.lineTo(128, y + 12);
    rctx.lineTo(216, y + 48);
    rctx.lineTo(192, y + 48);
    rctx.lineTo(128, y + 24);
    rctx.lineTo(64, y + 48);
    rctx.closePath();
    rctx.fill();
  }
  rctx.fillStyle = '#c29b38';
  rctx.fillRect(0, 0, 14, 512);
  rctx.fillRect(242, 0, 14, 512);

  const ductCanvas = makeCanvas(512, 128);
  const dctx = ductCanvas.getContext('2d');
  dctx.fillStyle = '#4b4942';
  dctx.fillRect(0, 0, 512, 128);
  dctx.fillStyle = '#c79f32';
  for (let x = -128; x < 640; x += 48) {
    dctx.beginPath();
    dctx.moveTo(x, 128);
    dctx.lineTo(x + 24, 128);
    dctx.lineTo(x + 48, 96);
    dctx.lineTo(x + 24, 96);
    dctx.closePath();
    dctx.fill();
  }

  const doorCanvas = makeCanvas(256, 512);
  const octx = doorCanvas.getContext('2d');
  octx.fillStyle = '#6f6244';
  octx.fillRect(0, 0, 256, 512);
  octx.strokeStyle = '#3b3322';
  octx.lineWidth = 14;
  octx.strokeRect(7, 7, 242, 498);
  octx.fillStyle = '#222624';
  octx.fillRect(72, 74, 112, 132);
  octx.strokeStyle = '#3d3c34';
  octx.lineWidth = 3;
  for (let i = 0; i <= 112; i += 22) {
    octx.beginPath();
    octx.moveTo(72 + i, 74);
    octx.lineTo(72 + i, 206);
    octx.stroke();
  }
  octx.fillStyle = '#8b887b';
  octx.fillRect(24, 412, 208, 76);
  octx.fillStyle = '#a3a094';
  octx.fillRect(28, 266, 200, 18);

  const exitCanvas = makeCanvas(256, 96);
  const ectx = exitCanvas.getContext('2d');
  ectx.fillStyle = '#181412';
  ectx.fillRect(0, 0, 256, 96);
  ectx.fillStyle = '#e03e2f';
  ectx.font = 'bold 58px monospace';
  ectx.textAlign = 'center';
  ectx.textBaseline = 'middle';
  ectx.fillText('EXIT', 128, 52);

  return {
    wallpaper: configureTexture(wallCanvas, 1, 1, maxAniso),
    carpet: configureTexture(carpetCanvas, 14, 14, maxAniso),
    ceiling: configureTexture(ceilCanvas, 20, 20, maxAniso),
    concrete: configureTexture(concCanvas, 1, 1, maxAniso),
    tile: configureTexture(tileCanvas, 6, 6, maxAniso),
    ramp: configureTexture(rampCanvas, 1, 1, maxAniso),
    duct: configureTexture(ductCanvas, 1, 1, maxAniso),
    door: configureTexture(doorCanvas, 1, 1, maxAniso),
    exitSign: configureTexture(exitCanvas, 1, 1, maxAniso),
    // Hotel
    hotelWall: configureTexture(hWallCanvas, 1, 1, maxAniso),
    hotelCarpet: configureTexture(hCarpetCanvas, 16, 16, maxAniso),
    hotelMarble: configureTexture(hMarbleCanvas, 6, 6, maxAniso),
    hotelDoor: configureTexture(hDoorCanvas, 1, 1, maxAniso),
    hotelCeiling: configureTexture(hCeilCanvas, 18, 18, maxAniso),
    // Mall
    mallWall: configureTexture(mWallCanvas, 1, 1, maxAniso),
    mallFloor: configureTexture(mFloorCanvas, 18, 18, maxAniso),
    // Garage
    garageFloor: configureTexture(gFloorCanvas, 14, 14, maxAniso),
  };
}
