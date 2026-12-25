import {cabins} from './cabins'
import * as THREE from 'three';
import { Batch } from './batch';
import { canvas, paintCity, seeded, type OfficeMaterials } from './materials';

export const ROOM = { w: 34, d: 24, h: 4.3 };
const { w: W, d: D, h: H } = ROOM;

const BLACK = '#1c2026';
const OAK = '#bd9873';
const WALNUT = '#654630';

/** Where people sit around the war-room table; each faces the table. */
export const MEETING_SEATS: { x: number; z: number; rot: number }[] = [
  { x: 1.1, z: -1.5, rot: Math.PI },
  { x: -1.1, z: 1.5, rot: 0 },
  { x: -1.1, z: -1.5, rot: Math.PI },
  { x: 1.1, z: 1.5, rot: 0 },
  { x: -2.85, z: 0, rot: -Math.PI / 2 },
  { x: 2.85, z: 0, rot: Math.PI / 2 },
  { x: 0, z: -1.5, rot: Math.PI },
  { x: 0, z: 1.5, rot: 0 },
];
export const MEETING_DOOR = [new THREE.Vector3(0, 0, 4.2), new THREE.Vector3(0, 0, 2.45)];
/** Distance from the desk centre to the chair. */
export const CHAIR_OFFSET = 0.66;

type Footprint = { x: number; z: number; w: number; d: number; rot?: number; k?: number };

/** A curved panel, used for chair backs and monitors. */
function curvedPanel(w: number, h: number, t: number, bend: number, seg = 12): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, t, seg, 4, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = p.getX(i) / (w / 2);
    p.setZ(i, p.getZ(i) + bend * k * k);
  }
  g.computeVertexNormals();
  return g;
}

function chair(b: Batch, m: OfficeMaterials, color: string, meeting = false) {
  b.box(0.5, 0.075, 0.48, m.fabric, { at: [0, 0.455, 0], color, tile: 0.3 }, 0.035);
  const back = curvedPanel(0.46, meeting ? 0.46 : 0.6, 0.035, -0.07);
  b.add(back, m.fabric, { at: [0, meeting ? 0.75 : 0.84, 0.275], rot: [0.12, 0, 0], color, tile: 0.3 });
  b.box(0.06, 0.34, 0.025, m.satin, { at: [0, 0.6, 0.285], rot: [0.12, 0, 0], color: BLACK });
  for (const s of [-1, 1]) {
    b.box(0.065, 0.028, 0.27, m.satin, { at: [s * 0.29, 0.665, 0.03], color: BLACK }, 0.012);
    b.box(0.028, 0.22, 0.045, m.satin, { at: [s * 0.285, 0.55, 0.06], color: BLACK });
  }
  b.rod(0.026, 0.03, 0.34, m.metal, { at: [0, 0.26, 0], color: '#8d9095' });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    b.box(0.31, 0.028, 0.045, m.satin, { at: [Math.cos(a) * 0.155, 0.085, Math.sin(a) * 0.155], rot: [0, -a, 0], color: BLACK });
    b.rod(0.028, 0.028, 0.04, m.satin, { at: [Math.cos(a) * 0.3, 0.029, Math.sin(a) * 0.3], rot: [Math.PI / 2, 0, a], color: '#111' }, 10);
  }
}

function plant(b: Batch, m: OfficeMaterials, x: number, z: number, scale: number, seed: number, pot = '#d9d5cd') {
  const rand = seeded(seed);
  // A single leaf, folded along its centre and drooping at the tip.
  const leaf = new THREE.PlaneGeometry(0.15, 0.34, 2, 5);
  const p = leaf.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / 0.34 + 0.5;
    const width = Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.04)) ** 0.8;
    const px = p.getX(i) * width;
    p.setXYZ(i, px, t * 0.34, Math.abs(px) * 0.4 - t * t * 0.09);
  }
  leaf.computeVertexNormals();
  b.within(x, z, rand() * 6, () => {
    const profile = [[0, 0], [0.19, 0], [0.205, 0.03], [0.25, 0.42], [0.255, 0.45], [0.232, 0.45], [0.225, 0.4], [0, 0.4]];
    b.add(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 28), m.satin, { color: pot });
    b.rod(0.225, 0.225, 0.01, m.carpet, { at: [0, 0.405, 0], color: '#3a2c20' }, 20);
    for (let s = 0; s < 4; s++) {
      const lean = 0.08 + rand() * 0.24;
      const dir = (s / 4) * Math.PI * 2 + rand();
      const len = 0.75 + rand() * 0.75;
      const tip = new THREE.Vector3(Math.sin(dir) * lean * len, len, Math.cos(dir) * lean * len);
      const mid = tip.clone().multiplyScalar(0.5).add(new THREE.Vector3(0, 0.06, 0));
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), mid, tip);
      b.add(new THREE.TubeGeometry(curve, 6, 0.011, 5), m.leaf, { at: [0, 0.4, 0], color: '#5d4a34' });
      for (let i = 0; i < 17; i++) {
        const at = curve.getPoint(0.22 + (i / 17) * 0.78);
        const yaw = i * 2.4 + rand();
        const size = 0.7 + rand() * 0.6;
        const green = new THREE.Color('#33592f').lerp(new THREE.Color('#7c9a4e'), rand() * 0.55);
        b.add(leaf, m.leaf, {
          at: [at.x, at.y + 0.4, at.z], rot: [0.5 + rand() * 0.9 - (i / 17) * 0.45, yaw, 0], scale: [size, size, size], color: green,
        });
      }
    }
  }, scale);
}

/** Four screen designs share one image so every monitor is drawn together. */
function screenAtlas(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = canvas(1024, 1024);
  const rand = seeded(77);
  const ink = ['#56d39b', '#69b7ff', '#f2b457', '#b69cff'];
  for (let i = 0; i < 4; i++) {
    const ox = (i % 2) * 512;
    const oy = (i >> 1) * 512;
    ctx.fillStyle = '#0d131b';
    ctx.fillRect(ox, oy, 512, 512);
    ctx.fillStyle = '#161f2b';
    ctx.fillRect(ox, oy, 512, 34);
    ctx.fillRect(ox, oy + 34, 84, 478);
    for (let k = 0; k < 9; k++) {
      ctx.fillStyle = k === i + 1 ? ink[i] : '#33445a';
      ctx.fillRect(ox + 16, oy + 60 + k * 44, 50, 9);
    }
    if (i === 0 || i === 2) {
      for (let l = 0; l < 22; l++) {
        let x = ox + 106 + Math.round(rand() * 2) * 22;
        for (let w = 0; w < 5 && x < ox + 440; w++) {
          const len = 18 + rand() * 60;
          ctx.fillStyle = ['#7f93ab', ink[i], '#69b7ff', '#c8d4e2'][(rand() * 4) | 0];
          ctx.fillRect(x, oy + 56 + l * 20, len, 7);
          x += len + 9;
        }
      }
    } else {
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = '#141d29';
        ctx.fillRect(ox + 102 + k * 134, oy + 52, 124, 90);
        ctx.fillStyle = ink[(k + i) % 4];
        ctx.fillRect(ox + 114 + k * 134, oy + 68, 54, 22);
        ctx.fillStyle = '#33445a';
        ctx.fillRect(ox + 114 + k * 134, oy + 110, 88, 8);
      }
      ctx.fillStyle = '#141d29';
      ctx.fillRect(ox + 102, oy + 156, 392, 332);
      ctx.strokeStyle = ink[i];
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = 0; x <= 368; x += 23) {
        ctx.lineTo(ox + 114 + x, oy + 400 - x * 0.35 - rand() * 90);
      }
      ctx.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, aniso);
  return t;
}

function signTexture(title: string, sub: string): THREE.CanvasTexture {
  const [c, ctx] = canvas(1024, 192);
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  ctx.font = '600 74px Manrope, system-ui, sans-serif';
  ctx.fillText(title, 8, 84);
  ctx.font = '400 40px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,.72)';
  ctx.fillText(sub, 10, 148);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export interface Room {
  /** Hidden when the camera rises above it, like lifting the lid off a model. */
  ceiling: THREE.Group;
  wallCanvas: HTMLCanvasElement;
  wallTexture: THREE.CanvasTexture;
  screens: THREE.MeshBasicMaterial;
  setNight: (night: boolean) => void;
  addDesk: (x: number, z: number, rot: number, index: number) => void;
  /** Merges everything added since the last call and refreshes the soft shadows. */
  commit: () => void;
}

export function buildRoom(scene: THREE.Scene, m: OfficeMaterials, aniso: number): Room {
  const b = new Batch();
  const feet: Footprint[] = [];
  const screens = new THREE.MeshBasicMaterial({ map: screenAtlas(aniso), vertexColors: true });

  // ---------- Shell ----------
  const floor = new THREE.PlaneGeometry(W, D);
  floor.rotateX(-Math.PI / 2);
  b.add(floor, m.floor, { tile: 4, color: '#dde6f2' });
  const carpets: [number, number, number, number, string][] = [
    [0, -8, 11.4, 5.6, '#59616b'], [-11.4, 0.2, 8.2, 6.2, '#6b6f74'], [11.6, 0.2, 8.2, 6.2, '#5f6a70'],
    [-11.3, 7.5, 7.6, 4.4, '#6b6f74'], [11.4, 7.5, 7.6, 4.4, '#5f6a70'], [-12.6, -8.5, 7.2, 6.4, '#7b7266'],
    [12.6, -8.5, 7.2, 6.4, '#59616b'], [0, 0, 8.4, 5.7, '#7b7266'], [-2.9, 9.2, 4.6, 3.4, '#a89f90'],
  ];
  for (const [x, z, w, d, color] of carpets) {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    b.add(g, m.carpet, { at: [x, 0.008, z], color, tile: 1.4 });
  }
  const wall = (w: number, x: number, z: number, rot: number, color: string) =>
    b.add(new THREE.PlaneGeometry(w, H), m.paint, { at: [x, H / 2, z], rot: [0, rot, 0], color, tile: 5 });
  wall(W, 0, -D / 2, 0, '#4b4742');
  wall(D, -W / 2, 0, Math.PI / 2, '#e9e4db');
  wall(W, 0, D / 2, Math.PI, '#e9e4db');
  b.box(W, 0.09, 0.02, m.satin, { at: [0, 0.045, D / 2 - 0.01], color: '#f2efe9' });
  b.box(0.02, 0.09, D, m.satin, { at: [-W / 2 + 0.01, 0.045, 0], color: '#f2efe9' });
  feet.push({ x: 0, z: -D / 2, w: W, d: 0.5, k: 0.6 }, { x: -W / 2, z: 0, w: 0.5, d: D, k: 0.5 }, { x: 0, z: D / 2, w: W, d: 0.5, k: 0.4 });

  // Oak slats along the north wall, leaving room for the operations screen
  for (let x = -W / 2 + 0.06; x < W / 2; x += 0.115) {
    if (Math.abs(x) < 4.75) continue;
    b.box(0.055, H, 0.05, m.wood, { at: [x, H / 2, -D / 2 + 0.03], color: OAK, upright: true, tile: 2 });
  }

  // Window wall
  const bays = 14;
  for (let i = 0; i <= bays; i++) {
    b.box(0.16, H, 0.055, m.satin, { at: [W / 2, H / 2, -D / 2 + (i / bays) * D], color: BLACK });
  }
  for (const y of [0.05, 3.15, H - 0.06]) b.box(0.14, y === 3.15 ? 0.05 : 0.12, D, m.satin, { at: [W / 2, y, 0], color: BLACK });
  b.box(0.42, 0.5, D, m.satin, { at: [W / 2 - 0.24, 0.25, 0], color: '#dcd8d0' });
  b.box(0.46, 0.035, D, m.wood, { at: [W / 2 - 0.25, 0.52, 0], color: OAK, tile: 1.4 });
  feet.push({ x: W / 2 - 0.24, z: 0, w: 0.6, d: D, k: 0.8 });

  // Concrete columns
  for (const [x, z] of [[-7.2, -4.6], [7.2, -4.6], [-7.2, 4.7], [7.2, 4.7]]) {
    b.rod(0.24, 0.24, H, m.paint, { at: [x, H / 2, z], color: '#b9b6b0', tile: 1.6 }, 28);
    feet.push({ x, z, w: 0.6, d: 0.6 });
  }

  // ---------- Glass rooms ----------
  const glazing = (x: number, z: number, w: number, rot: number, h = 2.75) => {
    b.within(x, z, rot, () => {
      b.add(new THREE.PlaneGeometry(w, h), m.glass, { at: [0, h / 2, 0] });
      for (const y of [0.03, h]) b.box(w, 0.06, 0.06, m.satin, { at: [0, y, 0], color: BLACK });
      const n = Math.max(1, Math.round(w / 1.5));
      for (let i = 0; i <= n; i++) b.box(0.035, h, 0.055, m.satin, { at: [-w / 2 + (i / n) * w, h / 2, 0], color: BLACK });
    });
    const along = Math.abs(Math.sin(rot)) > 0.5;
    feet.push({ x, z, w: along ? 0.14 : w, d: along ? w : 0.14, k: 0.5 });
  };
  glazing(0, -3, 8.8, 0);
  glazing(-2.7, 3, 3.4, 0);
  glazing(2.7, 3, 3.4, 0);
  glazing(-4.4, 0, 6, Math.PI / 2);
  glazing(4.4, 0, 6, Math.PI / 2);
  // Six suites flank the shared boardroom. An open central doorway faces the aisle.
  for(const [idx,c] of cabins.entries()){
    const {side:s,z,color,name,caption}=c
    const front=s*7.85, yaw=-s*Math.PI/2
    for(const k of [-1,1]){
      glazing(front,z+k*2.30,3.1,yaw,3.18)
      b.box(.12,3.2,.09,m.satin,{at:[front,1.6,z+k*.76],color:'#26282c'})
      b.box(.15,.035,3.06,m.metal,{at:[front,1.02,z+k*2.3],color:'#bd9868'})
      b.box(.05,.53,.035,m.metal,{at:[front-s*.08,1.16,z+k*.89],color:'#e1bc80'})
    }
    b.box(.17,.45,7.72,m.wood,{at:[front,3.03,z],color:WALNUT,tile:1.2})
    b.box(.18,.022,7.72,m.lamp,{at:[front,2.802,z]})
    if(idx<4)glazing(s*12.2,z+3.9,8.7,0,3.2)
    b.box(.16,2.65,1.42,m.wood,{at:[front,1.325,z+s*2.99],color:WALNUT})
    for(let k=-6;k<=6;k++) b.box(.2,2.66,.055,m.wood,{at:[front,1.33,z+s*2.99+k*.105],color:OAK,upright:true,tile:1.8})
    const sign=(x:number,y:number,zz:number,w:number,h:number)=>{
      b.box(.09,h,w,m.satin,{at:[x,y,zz],color},.02)
      const mat=new THREE.MeshBasicMaterial({map:signTexture(name,caption),transparent:true,depthWrite:false})
      const panel=new THREE.Mesh(new THREE.PlaneGeometry(w*.89,w*.17),mat)
      panel.rotation.y=yaw;panel.position.set(x-s*.053,y,zz);panel.renderOrder=5;scene.add(panel)
    }
    sign(front-s*.18,1.62,z+s*2.75,2.12,.61)
    // Low walnut storage, books, concealed light and acoustic panels.
    const back=s*15.68
    b.box(.55,.79,5.9,m.wood,{at:[back,.42,z],color:WALNUT,tile:1.65},.018)
    b.box(.62,.045,6,m.satin,{at:[back,.84,z],color:'#e1dacb'})
    for(let k=-3;k<=3;k++) b.box(.018,.68,.008,m.satin,{at:[back-s*.28,.43,z+k*.82],color:BLACK})
    b.box(.12,2.93,3.48,m.paint,{at:[back+s*.21,1.56,z],color})
    for(let k=-16;k<=16;k++)b.box(.075,2.2,.046,m.wood,{at:[back+s*.12,1.96,z+k*.104],color:WALNUT,upright:true,tile:1.3})
    sign(back,2.50,z,3.28,.82)
    b.box(.25,.04,3.5,m.lamp,{at:[back,3.03,z]})
    for(let k=0;k<8;k++){
      const h=.18+.04*((idx+k)%4)
      b.box(.19,h,.052,m.paint,{at:[back,.87+h/2,z+1.94+k*.066],color:[color,'#d5c8ae','#29292c'][k%3]})
    }
    plant(b,m,s*14.7,z-3.01,1.24,63+idx,'#bcb1a4')
    plant(b,m,s*9.04,z+3.05,.92,71+idx,'#403e3c')
    for(const k of [-1,1]){
      b.rod(.008,.008,1.43,m.metal,{at:[s*13.8,3.59,z+k*2.62],color:BLACK},8)
      b.rod(.22,.13,.17,m.metal,{at:[s*13.8,2.84,z+k*2.62],color:'#cfaa76'},24)
      b.rod(.128,.125,.035,m.lamp,{at:[s*13.8,2.747,z+k*2.62]},24)
    }
  }
  // ---------- Boardroom ----------
  const top = new THREE.Shape();
  const [hw, hd, r] = [2.25, 0.82, 0.6];
  top.moveTo(-hw + r, -hd);
  top.lineTo(hw - r, -hd);
  top.quadraticCurveTo(hw, -hd, hw, -hd + r);
  top.lineTo(hw, hd - r);
  top.quadraticCurveTo(hw, hd, hw - r, hd);
  top.lineTo(-hw + r, hd);
  top.quadraticCurveTo(-hw, hd, -hw, hd - r);
  top.lineTo(-hw, -hd + r);
  top.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  const slab = new THREE.ExtrudeGeometry(top, { depth: 0.03, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 10 });
  slab.rotateX(Math.PI / 2);
  b.add(slab, m.wood, { at: [0, 0.75, 0], color: WALNUT, tile: 1.6 });
  for (const x of [-1.3, 1.3]) {
    b.box(0.09, 0.7, 0.8, m.satin, { at: [x, 0.36, 0], color: BLACK }, 0.02);
    b.box(0.5, 0.025, 0.95, m.satin, { at: [x, 0.02, 0], color: BLACK });
  }
  feet.push({ x: 0, z: 0, w: 4.4, d: 1.6, k: 0.75 });
  for (const s of MEETING_SEATS) {
    b.within(s.x, s.z, s.rot, () => chair(b, m, '#8c8577', true));
    feet.push({ x: s.x, z: s.z, w: 0.6, d: 0.6, k: 0.7 });
  }
  const paper = '#f4f2ed';
  for (const [x, z, a] of [[-1.1, 0.5, 0.1], [1.1, -0.5, -0.12], [1.15, 0.5, 0.2], [-1.1, -0.48, 0.05]]) {
    b.box(0.21, 0.006, 0.29, m.satin, { at: [x, 0.763, z], rot: [0, a, 0], color: paper });
    b.rod(0.034, 0.03, 0.09, m.satin, { at: [x + 0.28, 0.805, z * 0.8], color: '#e6e1d8' });
  }
  b.box(0.36, 0.02, 0.12, m.satin, { at: [0, 0.77, 0], color: '#1b1c1f' }, 0.008);

  // ---------- Operations screen ----------
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 1280;
  wallCanvas.height = 512;
  const wallTexture = new THREE.CanvasTexture(wallCanvas);
  wallTexture.colorSpace = THREE.SRGBColorSpace;
  wallTexture.anisotropy = Math.min(8, aniso);
  b.box(8.9, 3.6, 0.1, m.satin, { at: [0, 2.2, -D / 2 + 0.06], color: '#17181a' });
  const wallScreen = new THREE.Mesh(new THREE.PlaneGeometry(8.7, 3.48), new THREE.MeshBasicMaterial({ map: wallTexture }));
  wallScreen.position.set(0, 2.2, -D / 2 + 0.125);
  scene.add(wallScreen);

  // ---------- Executive suite and cloud room ----------
  const shelf = (x: number, seed: number) => {
    const rand = seeded(seed);
    const z = -D / 2 + 0.24;
    for (let i = 0; i < 5; i++) b.box(2.6, 0.035, 0.34, m.wood, { at: [x, 0.35 + i * 0.5, z], color: WALNUT, tile: 1.4 });
    for (const s of [-1.3, 0, 1.3]) b.box(0.035, 2.4, 0.34, m.satin, { at: [x + s, 1.2, z], color: BLACK });
    for (let i = 0; i < 4; i++) {
      let bx = x - 1.22;
      while (bx < x + 1.16) {
        if (rand() > 0.22) {
          const w = 0.022 + rand() * 0.035;
          const h = 0.2 + rand() * 0.15;
          const tone = ['#7a4a3a', '#33495c', '#c9bfa9', '#5d6b54', '#2b2c30', '#a98d62'][(rand() * 6) | 0];
          b.box(w, h, 0.2, m.paint, { at: [bx + w / 2, 0.37 + i * 0.5 + h / 2, z], color: tone });
          bx += w + 0.003;
        } else bx += 0.1 + rand() * 0.22;
        if (Math.abs(bx - x) < 0.04) bx = x + 0.04;
      }
    }
    feet.push({ x, z, w: 2.7, d: 0.5 });
  };
  shelf(-14.6, 3);
  shelf(13.6, 8);

  // Framed prints on the west wall
  const art = [['#d8cfc0', '#b7653f', '#2e4a52'], ['#ece7dc', '#33503f', '#c49a4c'], ['#dcd6cb', '#38405e', '#c57b63']];
  art.forEach(([back, one, two], i) => {
    const z = -0.6 + i * 3.4;
    const x = -W / 2 + 0.03;
    b.box(0.04, 1.5, 1.1, m.satin, { at: [x, 1.95, z], color: BLACK });
    b.box(0.045, 1.42, 1.02, m.paint, { at: [x, 1.95, z], color: back });
    b.rod(0.27, 0.27, 0.052, m.paint, { at: [x, 2.14, z - 0.1], rot: [0, 0, Math.PI / 2], color: one }, 36);
    b.box(0.054, 0.3, 0.74, m.paint, { at: [x, 1.62, z + 0.04], color: two });
  });

  // ---------- Coffee bar ----------
  b.within(3.2, 8.4, 0, () => {
    b.box(3, 0.98, 0.8, m.wood, { at: [0, 0.49, 0], color: OAK, upright: true, tile: 1.2 });
    b.box(3.2, 0.05, 1, m.satin, { at: [0, 1.005, 0], color: '#f1eee8' }, 0.015);
    b.box(0.46, 0.36, 0.4, m.metal, { at: [-1, 1.21, 0], color: '#6b6e72' }, 0.03);
    b.box(0.3, 0.05, 0.12, m.satin, { at: [-1, 1.3, 0.22], color: BLACK });
    for (let i = 0; i < 4; i++) b.rod(0.036, 0.029, 0.08, m.satin, { at: [-0.45 + i * 0.1, 1.07, -0.2], color: '#eae4d9' });
    for (const x of [-0.95, 0, 0.95]) {
      b.rod(0.19, 0.18, 0.055, m.fabric, { at: [x, 0.72, 0.85], color: '#b98b5e', tile: 0.3 }, 24);
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        b.rod(0.011, 0.011, 0.72, m.satin, { at: [x + Math.cos(a) * 0.16, 0.36, 0.85 + Math.sin(a) * 0.16], rot: [-Math.sin(a) * 0.1, 0, Math.cos(a) * 0.1], color: BLACK }, 8);
      }
    }
  });
  feet.push({ x: 3.2, z: 8.4, w: 3, d: 0.9 }, { x: 3.2, z: 9.25, w: 2.4, d: 0.5, k: 0.5 });

  // ---------- Lounge ----------
  b.within(-2.9, 10.5, 0, () => {
    const cloth = '#8f9a94';
    b.box(2.7, 0.26, 0.95, m.fabric, { at: [0, 0.27, 0], color: cloth, tile: 0.4 }, 0.06);
    b.box(2.7, 0.5, 0.24, m.fabric, { at: [0, 0.58, 0.36], rot: [0.08, 0, 0], color: cloth, tile: 0.4 }, 0.09);
    for (const s of [-1, 1]) {
      b.box(0.22, 0.42, 0.95, m.fabric, { at: [s * 1.3, 0.42, 0], color: cloth, tile: 0.4 }, 0.08);
      b.box(1.16, 0.17, 0.74, m.fabric, { at: [s * 0.59, 0.46, -0.07], color: '#9ba69f', tile: 0.4 }, 0.06);
      b.box(0.44, 0.42, 0.15, m.fabric, { at: [s * 0.92, 0.72, 0.14], rot: [0.3, s * -0.2, 0], color: s < 0 ? '#b5794f' : '#e0d8c9', tile: 0.4 }, 0.07);
      for (const z of [-0.36, 0.36]) b.rod(0.018, 0.013, 0.15, m.wood, { at: [s * 1.2, 0.075, z], color: WALNUT });
    }
  });
  feet.push({ x: -2.9, z: 10.5, w: 2.8, d: 1 });
  b.rod(0.5, 0.5, 0.035, m.wood, { at: [-2.9, 0.38, 9.1], color: WALNUT, tile: 1 }, 40);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 6.283;
    b.rod(0.014, 0.014, 0.38, m.satin, { at: [-2.9 + Math.cos(a) * 0.34, 0.19, 9.1 + Math.sin(a) * 0.34], color: BLACK }, 8);
  }
  b.box(0.24, 0.02, 0.31, m.paint, { at: [-2.8, 0.408, 9.1], rot: [0, 0.4, 0], color: '#385062' });
  b.box(0.21, 0.018, 0.27, m.paint, { at: [-2.79, 0.427, 9.1], rot: [0, 0.2, 0], color: '#d8ccb6' });
  feet.push({ x: -2.9, z: 9.1, w: 1, d: 1, k: 0.6 });

  const plants: [number, number, number, number][] = [
    [-16.2, -5.9, 1.15, 11], [-9.4, -11.2, 1.05, 12], [9.6, -11.2, 1.1, 13], [15.9, -5.8, 1, 14], [-5.4, 3.9, 1.1, 15],
    [5.4, 3.9, 1.05, 16], [-5.3, -3.6, 1, 17], [5.3, -3.6, 1.1, 18], [-16.2, 4.3, 1.2, 19], [15.9, 4.2, 1.05, 20], [-5, 11, 1.2, 21], [5.9, 11, 1.1, 22],
  ];
  plants.forEach(([x, z, s, seed], i) => {
    plant(b, m, x, z, s, seed, i % 3 === 1 ? '#3b3d40' : i % 3 === 2 ? '#b98a63' : undefined);
    feet.push({ x, z, w: 0.75, d: 0.75, k: 0.8 });
  });
  b.flush(scene);

  // ---------- Ceiling ----------
  const ceiling = new THREE.Group();
  const lid = new THREE.PlaneGeometry(W, D);
  lid.rotateX(Math.PI / 2);
  b.add(lid, m.paint, { at: [0, H, 0], color: '#f3f1ec', tile: 5 });
  for (let x = -4.2; x <= 4.21; x += 0.42) {
    b.box(0.045, 0.26, 6.6, m.wood, { at: [x, H - 0.22, 0], color: OAK, tile: 2 });
  }
  const bar = (x: number, z: number, len: number, rot = 0) => b.within(x, z, rot, () => {
    b.box(len, 0.055, 0.1, m.satin, { at: [0, H - 0.72, 0], color: BLACK });
    b.box(len - 0.04, 0.012, 0.07, m.lamp, { at: [0, H - 0.752, 0] });
    for (const s of [-1, 1]) b.rod(0.004, 0.004, 0.7, m.satin, { at: [s * len * 0.42, H - 0.35, 0], color: BLACK }, 5);
  });
  for (const x of [-13.6, -9.2, 9.4, 13.8]) bar(x, 0.2, 5.2, Math.PI / 2);
  for (const z of [-8.6, 7.4]) {
    bar(-11.8, z, 5.2);
    bar(12, z, 5.2);
  }
  bar(0, -6.9, 8.4);
  bar(0, 0, 3.4);
  for (const x of [2.25, 3.2, 4.15]) {
    b.add(new THREE.SphereGeometry(0.15, 24, 12, 0, 7, 0, Math.PI / 2), m.satin, { at: [x, H - 2, 8.4], color: '#b08a55' });
    b.rod(0.06, 0.06, 0.02, m.lamp, { at: [x, H - 1.99, 8.4] });
    b.rod(0.004, 0.004, 1.86, m.satin, { at: [x, H - 0.93, 8.4], color: BLACK }, 5);
  }
  for (const z of [-4.6, 4.7]) {
    b.rod(0.16, 0.16, W, m.metal, { at: [0, H - 0.35, z], rot: [0, 0, Math.PI / 2], color: '#c9ccce' }, 24);
  }
  b.flush(ceiling, false);
  scene.add(ceiling);
  // Keeps sunlight out even while the visible ceiling is lifted away.
  const blocker = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.6, 0.1, D + 0.6),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  );
  blocker.position.y = H + 0.1;
  blocker.castShadow = true;
  scene.add(blocker);

  // ---------- Signs ----------
  const signs: [string, string, number, number][] = [
    ['Boardroom', 'Live collaboration', -2.7, 3.02],


  ];
  for (const [title, sub, x, z] of signs) {
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.28),
      new THREE.MeshBasicMaterial({ map: signTexture(title, sub), transparent: true, depthWrite: false }),
    );
    sign.position.set(x + 0.1, 1.72, z);
    sign.renderOrder = 4;
    scene.add(sign);
  }

  // ---------- City ----------
  const [cityCanvas] = canvas(2048, 1024);
  const cityTexture = new THREE.CanvasTexture(cityCanvas);
  cityTexture.colorSpace = THREE.SRGBColorSpace;
  const cityMaterial = new THREE.MeshBasicMaterial({ map: cityTexture, side: THREE.BackSide, fog: false });
  const city = new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 62, 40, 1, true, 0.12, Math.PI - 0.24), cityMaterial);
  city.position.y = 4;
  scene.add(city);

  // ---------- Soft shadows where furniture meets the floor ----------
  const [shadeCanvas, shade] = canvas(1024, 724);
  const shadeTexture = new THREE.CanvasTexture(shadeCanvas);
  const shadePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshBasicMaterial({ map: shadeTexture, transparent: true, depthWrite: false }),
  );
  shadePlane.rotation.x = -Math.PI / 2;
  shadePlane.position.y = 0.014;
  shadePlane.renderOrder = 1;
  scene.add(shadePlane);
  const paintShade = () => {
    const k = 1024 / W;
    shade.clearRect(0, 0, 1024, 724);
    for (const [blur, alpha] of [[16, 0.34], [5, 0.36]]) {
      shade.filter = `blur(${blur}px)`;
      for (const f of feet) {
        shade.save();
        shade.translate((f.x + W / 2) * k, (f.z + D / 2) * k);
        shade.rotate(-(f.rot ?? 0));
        shade.fillStyle = `rgba(20,14,10,${alpha * (f.k ?? 1)})`;
        shade.fillRect((-f.w / 2) * k, (-f.d / 2) * k, f.w * k, f.d * k);
        shade.restore();
      }
    }
    shade.filter = 'none';
    shadeTexture.needsUpdate = true;
  };

  const addDesk = (x: number, z: number, rot: number, index: number) => {
    const rand = seeded(index * 31 + 9);
    b.within(x, z, rot, () => {
      b.box(1.8, 0.032, 0.82, m.wood, { at: [0, 0.742, 0], color: OAK, tile: 1.6 }, 0.012);
      for (const s of [-1, 1]) {
        b.box(0.07, 0.7, 0.07, m.satin, { at: [s * 0.74, 0.375, 0], color: '#e8e6e1' });
        b.box(0.07, 0.03, 0.72, m.satin, { at: [s * 0.74, 0.016, 0], color: '#e8e6e1' }, 0.012);
      }
      b.box(1.42, 0.05, 0.06, m.satin, { at: [0, 0.69, 0], color: '#e8e6e1' });
      b.box(1.7, 0.4, 0.028, m.fabric, { at: [0, 0.93, -0.4], color: index % 2 ? '#7c8a84' : '#a39b8e', tile: 0.3 }, 0.012);

      // Curved ultrawide display
      b.add(curvedPanel(0.86, 0.37, 0.022, 0.05), m.satin, { at: [0, 1.11, -0.23], color: '#1a1b1e' });
      const screen = new THREE.PlaneGeometry(0.84, 0.35, 12, 1);
      const sp = screen.attributes.position;
      const uv = screen.attributes.uv;
      const cell = index % 4;
      for (let i = 0; i < sp.count; i++) {
        const t = sp.getX(i) / 0.43;
        sp.setZ(i, 0.05 * t * t);
        uv.setXY(i, ((cell % 2) + uv.getX(i)) / 2, 1 - ((cell >> 1) + 1 - uv.getY(i)) / 2);
      }
      b.add(screen, screens, { at: [0, 1.11, -0.2175], keepUv: true });
      b.box(0.05, 0.36, 0.03, m.metal, { at: [0, 0.94, -0.265], color: '#a9acb1' });
      b.box(0.26, 0.012, 0.2, m.metal, { at: [0, 0.764, -0.25], color: '#a9acb1' });

      // Laptop, keyboard, mouse and the things people leave out
      b.box(0.44, 0.016, 0.13, m.satin, { at: [0, 0.767, 0.2], color: '#d9dadb' }, 0.006);
      for (let row = 0; row < 4; row++) {
        b.box(0.42, 0.007, 0.021, m.satin, { at: [0, 0.777, 0.157 + row * 0.028], color: '#f6f6f6' });
      }
      b.box(0.06, 0.026, 0.1, m.satin, { at: [0.32, 0.77, 0.2], color: '#f2f2f2' }, 0.012);
      const s = rand() > 0.5 ? 1 : -1;
      b.rod(0.038, 0.033, 0.09, m.satin, { at: [s * 0.6, 0.803, 0.18], color: ['#e8e2d6', '#4a5d57', '#b9754c'][index % 3] });
      b.box(0.15, 0.016, 0.21, m.paint, { at: [-s * 0.62, 0.766, 0.16], rot: [0, s * 0.18, 0], color: ['#2f3e4c', '#a46a4a', '#59654f'][index % 3] });
      if (rand() > 0.45) {
        b.rod(0.055, 0.045, 0.09, m.satin, { at: [-s * 0.72, 0.803, -0.2], color: '#d8d3c8' });
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4;
          b.box(0.014, 0.13, 0.004, m.leaf, { at: [-s * 0.72 + Math.cos(a) * 0.025, 0.9, -0.2 + Math.sin(a) * 0.025], rot: [Math.sin(a) * 0.4, a, -Math.cos(a) * 0.4], color: '#5f8a4c' });
        }
      }
      b.within(0, CHAIR_OFFSET, 0, () => chair(b, m, index % 3 === 2 ? '#6d7a80' : '#3f4247'));
    });
    feet.push({ x, z, w: 1.7, d: 0.8, rot, k: 0.8 });
    feet.push({ x: x + Math.sin(rot) * CHAIR_OFFSET, z: z + Math.cos(rot) * CHAIR_OFFSET, w: 0.55, d: 0.55, rot, k: 0.8 });
  };

  return {
    ceiling,
    wallCanvas,
    wallTexture,
    screens,
    addDesk,
    commit: () => {
      b.flush(scene);
      paintShade();
    },
    setNight: (night) => {
      paintCity(cityCanvas, night);
      cityTexture.needsUpdate = true;
      if (night) cityMaterial.color.setRGB(0.5, 0.62, 0.5);
      else cityMaterial.color.setScalar(1.9);
      screens.color.setScalar(night ? 1 : 1.25);
      (m.lamp.color as THREE.Color).setRGB(5, night ? 4.1 : 4.6, night ? 3 : 4.1);
    },
  };
}



