import * as THREE from 'three';
import type { AIEmployee } from '../../../types/netra';

/**
 * Each person is one smooth skinned mesh: sculpted from cross-sections, bent by a skeleton at
 * the joints, and drawn in a single call. Forward is -Z; heights are in metres.
 */

const BONES = [
  'hips', 'spine', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR',
] as const;
type BoneName = (typeof BONES)[number];
const JOINTS: Record<BoneName, [BoneName | null, number, number, number]> = {
  hips: [null, 0, 0.93, 0],
  spine: ['hips', 0, 1.04, 0.005],
  head: ['spine', 0, 1.5, 0.004],
  armL: ['spine', -0.188, 1.405, 0.008],
  foreL: ['armL', -0.222, 1.125, 0.01],
  armR: ['spine', 0.188, 1.405, 0.008],
  foreR: ['armR', 0.222, 1.125, 0.01],
  legL: ['hips', -0.092, 0.9, 0],
  shinL: ['legL', -0.096, 0.49, -0.004],
  footL: ['shinL', -0.096, 0.085, 0.006],
  legR: ['hips', 0.092, 0.9, 0],
  shinR: ['legR', 0.096, 0.49, -0.004],
  footR: ['shinR', 0.096, 0.085, 0.006],
};

/** Two bones and how strongly the second one pulls. */
type Weight = [BoneName, BoneName, number];
type Vec = [number, number, number];
/** One cross-section: height, half-width, half-depth, centre x, centre z. */
type Ring = [number, number, number, number, number];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bell = (v: number, w: number) => Math.exp(-(v / w) * (v / w));

class Sculptor {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private si: number[] = [];
  private sw: number[] = [];
  private idx: number[] = [];

  /** Adds a grid of points that closes on itself sideways, skipping quads `keep` rejects. */
  grid(
    nu: number,
    nv: number,
    point: (u: number, v: number) => Vec,
    color: (p: Vec, u: number, v: number) => THREE.Color,
    weight: (p: Vec) => Weight,
    keep?: (u: number, v: number) => boolean,
  ): void {
    const pos: number[] = [];
    const idx: number[] = [];
    const base = this.pos.length / 3;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i < nu; i++) {
        const p = point(i / nu, j / nv);
        pos.push(...p);
        const c = color(p, i / nu, j / nv);
        this.col.push(c.r, c.g, c.b);
        const [a, b, k] = weight(p);
        this.si.push(BONES.indexOf(a), BONES.indexOf(b), 0, 0);
        this.sw.push(1 - k, k, 0, 0);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        if (keep && !keep((i + 0.5) / nu, (j + 0.5) / nv)) continue;
        const a = j * nu + i;
        const b = j * nu + ((i + 1) % nu);
        idx.push(a, b, a + nu, b, b + nu, a + nu);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    for (const v of pos) this.pos.push(v);
    for (const v of g.attributes.normal.array) this.nor.push(v);
    for (const i of idx) this.idx.push(i + base);
    g.dispose();
  }

  /** Stretches a smooth surface over cross-sections listed from top to bottom. */
  static section(rings: Ring[], t: number): number[] {
    const f = t * (rings.length - 1);
    const i = Math.min(rings.length - 2, Math.floor(f));
    const k = f - i;
    const ring = (n: number) => rings[Math.min(rings.length - 1, Math.max(0, n))];
    const [a, b, c, d] = [ring(i - 1), ring(i), ring(i + 1), ring(i + 2)];
    return b.map((_, n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * k
      + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * k * k
      + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * k * k * k));
  }

  loft(rings: Ring[], nu: number, nv: number, color: (p: Vec) => THREE.Color, weight: (p: Vec) => Weight, square = 2): void {
    const e = 2 / square;
    this.grid(nu, nv, (u, v) => {
      const [y, rx, rz, cx, cz] = Sculptor.section(rings, v);
      const s = Math.sin(u * Math.PI * 2);
      const c = Math.cos(u * Math.PI * 2);
      return [
        cx + Math.sign(s) * Math.abs(s) ** e * Math.max(0, rx),
        y,
        cz - Math.sign(c) * Math.abs(c) ** e * Math.max(0, rz),
      ];
    }, color, weight);
  }

  blob(center: Vec, r: Vec, nu: number, nv: number, color: (d: Vec) => THREE.Color, bone: BoneName, shape?: (p: Vec) => Vec): void {
    const dir = (u: number, v: number): Vec => {
      const a = u * Math.PI * 2;
      const b = v * Math.PI;
      return [Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)];
    };
    this.grid(nu, nv, (u, v) => {
      const d = dir(u, v);
      const p: Vec = [center[0] + d[0] * r[0], center[1] + d[1] * r[1], center[2] + d[2] * r[2]];
      return shape ? shape(p) : p;
    }, (_p, u, v) => color(dir(u, v)), () => [bone, bone, 0]);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx);
    return g;
  }
}

const HEAD_Y = 1.632;

/** Points are packed towards the face so the features have enough geometry to read as a face. */
function headDirection(u: number, v: number): { d: Vec; a: number } {
  const t = (u < 0.5 ? u : u - 1) * Math.PI * 2;
  const a = t - 0.62 * Math.sin(t);
  const b = v * Math.PI;
  return { d: [Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)], a };
}

function headSurface([x, y, z]: Vec, female: boolean): Vec {
  const ax = Math.abs(x);
  const low = Math.max(0, -y);
  let px = x * 0.0745 * (1 - (female ? 0.36 : 0.27) * low * low);
  const py = y * 0.117;
  let pz = z * (z < 0 ? 0.0915 : 0.101 * (1 - 0.42 * low));
  if (z < 0) {
    let out = 0;
    out += 0.021 * bell(x, 0.125) * bell(y + 0.13, 0.115); // nose tip
    out += 0.0105 * bell(x, 0.085) * bell(y - 0.06, 0.15); // bridge
    out += 0.004 * bell(ax - 0.13, 0.07) * bell(y + 0.17, 0.07); // nostrils
    out -= 0.0085 * bell(ax - 0.36, 0.17) * bell(y - 0.11, 0.1); // eye sockets
    out += (female ? 0.0018 : 0.0042) * bell(ax - 0.28, 0.24) * bell(y - 0.27, 0.07); // brow
    out += 0.0052 * bell(x, 0.24) * bell(y + 0.4, 0.045); // upper lip
    out += 0.0056 * bell(x, 0.2) * bell(y + 0.5, 0.05); // lower lip
    out -= 0.0026 * bell(x, 0.26) * bell(y + 0.45, 0.022); // mouth line
    out += (female ? 0.005 : 0.0085) * bell(x, 0.24) * bell(y + 0.8, 0.14); // chin
    out += 0.0035 * bell(ax - 0.5, 0.18) * bell(y + 0.12, 0.16); // cheekbones
    pz -= out * smooth(0, 0.45, -z);
    px *= 1 + 0.02 * bell(y + 0.1, 0.2);
  }
  return [px, py, pz];
}

function buildBody(emp: AIEmployee): THREE.BufferGeometry {
  const look = emp.appearance;
  const female = look.gender === 'female';
  const s = new Sculptor();
  const skin = new THREE.Color(look.skinTone);
  const hair = new THREE.Color(look.hairColor);
  const jacket = new THREE.Color(look.jacketColor).lerp(new THREE.Color('#7d8088'), 0.12);
  const shirt = new THREE.Color(look.shirtColor);
  const trouser = new THREE.Color(look.trouserColor).lerp(new THREE.Color('#6d7078'), 0.1);
  const shoe = new THREE.Color('#1d1917');
  const lapel = jacket.clone().multiplyScalar(0.72);
  const warm = skin.clone().lerp(new THREE.Color('#b5503f'), 0.2);
  const lips = skin.clone().lerp(new THREE.Color('#9c3b3a'), female ? 0.5 : 0.28);
  const shade = skin.clone().multiplyScalar(0.78);
  const mix = new THREE.Color();

  // Trousers and hips
  const hipW = female ? 0.166 : 0.158;
  s.loft([
    [1.03, hipW * 0.86, 0.103, 0, 0], [0.97, hipW * 0.97, 0.112, 0, 0.004], [0.9, hipW, 0.118, 0, 0.008],
    [0.84, hipW * 0.94, 0.108, 0, 0.004], [0.81, hipW * 0.6, 0.07, 0, 0],
  ], 24, 8, () => trouser, () => ['hips', 'hips', 0], 2.3);
  for (const side of [-1, 1] as const) {
    const [leg, shin, foot] = side < 0 ? (['legL', 'shinL', 'footL'] as const) : (['legR', 'shinR', 'footR'] as const);
    const x = side * 0.092;
    const kx = side * 0.096;
    s.loft([
      [0.94, 0.074, 0.1, x * 0.92, 0.004], [0.84, 0.084, 0.098, x, 0.003], [0.68, 0.074, 0.083, x, -0.002],
      [0.52, 0.06, 0.066, kx, -0.006], [0.46, 0.056, 0.062, kx, -0.003], [0.34, 0.056, 0.063, kx, 0.008],
      [0.2, 0.05, 0.055, kx, 0.008], [0.09, 0.051, 0.06, kx, 0.002], [0.065, 0.051, 0.062, kx, 0], [0.06, 0.02, 0.02, kx, 0],
    ], 18, 30, () => trouser, ([, y]) =>
      (y > 0.6 ? [leg, 'hips', 0.5 * smooth(0.84, 0.95, y)] : [shin, leg, smooth(0.42, 0.56, y)]));
    s.blob([side * 0.098, 0.05, -0.048], [0.046, 0.052, 0.135], 18, 12, () => shoe, foot, ([px, py, pz]) => [
      px,
      Math.max(0.004, py * (pz < -0.06 ? 1 - smooth(-0.06, -0.18, pz) * 0.34 : 1.06)),
      pz,
    ]);
  }

  // Jacket with an open collar that shows the shirt
  const sw = female ? 0.172 : 0.192;
  const cw = female ? 0.158 : 0.172;
  const waist = female ? 0.129 : 0.15;
  const torso: Ring[] = [
    [1.492, 0.05, 0.052, 0, 0.012], [1.472, 0.068, 0.066, 0, 0.014], [1.452, 0.112, 0.083, 0, 0.014],
    [1.418, sw * 0.96, 0.1, 0, 0.012], [1.36, sw, 0.115, 0, 0.006], [1.28, cw, female ? 0.128 : 0.121, 0, -0.002],
    [1.19, waist * 1.04, 0.108, 0, 0], [1.1, waist, 0.103, 0, 0.002], [1.0, hipW * 1.06, 0.119, 0, 0.004],
    [0.9, hipW * 1.12, 0.129, 0, 0.006], [0.865, hipW * 1.1, 0.127, 0, 0.006], [0.872, hipW * 0.9, 0.1, 0, 0.006],
  ];
  const onTorso = ([, y]: Vec): Weight => ['spine', 'hips', 1 - smooth(0.95, 1.12, y)];
  s.loft(torso, 44, 44, () => jacket, onTorso, 2.35);
  // Shirt and lapels are fitted over the chest so their edges stay crisp.
  const strip = (nu: number, lift: number, color: THREE.Color, from: (y: number) => number, to: (y: number) => number) => {
    s.grid(nu + 1, 26, (u, v) => {
      let [y, rx, rz, , cz] = Sculptor.section(torso, 0.07);
      const goal = 1.462 - v * 0.319;
      for (let t = 0.07; t < 0.75 && y > goal; t += 0.004) [y, rx, rz, , cz] = Sculptor.section(torso, t);
      const k = (u * (nu + 1)) / nu;
      const px = THREE.MathUtils.clamp(from(goal) + (to(goal) - from(goal)) * k, -rx * 0.97, rx * 0.97);
      return [px, goal, cz - (rz + lift + 0.009 * smooth(1.39, 1.45, goal)) * (1 - Math.abs(px / rx) ** 2.35) ** (1 / 2.35)];
    }, () => color, onTorso, (u) => u < nu / (nu + 1));
  };
  const opening = (y: number) => Math.max(0, (y - 1.17) * 0.25);
  const width = (y: number) => 0.034 * smooth(1.14, 1.24, y) * (1 - 0.35 * smooth(1.36, 1.46, y));
  strip(10, 0.003, shirt, (y) => -opening(y) - 0.004, (y) => opening(y) + 0.004);
  strip(4, 0.0065, lapel, opening, (y) => opening(y) + width(y));
  strip(4, 0.0065, lapel, (y) => -opening(y) - width(y), (y) => -opening(y));

  // Arms and hands
  for (const side of [-1, 1] as const) {
    const [arm, fore] = side < 0 ? (['armL', 'foreL'] as const) : (['armR', 'foreR'] as const);
    const x = (v: number) => side * (v - (female ? 0.016 : 0));
    const m = female ? 0.88 : 1;
    s.loft([
      [1.462, 0.012, 0.02, x(0.148), 0.01], [1.45, 0.04, 0.05, x(0.163), 0.01], [1.41, 0.06 * m, 0.066 * m, x(0.188), 0.009],
      [1.34, 0.056 * m, 0.062 * m, x(0.204), 0.009], [1.24, 0.05 * m, 0.055 * m, x(0.214), 0.01],
      [1.14, 0.046 * m, 0.05 * m, x(0.221), 0.012], [1.06, 0.045 * m, 0.048 * m, x(0.226), 0.008],
      [0.95, 0.037 * m, 0.039 * m, x(0.231), 0.002], [0.893, 0.035 * m, 0.037 * m, x(0.233), 0], [0.89, 0.02, 0.022, x(0.233), 0],
    ], 18, 30, () => jacket, ([, y]) =>
      (y > 1.3 ? [arm, 'spine', 0.45 * smooth(1.38, 1.46, y)] : [fore, arm, smooth(1.07, 1.18, y)]));
    const onFore = (): Weight => [fore, fore, 0];
    s.loft([
      [0.9, 0.029 * m, 0.032 * m, x(0.233), 0], [0.878, 0.0295 * m, 0.0325 * m, x(0.233), 0], [0.877, 0.02, 0.02, x(0.233), 0],
    ], 14, 4, () => shirt, onFore);
    s.loft([
      [0.89, 0.02, 0.026, x(0.233), 0], [0.865, 0.019, 0.03, x(0.234), -0.001], [0.835, 0.0165, 0.039, x(0.236), -0.003],
      [0.805, 0.0145, 0.039, x(0.235), -0.003], [0.77, 0.0115, 0.034, x(0.231), -0.001],
      [0.742, 0.0095, 0.027, x(0.226), 0], [0.728, 0.002, 0.008, x(0.223), 0],
    ], 14, 14, () => skin, onFore, 2.6);
    s.loft([
      [0.866, 0.006, 0.006, x(0.231), -0.026], [0.848, 0.0115, 0.0115, x(0.229), -0.037],
      [0.818, 0.01, 0.01, x(0.225), -0.05], [0.795, 0.0035, 0.0035, x(0.223), -0.054],
    ], 8, 8, () => skin, onFore);
  }

  // Neck, head and ears
  const onHead = (): Weight => ['head', 'head', 0];
  const neck = female ? 0.046 : 0.056;
  s.loft([
    [1.585, neck * 0.96, neck, 0, 0.018], [1.54, neck * 0.94, neck, 0, 0.014],
    [1.5, neck, neck * 1.04, 0, 0.012], [1.45, neck * 1.3, neck * 1.15, 0, 0.01],
  ], 18, 8, ([, y, z]) => (y > 1.535 && z < 0 ? shade : skin), ([, y]) => ['head', 'spine', 1 - smooth(1.49, 1.56, y)]);
  const stubble = !female && emp.id.charCodeAt(emp.id.length - 1) % 3 === 0;
  const headColor = ([x, y, z]: Vec) => {
    mix.copy(skin);
    if (z < 0) {
      const ax = Math.abs(x);
      mix.lerp(warm, 0.55 * bell(ax - 0.46, 0.2) * bell(y + 0.17, 0.17) + 0.45 * bell(x, 0.12) * bell(y + 0.15, 0.08));
      mix.lerp(lips, 0.9 * (1 - smooth(0.2, 0.27, ax)) * (1 - smooth(0.05, 0.085, Math.abs(y + 0.45) + ax * 0.16)));
      mix.lerp(shade, 0.75 * bell(ax - 0.36, 0.16) * bell(y - 0.15, 0.07));
      const brow = bell(ax - 0.35, 0.17) * bell(y - 0.31 - (ax - 0.35) * 0.02 + Math.max(0, ax - 0.42) * 0.4, female ? 0.026 : 0.038);
      mix.lerp(hair, clamp01(1.5 * brow));
      if (stubble) mix.lerp(hair, 0.34 * smooth(-0.22, -0.5, y));
    }
    return mix;
  };
  s.grid(68, 84, (u, v) => {
    const p = headSurface(headDirection(u, v).d, female);
    return [p[0], p[1] + HEAD_Y, p[2]];
  }, (_p, u, v) => headColor(headDirection(u, v).d), onHead);
  const white = new THREE.Color('#e9e4de');
  const iris = new THREE.Color('#2a1c13');
  for (const side of [-1, 1]) {
    s.blob([side * 0.0262, HEAD_Y + 0.0128, -0.0712], [0.0138, 0.0092, 0.0106], 18, 14,
      ([x, y, z]) => (z < -0.72 && x * x + y * y < 0.42 ? iris : white), 'head');
    s.blob([side * 0.0262, HEAD_Y + 0.0222, -0.0722], [0.0152, 0.0032, 0.0116], 12, 6, () => shade, 'head');
    s.blob([side * 0.0745, HEAD_Y - 0.004, 0.012], [0.0085, 0.029, 0.0175], 10, 8, () => warm, 'head',
      ([x, y, z]) => [x + side * (z - 0.012) * 0.28, y, z + (y - HEAD_Y) * 0.22]);
  }

  // Hair: a shell that follows the skull and thins out at the hairline
  const style = look.hairStyle;
  const long = style === 'bob' || style === 'waves';
  const strand = (u: number) =>
    hair.clone().multiplyScalar(0.84 + 0.34 * Math.abs(Math.sin(u * 97 + Math.sin(u * 31) * 2)));
  const hairline = (a: number) => {
    const t = Math.abs(a);
    const front = 0.6 + (style === 'parted' ? 0.12 * Math.sin(a * 2.2 + 0.6) : 0.05 * Math.cos(a * 5));
    const sides = female ? -0.1 : 0.02;
    const back = long ? -1 : -0.48;
    return t < 1.5
      ? front + (sides - front) * smooth(0.62, 1.3, t)
      : sides + (back - sides) * smooth(1.55, 2.25, t);
  };
  s.grid(52, 34, (u, v) => {
    const { d, a } = headDirection(u, v);
    const p = headSurface(d, female);
    // Dips under the skin at the hairline, so the edge is a clean curve.
    const depth = -0.005 + 0.0225 * smooth(-0.07, 0.26, d[1] - hairline(a)) * (0.75 + 0.35 * Math.max(0, d[1]));
    const n = 1 + depth / 0.085;
    const sweep = style === 'parted' ? 0.006 * bell(a - 0.5, 0.8) * smooth(0.45, 0.8, d[1]) : 0;
    return [p[0] * n, p[1] * n + HEAD_Y + sweep, p[2] * n];
  }, (_p, u) => strand(u), onHead, (u, v) => {
    const { d, a } = headDirection(u, v);
    return d[1] > hairline(a) - 0.16;
  });
  if (long) {
    const len = style === 'bob' ? 0.1 : 0.215;
    s.grid(40, 16, (u, v) => {
      const a = u * Math.PI * 2;
      const wave = style === 'waves' ? Math.sin(v * 9 + a * 3) * 0.004 : 0;
      const flare = 1 + (style === 'bob' ? 0.1 : 0.2) * Math.sin(v * Math.PI * 0.85) - 0.16 * smooth(0.8, 1, v);
      return [
        Math.sin(a) * 0.087 * flare + wave,
        HEAD_Y + 0.03 - v * (len + 0.03),
        -Math.cos(a) * 0.104 * flare + 0.006 + v * 0.012,
      ];
    }, (_p, u) => strand(u), ([, y]) => ['head', 'spine', 0.5 * (1 - smooth(1.45, 1.56, y))], (u) => u > 0.22 && u < 0.78);
  } else if (style === 'bun') {
    s.blob([0, HEAD_Y + 0.052, 0.112], [0.04, 0.038, 0.036], 16, 12, ([x]) => strand(x * 0.2 + 0.4), 'head');
  }

  if (look.hasGlasses) {
    const frame = new THREE.Color('#17161a');
    for (const side of [-1, 1]) {
      s.grid(20, 5, (u, v) => {
        const a = u * Math.PI * 2;
        const b = v * Math.PI * 2;
        const r = 1 + 0.085 * Math.cos(b);
        return [
          side * 0.0275 + Math.cos(a) * 0.021 * r,
          HEAD_Y + 0.011 + Math.sin(a) * 0.0165 * r,
          -0.0885 + Math.sin(b) * 0.0017,
        ];
      }, () => frame, onHead);
      s.blob([side * 0.0625, HEAD_Y + 0.015, -0.042], [0.0016, 0.0022, 0.048], 6, 8, () => frame, 'head');
    }
    s.blob([0, HEAD_Y + 0.014, -0.0925], [0.0078, 0.0018, 0.0018], 6, 6, () => frame, 'head');
  }
  return s.build();
}

export interface Person {
  id: string;
  group: THREE.Group;
  hit: THREE.Mesh;
  bones: Record<BoneName, THREE.Bone>;
  phase: number;
  /** Points still to walk through; empty when the person is in place. */
  path: THREE.Vector3[];
  heading: number;
  /** 0 is seated, 1 is standing. */
  stand: number;
  mesh: THREE.SkinnedMesh;
  /** Dark inside of the mouth, created the first time this person speaks on a call. */
  mouth?: THREE.Mesh;
  /** How far the mouth is open, and how fully they have turned to the caller. */
  open: number;
  attention: number;
}

/** Someone on a voice call: where the viewer is, and how loud each side is. */
export interface Conversation {
  yaw: number;
  pitch: number;
  agent: number;
  mic: number;
  speaking: boolean;
}

/** Gives one person a jaw that can open. Only people who take a call pay for it. */
export function prepareToTalk(p: Person): void {
  if (p.mouth) return;
  const geo = p.mesh.geometry;
  const pos = geo.attributes.position;
  const jaw = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const [y, z] = [pos.getY(i), pos.getZ(i)];
    const w = (1 - smooth(1.5745, 1.5795, y)) * smooth(1.49, 1.525, y) * (1 - smooth(-0.065, -0.025, z));
    jaw[i * 3 + 1] = -0.0115 * w;
    jaw[i * 3 + 2] = 0.003 * w;
  }
  geo.morphAttributes.position = [new THREE.Float32BufferAttribute(jaw, 3)];
  geo.morphTargetsRelative = true;
  p.mesh.material = (p.mesh.material as THREE.Material).clone();
  p.mesh.updateMorphTargets();
  p.mouth = new THREE.Mesh(
    new THREE.SphereGeometry(1, 20, 12),
    new THREE.MeshStandardMaterial({ color: '#35100f', roughness: 0.9 }),
  );
  p.bones.head.add(p.mouth);
}

const hitGeo = new THREE.CylinderGeometry(0.34, 0.34, 1.75, 8);
const hitMat = new THREE.MeshBasicMaterial({ visible: false });

export function buildPerson(emp: AIEmployee, index: number, material: THREE.Material): Person {
  const bones = {} as Record<BoneName, THREE.Bone>;
  for (const name of BONES) {
    const [parent, x, y, z] = JOINTS[name];
    const from = parent ? JOINTS[parent] : null;
    const b = new THREE.Bone();
    b.position.set(x - (from?.[1] ?? 0), y - (from?.[2] ?? 0), z - (from?.[3] ?? 0));
    if (parent) bones[parent].add(b);
    bones[name] = b;
  }
  const mesh = new THREE.SkinnedMesh(buildBody(emp), material);
  mesh.add(bones.hips);
  mesh.bind(new THREE.Skeleton(BONES.map((n) => bones[n])));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.2);
  const group = new THREE.Group();
  group.scale.setScalar(emp.appearance.heightScale);
  const hit = new THREE.Mesh(hitGeo, hitMat);
  hit.position.y = 0.87;
  hit.layers.set(1);
  hit.userData = { employeeId: emp.id };
  group.add(mesh, hit);
  return { id: emp.id, group, hit, bones, phase: index * 1.37 + 0.4, path: [], heading: 0, stand: 0, mesh, open: 0, attention: 0 };
}

/** Blends between sitting and walking. Busy people type; others rest and look around. */
export function posePerson(
  p: Person, time: number, walking: boolean, busy: boolean, meeting: boolean, delta: number, talk: Conversation | null = null, standing = false,
): void {
  const b = p.bones;
  const t = time + p.phase;
  p.stand = THREE.MathUtils.damp(p.stand, walking || standing ? 1 : 0, 6, delta);
  const up = p.stand;
  const sit = 1 - up;
  const stride = walking ? Math.sin(time * 8.2 + p.phase) : 0;

  b.hips.position.y = 0.93 * up + 0.535 * sit + Math.abs(stride) * 0.014 * up;
  b.hips.rotation.x = -0.05 * sit;
  b.hips.rotation.y = stride * 0.07 * up;
  b.spine.rotation.x = (meeting ? -0.04 : -0.07) * sit + Math.sin(t * 1.5) * 0.008 - 0.03 * up;
  b.spine.rotation.y = Math.sin(t * 0.31) * 0.05 * sit - stride * 0.1 * up;

  for (const side of [-1, 1] as const) {
    const left = side < 0;
    const swing = stride * side;
    const leg = left ? b.legL : b.legR;
    leg.rotation.x = 1.6 * sit + swing * 0.46 * up;
    leg.rotation.z = side * 0.09 * sit;
    (left ? b.shinL : b.shinR).rotation.x = -(1.5 + (left ? 0.1 : -0.06)) * sit - Math.max(0, -swing) * 0.8 * up;
    (left ? b.footL : b.footR).rotation.x = (left ? 0.05 : -0.11) * sit + swing * 0.1 * up;
    const typing = busy && !meeting
      ? Math.sin(t * 9 + (left ? 0 : 1.9)) * 0.022 * (0.5 + 0.5 * Math.sin(t * 0.8))
      : 0;
    const gesture = meeting && !left ? 0.16 * Math.max(0, Math.sin(t * 0.7)) : 0;
    (left ? b.armL : b.armR).rotation.set(
      (meeting ? 0.56 : 0.44) * sit - swing * 0.36 * up + gesture,
      -side * 0.1 * sit,
      side * 0.1 * sit + side * 0.03,
    );
    const fore = left ? b.foreL : b.foreR;
    fore.rotation.x = (1.1 + typing + gesture * 1.4) * sit + 0.28 * up;
    fore.rotation.z = -side * (meeting ? 0.42 : 0.26) * sit;
  }
  const glance = Math.sin(t * 0.43) * Math.sin(t * 0.17 + 1);
  b.head.rotation.y = glance * (standing ? 0.4 : (meeting ? 0.5 : busy ? 0.2 : 0.42) * sit);
  b.head.rotation.x = (busy && !meeting ? -0.03 : 0.02) + Math.sin(t * 0.37) * 0.035;

  // On a call they turn to the viewer, move their mouth and hands while speaking, and nod while listening.
  p.attention = THREE.MathUtils.damp(p.attention, talk ? 1 : 0, 4, delta);
  p.open = THREE.MathUtils.damp(p.open, talk?.speaking ? Math.min(1, talk.agent * 1.5) : 0, 22, delta);
  const k = p.attention;
  if (talk) {
    const voice = talk.speaking ? 1 : 0;
    b.spine.rotation.y = THREE.MathUtils.lerp(b.spine.rotation.y, talk.yaw * 0.36, k);
    b.head.rotation.y = THREE.MathUtils.lerp(b.head.rotation.y, talk.yaw * 0.62 + Math.sin(t * 0.9) * 0.035, k);
    b.head.rotation.x = THREE.MathUtils.lerp(b.head.rotation.x, talk.pitch + p.open * 0.035
      + (voice ? Math.sin(t * 2.3) * 0.02 : Math.sin(t * 5) * 0.05 * Math.min(1, talk.mic * 2)), k);
    b.head.rotation.z = Math.sin(t * 0.7) * 0.03 * k;
    const lift = (0.22 + 0.16 * Math.sin(t * 2.1)) * voice * k;
    b.armR.rotation.x += lift * 0.5;
    b.foreR.rotation.x += lift * 1.5;
    b.foreR.rotation.y = Math.sin(t * 1.7) * 0.25 * voice * k;
  } else {
    b.head.rotation.z = 0;
    b.foreR.rotation.y = 0;
  }
  if (p.mouth) {
    p.mesh.morphTargetInfluences![0] = p.open;
    p.mouth.visible = p.open > 0.06;
    p.mouth.position.set(0, 1.5785 - JOINTS.head[2] - p.open * 0.0052, -0.0838 - JOINTS.head[3]);
    p.mouth.scale.set(0.0165 - p.open * 0.002, 0.0008 + p.open * 0.0056, 0.0042);
  }
}

