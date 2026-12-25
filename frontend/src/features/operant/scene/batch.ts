import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { seeded } from './materials';

const _c = new THREE.Color();

export interface Place {
  at?: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
  color?: THREE.ColorRepresentation;
  /** Metres covered by one texture repeat. */
  tile?: number;
  /** Runs wood grain along the vertical axis instead of the horizontal one. */
  upright?: boolean;
  keepUv?: boolean;
}

const compose = (p: Place) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(...(p.at ?? [0, 0, 0])),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0]))),
    new THREE.Vector3(...(p.scale ?? [1, 1, 1])),
  );

/**
 * Collects static furniture and merges it into one mesh per material. The office has thousands
 * of parts, and drawing them separately is too slow on integrated graphics.
 */
export class Batch {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private frame = new THREE.Matrix4();
  private rand = seeded(5);

  /** Places everything added inside `fn` relative to a position and heading. */
  within(x: number, z: number, rotY: number, fn: () => void, scale = 1): void {
    const saved = this.frame.clone();
    this.frame.multiply(compose({ at: [x, 0, z], rot: [0, rotY, 0], scale: [scale, scale, scale] }));
    fn();
    this.frame = saved;
  }

  add(geo: THREE.BufferGeometry, mat: THREE.Material, p: Place = {}): void {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    }
    g.clearGroups();
    const pos = g.attributes.position;
    if (!p.keepUv) {
      // Box projection in metres keeps texture density equal on every object.
      const uv = new Float32Array(pos.count * 2);
      const nor = g.attributes.normal;
      const s = 1 / (p.tile ?? 1);
      const ou = this.rand();
      const ov = this.rand();
      for (let i = 0; i < pos.count; i++) {
        const tri = i - (i % 3);
        const nx = Math.abs(nor.getX(tri));
        const ny = Math.abs(nor.getY(tri));
        const nz = Math.abs(nor.getZ(tri));
        let u: number;
        let v: number;
        if (ny >= nx && ny >= nz) [u, v] = [pos.getX(i), pos.getZ(i)];
        else if (nz >= nx) [u, v] = [pos.getX(i), pos.getY(i)];
        else [u, v] = [pos.getZ(i), pos.getY(i)];
        if (p.upright) [u, v] = [v, u];
        uv[i * 2] = u * s + ou;
        uv[i * 2 + 1] = v * s + ov;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    _c.set(p.color ?? '#ffffff');
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < col.length; i += 3) {
      col[i] = _c.r;
      col[i + 1] = _c.g;
      col[i + 2] = _c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.applyMatrix4(compose(p).premultiply(this.frame));
    const list = this.parts.get(mat);
    if (list) list.push(g);
    else this.parts.set(mat, [g]);
  }

  box(w: number, h: number, d: number, mat: THREE.Material, p: Place = {}, radius = 0): void {
    this.add(radius ? new RoundedBoxGeometry(w, h, d, 2, radius) : new THREE.BoxGeometry(w, h, d), mat, p);
  }

  rod(r1: number, r2: number, h: number, mat: THREE.Material, p: Place = {}, seg = 14): void {
    this.add(new THREE.CylinderGeometry(r1, r2, h, seg), mat, p);
  }

  flush(parent: THREE.Object3D, shadows = true): void {
    for (const [mat, geos] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(geos)!, mat);
      geos.forEach((g) => g.dispose());
      const solid = !mat.transparent && !(mat instanceof THREE.MeshBasicMaterial);
      mesh.castShadow = shadows && solid;
      mesh.receiveShadow = solid;
      if (mat.transparent) mesh.renderOrder = 3;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
    }
    this.parts.clear();
  }
}

