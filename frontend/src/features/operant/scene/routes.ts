import * as THREE from 'three';
import type { AIEmployee } from '../../../types/netra';
import { CHAIR_OFFSET, MEETING_SEATS } from './room';

/** Somewhere a person can be, and the way out of it to the corridors. */
export interface Place {
  pos: THREE.Vector3;
  rot: number;
  meeting: boolean;
  standing: boolean;
  seat?: number;
  /** Steps from here to the corridor; the last one is on the corridor itself. */
  out: THREE.Vector3[];
  /** Corridors run along the cabins (aisle) or across the ends of the War Room (lane). */
  on: 'aisle' | 'lane';
}

/** Clear of the columns, the plants and the glass around the War Room. */
const AISLE = 6.3;
const LANE = 5.2;
const CABIN_GAP = 7.8;
const DESK_GAP = 2.27;
const v = (x: number, z: number) => new THREE.Vector3(x, 0, z);

export function deskPlace(emp: AIEmployee): Place {
  const [x, , z] = emp.deskPosition;
  const side = Math.sign(x);
  const door = Math.round(z / CABIN_GAP) * CABIN_GAP;
  const row = Math.round((z - door) / DESK_GAP);
  const gap = door + 1.12 * (row || 1);
  const front = Math.abs(x) < 11;
  return {
    pos: v(x + Math.sin(emp.deskRotation) * CHAIR_OFFSET, z + Math.cos(emp.deskRotation) * CHAIR_OFFSET),
    rot: emp.deskRotation,
    meeting: false,
    standing: false,
    // Round the end of the desk, then out through the cabin door.
    out: front ? [v(side * 10.6, gap), v(side * 10.4, door), v(side * AISLE, door)] : [...(row ? [] : [v(side * 13.55, gap)]), v(side * 12.3, gap), v(side * 10.4, door), v(side * AISLE, door)],
    on: 'aisle',
  };
}

export function seatPlace(seat: number): Place {
  const { x, z, rot } = MEETING_SEATS[seat];
  const side = (Math.sign(x) || 1) * 3.7;
  const around = z > 1 ? [v(x, 2.35)] : z < -1 ? [v(x, -2.3), v(side, -2.3), v(side, 2.35)] : [v(side, 0), v(side, 2.35)];
  return { pos: v(x, z), rot, meeting: true, standing: false, seat, out: [...around, v(0, 2.45), v(0, LANE)], on: 'lane' };
}

/** Standing beside someone, at the first step out from their chair. */
export function besidePlace(home: Place): Place {
  const [pos, ...out] = home.out;
  return { pos: pos.clone(), rot: Math.atan2(pos.x - home.pos.x, pos.z - home.pos.z), meeting: false, standing: true, out, on: home.on };
}

export const spot = (x: number, z: number, rot: number): Place => ({
  pos: v(x, z), rot, meeting: false, standing: true, out: [v(x, Math.sign(z) * LANE)], on: 'lane',
});
/** Coffee bar, and in front of the plan on the wall. */
export const SPOTS = [
  spot(2.2, 7.35, Math.PI), spot(3.2, 7.35, Math.PI), spot(4.2, 7.35, Math.PI), spot(-2.4, -9, 0), spot(0, -9, 0), spot(2.4, -9, 0),
];

/** Points to walk through between two places, never through glass or furniture. */
export function route(from: Place, to: Place): THREE.Vector3[] {
  const a = from.out[from.out.length - 1];
  const b = to.out[to.out.length - 1];
  const corners: THREE.Vector3[] = [];
  if (from.on !== to.on) corners.push(from.on === 'aisle' ? v(a.x, b.z) : v(b.x, a.z));
  else if (from.on === 'aisle' && a.x !== b.x) {
    const across = Math.abs(a.z - LANE) + Math.abs(b.z - LANE) <= Math.abs(a.z + LANE) + Math.abs(b.z + LANE) ? LANE : -LANE;
    corners.push(v(a.x, across), v(b.x, across));
  } else if (from.on === 'lane' && a.z !== b.z) {
    const side = a.x + b.x < 0 ? -AISLE : AISLE;
    corners.push(v(side, a.z), v(side, b.z));
  }
  return [...from.out, ...corners, ...[...to.out].reverse(), to.pos].map((p) => p.clone());
}
