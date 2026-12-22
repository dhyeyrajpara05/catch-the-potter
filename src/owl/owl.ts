/**
 * The post owl: a tawny owl built feather by feather, that flies in over the page, hovers, drops the
 * Daily Prophet and flies off past the viewer. Loaded only when there is something to deliver.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LITE } from "../realm/material";

const TAU = Math.PI * 2;
/** Paints one feather: shaft, hair-fine barbs, dark bars and soft split edges. */
function featherTexture(kind: "flight" | "body"): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = 128; c.height = 512; const g = c.getContext("2d")!;
  let s = kind === "flight" ? 7 : 19; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const half = (v: number) => (kind === "flight" ? 54 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + v * 0.93)), 0.42) : 60 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + v * 0.95)), 0.6));
  for (let i = 0; i < 1500; i++) {
    const v = i / 1500, y = v * 505, bar = Math.sin(v * 48 + 0.6) > 0.1 ? 1 : 0, tip = v > 0.86 ? 1 : 0;
    for (const side of [-1, 1]) {
      const w = half(v) * (0.93 + rnd() * 0.09) * (rnd() < 0.012 ? 0.6 : 1), base = kind === "flight" ? (bar ? 104 : 186) : v < 0.3 ? 215 : 172 - tip * 60;
      const l = base + (rnd() - 0.5) * 34; g.strokeStyle = `rgb(${l},${l * 0.93},${l * 0.83})`; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(64, y); g.quadraticCurveTo(64 + side * w * 0.6, y + 7, 64 + side * w, y + 22); g.stroke();
    }
    if (kind === "body" && v > 0.35) { g.strokeStyle = `rgba(52,34,20,${0.5 * rnd()})`; g.beginPath(); g.moveTo(64 - 9 * rnd(), y); g.lineTo(64 + 9 * rnd(), y + 6); g.stroke(); }
  }
  g.strokeStyle = "#e9ddc6"; g.lineWidth = kind === "flight" ? 4 : 2; g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 490); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const col = new THREE.Color();
/** One feather lying along -z from its root, gently cupped. */
function feather(len: number, wid: number, tint: string, curl = 0.12, jitter = 0.08): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(wid, len, 2, 4); g.rotateX(-Math.PI / 2); g.translate(0, 0, -len / 2);
  const p = g.getAttribute("position"), uv = g.getAttribute("uv"), c = new Float32Array(p.count * 3), k = 1 + (Math.random() - 0.5) * 2 * jitter; col.set(tint).multiplyScalar(k);
  for (let i = 0; i < p.count; i++) { const t = -p.getZ(i) / len, x = p.getX(i) / wid; p.setY(i, -t * t * len * curl - x * x * wid * 0.55); uv.setXY(i, x + 0.5, 1 - t); c.set([col.r, col.g, col.b], i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), new THREE.Vector3(1, 1, 1)));
/** Lays feathers over an egg-shaped body, all pointing towards the tail and overlapping like tiles. */
function plumage(n: number, r: [number, number, number], centre: [number, number, number], len: number, wid: number, tint: (n: THREE.Vector3) => string | null): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [], N = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3(), M = new THREE.Matrix4(), back = new THREE.Vector3(0, 0, -1);
  for (let i = 0; i < n; i++) {
    const z = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996, q = Math.sqrt(1 - z * z);
    N.set(Math.cos(a) * q, Math.sin(a) * q, z); const P = new THREE.Vector3(N.x * r[0], N.y * r[1], N.z * r[2]);
    const t = tint(N); if (!t) continue;
    N.set(N.x / r[0], N.y / r[1], N.z / r[2]).normalize(); T.copy(back).addScaledVector(N, -back.dot(N)); if (T.lengthSq() < 0.02) T.set(0, -1, 0).addScaledVector(N, N.y); T.normalize();
    T.addScaledVector(N, 0.16 + Math.random() * 0.1).normalize(); B.crossVectors(N, T.clone().negate()).normalize(); const U = new THREE.Vector3().crossVectors(T.clone().negate(), B);
    M.makeBasis(B, U, T.clone().negate()); M.setPosition(P.x + centre[0], P.y + centre[1], P.z + centre[2]);
    out.push(feather(len * (0.85 + Math.random() * 0.3), wid, t, 0.1, 0.16).applyMatrix4(M));
  }
  return out;
}

class Owl extends THREE.Group {
  private wings: { arm: THREE.Group; hand: THREE.Group }[] = [];
  readonly head = new THREE.Group(); private tail = new THREE.Group(); readonly legs = new THREE.Group(); readonly body = new THREE.Group();
  constructor() {
    super();
    const flight = new THREE.MeshStandardMaterial({ map: featherTexture("flight"), alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.85 });
    const down = new THREE.MeshStandardMaterial({ map: featherTexture("body"), alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.95 });
    const mesh = (gs: THREE.BufferGeometry[], m: THREE.Material) => { const x = new THREE.Mesh(mergeGeometries(gs)!, m); gs.forEach((g) => g.dispose()); x.castShadow = x.receiveShadow = !LITE; return x; };
    const solid = (g: THREE.BufferGeometry, c: string, rough = 0.9) => { const x = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: rough })); x.castShadow = x.receiveShadow = !LITE; return x; };
    this.add(this.body);
    // ---- body
    const egg = solid(new THREE.SphereGeometry(1, 24, 16).scale(0.235, 0.225, 0.47), "#625040"); this.body.add(egg);
    const coat = (n: THREE.Vector3) => (n.y > 0.1 ? (Math.random() < 0.2 ? "#d3c2a9" : "#9a7f61") : n.y > -0.25 ? "#c3aa89" : Math.random() < 0.25 ? "#b19472" : "#f2e8d4");
    this.body.add(mesh(plumage(LITE ? 260 : 560, [0.24, 0.23, 0.47], [0, 0, 0], 0.21, 0.115, coat), down));
    // ---- tail
    const tf: THREE.BufferGeometry[] = []; for (let i = -5; i <= 5; i++) tf.push(put(feather(0.56 - Math.abs(i) * 0.012, 0.125, "#b29777", 0.05), i * 0.016, 0.02 - Math.abs(i) * 0.004, 0, -i * 0.075));
    this.tail.add(mesh(tf, flight)); this.tail.position.set(0, 0.03, -0.36); this.body.add(this.tail);
    // ---- head
    this.head.position.set(0, 0.11, 0.47);
    this.head.add(solid(new THREE.SphereGeometry(0.185, 20, 16), "#7f6953"));
    this.head.add(mesh(plumage(LITE ? 130 : 260, [0.2, 0.195, 0.19], [0, 0, 0], 0.115, 0.07, (n) => (n.z > 0.62 ? null : n.y > 0.35 ? "#8d7358" : "#bba382")), down));
    const disc: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU + ring * 0.13, g = feather(0.078 + ring * 0.014, 0.036, ring === 2 ? "#6d543f" : ring ? "#e2d2b8" : "#fff9ec", -0.25, 0.08); g.rotateX(Math.PI / 2); g.rotateZ(a + Math.PI / 2 + Math.PI);
      const rr = 0.03 + ring * 0.019; g.translate(s * 0.078 + Math.cos(a) * rr, 0.012 + Math.sin(a) * rr, 0.168 - ring * 0.014 - Math.abs(Math.cos(a) * rr * (Math.cos(a) * s > 0 ? 0.5 : 0))); disc.push(g);
    }
    this.head.add(mesh(disc, down));
    const ic = document.createElement("canvas"); ic.width = ic.height = 128; const ig = ic.getContext("2d")!; const gr = ig.createRadialGradient(64, 64, 6, 64, 64, 64); gr.addColorStop(0, "#050302"); gr.addColorStop(0.62, "#070403"); gr.addColorStop(0.7, "#8a4a0a"); gr.addColorStop(0.84, "#c98322"); gr.addColorStop(0.95, "#4a2606"); gr.addColorStop(1, "#120802"); ig.fillStyle = gr; ig.fillRect(0, 0, 128, 128);
    const iris = new THREE.CanvasTexture(ic); iris.colorSpace = THREE.SRGBColorSpace;
    for (const s of [-1, 1]) {
      const eye = solid(new THREE.SphereGeometry(0.038, 18, 14), "#0b0705", 0.08); eye.position.set(s * 0.078, 0.014, 0.158); this.head.add(eye);
      const i = new THREE.Mesh(new THREE.CircleGeometry(0.031, 24), new THREE.MeshStandardMaterial({ map: iris, roughness: 0.12, emissive: "#ffffff", emissiveMap: iris, emissiveIntensity: 0.12 })); i.position.set(s * 0.079, 0.014, 0.1985); i.rotation.y = s * 0.12; this.head.add(i);
      const glint = new THREE.Mesh(new THREE.CircleGeometry(0.0065, 10), new THREE.MeshBasicMaterial({ color: "#ffffff" })); glint.position.set(s * 0.079 + 0.011, 0.026, 0.2005); this.head.add(glint);
      // the frown: a brow of longer pale feathers
      const brow: THREE.BufferGeometry[] = []; for (let k = 0; k < 6; k++) { const g = feather(0.085, 0.034, k < 3 ? "#f5ecd8" : "#7c6249", -0.2); g.rotateX(Math.PI / 2 - 0.35); g.rotateZ(Math.PI - s * (0.5 + k * 0.16)); g.translate(s * (0.018 + k * 0.012), 0.022 + k * 0.009, 0.2 - k * 0.006); brow.push(g); } this.head.add(mesh(brow, down));
    }
    const beak = solid(new THREE.ConeGeometry(0.024, 0.085, 10), "#2e2620", 0.35); beak.geometry.scale(1, 1, 0.9); beak.rotation.x = Math.PI - 0.5; beak.position.set(0, -0.026, 0.202); this.head.add(beak);
    this.body.add(this.head);
    // ---- wings: arm and hand, each with its own rank of flight feathers and two rows of coverts
    for (const side of [1, -1]) {
      const root = new THREE.Group(), arm = new THREE.Group(), hand = new THREE.Group(); root.scale.x = side; root.position.set(side * 0.15, 0.1, 0.16);
      const af: THREE.BufferGeometry[] = [], ad: THREE.BufferGeometry[] = [], hf: THREE.BufferGeometry[] = [], hd: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 11; i++) { const t = i / 10; af.push(put(feather(0.54 + t * 0.03, 0.135, "#bca384", 0.1), t * 0.6, -0.012 - i * 0.0012, -0.02, -t * 0.16)); }
      for (const [row, len, y, n] of [[0, 0.3, 0.012, 11], [1, 0.2, 0.026, 12], [2, 0.13, 0.036, 13]]) for (let i = 0; i < n; i++) { const t = i / (n - 1); ad.push(put(feather(len, 0.09 - row * 0.01, ["#aa8e6d", "#8d7358", "#725b44"][row], 0.16), t * 0.6, y - i * 0.0006, 0.035 - row * -0.012, -t * 0.12)); ad.push(put(feather(len * 0.9, 0.09, "#efe5d1", -0.1), t * 0.6, -0.03 - row * 0.008, 0.03, -t * 0.12)); }
      for (let i = 0; i < 10; i++) { const t = i / 9; hf.push(put(feather(0.62 + Math.sin(t * 2.4) * 0.2, 0.118 - t * 0.02, "#b59b7b", 0.09), 0.02 + t * 0.4, -0.012 + i * 0.002, -0.02 + t * 0.02, -0.06 - t * 1.22)); }
      for (const [row, len, y, n] of [[0, 0.27, 0.014, 9], [1, 0.16, 0.028, 9]]) for (let i = 0; i < n; i++) { const t = i / (n - 1); hd.push(put(feather(len, 0.078, ["#9a7f61", "#725b44"][row], 0.14), t * 0.42, y, 0.03, -0.16 - t * 0.95)); hd.push(put(feather(len, 0.08, "#e8dcc4", -0.08), t * 0.42, -0.03, 0.025, -0.16 - t * 0.95)); }
      const bone = (l: number, r0: number, r1: number) => { const b = solid(new THREE.CapsuleGeometry(1, 1, 4, 10), "#7e674f"); b.geometry.dispose(); b.geometry = new THREE.CylinderGeometry(r1, r0, l, 10).rotateZ(-Math.PI / 2).translate(l / 2, 0, 0.03).scale(1, 0.8, 1.2); return b; };
      arm.add(bone(0.62, 0.062, 0.042), mesh(af, flight), mesh(ad, down)); hand.add(bone(0.44, 0.042, 0.012), mesh(hf, flight), mesh(hd, down));
      hand.position.x = 0.61; arm.add(hand); root.add(arm); this.body.add(root); this.wings.push({ arm, hand });
    }
    // ---- legs and talons
    for (const s of [-1, 1]) {
      const leg = new THREE.Group(); leg.position.set(s * 0.1, -0.17, -0.02);
      const shin = solid(new THREE.CylinderGeometry(0.052, 0.028, 0.24, 10), "#ead6ae"); shin.position.y = -0.1; leg.add(shin, mesh(plumage(46, [0.05, 0.13, 0.05], [0, -0.08, 0], 0.1, 0.05, () => "#f0dfba"), down));
      for (let k = 0; k < 4; k++) { const toe = new THREE.Group(), a = k < 3 ? (k - 1) * 0.5 : Math.PI; const j = solid(new THREE.CylinderGeometry(0.014, 0.018, 0.085, 7), "#b89a6a"); j.rotation.x = 1.15; j.position.set(0, -0.015, 0.035); const claw = solid(new THREE.ConeGeometry(0.0125, 0.075, 7), "#15100d", 0.3); claw.rotation.x = 2.75; claw.position.set(0, -0.062, 0.082); toe.add(j, claw); toe.rotation.y = a; toe.position.y = -0.225; leg.add(toe); }
      this.legs.add(leg);
    }
    this.body.add(this.legs);
  }
  /** phase: wing beat in radians. power: 0 = gliding, 1 = hovering hard. */
  pose(phase: number, power: number) {
    const a = Math.sin(phase), lag = Math.sin(phase - 1.05), up = Math.max(0, Math.cos(phase - 0.3));
    for (const w of this.wings) { w.arm.rotation.set(-0.08 - up * 0.22 * power, 0.02 - up * 0.2 * power, 0.13 + a * 0.82 * power, "YXZ"); w.hand.rotation.set(-up * 0.35 * power, -up * 0.55 * power, 0.03 + lag * 0.72 * power - (1 - power) * 0.1, "YXZ"); }
    this.body.position.y = -a * 0.07 * power; this.tail.rotation.x = 0.1 + power * 0.42; this.tail.scale.x = 1 + power * 0.75;
  }
}

function newsRoll(): THREE.Group {
  const c = document.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d")!;
  g.fillStyle = "#dccba0"; g.fillRect(0, 0, 512, 256); g.fillStyle = "#4b3a24"; for (let x = 0; x < 4; x++) for (let y = 0; y < 26; y++) g.fillRect(14 + x * 126, 10 + y * 9.4, 70 + ((x * 31 + y * 47) % 40), 2.6); g.fillRect(14, 96, 240, 15); g.fillRect(14, 118, 180, 11);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
  const o = new THREE.Group(), r = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.98, 26, 1, true).rotateZ(Math.PI / 2), m); r.castShadow = r.receiveShadow = true; o.add(r);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const q = new THREE.Mesh(new THREE.TorusGeometry(0.088 - k * 0.021, 0.005, 5, 26).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ color: k % 2 ? "#a68f5f" : "#ead9ad" })); q.position.x = s * 0.488; o.add(q); }
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.097, 0.097, 0.07, 26, 1, true).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#8e1414", roughness: 0.55 })); o.add(band);
  return o;
}

export interface Delivery { /** Where the paper should land, as fractions of the window. */ x: number; y: number; onDrop: (px: number, py: number) => void; onDone: () => void; onFlap?: () => void; onCall?: () => void }
const ss = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Plays one delivery over the page. Returns a function that ends it early. */
export function deliver(d: Delivery): { stop: () => void; step: (t: number) => void } {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
  r.setPixelRatio(LITE ? 0.7 : Math.min(devicePixelRatio || 1, 1.6)); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.shadowMap.enabled = !LITE; r.shadowMap.type = THREE.PCFSoftShadowMap;
  Object.assign(r.domElement.style, { position: "fixed", inset: "0", zIndex: "88", pointerEvents: "none" }); r.domElement.setAttribute("aria-hidden", "true"); document.body.appendChild(r.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 80); cam.position.z = 9; cam.updateMatrixWorld();
  const key = new THREE.DirectionalLight("#ffe6c4", 2.9); key.position.set(3, 4, 7); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.002; const sc = key.shadow.camera; sc.left = sc.bottom = -2.6; sc.right = sc.top = 2.6; sc.near = 0.5; sc.far = 30;
  const rim = new THREE.DirectionalLight("#8fb4ff", 2.6); rim.position.set(-4, 5, -6); scene.add(key, key.target, rim, new THREE.HemisphereLight("#b9c8e4", "#8a6a48", 1.9));
  const owl = new Owl(), roll = newsRoll(); owl.scale.setScalar(1.3); scene.add(owl); roll.position.set(0, -0.47, 0.06); owl.legs.add(roll); roll.position.y = -0.5; roll.position.z = 0.03;
  const k = Math.min(1.25, Math.max(0.42, cam.aspect / 1.55)), hx = 0.35 * k, hy = 1.0;
  const inn = new THREE.CatmullRomCurve3([new THREE.Vector3(8.5 * k, 3.6, -20), new THREE.Vector3(5 * k, 2.1, -10.5), new THREE.Vector3(1.9 * k, 0.75, -3.6), new THREE.Vector3(hx, hy, 0.4)]);
  const out = new THREE.CatmullRomCurve3([new THREE.Vector3(hx, hy, 0.4), new THREE.Vector3(-0.8 * k, 1.35, 2.2), new THREE.Vector3(-2.3 * k, 2.3, 5), new THREE.Vector3(-3.6 * k, 4, 8.2)]);
  // three loose feathers shaken free by the hover
  const loose = Array.from({ length: LITE ? 2 : 4 }, (_, i) => { const m = new THREE.Mesh(feather(0.3, 0.09, "#d9b27a", 0.3), new THREE.MeshStandardMaterial({ map: featherTexture("body"), alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true })); m.visible = false; m.userData = { x: hx + (i - 1.5) * 0.5, p: i * 1.9 }; scene.add(m); return m; });
  const T_IN = 1.75, T_DROP = 2.35, T_LAND = 3.0, T_GO = 2.75, T_END = 4.2, P = new THREE.Vector3(), Q = new THREE.Vector3(), start = new THREE.Vector3(), land = new THREE.Vector3((d.x * 2 - 1) * 7.1 * Math.tan(0.3054) * cam.aspect, -(d.y * 2 - 1) * 7.1 * Math.tan(0.3054), 1.9);
  let phase = 0, last = 0, dropped = false, landed = false, called = false, ended = false, beat = 0, raf = 0;
  const step = (t: number) => {
    const dt = Math.min(0.1, Math.max(0, t - last)); last = t;
    const hover = ss(T_IN - 0.45, T_IN, t) * (1 - ss(T_GO, T_GO + 0.5, t)), glide = t < 0.9 ? 1 - ss(0.55, 0.95, t) : 0;
    phase += dt * TAU * (2.5 + hover * 1.3); const power = Math.max(0.03, 1 - glide * 0.94);
    if (Math.floor(phase / TAU) > beat) { beat = Math.floor(phase / TAU); if (power > 0.4 && t < T_END - 0.4) d.onFlap?.(); }
    if (t < T_IN) { const u = 1 - Math.pow(1 - t / T_IN, 1.7); inn.getPoint(u, P); inn.getTangent(u, Q); } else if (t < T_GO) { P.set(hx + Math.sin(t * 3) * 0.05, hy + Math.sin(t * 5) * 0.04, 0.4); } else { const u = Math.pow(Math.min(1, (t - T_GO) / (T_END - T_GO)), 1.55); out.getPoint(u, P); out.getTangent(u, Q); }
    owl.position.copy(P);
    // face along the flight path; while hovering, face the reader and rear up
    const face = new THREE.Vector3().copy(Q).normalize().lerp(new THREE.Vector3(-0.12, -0.02, 1), hover).normalize(); owl.lookAt(P.x + face.x, P.y + face.y, P.z + face.z);
    owl.rotateX(-0.72 * hover); owl.rotateZ((t < T_IN ? -0.5 * Math.sin((t / T_IN) * Math.PI) : 0.55 * ss(T_GO, T_GO + 0.6, t)) * (1 - hover)); owl.head.rotation.set(0.62 * hover, Math.sin(t * 2.2) * 0.12, 0); owl.legs.rotation.x = 0.75 * hover * (dropped ? 0.5 : 1) - 0.25 * (1 - hover);
    owl.pose(phase, power);
    if (!called && t > 0.75) { called = true; d.onCall?.(); }
    if (!dropped && t >= T_DROP) { dropped = true; owl.updateWorldMatrix(true, true); scene.attach(roll); start.copy(roll.position); }
    if (dropped && !landed) { const u = Math.min(1, (t - T_DROP) / (T_LAND - T_DROP)); roll.position.set(start.x + (land.x - start.x) * u, start.y + (land.y - start.y) * u * u + Math.sin(u * Math.PI) * 0.12, start.z + (land.z - start.z) * u); roll.rotation.x += dt * 5; roll.rotation.z += dt * 1.5; if (u >= 1) { landed = true; roll.visible = false; d.onDrop(d.x * innerWidth, d.y * innerHeight); } }
    loose.forEach((m, i) => { const u = t - T_IN - 0.25 - i * 0.12; m.visible = u > 0; if (u > 0) { m.position.set(m.userData.x + Math.sin(u * 2.4 + m.userData.p) * 0.45, hy - 0.2 - u * 1.05, 0.9 + i * 0.3); m.rotation.set(Math.sin(u * 2.4 + m.userData.p) * 0.9, u * 1.2 + i, Math.cos(u * 2.4 + m.userData.p) * 0.8); } });
    key.position.set(P.x + 3, P.y + 4, P.z + 7); key.target.position.copy(P); r.render(scene, cam);
    if (t >= T_END + 1.1) stop();
  };
  const stop = () => {
    if (ended) return; ended = true; cancelAnimationFrame(raf);
    if (!landed) { landed = true; d.onDrop(d.x * innerWidth, d.y * innerHeight); }
    scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mt = m.material as THREE.MeshStandardMaterial | undefined; mt?.map?.dispose(); mt?.dispose?.(); });
    r.dispose(); r.forceContextLoss(); r.domElement.remove(); d.onDone();
  };
  step(0); const t0 = performance.now(); let lost = 0, prev = t0;
  const loop = (n: number) => { if (ended) return; lost += Math.max(0, n - prev - 250); prev = n; step(Math.max(0, n - t0 - lost) / 1000); if (!ended) raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
  return { stop, step: (t) => { cancelAnimationFrame(raf); step(t); } };
}
