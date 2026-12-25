import {cabins} from './cabins'
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { AIEmployee } from '../../../types/netra';
import { drawCommandWall } from '../textures';
import { createMaterials } from './materials';
import type { CallSignal } from '../../voice/useAgentCall';
import { buildPerson, posePerson, prepareToTalk, type Conversation, type Person } from './people';
import { buildRoom, MEETING_SEATS, ROOM } from './room';
import { besidePlace, deskPlace, route, seatPlace, spot, SPOTS, type Place } from './routes';

/** People come in from their desks once per visit; later they are already where they belong. */
let entered = false;

type View = { pos: [number, number, number]; target: [number, number, number] };

export const VIEWS: { id: string; label: string; view: View }[] = [
  { id: 'overview', label: 'Overview', view: { pos: [-10.5, 7.6, -4.8], target: [4, 0.85, -2.4] } },
  { id: 'war-room', label: 'War Room', view: { pos: [-3.5, 2.05, 6.6], target: [0.5, 0.9, -0.6] } },
  { id: 'operations', label: 'Operations', view: { pos: [3.9, 2.15, -3.5], target: [-0.6, 1.35, -10] } },
  ...cabins.map(({side,z},i)=>({id:'cabin'+i,get label(){return cabins[i].name},view:{pos:[side*8.12,2.28,z+.15],target:[side*12.55,1.26,z]} as View})),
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
  /** Co-Operant reached the person it was sent to. */
  onArrive?: (trip: number) => void;
  /** Whether the camera is going along with Co-Operant. */
  onFollowGuide?: (on: boolean) => void;
}

export interface Office {
  goTo: (id: string) => void;
  focus: (employeeId: string) => void;
  setEmployees: (list: AIEmployee[]) => void;
  setSelected: (id: string | null) => void;
  /** Lights up the people on the current task, the active one brightest. */
  setWorking: (list: { id: string; active: boolean; note?: string }[]) => void;
  /** Keeps the view clear of a panel covering this many pixels at the right and top. */
  setInset: (right: number, top: number) => void;
  /** Looks down on these people, close enough to fill the uncovered part of the view. */
  frame: (ids: string[]) => void;
  /** Shows Co-Operant and sends it to stand with someone. */
  setGuide: (shown: boolean, id?: string, trip?: number) => void;
  /** The camera visits each person with Co-Operant, until the viewer picks another view. */
  followGuide: () => void;
  /** Who is speaking in that visit: 'coop', 'agent' or nobody. */
  setTalking: (from: string | null) => void;
  setNight: (night: boolean) => void;
  setWalking: (on: boolean) => void;
  /** Brings one person to the front and animates them from the live call. */
  setCall: (signal: CallSignal | null) => void;
  setStats: (stats: Parameters<typeof drawCommandWall>[1]) => void;
  dispose: () => void;
}

const UP = new THREE.Vector3(0, 1, 0);
const GUIDE = 'CO-OPERANT';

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
  /** Where each person belongs now, where they last stood, and any short break they are on. */
  const homes = new Map<string, Place>();
  const at = new Map<string, Place>();
  const desks = new Map<string, Place>();
  const seated = new Map<string, number>();
  const breaks = new Map<string, { spot: Place; until: number }>();
  const leaveAt = new Map<string, number>();
  const guide = { shown: false, with: '', trip: 0, waiting: false, atDesk: false, follow: false, from: null as string | null };
  let nextBreak = 6;
  let follow: string | null = null;
  const targets: THREE.Object3D[] = [];
  let selected: string | null = null;
  let night = startNight;
  let time = 0;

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
  interface Marker { group: THREE.Group; ring: THREE.Mesh; halo: THREE.Mesh; tag: THREE.Sprite; active: boolean; label: string }
  const markers = new Map<string, Marker>();
  const flat = new THREE.RingGeometry(0.5, 0.58, 56).rotateX(-Math.PI / 2);
  const glow = (color: string, opacity: number) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false });
  const nameTag = (name: string, lead = false): THREE.Sprite => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 96;
    const g = c.getContext('2d')!;
    g.font = '600 46px "DM Sans", system-ui, sans-serif';
    const w = Math.min(632, g.measureText(name).width + 92);
    g.fillStyle = lead ? '#c21a72' : '#0c6b4c';
    g.beginPath();
    g.roundRect((640 - w) / 2, 10, w, 76, 38);
    g.fill();
    g.fillStyle = lead ? '#ffd0e8' : '#8ff0c8';
    g.beginPath();
    g.arc((640 - w) / 2 + 36, 48, 9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.textBaseline = 'middle';
    g.fillText(name, (640 - w) / 2 + 58, 51, w - 76);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    tag.renderOrder = 5;
    return tag;
  };
  const setWorking = (list: { id: string; active: boolean; note?: string }[]) => {
    const wanted = new Map(list.map((w) => [w.id, w]));
    for (const [id, m] of markers) m.group.visible = wanted.has(id);
    for (const [id, { active: isActive, note }] of wanted) {
      const emp = roster.get(id);
      if (!emp) continue;
      const label = note ? `${emp.name}: ${note}` : emp.name;
      let m = markers.get(id);
      if (!m) {
        m = {
          group: new THREE.Group(), ring: new THREE.Mesh(flat, glow(id === GUIDE ? '#f03096' : '#2fe0a0', 1)), halo: new THREE.Mesh(flat, glow(id === GUIDE ? '#f03096' : '#2fe0a0', 0.5)),
          tag: nameTag(label, id === GUIDE), active: isActive, label,
        };
        m.ring.position.y = 0.035;
        m.halo.position.y = 0.032;
        m.ring.renderOrder = m.halo.renderOrder = 2;
        m.group.add(m.ring, m.halo, m.tag);
        scene.add(m.group);
        markers.set(id, m);
      }
      if (m.label !== label) {
        const old = m.tag.material;
        const fresh = nameTag(label, id === GUIDE);
        m.tag.material = fresh.material;
        old.map?.dispose();
        old.dispose();
        m.label = label;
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
      m.tag.scale.set(size * 640 / 384, size / 4, 1);
      m.tag.position.y = 1.62 + p.stand * 0.43 + (m.active ? Math.sin(time * 3.2) * 0.035 : 0);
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
    for (const [id, p] of people) p.group.visible = id !== GUIDE || guide.shown;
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
    let built = false;
    for (const emp of list) if (emp.status !== 'collaborating') seated.delete(emp.id);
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
      if (isNew) desks.set(emp.id, deskPlace(emp));
      const desk = desks.get(emp.id)!;
      if (emp.status === 'collaborating' && !seated.has(emp.id)) {
        // Keep everyone else in their chair when someone new sits down.
        const free = MEETING_SEATS.findIndex((_, n) => ![...seated.values()].includes(n));
        if (free >= 0) seated.set(emp.id, free);
      }
      const seat = seated.get(emp.id);
      const before = homes.get(emp.id);
      if (seat === undefined) homes.set(emp.id, desk);
      else if (before?.seat !== seat) homes.set(emp.id, seatPlace(seat));
      const home = homes.get(emp.id)!;
      if (isNew) {
        const from = entered ? home : desk;
        at.set(emp.id, from);
        person.group.position.copy(from.pos);
        person.group.rotation.y = from.rot;
      }
      if (home !== before) leaveAt.set(emp.id, time + 0.4 + (i % 6) * 0.45);
      if (home.meeting) breaks.delete(emp.id);
    });
    entered = true;
    if (built) {
      room.commit();
      renderer.shadowMap.needsUpdate = true;
    }
  };

  const setGuide = (shown: boolean, id?: string, trip = 0) => {
    let p = people.get(GUIDE);
    if (shown && !p) {
      const base = employees[0];
      const emp = { ...base, id: GUIDE, name: 'Co-Operant', status: 'online', appearance: { ...base.appearance, gender: 'male', hairStyle: 'parted', hairColor: '#17131a', jacketColor: '#15131b', shirtColor: '#f03096', trouserColor: '#15131b', hasGlasses: false, heightScale: 1.03 } } as AIEmployee;
      roster.set(GUIDE, emp);
      p = buildPerson(emp, 7, bodyMaterial);
      const start = spot(-1.2, -9, 0);
      homes.set(GUIDE, start);
      at.set(GUIDE, start);
      p.group.position.copy(start.pos);
      p.stand = 1;
      people.set(GUIDE, p);
      scene.add(p.group);
    }
    if (p) p.group.visible = shown;
    const moved = guide.with !== (shown ? id ?? '' : '');
    guide.shown = shown;
    guide.with = shown ? id ?? '' : '';
    const home = id && homes.get(id);
    if (shown && home && trip !== guide.trip) {
      const now = homes.get(GUIDE)!;
      const beside = besidePlace(home);
      // Already there: stay put.
      if (!now.pos.equals(beside.pos)) homes.set(GUIDE, beside);
      breaks.delete(id);
      guide.trip = trip;
      guide.waiting = true;
      guide.atDesk = !home.meeting;
    }
    if (guide.follow && moved) watchGuide();
    renderer.shadowMap.needsUpdate = true;
    wake();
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
  let suite = -1;
  const setFollow = (value: boolean) => {
    if (guide.follow === value) return;
    guide.follow = value;
    on.onFollowGuide?.(value);
  };
  /** Looks at the pair from just inside the cabin, or at the whole office between rounds. */
  const watchGuide = () => {
    const home = homes.get(guide.with);
    follow = null;
    strolling = false;
    suite = -1;
    if (!home || home.meeting) {
      const { pos, target } = place(VIEWS[home ? 1 : 0].view);
      fly(pos, target);
      return;
    }
    const target = homes.get(GUIDE)!.pos.clone().add(home.pos).multiplyScalar(0.5).setY(1.05);
    const side = Math.sign(home.pos.x);
    const door = home.out[home.out.length - 1].z;
    fly(new THREE.Vector3(side * 8.3, 2.2, door + (home.pos.z >= door ? -1.7 : 1.7)), target);
  };
  const goTo = (id: string) => {
    setFollow(false);
    follow = null;
    suite = id.startsWith('cabin') ? Number(id.slice(5)) : -1;
    const found = VIEWS.find((v) => v.id === id) ?? VIEWS[0];
    const { pos, target } = place(found.view);
    strolling = false;
    fly(pos, target);
    on.onView(found.id);
  };
  const focus = (id: string, close = false) => { suite=-1; setFollow(false);
    const p = people.get(id);
    if (!p) return;
    const home = at.get(id)!;
    follow = close ? null : id;
    const look = (p.path.length ? p.group.position : home.pos).clone().setY(close ? 1.02 : 1.12);
    // Three-quarter view past the edge of the monitor.
    const side = (close ? new THREE.Vector3(0.86, 0.3, -1.02) : new THREE.Vector3(1.35, 0.36, -1.3)).applyAxisAngle(UP, p.path.length ? p.heading : home.rot);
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
    follow = null;
    fly(target.clone().add(new THREE.Vector3(-0.35, 0.72, 0.68).normalize().multiplyScalar(distance)), target);
    on.onView(null);
  };
  const labels=employees.map((employee,index)=>{
    const el=document.createElement('button')
    el.className='namePin'; el.textContent=employee.name
    el.title=employee.designation+' · Chat or assign a task'
    el.hidden=true
    el.onclick=()=>{on.onSelect(employee.id);focus(employee.id)}
    container.appendChild(el)
    return {el,index,id:employee.id}
  })
  const point=new THREE.Vector3()
  const positionLabels=()=>{
    for(const {el,index,id} of labels){
      const p=people.get(id)
      if(!p||suite!==index%6||flight){el.hidden=true;continue}
      point.copy(p.group.position);point.y+=1.57;point.project(camera)
      el.hidden=point.z>1||point.z<0||Math.abs(point.x)>1.08||Math.abs(point.y)>.93
      if(!el.hidden)el.style.left=Math.min(86,Math.max(14,(point.x+1)*50))+'%',el.style.top=(1-point.y)*50+'%'
    }
  }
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
    follow = null;
    setFollow(false);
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
    camera.fov = camera.aspect < 1.35 ? 68 : 46;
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
      if (slow > 14 && ratio > 0.95) {
        ratio = Math.max(0.95, ratio - 0.2);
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

    // Now and then someone without a draft gets a coffee or reads the plan on the wall.
    if (!still.matches && time > nextBreak) {
      nextBreak = time + 5 + Math.random() * 6;
      const free = [...people.keys()].filter((id) => id !== GUIDE && id !== guide.with && !breaks.has(id) && homes.get(id) === desks.get(id) && at.get(id) === desks.get(id)
        && !markers.get(id)?.group.visible && !people.get(id)!.path.length && id !== follow && id !== selected);
      const spots = SPOTS.filter((s) => ![...breaks.values()].some((b) => b.spot === s));
      if (breaks.size < 3 && free.length) {
        breaks.set(free[Math.floor(Math.random() * free.length)], { spot: spots[Math.floor(Math.random() * spots.length)], until: Infinity });
      }
    }
    for (const [id, p] of people) {
      const emp = roster.get(id)!;
      const pause = breaks.get(id);
      const goal = pause?.spot ?? homes.get(id)!;
      const g = p.group;
      if (!p.path.length) {
        // Nobody leaves their desk while Co-Operant is on the way or talking to them.
        const visited = id === guide.with && guide.atDesk && at.get(id) === desks.get(id);
        if (!visited && at.get(id) !== goal && (pause || time >= (leaveAt.get(id) ?? 0) || still.matches)) {
          if (still.matches) g.position.copy(goal.pos);
          else p.path = route(at.get(id)!, goal);
          at.set(id, goal);
        } else if (pause && at.get(id) === pause.spot) {
          if (pause.until === Infinity) pause.until = time + 6 + Math.random() * 7;
          else if (time > pause.until) breaks.delete(id);
        }
      }
      const home = at.get(id)!;
      const next = p.path[0];
      const fromX = g.position.x;
      const fromZ = g.position.z;
      if (next) {
        const dist = g.position.distanceTo(next);
        const step = (id === GUIDE ? 3.4 : 2) * dt;
        if (dist <= step) {
          g.position.copy(next);
          p.path.shift();
          if (!p.path.length && follow === id) focus(id);
        } else {
          g.position.addScaledVector(forward.copy(next).sub(g.position).normalize(), step);
          p.heading = Math.atan2(-forward.x, -forward.z);
        }
      } else p.heading = home.rot;
      if (follow === id && next) {
        // The camera walks with the person it is looking at.
        const dx = g.position.x - fromX;
        const dz = g.position.z - fromZ;
        for (const v of flight ? [camera.position, controls.target, flight.pos, flight.target] : [camera.position, controls.target]) {
          v.x += dx;
          v.z += dz;
        }
      }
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
      if (id === GUIDE && guide.waiting && !p.path.length && at.get(id) === homes.get(id)) {
        guide.waiting = false;
        on.onArrive?.(guide.trip);
      }
      if (guide.from && !next && (id === GUIDE || id === guide.with)) {
        // The two of them look at each other while they talk.
        const other = people.get(id === GUIDE ? guide.with : GUIDE);
        if (other) {
          eye.copy(other.group.position).sub(g.position).applyAxisAngle(UP, -g.rotation.y);
          talk = { yaw: THREE.MathUtils.clamp(Math.atan2(-eye.x, -eye.z), -1.25, 1.25), pitch: 0, agent: 0.5, mic: 0.5, speaking: (guide.from === 'coop') === (id === GUIDE) };
        }
      }
      posePerson(p, time, p.path.length > 0, busy, home.meeting, dt, talk, home.standing);
    }
    if (walking) renderer.shadowMap.needsUpdate = true;

    const chosen = selected ? people.get(selected) : null;
    ring.visible = Boolean(chosen);
    if (chosen) ring.position.set(chosen.group.position.x, 0.03, chosen.group.position.z);
    poseMarkers();
    renderer.render(scene, camera); positionLabels();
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
    setGuide,
    followGuide: () => {
      setFollow(true);
      watchGuide();
      wake();
    },
    setTalking: (from) => {
      guide.from = from;
      wake();
    },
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
      setFollow(false);
      strolling = value; suite=-1; follow = null;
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
      labels.forEach(t=>t.el.remove()); watcher.disconnect();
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





