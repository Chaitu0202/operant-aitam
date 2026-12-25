import * as THREE from 'three';

/** Every surface texture is generated here at load, so the office needs no downloads. */

export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function texture(c: HTMLCanvasElement, aniso: number, color = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Math.min(aniso, 8);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const rgb = (r: number, g: number, b: number, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;

function grain(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rand: () => number, strength: number,
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const lines = Math.round(h / 1.6);
  for (let i = 0; i < lines; i++) {
    const ly = y + rand() * h;
    const amp = rand() * 2.4;
    const phase = rand() * 6;
    ctx.strokeStyle = rand() > 0.35 ? rgb(62, 36, 16, rand() * strength) : rgb(255, 226, 184, rand() * strength * 0.7);
    ctx.lineWidth = 0.4 + rand() * 1.1;
    ctx.beginPath();
    for (let lx = x; lx <= x + w; lx += 16) {
      const yy = ly + Math.sin(lx * 0.012 + phase) * amp;
      if (lx === x) ctx.moveTo(lx, yy);
      else ctx.lineTo(lx, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Wide oak planks; one tile covers 4 × 4 metres. */
function plankFloor(aniso: number) {
  const N = 1024;
  const rows = 18;
  const [c, ctx] = canvas(N, N);
  const [b, bctx] = canvas(N, N);
  bctx.fillStyle = '#fff';
  bctx.fillRect(0, 0, N, N);
  const rand = seeded(41);
  for (let r = 0; r < rows; r++) {
    const y0 = Math.round((r / rows) * N);
    const y1 = Math.round(((r + 1) / rows) * N);
    const shift = rand() * (N / 2);
    const tones = [rand(), rand()].map((v) => 0.86 + v * 0.24);
    for (let p = -1; p < 2; p++) {
      const x0 = shift + (p * N) / 2;
      const tone = tones[(p + 2) % 2];
      ctx.fillStyle = rgb(168 * tone, 134 * tone, 98 * tone);
      ctx.fillRect(x0, y0, N / 2, y1 - y0);
      grain(ctx, x0, y0, N / 2, y1 - y0, rand, 0.17);
      for (const g of [ctx, bctx]) {
        g.fillStyle = g === ctx ? 'rgba(45,28,16,.62)' : '#333';
        g.fillRect(x0, y0, 1.6, y1 - y0);
      }
    }
    for (const g of [ctx, bctx]) {
      g.fillStyle = g === ctx ? 'rgba(45,28,16,.55)' : '#333';
      g.fillRect(0, y0, N, 1.5);
    }
  }
  return { map: texture(c, aniso), bump: texture(b, aniso, false) };
}

function woodGrain(aniso: number) {
  const [c, ctx] = canvas(1024, 512);
  ctx.fillStyle = rgb(214, 196, 174);
  ctx.fillRect(0, 0, 1024, 512);
  grain(ctx, 0, 0, 1024, 512, seeded(7), 0.26);
  return texture(c, aniso);
}

function noiseTexture(aniso: number, size: number, low: number, high: number, weave: boolean) {
  const [c, ctx] = canvas(size, size);
  const img = ctx.createImageData(size, size);
  const rand = seeded(size + low);
  for (let i = 0; i < size * size; i++) {
    const x = i % size;
    const y = (i / size) | 0;
    let v = low + rand() * (high - low);
    if (weave) v *= ((x >> 1) + (y >> 1)) % 2 ? 1 : 0.86;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return texture(c, aniso);
}

function plaster(aniso: number) {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 0, 256, 256);
  const rand = seeded(90);
  for (let i = 0; i < 140; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 14 + rand() * 40;
    const shade = rand() > 0.5 ? 255 : 180;
    for (const ox of [-256, 0, 256]) {
      for (const oy of [-256, 0, 256]) {
        const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        g.addColorStop(0, rgb(shade, shade, shade, 0.06));
        g.addColorStop(1, rgb(shade, shade, shade, 0));
        ctx.fillStyle = g;
        ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
  }
  return texture(c, aniso);
}

/** The view through the window wall: layered towers fading into haze. */
export function paintCity(c: HTMLCanvasElement, night: boolean): void {
  const ctx = c.getContext('2d')!;
  const W = c.width;
  const H = c.height;
  const rand = seeded(12);
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  const stops = night ? ['#0b1226', '#1c2747', '#51466a', '#b9746a'] : ['#6f9fcf', '#a5c5e2', '#d8e5ee', '#f6ecdd'];
  stops.forEach((s, i) => sky.addColorStop(i / 3, s));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.filter = 'blur(14px)';
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = night ? 'rgba(150,120,150,.10)' : 'rgba(255,255,255,.32)';
    ctx.beginPath();
    ctx.ellipse(rand() * W, H * (0.1 + rand() * 0.34), 70 + rand() * 210, 7 + rand() * 18, 0, 0, 7);
    ctx.fill();
  }
  ctx.filter = 'none';
  const far = night ? [92, 80, 112] : [196, 210, 222];
  const near = night ? [17, 21, 36] : [96, 112, 128];
  for (let layer = 0; layer < 4; layer++) {
    const k = layer / 3;
    const base = far.map((f, i) => f + (near[i] - f) * k);
    let x = -30;
    while (x < W) {
      const w = 34 + rand() * (36 + k * 80);
      const top = H * (0.5 - rand() * (0.2 + k * 0.16) + k * 0.1);
      const t = 0.9 + rand() * 0.2;
      const face = ctx.createLinearGradient(x, 0, x + w, 0);
      face.addColorStop(0, rgb(base[0] * t * 1.12, base[1] * t * 1.1, base[2] * t * 1.06));
      face.addColorStop(1, rgb(base[0] * t * 0.86, base[1] * t * 0.88, base[2] * t * 0.92));
      ctx.fillStyle = face;
      ctx.fillRect(x, top, w, H - top);
      const step = 7 + k * 5;
      for (let wy = top + 8; wy < H; wy += step) {
        for (let wx = x + 4; wx < x + w - 5; wx += step * 0.8) {
          const lit = rand();
          if (night ? lit > 0.6 : lit > 0.45) {
            ctx.fillStyle = night
              ? rgb(255, 196 + rand() * 40, 120 + rand() * 60, 0.25 + k * 0.55)
              : rgb(226, 238, 248, 0.14 + k * 0.14);
            ctx.fillRect(wx, wy, step * 0.45, step * 0.5);
          }
        }
      }
      x += w + rand() * (26 - k * 14);
    }
    const haze = ctx.createLinearGradient(0, H * 0.4, 0, H);
    const hz = night ? '80,66,96' : '226,232,236';
    haze.addColorStop(0, `rgba(${hz},0)`);
    haze.addColorStop(1, `rgba(${hz},${0.4 - k * 0.08})`);
    ctx.fillStyle = haze;
    ctx.fillRect(0, H * 0.4, W, H * 0.6);
  }
  // A slight blur reads as distance, since the eye focuses on the room.
  const [copy, cctx] = canvas(W, H);
  cctx.drawImage(c, 0, 0);
  ctx.filter = 'blur(1.6px)';
  ctx.drawImage(copy, 0, 0);
  ctx.filter = 'none';
}

export interface OfficeMaterials {
  floor: THREE.MeshStandardMaterial;
  carpet: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  paint: THREE.MeshStandardMaterial;
  satin: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  fabric: THREE.MeshStandardMaterial;
  leaf: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  lamp: THREE.MeshBasicMaterial;
}

/** Colour comes from vertices, so hundreds of objects can share these few materials. */
export function createMaterials(aniso: number): OfficeMaterials {
  const planks = plankFloor(aniso);
  const fabricTex = noiseTexture(aniso, 128, 196, 255, true);
  const std = (p: THREE.MeshStandardMaterialParameters) =>
    new THREE.MeshStandardMaterial({ vertexColors: true, ...p });
  return {
    floor: std({ map: planks.map, bumpMap: planks.bump, bumpScale: 0.6, roughness: 0.34 }),
    carpet: std({ map: noiseTexture(aniso, 256, 150, 255, false), roughness: 1, envMapIntensity: 0.6 }),
    wood: std({ map: woodGrain(aniso), roughness: 0.46 }),
    paint: std({ map: plaster(aniso), roughness: 0.92 }),
    satin: std({ roughness: 0.38 }),
    metal: std({ roughness: 0.3, metalness: 0.9 }),
    fabric: std({ map: fabricTex, roughness: 0.95 }),
    leaf: std({ roughness: 0.55, side: THREE.DoubleSide }),
    glass: new THREE.MeshStandardMaterial({
      color: '#dfeaec', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.13,
      depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6,
    }),
    lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.5, 3.9) }),
  };
}

