import * as THREE from 'three';

export interface ProceduralTexturePack {
  cobbleMap: THREE.CanvasTexture;
  cobbleRoughness: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  plasterMap: THREE.CanvasTexture;
  wallBrickMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  lightPool: THREE.CanvasTexture;
  skyBackdrop: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeWetCobbleTextures(anisotropy: number) {
  const size = 512;
  const rand = seededRandom(42071);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  aCtx.fillStyle = '#0e1d27';
  aCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#b0b0b0';
  rCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, size, size);

  const rows = 12;
  const rowH = size / rows;

  for (let row = 0; row < rows; row++) {
    const cols = 7 + (row % 2);
    const offset = row % 2 === 0 ? 0 : size / (cols * 2);
    const cellW = size / cols;

    for (let col = -1; col <= cols; col++) {
      const gap = 3 + rand() * 2;
      const x = col * cellW + offset + gap * 0.5;
      const y = row * rowH + gap * 0.5;
      const w = cellW - gap;
      const h = rowH - gap;

      const shade = 0.8 + rand() * 0.42;
      const r = Math.round(24 * shade + rand() * 6);
      const g = Math.round(42 * shade + rand() * 8);
      const b = Math.round(56 * shade + rand() * 10);

      aCtx.fillStyle = `rgb(${r},${g},${b})`;
      aCtx.beginPath();
      aCtx.roundRect(x, y, w, h, 7);
      aCtx.fill();

      const grad = aCtx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, 'rgba(130, 170, 195, 0.14)');
      grad.addColorStop(1, 'rgba(6, 14, 22, 0.28)');
      aCtx.fillStyle = grad;
      aCtx.beginPath();
      aCtx.roundRect(x, y, w, h, 7);
      aCtx.fill();

      const roughVal = Math.round(115 + rand() * 68);
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.beginPath();
      rCtx.roundRect(x, y, w, h, 7);
      rCtx.fill();

      const bumpVal = Math.round(150 + rand() * 75);
      bCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
      bCtx.beginPath();
      bCtx.roundRect(x, y, w, h, 7);
      bCtx.fill();
    }
  }

  for (let i = 0; i < 6; i++) {
    const px = 60 + rand() * (size - 120);
    const py = 60 + rand() * (size - 120);
    const pr = 42 + rand() * 68;

    const puddleGrad = rCtx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
    puddleGrad.addColorStop(0, 'rgba(18, 18, 18, 0.92)');
    puddleGrad.addColorStop(0.7, 'rgba(36, 36, 36, 0.7)');
    puddleGrad.addColorStop(1, 'rgba(110, 110, 110, 0)');
    rCtx.fillStyle = puddleGrad;
    rCtx.beginPath();
    rCtx.ellipse(px, py, pr, pr * (0.65 + rand() * 0.3), rand() * Math.PI, 0, Math.PI * 2);
    rCtx.fill();

    const tintGrad = aCtx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
    tintGrad.addColorStop(0, 'rgba(10, 24, 34, 0.42)');
    tintGrad.addColorStop(1, 'rgba(10, 24, 34, 0)');
    aCtx.fillStyle = tintGrad;
    aCtx.beginPath();
    aCtx.ellipse(px, py, pr, pr * 0.8, 0, 0, Math.PI * 2);
    aCtx.fill();
  }

  return {
    cobbleMap: configureTexture(new THREE.CanvasTexture(albedoCanvas), true, anisotropy, 6, 12),
    cobbleRoughness: configureTexture(new THREE.CanvasTexture(roughCanvas), false, anisotropy, 6, 12),
    cobbleBump: configureTexture(new THREE.CanvasTexture(bumpCanvas), false, anisotropy, 6, 12),
  };
}

function makePlasterTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const rand = seededRandom(12345);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#20313d';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 18 + rand() * 54;
    const h = 10 + rand() * 30;
    const alpha = 0.03 + rand() * 0.06;
    ctx.fillStyle = rand() > 0.5 ? `rgba(110, 145, 165, ${alpha})` : `rgba(8, 16, 24, ${alpha * 1.4})`;
    ctx.fillRect(x, y, w, h);
  }

  const damp = ctx.createLinearGradient(0, size * 0.65, 0, size);
  damp.addColorStop(0, 'rgba(8, 18, 25, 0)');
  damp.addColorStop(1, 'rgba(6, 14, 20, 0.5)');
  ctx.fillStyle = damp;
  ctx.fillRect(0, 0, size, size);

  return configureTexture(new THREE.CanvasTexture(canvas), true, anisotropy, 2, 2);
}

function makeBarrierWallTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const rand = seededRandom(9981);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#33414c';
  ctx.fillRect(0, 0, size, size);

  const rows = 6;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const offset = r % 2 === 0 ? 0 : size / (cols * 2);
    for (let c = -1; c <= cols; c++) {
      const x = c * (size / cols) + offset + 2;
      const y = r * rowH + 2;
      const w = size / cols - 4;
      const h = rowH - 4;
      const v = 54 + Math.round(rand() * 26);
      ctx.fillStyle = `rgb(${v},${v + 8},${v + 14})`;
      ctx.fillRect(x, y, w, h);
    }
  }

  ctx.strokeStyle = 'rgba(130, 148, 160, 0.25)';
  ctx.lineWidth = 2;
  for (let r = 1; r < rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * rowH);
    ctx.lineTo(size, r * rowH);
    ctx.stroke();
  }

  return configureTexture(new THREE.CanvasTexture(canvas), true, anisotropy, 2, 1);
}

function makeWoodTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const rand = seededRandom(7731);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b2d22';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 64; i++) {
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(92, 68, 48, 0.28)' : 'rgba(20, 14, 10, 0.32)';
    ctx.fillRect(0, y, size, 1 + rand() * 3);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), true, anisotropy, 1, 1);
}

function makeRadialGradientTexture(
  innerColor: string,
  midColor: string,
  outerColor: string,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.45, midColor);
  grad.addColorStop(1, outerColor);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSkyBackdrop(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#050d16');
  grad.addColorStop(0.48, '#0c1f2e');
  grad.addColorStop(0.76, '#183242');
  grad.addColorStop(1, '#1d303d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTexturePack {
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const { cobbleMap, cobbleRoughness, cobbleBump } = makeWetCobbleTextures(anisotropy);
  const plasterMap = makePlasterTexture(anisotropy);
  const wallBrickMap = makeBarrierWallTexture(anisotropy);
  const woodMap = makeWoodTexture(anisotropy);
  const contactShadow = makeRadialGradientTexture(
    'rgba(0, 0, 0, 0.55)',
    'rgba(0, 0, 0, 0.25)',
    'rgba(0, 0, 0, 0)',
  );
  const lightPool = makeRadialGradientTexture(
    'rgba(255, 206, 108, 0.62)',
    'rgba(245, 158, 11, 0.22)',
    'rgba(245, 158, 11, 0)',
  );
  const skyBackdrop = makeSkyBackdrop();

  return {
    cobbleMap,
    cobbleRoughness,
    cobbleBump,
    plasterMap,
    wallBrickMap,
    woodMap,
    contactShadow,
    lightPool,
    skyBackdrop,
    dispose: () => {
      cobbleMap.dispose();
      cobbleRoughness.dispose();
      cobbleBump.dispose();
      plasterMap.dispose();
      wallBrickMap.dispose();
      woodMap.dispose();
      contactShadow.dispose();
      lightPool.dispose();
      skyBackdrop.dispose();
    },
  };
}
