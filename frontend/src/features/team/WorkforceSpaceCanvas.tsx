import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { AIEmployee, SecurityFinding } from '../../types/netra';

interface WorkforceSpaceCanvasProps {
  employees: AIEmployee[];
  findings?: SecurityFinding[];
  onSelectEmployee: (employeeId: string) => void;
}

const TELEMETRY_ANCHORS = [
  'SECRETS',
  'AST.NODE',
  'GIT.7C04E12',
  'CLOUD.IAM',
  'ZERO_TRUST',
  'COMPLIANCE',
  'RISK.MODEL',
  'EXPOSURE',
  'REMEDIATE',
  'THREAT.FEED',
  'DLP.MASK',
  'ENTROPY',
  'K8S.POD',
  'TLS.AUDIT',
  'SOC2.CC6',
  'CVE.CORR',
];

type NodeRiskTier = 'critical' | 'moderate' | 'healthy' | 'enterprise';

function getEmployeeRiskTier(emp: AIEmployee, findings: SecurityFinding[]): NodeRiskTier {
  const assigned = findings.filter(
    (f) => f.assignedEmployeeId === emp.id && f.status !== 'resolved' && f.status !== 'dismissed' && f.verificationStatus !== 'false_positive',
  );
  if (assigned.some((f) => f.severity === 'critical')) return 'critical';
  if (assigned.some((f) => f.severity === 'high' || f.severity === 'medium') || emp.status === 'awaiting_approval') {
    return 'moderate';
  }
  return emp.group === 'enterprise' ? 'enterprise' : 'healthy';
}

const TIER_COLORS: Record<NodeRiskTier, string> = {
  critical: '#D64F4F',
  moderate: '#D4A13E',
  healthy: '#2E8A5B',
  enterprise: '#7E8B98',
};

function createLabelSprite(
  indexStr: string,
  name: string,
  accentColor: string,
  isIdle: boolean,
  scale = 1,
): { sprite: THREE.Sprite; texture: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 340;
  canvas.height = 68;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = accentColor;
    ctx.fillRect(10, 26, 3, 16);

    ctx.font = '500 17px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = isIdle ? 'rgba(142, 146, 140, 0.56)' : 'rgba(178, 182, 176, 0.85)';
    ctx.textBaseline = 'middle';
    ctx.fillText(indexStr, 23, 34);

    ctx.font = '600 21px "Manrope", system-ui, sans-serif';
    ctx.fillStyle = isIdle ? 'rgba(234, 234, 229, 0.56)' : '#EAEAE5';
    ctx.fillText(name, 60, 34);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    opacity: isIdle ? 0.62 : 0.94,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.62 * scale, 0.32 * scale, 1);
  return { sprite, texture };
}

function createTelemetrySprite(text: string): { sprite: THREE.Sprite; texture: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 38;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = '500 15px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = 'rgba(142, 146, 140, 0.42)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.44, 0.21, 1);
  return { sprite, texture };
}

function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.24, 'rgba(255,255,255,0.52)');
    grad.addColorStop(0.6, 'rgba(255,255,255,0.10)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function buildArcRing(radius: number, segments: number, startAngle: number, arcLength: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = startAngle + (i / segments) * arcLength;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

function buildDegreeTicks(radius: number, count: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const len = i % 6 === 0 ? 0.14 : 0.055;
    pts.push(
      new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius),
      new THREE.Vector3(Math.cos(a) * (radius + len), 0, Math.sin(a) * (radius + len)),
    );
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

export const WorkforceSpaceCanvas: React.FC<WorkforceSpaceCanvasProps> = ({
  employees,
  findings = [],
  onSelectEmployee,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const employeesRef = useRef(employees);
  const findingsRef = useRef(findings);
  const onSelectRef = useRef(onSelectEmployee);
  const resetViewRef = useRef<() => void>(() => {});
  const [hovered, setHovered] = useState<{ emp: AIEmployee; tier: NodeRiskTier } | null>(null);
  const [showTelemetry, setShowTelemetry] = useState(true);
  const [paused, setPaused] = useState(false);
  const showTelemetryRef = useRef(true);
  const pausedRef = useRef(false);
  const telemetryGroupRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    employeesRef.current = employees;
  }, [employees]);

  useEffect(() => {
    findingsRef.current = findings;
  }, [findings]);

  useEffect(() => {
    onSelectRef.current = onSelectEmployee;
  }, [onSelectEmployee]);

  useEffect(() => {
    showTelemetryRef.current = showTelemetry;
    if (telemetryGroupRef.current) telemetryGroupRef.current.visible = showTelemetry;
  }, [showTelemetry]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 360);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererStr);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor('#0A0B0A', 1);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#0A0B0A', 0.036);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 90);
    const homePos = new THREE.Vector3(0, 2.9, 10.6);
    camera.position.copy(homePos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.05;
    controls.enablePan = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 17;
    controls.target.set(0, 0, 0);
    controls.update();

    let resetGoal: THREE.Vector3 | null = null;
    resetViewRef.current = () => {
      resetGoal = homePos.clone();
    };

    const glowTex = createSoftGlowTexture();
    const disposables: { dispose: () => void }[] = [glowTex];

    const colSteel = new THREE.Color('#6F7671');
    const colEmerald = new THREE.Color('#2E8A5B');
    const colAmber = new THREE.Color('#D4A13E');
    const colCrimson = new THREE.Color('#D64F4F');
    const colDim = new THREE.Color('#3C403C');

    const spaceRoot = new THREE.Group();
    scene.add(spaceRoot);

    // 1. Matte precision Fibonacci surface sphere (industrial dark slate + rare risk ticks)
    const globeCount = isSoftwareGl ? 420 : 940;
    const globePos = new Float32Array(globeCount * 3);
    const globeCol = new Float32Array(globeCount * 3);
    const phiGolden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < globeCount; i++) {
      const y = 1 - (i / (globeCount - 1)) * 2;
      const rSlice = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = phiGolden * i;
      const r = 1.88;
      globePos[i * 3] = Math.cos(theta) * rSlice * r;
      globePos[i * 3 + 1] = y * r;
      globePos[i * 3 + 2] = Math.sin(theta) * rSlice * r;

      const c = i % 53 === 0 ? colCrimson : i % 29 === 0 ? colAmber : i % 11 === 0 ? colEmerald : colSteel;
      const dim = c === colSteel ? 0.65 : 0.9;
      globeCol[i * 3] = c.r * dim;
      globeCol[i * 3 + 1] = c.g * dim;
      globeCol[i * 3 + 2] = c.b * dim;
    }
    const globeGeo = new THREE.BufferGeometry();
    globeGeo.setAttribute('position', new THREE.BufferAttribute(globePos, 3));
    globeGeo.setAttribute('color', new THREE.BufferAttribute(globeCol, 3));
    const globeMat = new THREE.PointsMaterial({
      size: 0.06,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    spaceRoot.add(new THREE.Points(globeGeo, globeMat));
    disposables.push(globeGeo, globeMat);

    // 2. Equatorial dust ring (muted steel, subtle emerald & amber telemetry pips)
    const beltCount = isSoftwareGl ? 220 : 520;
    const beltPos = new Float32Array(beltCount * 3);
    const beltCol = new Float32Array(beltCount * 3);
    for (let i = 0; i < beltCount; i++) {
      const a = ((i * 137.5) % 360) * (Math.PI / 180);
      const r = 2.65 + ((i * 29) % 100) / 100 * 2.5;
      const y = (((i * 53) % 100) / 100 - 0.5) * 0.2;
      beltPos[i * 3] = Math.cos(a) * r;
      beltPos[i * 3 + 1] = y;
      beltPos[i * 3 + 2] = Math.sin(a) * r;

      const c = i % 31 === 0 ? colAmber : i % 17 === 0 ? colEmerald : colDim;
      beltCol[i * 3] = c.r;
      beltCol[i * 3 + 1] = c.g;
      beltCol[i * 3 + 2] = c.b;
    }
    const beltGeo = new THREE.BufferGeometry();
    beltGeo.setAttribute('position', new THREE.BufferAttribute(beltPos, 3));
    beltGeo.setAttribute('color', new THREE.BufferAttribute(beltCol, 3));
    const beltMat = new THREE.PointsMaterial({
      size: 0.048,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const dustBelt = new THREE.Points(beltGeo, beltMat);
    dustBelt.rotation.x = 0.14;
    dustBelt.rotation.z = -0.1;
    spaceRoot.add(dustBelt);
    disposables.push(beltGeo, beltMat);

    // 3. Quiet dark depth backdrop field (very understated, zero neon rainbow)
    const starCount = isSoftwareGl ? 240 : 620;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const u = ((i * 73 + 7) % 1000) / 1000;
      const v = ((i * 197 + 19) % 1000) / 1000;
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const r = 6.2 + ((i * 41) % 100) / 100 * 10.5;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) * 0.72;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const lum = 0.2 + ((i * 17) % 100) / 100 * 0.3;
      starCol[i * 3] = colSteel.r * lum;
      starCol[i * 3 + 1] = colSteel.g * lum;
      starCol[i * 3 + 2] = colSteel.b * lum;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.058,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);
    disposables.push(starGeo, starMat);

    // 4. Precision instrument orbital rings & degree ticks
    const ringSpecs = [
      { radius: 3.18, rx: 0.14, rz: -0.1, color: '#2F3631', opacity: 0.75 },
      { radius: 4.48, rx: -0.22, rz: 0.15, color: '#333633', opacity: 0.62 },
      { radius: 2.35, rx: Math.PI / 2 - 0.15, rz: 0.38, color: '#292C29', opacity: 0.42 },
      { radius: 5.15, rx: 0.08, rz: -0.05, color: '#232623', opacity: 0.5 },
    ];
    ringSpecs.forEach((spec) => {
      const geo = buildArcRing(spec.radius, 144, 0, Math.PI * 2);
      const mat = new THREE.LineBasicMaterial({ color: spec.color, transparent: true, opacity: spec.opacity });
      const line = new THREE.LineLoop(geo, mat);
      line.rotation.x = spec.rx;
      line.rotation.z = spec.rz;
      spaceRoot.add(line);
      disposables.push(geo, mat);
    });

    const tickGeo = buildDegreeTicks(4.48, 72);
    const tickMat = new THREE.LineBasicMaterial({ color: '#474B46', transparent: true, opacity: 0.48 });
    const ticks = new THREE.LineSegments(tickGeo, tickMat);
    ticks.rotation.x = -0.22;
    ticks.rotation.z = 0.15;
    spaceRoot.add(ticks);
    disposables.push(tickGeo, tickMat);

    // Grounded emerald sweep arc + subtle amber warning sector
    const sweepEmeraldGeo = buildArcRing(3.18, 72, 0.4, Math.PI * 0.48);
    const sweepEmeraldMat = new THREE.LineBasicMaterial({ color: '#2E8A5B', transparent: true, opacity: 0.85 });
    const sweepEmerald = new THREE.Line(sweepEmeraldGeo, sweepEmeraldMat);
    sweepEmerald.rotation.x = 0.14;
    sweepEmerald.rotation.z = -0.1;
    spaceRoot.add(sweepEmerald);

    const sweepAlertGeo = buildArcRing(4.48, 48, Math.PI * 1.18, Math.PI * 0.24);
    const sweepAlertMat = new THREE.LineBasicMaterial({ color: '#D4A13E', transparent: true, opacity: 0.72 });
    const sweepAlert = new THREE.Line(sweepAlertGeo, sweepAlertMat);
    sweepAlert.rotation.x = -0.22;
    sweepAlert.rotation.z = 0.15;
    spaceRoot.add(sweepAlert);
    disposables.push(sweepEmeraldGeo, sweepEmeraldMat, sweepAlertGeo, sweepAlertMat);

    // 5. Center Hub — Architectural geometric aperture (12 SUTRADHAR)
    const outerPrismGeo = new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.52, 0));
    const outerPrismMat = new THREE.LineBasicMaterial({ color: '#3B9E6B', transparent: true, opacity: 0.92 });
    const outerPrism = new THREE.LineSegments(outerPrismGeo, outerPrismMat);
    spaceRoot.add(outerPrism);

    const innerPrismGeo = new THREE.OctahedronGeometry(0.24, 0);
    const innerPrismMat = new THREE.MeshBasicMaterial({ color: '#26734D' });
    const innerPrism = new THREE.Mesh(innerPrismGeo, innerPrismMat);
    spaceRoot.add(innerPrism);

    const coreGlowMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: '#2E8A5B',
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreGlow = new THREE.Sprite(coreGlowMat);
    coreGlow.scale.set(1.9, 1.9, 1);
    spaceRoot.add(coreGlow);
    disposables.push(outerPrismGeo, outerPrismMat, innerPrismGeo, innerPrismMat, coreGlowMat);

    // 6. 18 AI Employee Nodes colored by REAL assigned risk severity
    const nodeHitTargets: THREE.Object3D[] = [];
    const nodePositions = new Map<string, THREE.Vector3>();
    const nodeTiers = new Map<string, NodeRiskTier>();
    const pulseRoutes: {
      curve: THREE.QuadraticBezierCurve3;
      speed: number;
      offset: number;
      trails: THREE.Mesh[];
    }[] = [];

    const coreEmps = employeesRef.current.filter((e) => e.group === 'core');
    const entEmps = employeesRef.current.filter((e) => e.group !== 'core');

    const nodeGeo = new THREE.SphereGeometry(0.088, 16, 16);
    const hitGeo = new THREE.SphereGeometry(0.45, 8, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const haloRingGeo = new THREE.RingGeometry(0.145, 0.175, 28);
    const trailGeo = new THREE.SphereGeometry(0.03, 8, 8);
    disposables.push(nodeGeo, hitGeo, hitMat, haloRingGeo, trailGeo);

    const placeNode = (emp: AIEmployee, pos: THREE.Vector3, isHub: boolean) => {
      nodePositions.set(emp.id, pos.clone());
      const tier = getEmployeeRiskTier(emp, findingsRef.current);
      nodeTiers.set(emp.id, tier);
      const indexStr = emp.id.replace('EMP-', '').padStart(2, '0');
      const isIdle = emp.status === 'idle';
      const accentHex = isHub ? '#3B9E6B' : TIER_COLORS[tier];

      if (!isHub) {
        const dotMat = new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: isIdle ? 0.5 : 0.98,
        });
        const dot = new THREE.Mesh(nodeGeo, dotMat);
        dot.position.copy(pos);
        spaceRoot.add(dot);
        disposables.push(dotMat);

        // Restrained glow only on critical/moderate alert nodes
        if (tier === 'critical' || tier === 'moderate') {
          const glowMat = new THREE.SpriteMaterial({
            map: glowTex,
            color: accentHex,
            transparent: true,
            opacity: tier === 'critical' ? 0.36 : 0.24,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const glow = new THREE.Sprite(glowMat);
          glow.position.copy(pos);
          glow.scale.set(0.56, 0.56, 1);
          spaceRoot.add(glow);
          disposables.push(glowMat);

          const ringMat = new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.65,
            side: THREE.DoubleSide,
          });
          const ring = new THREE.Mesh(haloRingGeo, ringMat);
          ring.position.copy(pos);
          ring.onBeforeRender = (_r, _s, cam) => ring.quaternion.copy(cam.quaternion);
          spaceRoot.add(ring);
          disposables.push(ringMat);
        }
      }

      const { sprite, texture } = createLabelSprite(indexStr, emp.name, accentHex, isIdle, isHub ? 1.1 : 0.94);
      sprite.position.set(pos.x + (isHub ? 0 : 0.12), pos.y + (isHub ? 0.74 : 0.28), pos.z);
      spaceRoot.add(sprite);
      disposables.push(texture, sprite.material);

      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.copy(pos);
      hit.userData.employeeId = emp.id;
      spaceRoot.add(hit);
      nodeHitTargets.push(hit);
    };

    const hubEmp = coreEmps.find((e) => e.id === 'EMP-12');
    const orbitingCore = coreEmps.filter((e) => e.id !== 'EMP-12');
    if (hubEmp) placeNode(hubEmp, new THREE.Vector3(0, 0, 0), true);

    orbitingCore.forEach((emp, i) => {
      const angle = (i / orbitingCore.length) * Math.PI * 2;
      const r = 3.18;
      const y = Math.sin(angle * 2) * 0.72 + (i % 2 === 0 ? 0.34 : -0.34);
      placeNode(emp, new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r), false);
    });

    entEmps.forEach((emp, i) => {
      const angle = (i / Math.max(1, entEmps.length)) * Math.PI * 2 + 0.42;
      const r = 4.48;
      const y = Math.sin(angle + 0.8) * 1.12;
      placeNode(emp, new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r), false);
    });

    // 7. Curved Geodesic Connections & Risk-Colored Packet Trails
    const edgeDefault = new THREE.LineBasicMaterial({ color: '#333834', transparent: true, opacity: 0.42 });
    const edgeCritical = new THREE.LineBasicMaterial({ color: '#D64F4F', transparent: true, opacity: 0.38 });
    const edgeModerate = new THREE.LineBasicMaterial({ color: '#D4A13E', transparent: true, opacity: 0.34 });
    const edgeHealthy = new THREE.LineBasicMaterial({ color: '#2E8A5B', transparent: true, opacity: 0.32 });
    disposables.push(edgeDefault, edgeCritical, edgeModerate, edgeHealthy);

    const addPacketLink = (
      fromId: string,
      toId: string,
      lineMat: THREE.LineBasicMaterial,
      packetColor: string,
      withTrail: boolean,
      seedIdx: number,
    ) => {
      const a = nodePositions.get(fromId);
      const b = nodePositions.get(toId);
      if (!a || !b) return;
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y += a.distanceTo(b) * 0.14;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(28));
      spaceRoot.add(new THREE.Line(geo, lineMat));
      disposables.push(geo);

      if (withTrail && !isSoftwareGl) {
        const trails: THREE.Mesh[] = [];
        for (let t = 0; t < 3; t++) {
          const pMat = new THREE.MeshBasicMaterial({
            color: packetColor,
            transparent: true,
            opacity: t === 0 ? 0.92 : t === 1 ? 0.48 : 0.2,
          });
          const m = new THREE.Mesh(trailGeo, pMat);
          m.scale.setScalar(t === 0 ? 1 : t === 1 ? 0.78 : 0.56);
          spaceRoot.add(m);
          trails.push(m);
          disposables.push(pMat);
        }
        pulseRoutes.push({
          curve,
          speed: 0.15 + (seedIdx % 4) * 0.03,
          offset: (seedIdx * 0.29) % 1,
          trails,
        });
      }
    };

    orbitingCore.forEach((emp, i) => {
      const tier = nodeTiers.get(emp.id) ?? 'healthy';
      if (hubEmp) {
        const lMat = tier === 'critical' ? edgeCritical : tier === 'moderate' ? edgeModerate : edgeHealthy;
        addPacketLink(emp.id, hubEmp.id, lMat, TIER_COLORS[tier], tier === 'critical' || tier === 'moderate' || i % 3 === 0, i);
      }
      const next = orbitingCore[(i + 1) % orbitingCore.length];
      if (next) addPacketLink(emp.id, next.id, edgeDefault, '#2E8A5B', false, i + 12);
    });

    entEmps.forEach((emp, i) => {
      const tier = nodeTiers.get(emp.id) ?? 'enterprise';
      if (hubEmp) {
        const lMat = tier === 'critical' ? edgeCritical : tier === 'moderate' ? edgeModerate : edgeDefault;
        addPacketLink(emp.id, hubEmp.id, lMat, TIER_COLORS[tier], tier !== 'enterprise' || i % 3 === 0, i + 30);
      }
    });

    // 8. Faint cybersecurity domain anchors
    const telemetryGroup = new THREE.Group();
    telemetryGroup.visible = showTelemetryRef.current;
    telemetryGroupRef.current = telemetryGroup;
    TELEMETRY_ANCHORS.forEach((label, i) => {
      const y = 1 - (i / (TELEMETRY_ANCHORS.length - 1)) * 2;
      const rSlice = Math.sqrt(Math.max(0.12, 1 - y * y));
      const angle = i * 2.3999;
      const r = 5.6;
      const { sprite, texture } = createTelemetrySprite(label);
      sprite.position.set(Math.cos(angle) * rSlice * r, y * 2.7, Math.sin(angle) * rSlice * r);
      telemetryGroup.add(sprite);
      disposables.push(texture, sprite.material);
    });
    spaceRoot.add(telemetryGroup);

    // 9. Raycasting interaction
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragging = false;
    let hoveringNode = false;
    let pointerDown = { x: 0, y: 0 };

    const onStart = () => {
      dragging = true;
      resetGoal = null;
    };
    const onEnd = () => {
      dragging = false;
    };
    controls.addEventListener('start', onStart);
    controls.addEventListener('end', onEnd);

    const setPointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onDown = (ev: PointerEvent) => {
      pointerDown = { x: ev.clientX, y: ev.clientY };
    };

    const onMove = (ev: PointerEvent) => {
      setPointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(nodeHitTargets, false);
      if (hits.length > 0) {
        const empId = hits[0].object.userData.employeeId as string;
        const found = employeesRef.current.find((e) => e.id === empId);
        if (found) {
          setHovered({ emp: found, tier: nodeTiers.get(found.id) ?? 'healthy' });
          hoveringNode = true;
          renderer.domElement.style.cursor = 'pointer';
          return;
        }
      }
      setHovered(null);
      hoveringNode = false;
      renderer.domElement.style.cursor = 'grab';
    };

    const onUp = (ev: PointerEvent) => {
      const dx = ev.clientX - pointerDown.x;
      const dy = ev.clientY - pointerDown.y;
      if (dx * dx + dy * dy > 36) return;
      setPointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(nodeHitTargets, false);
      if (hits.length > 0) {
        const empId = hits[0].object.userData.employeeId as string;
        if (empId) onSelectRef.current(empId);
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 1);
        const h = Math.max(entry.contentRect.height, 1);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    let rafId = 0;
    let alive = true;
    let prev = performance.now();
    let elapsed = 0;
    const pt = new THREE.Vector3();

    const tick = (now: number) => {
      if (!alive) return;
      const dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;

      if (!pausedRef.current) {
        elapsed += dt;
        if (!dragging && !hoveringNode) {
          spaceRoot.rotation.y += dt * 0.07;
        }
        starField.rotation.y -= dt * 0.01;
        dustBelt.rotation.y += dt * 0.032;
        outerPrism.rotation.y -= dt * 0.4;
        outerPrism.rotation.x += dt * 0.18;
        innerPrism.rotation.y += dt * 0.65;
        sweepEmerald.rotation.y += dt * 0.24;
        sweepAlert.rotation.y -= dt * 0.18;

        const breath = 1 + Math.sin(elapsed * 1.35) * 0.1;
        coreGlow.scale.set(1.9 * breath, 1.9 * breath, 1);

        for (const pr of pulseRoutes) {
          pr.trails.forEach((m, ti) => {
            const t = (elapsed * pr.speed + pr.offset - ti * 0.032 + 1) % 1;
            pr.curve.getPoint(t, pt);
            m.position.copy(pt);
          });
        }
      }

      if (resetGoal) {
        camera.position.lerp(resetGoal, 0.09);
        if (camera.position.distanceTo(resetGoal) < 0.04) {
          camera.position.copy(resetGoal);
          resetGoal = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        setTimeout(() => {
          if (alive) rafId = requestAnimationFrame(tick);
        }, 45);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('end', onEnd);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [employees, findings]);

  return (
    <div className="relative w-full h-[460px] lg:h-[520px] rounded-lg overflow-hidden border border-[#252825] bg-[#0A0B0A]">
      <div ref={mountRef} className="w-full h-full" />

      {/* Grounded top-left operational heading */}
      <div className="pointer-events-none absolute top-4 left-5 z-10">
        <p className="font-display text-xs font-semibold tracking-[0.14em] uppercase text-[#EAEAE5]">
          Workforce &amp; Risk Topology
        </p>
        <p className="font-mono text-2xs tracking-[0.08em] uppercase text-[#A3A8A1] mt-0.5">
          {employees.length} Agents · Color-coded by live assigned severity
        </p>
      </div>

      {/* Top-right restrained controls */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setShowTelemetry((v) => !v)}
          className={`px-2.5 py-1 rounded border text-2xs font-mono tracking-wider uppercase transition-colors cursor-pointer ${
            showTelemetry
              ? 'border-[#3B9E6B]/55 bg-[#121412] text-[#EAEAE5]'
              : 'border-[#252825] bg-[#0D0E0D] text-[#A3A8A1] hover:text-[#EAEAE5]'
          }`}
        >
          Labels
        </button>
        <button
          type="button"
          onClick={() => setPaused((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#252825] bg-[#121412] text-2xs font-mono tracking-wider uppercase text-[#C4C7C2] hover:text-[#EAEAE5] transition-colors cursor-pointer"
        >
          {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
          <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
        </button>
        <button
          type="button"
          onClick={() => resetViewRef.current()}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#252825] bg-[#121412] text-2xs font-mono tracking-wider uppercase text-[#C4C7C2] hover:text-[#EAEAE5] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span className="hidden sm:inline">Reset</span>
        </button>
      </div>

      {/* Bottom-left hover inspector */}
      <div className="pointer-events-none absolute bottom-4 left-5 z-10 max-w-xs">
        {hovered ? (
          <div className="bg-[#121412]/95 border border-[#252825] rounded-md px-3.5 py-2.5 text-[#EAEAE5]">
            <p className="text-2xs font-mono tracking-wider" style={{ color: TIER_COLORS[hovered.tier] }}>
              {hovered.emp.id.replace('EMP-', '').padStart(2, '0')} · {hovered.emp.name}
            </p>
            <p className="text-xs font-medium text-[#EAEAE5] mt-0.5">{hovered.emp.designation}</p>
            <p className="text-2xs text-[#A3A8A1] mt-0.5 line-clamp-1">
              {hovered.tier === 'critical'
                ? 'Critical alert assigned'
                : hovered.tier === 'moderate'
                  ? 'Moderate risk / approval pending'
                  : hovered.emp.status.replace('_', ' ')} · {hovered.emp.currentTask}
            </p>
          </div>
        ) : (
          <p className="font-mono text-2xs tracking-[0.06em] uppercase text-[#A3A8A1]">
            Drag to orbit · Scroll to zoom · Click any node to inspect
          </p>
        )}
      </div>

      {/* Bottom-right Semantic Risk Legend */}
      <div className="pointer-events-none absolute bottom-4 right-5 hidden md:flex items-center gap-4 text-2xs font-mono tracking-wider uppercase text-[#A3A8A1]">
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#2E8A5B]" />
          <span>Healthy</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#D4A13E]" />
          <span>Moderate Risk</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#D64F4F]" />
          <span>Critical Alert</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#7E8B98]" />
          <span>Enterprise</span>
        </span>
      </div>
    </div>
  );
};
