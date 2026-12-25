import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { AIEmployee } from '../../../types/netra';
import { drawCommandWall } from '../textures';
import { createMaterials } from './materials';
import type { CallSignal } from '../../voice/useAgentCall';
import { buildPerson, posePerson, prepareToTalk, type Conversation, type Person } from './people';
import { buildRoom, CHAIR_OFFSET, MEETING_DOOR, MEETING_SEATS, ROOM } from './room';

type View = { pos: [number, number, number]; target: [number, number, number] };

export const VIEWS: { id: string; label: string; view: View }[] = [
  { id: 'overview', label: 'Overview', view: { pos: [-6.2, 2.75, 10], target: [2.4, 0.95, -4.5] } },
  { id: 'war-room', label: 'War room', view: { pos: [-3.5, 2.05, 6.6], target: [0.5, 0.9, -0.6] } },
  { id: 'operations', label: 'Operations', view: { pos: [3.9, 2.15, -3.5], target: [-0.6, 1.35, -10] } },
  { id: 'windows', label: 'Risk team', view: { pos: [6.2, 1.95, 4.2], target: [14, 1.0, -1.4] } },
  { id: 'lounge', label: 'Lounge', view: { pos: [6.9, 1.9, 5.6], target: [-2.4, 0.9, 10.2] } },
  { id: 'plan', label: 'From above', view: { pos: [-9, 17, 17], target: [0, 0, -0.5] } },
];

export interface Hover {
  id: string;
  x: number;
  y: number;
}

export interface OfficeCallbacks {
  onSelect: (id: string) => void;
  onHover: (hover: Hover | null) => void;
  onView: (id: string | null) => void;
  onInteract: () => void;
  onLost: (lost: boolean) => void;
}

export interface Office {
  goTo: (id: string) => void;
  focus: (employeeId: string) => void;
  setEmployees: (list: AIEmployee[]) => void;
  setSelected: (id: string | null) => void;
  /** Lights up the people on the current task, the active one brightest. */
  setWorking: (list: { id: string; active: boolean }[]) => void;
  /** Keeps the view clear of a panel covering this many pixels at the right and top. */
  setInset: (right: number, top: number) => void;
  /** Looks down on these people, close enough to fill the uncovered part of the view. */
  frame: (ids: string[]) => void;
  setNight: (night: boolean) => void;
  setWalking: (on: boolean) => void;
  /** Brings one person to the front and animates them from the live call. */
  setCall: (signal: CallSignal | null) => void;
  setStats: (stats: Parameters<typeof drawCommandWall>[1]) => void;
  dispose: () => void;
}

const UP = new THREE.Vector3(0, 1, 0);

/** Owns the 3D scene. React only passes data in and receives events. */
export function createOffice(container: HTMLElement, employees: AIEmployee[], startNight: boolean, on: OfficeCallbacks): Office {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Shadows are only redrawn when someone moves.
  renderer.shadowMap.autoUpdate = false;
  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.touchAction = 'pan-y';
  canvas.tabIndex = -1;
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 160);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI / 2 + 0.06;
  controls.minDistance = 1.4;
  controls.maxDistance = 40;
  controls.rotateSpeed = 0.6;
  // The wheel scrolls the page unless the pointer has already engaged with the office.
  controls.enableZoom = false;

  const hemi = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 15, bottom: -15, near: 1, far: 70 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 2.2;
  const fill = new THREE.DirectionalLight();
  fill.position.set(-3, 10, 5);
  scene.add(hemi, sun, sun.target, fill);

  const materials = createMaterials(renderer.capabilities.getMaxAnisotropy());
  const room = buildRoom(scene, materials, renderer.capabilities.getMaxAnisotropy());

  const bodyMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, envMapIntensity: 0.9 });
  const people = new Map<string, Person>();
  const roster = new Map<string, AIEmployee>();
  const homes = new Map<string, { pos: THREE.Vector3; rot: number; meeting: boolean }>();
  const targets: THREE.Object3D[] = [];
  let selected: string | null = null;
  let night = startNight;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.5, 48),
    new THREE.MeshBasicMaterial({ color: '#37d39a', transparent: true, opacity: 0.95, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  ring.renderOrder = 2;
  ring.visible = false;
  scene.add(ring);

  // ---------- People on the current task ----------
  interface Marker { group: THREE.Group; ring: THREE.Mesh; halo: THREE.Mesh; tag: THREE.Sprite; active: boolean }
  const markers = new Map<string, Marker>();
  const flat = new THREE.RingGeometry(0.5, 0.58, 56).rotateX(-Math.PI / 2);
  const glow = (color: string, opacity: number) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false });
  const nameTag = (name: string): THREE.Sprite => {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 96;
    const g = c.getContext('2d')!;
    g.font = '600 46px "DM Sans", system-ui, sans-serif';
    const w = Math.min(376, g.measureText(name).width + 92);
    g.fillStyle = '#0c6b4c';
    g.beginPath();
    g.roundRect((384 - w) / 2, 10, w, 76, 38);
    g.fill();
    g.fillStyle = '#8ff0c8';
    g.beginPath();
    g.arc((384 - w) / 2 + 36, 48, 9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.textBaseline = 'middle';
    g.fillText(name, (384 - w) / 2 + 58, 51);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    tag.renderOrder = 5;
    return tag;
  };
  const setWorking = (list: { id: string; active: boolean }[]) => {
    const wanted = new Map(list.map((w) => [w.id, w.active]));
    for (const [id, m] of markers) m.group.visible = wanted.has(id);
    for (const [id, isActive] of wanted) {
      const emp = roster.get(id);
      if (!emp) continue;
      let m = markers.get(id);
      if (!m) {
        m = {
          group: new THREE.Group(), ring: new THREE.Mesh(flat, glow('#2fe0a0', 1)), halo: new THREE.Mesh(flat, glow('#2fe0a0', 0.5)),
          tag: nameTag(emp.name), active: isActive,
        };
        m.ring.position.y = 0.035;
        m.halo.position.y = 0.032;
        m.ring.renderOrder = m.halo.renderOrder = 2;
        m.group.add(m.ring, m.halo, m.tag);
        scene.add(m.group);
        markers.set(id, m);
      }
      m.active = isActive;
    }
  };
  const poseMarkers = () => {
    for (const [id, m] of markers) {
      const p = people.get(id);
      if (!m.group.visible || !p) continue;
      m.group.position.set(p.group.position.x, 0, p.group.position.z);
      const wave = (time * 0.9) % 1;
      m.halo.visible = m.active;
      m.halo.scale.setScalar(1 + wave * 0.9);
      (m.halo.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - wave);
      (m.ring.material as THREE.MeshBasicMaterial).opacity = m.active ? 1 : 0.55;
      // Tags keep a readable size at any distance.
      const size = THREE.MathUtils.clamp(camera.position.distanceTo(p.group.position) * 0.16, 0.55, 4.2) * (m.active ? 1.15 : 0.85);
      m.tag.scale.set(size, size / 4, 1);
      m.tag.position.y = (p.path.length ? 2.05 : 1.62) + (m.active ? Math.sin(time * 3.2) * 0.035 : 0);
      (m.tag.material as THREE.SpriteMaterial).opacity = m.active ? 1 : 0.8;
    }
  };

  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = pmrem.fromScene(new RoomEnvironment(), 0.04);
  let captured: THREE.WebGLRenderTarget | null = null;

  /** Photographs the lit room once and uses it for reflections and bounced light. */
  const captureRoom = () => {
    const cube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
    const eye = new THREE.CubeCamera(0.2, 120, cube);
    eye.position.set(6, 2.1, 3.6);
    scene.environment = studio.texture;
    scene.environmentIntensity = night ? 0.12 : 0.3;
    room.ceiling.visible = true;
    for (const p of people.values()) p.group.visible = false;
    eye.update(renderer, scene);
    for (const p of people.values()) p.group.visible = true;
    captured?.dispose();
    captured = pmrem.fromCubemap(cube.texture);
    cube.dispose();
    scene.environment = captured.texture;
    scene.environmentIntensity = night ? 1.25 : 1.1;
  };

  const applyLight = () => {
    room.setNight(night);
    (scene.background as THREE.Color).set(night ? '#101318' : '#cfd6db');
    hemi.color.set(night ? '#fff0e0' : '#f3f6fa');
    hemi.groundColor.set(night ? '#8a8078' : '#eeeae6');
    hemi.intensity = night ? 0.9 : 1.7;
    sun.color.set(night ? '#8fa6da' : '#ffeeda');
    sun.intensity = night ? 0.35 : 7.5;
    sun.position.set(30, 14.5, 9);
    fill.color.set(night ? '#fff0dc' : '#ffffff');
    fill.intensity = night ? 1.15 : 0.9;
    renderer.toneMappingExposure = night ? 1.05 : 1.05;
    renderer.shadowMap.needsUpdate = true;
    captureRoom();
  };

  // ---------- People ----------
  const setEmployees = (list: AIEmployee[]) => {
    let seats = 0;
    let built = false;
    list.forEach((emp, i) => {
      roster.set(emp.id, emp);
      const [dx, , dz] = emp.deskPosition;
      let person = people.get(emp.id);
      const isNew = !person;
      if (!person) {
        room.addDesk(dx, dz, emp.deskRotation, i);
        person = buildPerson(emp, i, bodyMaterial);
        people.set(emp.id, person);
        scene.add(person.group);
        targets.push(person.hit);
        built = true;
      }
      const meeting = emp.status === 'collaborating' && seats < MEETING_SEATS.length;
      const seat = meeting ? MEETING_SEATS[seats++] : null;
      const home = seat
        ? { pos: new THREE.Vector3(seat.x, 0, seat.z), rot: seat.rot, meeting }
        : {
            pos: new THREE.Vector3(dx, 0, dz).addScaledVector(
              new THREE.Vector3(Math.sin(emp.deskRotation), 0, Math.cos(emp.deskRotation)), CHAIR_OFFSET),
            rot: emp.deskRotation,
            meeting,
          };
      const before = homes.get(emp.id);
      homes.set(emp.id, home);
      if (isNew) {
        person.group.position.copy(home.pos);
        person.group.rotation.y = home.rot;
      } else if (before && before.pos.distanceTo(home.pos) > 0.1) {
        // People enter and leave the war room through its door, not through the glass.
        const through = before.meeting === home.meeting ? [] : home.meeting ? MEETING_DOOR : [...MEETING_DOOR].reverse();
        person.path = [...through.map((v) => v.clone()), home.pos.clone()];
      }
    });
    if (built) {
      room.commit();
      renderer.shadowMap.needsUpdate = true;
    }
  };

  // ---------- Camera ----------
  let flight: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
  let strolling = false;
  let call: CallSignal | null = null;
  const fly = (pos: THREE.Vector3, target: THREE.Vector3) => {
    flight = { pos, target };
  };
  const place = (v: View) => {
    // Narrow screens need a step back to keep the same width in frame.
    const back = camera.aspect < 1 ? 1.12 : 1;
    const target = new THREE.Vector3(...v.target);
    return { target, pos: new THREE.Vector3(...v.pos).sub(target).multiplyScalar(back).add(target) };
  };
  const goTo = (id: string) => {
    const found = VIEWS.find((v) => v.id === id) ?? VIEWS[0];
    const { pos, target } = place(found.view);
    strolling = false;
    fly(pos, target);
    on.onView(found.id);
  };
  const focus = (id: string, close = false) => {
    const p = people.get(id);
    if (!p) return;
    const home = homes.get(id)!;
    const look = home.pos.clone().setY(close ? 1.02 : 1.12);
    // Three-quarter view past the edge of the monitor.
    const side = (close ? new THREE.Vector3(0.86, 0.3, -1.02) : new THREE.Vector3(1.35, 0.36, -1.3)).applyAxisAngle(UP, home.rot);
    const pos = look.clone().add(side);
    pos.x = THREE.MathUtils.clamp(pos.x, -ROOM.w / 2 + 0.5, ROOM.w / 2 - 0.8);
    pos.z = THREE.MathUtils.clamp(pos.z, -ROOM.d / 2 + 0.5, ROOM.d / 2 - 0.4);
    strolling = false;
    fly(pos, look);
    on.onView(null);
  };
  const inset = { right: 0, top: 0, x: 0, y: 0 };
  const frameGroup = (ids: string[]) => {
    const box = new THREE.Box3();
    for (const id of ids) {
      const p = people.get(id);
      if (p) box.expandByPoint(homes.get(id)!.pos).expandByPoint(p.group.position);
    }
    if (box.isEmpty()) return;
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const target = box.getCenter(new THREE.Vector3()).setY(0.9);
    const radius = box.getSize(new THREE.Vector3()).length() / 2 + 1.6;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const free = Math.min((w - inset.right) / h, (h - inset.top) / h);
    const distance = THREE.MathUtils.clamp(radius / (half * Math.max(0.3, free)), 8, 38);
    strolling = false;
    fly(target.clone().add(new THREE.Vector3(-0.35, 0.72, 0.68).normalize().multiplyScalar(distance)), target);
    on.onView(null);
  };
  const start = place(VIEWS[0].view);
  camera.position.copy(start.pos);
  controls.target.copy(start.target);

  // ---------- Pointer ----------
  const ray = new THREE.Raycaster();
  ray.layers.set(1);
  const pointer = new THREE.Vector2();
  let down = { x: 0, y: 0 };
  let hovered: string | null = null;
  let active = 0;
  const pick = (e: PointerEvent): string | null => {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(pointer, camera);
    return (ray.intersectObjects(targets, false)[0]?.object.userData.employeeId as string) ?? null;
  };
  const wake = () => {
    active = performance.now();
  };
  const onDown = (e: PointerEvent) => {
    down = { x: e.clientX, y: e.clientY };
    controls.enableZoom = true;
    wake();
  };
  const onMove = (e: PointerEvent) => {
    wake();
    if (e.buttons) return;
    const id = pick(e);
    const r = canvas.getBoundingClientRect();
    canvas.style.cursor = id ? 'pointer' : 'grab';
    if (id || hovered) on.onHover(id ? { id, x: e.clientX - r.left, y: e.clientY - r.top } : null);
    hovered = id;
  };
  const onUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    const id = pick(e);
    if (id) {
      on.onSelect(id);
      focus(id);
    }
  };
  const onLeave = () => {
    controls.enableZoom = false;
    hovered = null;
    on.onHover(null);
  };
  controls.addEventListener('start', () => {
    flight = null;
    on.onInteract();
    if (!strolling) on.onView(null);
  });
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('wheel', wake, { passive: true });

  const keys = new Set<string>();
  const typing = (e: KeyboardEvent) => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement | null)?.tagName ?? '');
  const onKey = (e: KeyboardEvent) => {
    if (!strolling || typing(e)) return;
    if (e.code.startsWith('Arrow')) e.preventDefault();
    if (e.type === 'keydown') keys.add(e.code);
    else keys.delete(e.code);
    wake();
  };
  const onBlur = () => keys.clear();
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  window.addEventListener('blur', onBlur);

  const lost = (e: Event) => {
    e.preventDefault();
    on.onLost(true);
  };
  const restored = () => {
    applyLight();
    on.onLost(false);
  };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);

  // ---------- Drawing ----------
  let ratio = Math.min(window.devicePixelRatio, 1.5);
  const resize = () => {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1 ? 58 : 46;
    if (camera.view?.enabled) camera.setViewOffset(w, h, inset.x, -inset.y, w, h);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h);
    wake();
  };
  resize();
  const watcher = new ResizeObserver(resize);
  watcher.observe(container);
  let onScreen = true;
  const sight = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
  });
  sight.observe(container);

  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ease = (from: THREE.Vector3, to: THREE.Vector3, k: number) => from.lerp(to, k);
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const eye = new THREE.Vector3();
  let frame = 0;
  let last = performance.now();
  let drawn = 0;
  let slow = 0;
  let quick = 0;
  let time = 0;

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    if (!onScreen || document.hidden) {
      last = now;
      return;
    }
    const moving = flight !== null || strolling || (call !== null && call.phase !== 'ended') || now - active < 1200
      || [...markers.values()].some((m) => m.group.visible && m.active);
    const walking = [...people.values()].some((p) => p.path.length > 0);
    // Idle breathing looks the same at 24 fps and leaves the machine cool.
    if (!moving && !walking && now - drawn < 40) return;
    const gap = now - drawn;
    drawn = now;
    const dt = Math.min(0.06, (now - last) / 1000);
    last = now;
    if (!still.matches) time += dt;

    // Trade sharpness for smoothness on slower graphics chips, and take it back when there is room.
    if (moving && gap < 400) {
      slow = gap > 30 ? slow + 1 : Math.max(0, slow - 1);
      quick = gap < 18 ? quick + 1 : 0;
      if (slow > 14 && ratio > 0.7) {
        ratio = Math.max(0.7, ratio - 0.2);
        slow = 0;
        resize();
      } else if (quick > 240 && ratio < Math.min(window.devicePixelRatio, 1.5)) {
        ratio = Math.min(ratio + 0.1, window.devicePixelRatio, 1.5);
        quick = 0;
        resize();
      }
    }

    if (flight) {
      const k = still.matches ? 1 : 1 - Math.exp(-3.4 * dt);
      ease(camera.position, flight.pos, k);
      ease(controls.target, flight.target, k);
      if (camera.position.distanceTo(flight.pos) < 0.02) flight = null;
    } else if (strolling) {
      camera.getWorldDirection(forward).setY(0).normalize();
      right.crossVectors(forward, UP);
      const go = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
      const strafe = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
      const step = forward.multiplyScalar(go).addScaledVector(right, strafe).clampLength(0, 1).multiplyScalar(2.6 * dt);
      const x = THREE.MathUtils.clamp(camera.position.x + step.x, -ROOM.w / 2 + 0.6, ROOM.w / 2 - 1);
      const z = THREE.MathUtils.clamp(camera.position.z + step.z, -ROOM.d / 2 + 0.8, ROOM.d / 2 - 0.6);
      step.set(x - camera.position.x, 0, z - camera.position.z);
      camera.position.add(step);
      controls.target.add(step);
    }
    // Slides the picture aside for the progress panel.
    if (inset.x !== inset.right / 2 || inset.y !== inset.top / 2) {
      const k = still.matches ? 1 : 1 - Math.exp(-5 * dt);
      const settle = (from: number, to: number) => (Math.abs(to - from) < 0.5 ? to : from + (to - from) * k);
      inset.x = settle(inset.x, inset.right / 2);
      inset.y = settle(inset.y, inset.top / 2);
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      if (inset.x || inset.y) camera.setViewOffset(w, h, inset.x, -inset.y, w, h);
      else camera.clearViewOffset();
    }
    controls.update();
    room.ceiling.visible = camera.position.y < ROOM.h - 0.05;

    for (const [id, p] of people) {
      const emp = roster.get(id)!;
      const home = homes.get(id)!;
      const next = p.path[0];
      const g = p.group;
      if (next) {
        const dist = g.position.distanceTo(next);
        const step = 1.5 * dt;
        if (dist <= step) {
          g.position.copy(next);
          p.path.shift();
        } else {
          g.position.addScaledVector(forward.copy(next).sub(g.position).normalize(), step);
          p.heading = Math.atan2(-forward.x, -forward.z);
        }
      } else p.heading = home.rot;
      const turn = Math.atan2(Math.sin(p.heading - g.rotation.y), Math.cos(p.heading - g.rotation.y));
      g.rotation.y += turn * (1 - Math.exp(-7 * dt));
      const busy = emp.status === 'working' || emp.status === 'awaiting_approval';
      let talk: Conversation | null = null;
      if (call?.employeeId === id && call.phase !== 'ended' && !next) {
        // Where the camera is from this person's point of view, within what a neck can do.
        eye.copy(camera.position).sub(g.position).applyAxisAngle(UP, -g.rotation.y);
        talk = {
          yaw: THREE.MathUtils.clamp(Math.atan2(-eye.x, -eye.z), -1.25, 1.25),
          pitch: THREE.MathUtils.clamp(Math.atan2(eye.y - 1.2, Math.hypot(eye.x, eye.z)), -0.3, 0.4),
          agent: call.agent,
          mic: call.mic,
          speaking: call.phase === 'speaking',
        };
      }
      posePerson(p, time, p.path.length > 0, busy, home.meeting, dt, talk);
    }
    if (walking) renderer.shadowMap.needsUpdate = true;

    const chosen = selected ? people.get(selected) : null;
    ring.visible = Boolean(chosen);
    if (chosen) ring.position.set(chosen.group.position.x, 0.03, chosen.group.position.z);
    poseMarkers();
    renderer.render(scene, camera);
  };

  setEmployees(employees);
  applyLight();
  frame = requestAnimationFrame(loop);

  return {
    goTo,
    focus,
    setEmployees,
    setSelected: (id) => {
      selected = id;
      wake();
    },
    setInset: (right, top) => {
      inset.right = right;
      inset.top = top;
      wake();
    },
    frame: frameGroup,
    setWorking: (list) => {
      setWorking(list);
      wake();
    },
    setNight: (value) => {
      if (value === night) return;
      night = value;
      applyLight();
    },
    setWalking: (value) => {
      strolling = value;
      keys.clear();
      if (value) {
        flight = null;
        const pos = new THREE.Vector3(-6, 1.65, 6.4);
        fly(pos, pos.clone().add(new THREE.Vector3(1.4, -0.08, -1.1)));
        on.onView(null);
      } else goTo('overview');
    },
    setCall: (signal) => {
      call = signal;
      wake();
      const person = signal && people.get(signal.employeeId);
      if (!person) return;
      prepareToTalk(person);
      focus(person.id, true);
    },
    setStats: (stats) => {
      drawCommandWall(room.wallCanvas, stats);
      room.wallTexture.needsUpdate = true;
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      sight.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', onBlur);
      controls.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        for (const mat of mesh.material ? [mesh.material].flat() : []) {
          for (const value of Object.values(mat)) if (value instanceof THREE.Texture) value.dispose();
          mat.dispose();
        }
      });
      captured?.dispose();
      studio.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
