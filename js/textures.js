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

  // 1. Damp Mustard Backrooms Wallpaper
  const wallCanvas = makeCanvas(512, 512);
  const wctx = wallCanvas.getContext('2d');
  const wrng = seededRandom(42);
  wctx.fillStyle = '#c5b170';
  wctx.fillRect(0, 0, 512, 512);

  // Subtle vertical mono-yellow stripes & faint diamond motif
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
  // Paper seam & damp stains
  wctx.fillStyle = 'rgba(70, 58, 28, 0.18)';
  wctx.fillRect(0, 0, 2, 512);
  wctx.fillRect(256, 0, 2, 512);
  for (let i = 0; i < 1800; i++) {
    const x = wrng() * 512;
    const y = wrng() * 512;
    const a = wrng() * 0.06;
    wctx.fillStyle = wrng() > 0.5 ? `rgba(75,62,28,${a})` : `rgba(245,232,175,${a})`;
    wctx.fillRect(x, y, 2 + wrng() * 5, 2 + wrng() * 8);
  }
  // Top water damage & bottom damp band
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

  // Dark wooden baseboard trim
  wctx.fillStyle = '#4a3d24';
  wctx.fillRect(0, 476, 512, 36);
  wctx.fillStyle = '#635231';
  wctx.fillRect(0, 474, 512, 4);
  wctx.fillStyle = '#2d2414';
  wctx.fillRect(0, 504, 512, 8);

  // 2. Moist Backrooms Carpet
  const carpetCanvas = makeCanvas(512, 512);
  const cctx = carpetCanvas.getContext('2d');
  const crng = seededRandom(1337);
  cctx.fillStyle = '#6c603c';
  cctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) {
    const x = crng() * 512;
    const y = crng() * 512;
    const shade = crng();
    if (shade < 0.4) cctx.fillStyle = 'rgba(42, 36, 20, 0.24)';
    else if (shade < 0.8) cctx.fillStyle = 'rgba(130, 118, 72, 0.19)';
    else cctx.fillStyle = 'rgba(92, 80, 46, 0.22)';
    cctx.fillRect(x, y, 2 + crng() * 2, 2 + crng() * 2);
  }
  // Damp irregular blotches
  for (let i = 0; i < 14; i++) {
    const x = crng() * 512;
    const y = crng() * 512;
    const r = 34 + crng() * 68;
    const g = cctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, 'rgba(38, 32, 16, 0.28)');
    g.addColorStop(1, 'rgba(38, 32, 16, 0)');
    cctx.fillStyle = g;
    cctx.beginPath();
    cctx.arc(x, y, r, 0, Math.PI * 2);
    cctx.fill();
  }
  // Subtle carpet tile seam
  cctx.strokeStyle = 'rgba(40, 34, 18, 0.22)';
  cctx.lineWidth = 2;
  cctx.strokeRect(1, 1, 510, 510);

  // 3. Acoustic Drop Ceiling
  const ceilCanvas = makeCanvas(512, 512);
  const fctx = ceilCanvas.getContext('2d');
  const frng = seededRandom(77);
  fctx.fillStyle = '#9c9273';
  fctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7000; i++) {
    const x = frng() * 512;
    const y = frng() * 512;
    fctx.fillStyle = frng() > 0.5 ? 'rgba(62,56,42,0.16)' : 'rgba(210,200,170,0.12)';
    fctx.fillRect(x, y, 2, 2);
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

  // 4. Brutalist Atrium / Garage Concrete
  const concCanvas = makeCanvas(512, 512);
  const kctx = concCanvas.getContext('2d');
  const krng = seededRandom(9001);
  kctx.fillStyle = '#7b786d';
  kctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const x = krng() * 512;
    const y = krng() * 512;
    const v = 90 + Math.floor(krng() * 55);
    kctx.fillStyle = `rgba(${v},${v - 2},${v - 8},0.16)`;
    kctx.fillRect(x, y, 2 + krng() * 4, 2 + krng() * 3);
  }
  // Panel lines & form tie holes
  kctx.strokeStyle = 'rgba(42,40,36,0.34)';
  kctx.lineWidth = 3;
  kctx.strokeRect(0, 0, 512, 256);
  kctx.strokeRect(0, 256, 512, 256);
  kctx.beginPath();
  kctx.moveTo(256, 0);
  kctx.lineTo(256, 512);
  kctx.stroke();
  // Bottom weathered stripe
  kctx.fillStyle = '#3f3d36';
  kctx.fillRect(0, 444, 512, 68);
  kctx.fillStyle = '#b4923b';
  kctx.fillRect(0, 434, 512, 10);

  // 5. Garage / Atrium Floor Tile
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
  for (let i = 0; i < 6500; i++) {
    tctx.fillStyle = trng() > 0.5 ? 'rgba(30,28,24,0.16)' : 'rgba(175,170,152,0.1)';
    tctx.fillRect(trng() * 512, trng() * 512, 3, 3);
  }

  // 6. Trimp Ramp Surface (clear chevrons + high grip rubber treads)
  const rampCanvas = makeCanvas(256, 512);
  const rctx = rampCanvas.getContext('2d');
  rctx.fillStyle = '#4e4c44';
  rctx.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 64) {
    rctx.fillStyle = 'rgba(205, 166, 62, 0.42)';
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

  // 7. Duct / Low Clearance Hazard Beam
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
  dctx.fillStyle = 'rgba(24,22,18,0.45)';
  dctx.fillRect(0, 0, 512, 10);

  // 8. Institutional Hallway Door
  const doorCanvas = makeCanvas(256, 512);
  const octx = doorCanvas.getContext('2d');
  octx.fillStyle = '#6f6244';
  octx.fillRect(0, 0, 256, 512);
  octx.strokeStyle = '#3b3322';
  octx.lineWidth = 14;
  octx.strokeRect(7, 7, 242, 498);
  // Wired small glass window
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
  for (let i = 0; i <= 132; i += 22) {
    octx.beginPath();
    octx.moveTo(72, 74 + i);
    octx.lineTo(184, 74 + i);
    octx.stroke();
  }
  // Metal kick plate & push bar
  octx.fillStyle = '#8b887b';
  octx.fillRect(24, 412, 208, 76);
  octx.fillStyle = '#a3a094';
  octx.fillRect(28, 266, 200, 18);

  // 9. EXIT sign texture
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
  };
}
