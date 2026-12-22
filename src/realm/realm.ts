/**
 * The game world: one floating island per team, drawn with three.js.
 *
 * Kept smooth by design: each castle tier is a single merged mesh, shadows are redrawn only when something
 * changes, particles come from fixed pools (nothing is created during a fight), rendering stops when the
 * page is hidden, and quality steps down by itself if a laptop can't hold the frame rate.
 */
import * as THREE from "three";
import type { HouseId } from "../data/war";
import { bake, camp, cloud, HOUSE_3D, island, ISLAND_R, soldier, TIERS } from "./models";

export interface CastleView { id: string; name: string; house: HouseId; level: number; built: number; damaged: boolean; aura: 0 | 1 | 2; soldiers: number; safe: boolean; mine?: boolean }
export interface Bolt { from: string | null; to: string; color: string; power: number; outcome: "hit" | "repelled"; label: string }
interface Isle {
  view: CastleView; group: THREE.Group; tiers: (THREE.Mesh | null)[]; camp: THREE.Mesh | null; house: HouseId;
  dome: THREE.Mesh; domeMat: THREE.ShaderMaterial; domeTo: number; flash: number; guards: THREE.InstancedMesh; smoke: number; shake: number;
  pops: { mesh: THREE.Mesh; t: number }[]; label: HTMLDivElement; bob: number;
}

const GAP = 25;
/** Hex spiral, so any number of islands stays compact. */
function spot(i: number): [number, number] {
  if (i === 0) return [0, 0];
  let ring = 1, k = i - 1;
  while (k >= ring * 6) { k -= ring * 6; ring++; }
  const dirs = [[0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1], [1, 0]];
  let q = ring, r = 0;
  outer: for (let s = 0; s < 6; s++) for (let j = 0; j < ring; j++) { if (k-- === 0) break outer; q += dirs[(s + 1) % 6][0]; r += dirs[(s + 1) % 6][1]; }
  return [GAP * (q + r / 2), GAP * r * 0.866];
}
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const DOME = {
  uniforms: { c: { value: new THREE.Color() }, o: { value: 0 }, t: { value: 0 }, f: { value: 0 } },
  vertexShader: "varying vec3 n; varying vec3 v; varying vec3 p; void main(){ n=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.); v=normalize(-m.xyz); p=position; gl_Position=projectionMatrix*m; }",
  fragmentShader: "uniform vec3 c; uniform float o; uniform float t; uniform float f; varying vec3 n; varying vec3 v; varying vec3 p; void main(){ float e=pow(1.-abs(dot(n,v)),2.2); float b=.5+.5*sin(p.y*3.2-t*2.2); float a=o*(.10+e*.85+b*.07)+f*(.35+e*.5); gl_FragColor=vec4(mix(c,vec3(1.),e*.45+f*.5),a); }",
};
const MAX_P = 420;

export class Realm {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(26, 1, 1, 900);
  private sun = new THREE.DirectionalLight("#fff1d6", 2.5);
  private isles = new Map<string, Isle>();
  private order: string[] = [];
  private labels = document.createElement("div");
  private target = new THREE.Vector3(); private dist = 46; private yaw = 0.72; private pitch = 0.62;
  private move: { a: THREE.Vector3; b: THREE.Vector3; d0: number; d1: number; p0: number; p1: number; t: number; dur: number; done: () => void } | null = null;
  private focused: string | null = null;
  private raf = 0; private last = 0; private clock = 0;
  private slow = 0; private frames = 0; private quality: number;
  private points: THREE.Points; private pData = Array.from({ length: MAX_P }, () => ({ life: 0, max: 1, v: new THREE.Vector3(), g: 0, size: 1 })); private pNext = 0;
  private chunks: THREE.InstancedMesh; private cData = Array.from({ length: 40 }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3() })); private cNext = 0;
  private bolts: { b: Bolt; a: THREE.Vector3; z: THREE.Vector3; t: number; dur: number; orb: THREE.Mesh; done: () => void }[] = [];
  private rings: { m: THREE.Mesh; t: number }[] = [];
  private clouds: THREE.Object3D[] = [];
  private ro: ResizeObserver; private still: boolean; private drag: { x: number; y: number; moved: number; ids: Map<number, [number, number]>; pinch: number } | null = null;
  private dummy = new THREE.Object3D(); private tmp = new THREE.Vector3(); private col = new THREE.Color();
  private shiftX = 0; private seen = true; private io: IntersectionObserver; private dead = false;
  /** Room taken by panels at the bottom of the view (pixels), so the castle sits above them. */
  inset = 0; insetX = 0;

  constructor(private host: HTMLElement, private opts: { interactive?: boolean; labels?: boolean; onPick?: (id: string) => void; spin?: boolean } = {}) {
    this.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.quality = Math.min(devicePixelRatio || 1, 1.75);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setPixelRatio(this.quality);
    const el = this.renderer.domElement;
    Object.assign(el.style, { display: "block", width: "100%", height: "100%", touchAction: opts.interactive ? "none" : "auto" });
    host.appendChild(el);
    Object.assign(this.labels.style, { position: "absolute", inset: "0", overflow: "hidden", pointerEvents: "none" });
    host.appendChild(this.labels);
    this.scene.add(new THREE.HemisphereLight("#dff1ff", "#8fae6a", 1.75));
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.sun, this.sun.target);
    // particle pool: one draw call for every spark, puff of smoke and coin
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_P * 3).fill(-999), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(MAX_P * 3), 3));
    g.setAttribute("s", new THREE.BufferAttribute(new Float32Array(MAX_P), 1));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexColors: true,
      vertexShader: "attribute float s; varying vec3 k; varying float w; void main(){ k=color; w=s>0.?1.:0.; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=s*1500./-m.z; gl_Position=projectionMatrix*m; }",
      fragmentShader: "varying vec3 k; varying float w; void main(){ float d=length(gl_PointCoord-.5); if(d>.5||w<.5) discard; gl_FragColor=vec4(k,smoothstep(.5,.2,d)); }" }));
    this.points.frustumCulled = false;
    this.chunks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), new THREE.MeshLambertMaterial(), 40);
    this.chunks.frustumCulled = false;
    this.scene.add(this.points, this.chunks);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.io = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; this.wake(); }); this.io.observe(host);
    document.addEventListener("visibilitychange", this.wake);
    if (opts.interactive) this.controls(el);
    this.resize(); this.wake();
  }

  // ---------------------------------------------------------------- data
  setCastles(list: CastleView[]) {
    const ids = new Set(list.map((c) => c.id));
    for (const [id, i] of this.isles) if (!ids.has(id)) { this.scene.remove(i.group); i.label.remove(); this.isles.delete(id); }
    const orderKey = list.map((c) => c.id).join();
    if (orderKey !== this.order.join()) this.order = list.map((c) => c.id);
    list.forEach((v, n) => {
      let i = this.isles.get(v.id);
      if (!i) { i = this.makeIsle(v); this.isles.set(v.id, i); }
      const [x, z] = spot(n);
      i.group.position.x = x; i.group.position.z = z;
      this.update(i, v);
    });
    if (!this.focused) this.overview(true);
    this.dirty();
  }
  private makeIsle(v: CastleView): Isle {
    const group = new THREE.Group();
    group.add(bake(island(v.id)));
    const domeMat = new THREE.ShaderMaterial({ ...DOME, uniforms: THREE.UniformsUtils.clone(DOME.uniforms), transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(7.4, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
    dome.scale.y = 1.28; dome.visible = false; dome.renderOrder = 5;
    const g = bake(soldier(HOUSE_3D[v.house]));
    const guards = new THREE.InstancedMesh(g.geometry, g.material, 10); guards.count = 0; guards.castShadow = false;
    group.add(dome, guards);
    this.scene.add(group);
    const label = document.createElement("div"); label.className = "isle-label"; this.labels.appendChild(label);
    return { view: { ...v, built: -1 }, group, tiers: TIERS.map(() => null), camp: null, house: v.house, dome, domeMat, domeTo: 0, flash: 0, guards, smoke: 0, shake: 0, pops: [], label, bob: this.isles.size * 1.7 };
  }
  private update(i: Isle, v: CastleView) {
    const H = HOUSE_3D[v.house], old = i.view, first = old.built < 0;
    if (i.house !== v.house) {
      i.tiers.forEach((m, k) => { if (m) { i.group.remove(m); m.geometry.dispose(); i.tiers[k] = null; } });
      if (i.camp) { i.group.remove(i.camp); i.camp = null; }
      const g = bake(soldier(H)); i.guards.geometry.dispose(); i.guards.geometry = g.geometry; i.house = v.house;
    }
    TIERS.forEach((make, k) => {
      if (k < v.built && !i.tiers[k]) {
        const m = bake(make(H)); i.tiers[k] = m; i.group.add(m);
        if (!first && !this.still) { m.scale.setScalar(0.01); i.pops.push({ mesh: m, t: 0 }); this.burst(this.tmp.copy(i.group.position).setY(1), 40, ["#ffffff", "#e9dcc0"], 5, 0.5, -1); }
      }
      const m = i.tiers[k];
      if (m) {
        // A knocked-out tier looks scorched until it is repaired.
        const want = k >= v.level, mat = m.material as THREE.MeshLambertMaterial;
        if (want !== !!m.userData.burnt) { m.userData.burnt = want; m.material = want ? BURNT : (m.userData.clean ?? mat); if (want) m.userData.clean = mat; }
      }
    });
    if (v.built === 0 && !i.camp) { i.camp = bake(camp(H)); i.group.add(i.camp); }
    if (v.built > 0 && i.camp) { i.group.remove(i.camp); i.camp.geometry.dispose(); i.camp = null; }
    i.domeMat.uniforms.c.value.set("#58c6ff"); i.domeTo = v.aura === 0 ? 0 : v.aura === 1 ? 0.45 : 0.85;
    i.guards.count = Math.min(10, v.soldiers > 0 ? Math.max(1, Math.round(v.soldiers / 12)) : 0);
    if (old.name !== v.name || old.level !== v.level || old.safe !== v.safe || first || old.house !== v.house) {
      i.label.replaceChildren();
      const lv = document.createElement("b"); lv.textContent = String(v.level); lv.style.background = H.roof; lv.style.color = v.house === "hufflepuff" ? "#3b2600" : "#fff";
      const nm = document.createElement("span"); nm.textContent = v.name + (v.safe ? " · protected" : "");
      i.label.append(lv, nm); i.label.classList.toggle("mine", !!v.mine);
    }
    i.view = { ...v };
  }
  private dirty() { this.renderer.shadowMap.needsUpdate = true; this.wake(); }

  // ---------------------------------------------------------------- camera
  /** Frames one castle (or all of them with null). Resolves when the camera arrives. */
  focus(id: string | null, dur = 1.1): Promise<void> {
    const i = id ? this.isles.get(id) : null;
    if (!i) return this.overview(dur === 0, dur);
    this.focused = id;
    this.fitSun(i.group.position, 13);
    return this.fly(new THREE.Vector3(i.group.position.x, 2.6 + (this.portrait() ? 1 : 0), i.group.position.z), this.portrait() ? 62 : 44, 0.6, dur);
  }
  private portrait() { return this.host.clientHeight > this.host.clientWidth * 1.05; }
  overview(now = false, dur = 1.1): Promise<void> {
    this.focused = null;
    const b = new THREE.Box3();
    for (const i of this.isles.values()) b.expandByPoint(i.group.position);
    if (b.isEmpty()) return Promise.resolve();
    const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
    const aspect = Math.max(0.4, this.host.clientWidth / Math.max(1, this.host.clientHeight));
    const reach = Math.max((s.x + s.z) * 0.72 / aspect, (s.x + s.z) * 0.5) + 26;
    this.fitSun(c, Math.max(s.x, s.z) / 2 + 14);
    return this.fly(c.setY(0), Math.min(420, reach * 1.8), 0.78, now ? 0 : dur);
  }
  private fitSun(c: THREE.Vector3, r: number) {
    this.sun.position.set(c.x + 22, 44, c.z + 16); this.sun.target.position.copy(c); this.sun.target.updateMatrixWorld();
    const s = this.sun.shadow.camera; s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = 120 + r; s.updateProjectionMatrix();
    this.dirty();
  }
  private fly(to: THREE.Vector3, dist: number, pitch: number, dur: number): Promise<void> {
    this.move?.done();
    if (dur <= 0 || this.still) { this.target.copy(to); this.dist = dist; this.pitch = pitch; this.move = null; this.wake(); return Promise.resolve(); }
    return new Promise((done) => { this.move = { a: this.target.clone(), b: to, d0: this.dist, d1: dist, p0: this.pitch, p1: pitch, t: 0, dur, done }; this.wake(); });
  }

  // ---------------------------------------------------------------- effects
  /** Plays a spell flying in and landing. Resolves on impact. */
  cast(b: Bolt): Promise<void> {
    const to = this.isles.get(b.to);
    if (!to) return Promise.resolve();
    const z = to.group.position.clone().setY(b.outcome === "hit" ? 2.6 : 7.2);
    if (b.outcome === "repelled") { z.x += 3.4; z.z += 3.4; }
    if (this.still) { this.land(b, z); return Promise.resolve(); }
    const from = b.from ? this.isles.get(b.from) : null;
    const a = from && from !== to && !this.focused ? from.group.position.clone().setY(9) : to.group.position.clone().add(new THREE.Vector3(24, 20, 6));
    const size = 0.35 + Math.min(1, b.power / 160) * 0.75;
    const orb = new THREE.Mesh(ORB, new THREE.MeshBasicMaterial({ color: new THREE.Color(b.color).lerp(new THREE.Color("#fff"), 0.55) }));
    orb.scale.setScalar(size); this.scene.add(orb);
    return new Promise((done) => { this.bolts.push({ b, a, z, t: 0, dur: 0.85, orb, done }); this.wake(); });
  }
  private land(b: Bolt, p: THREE.Vector3) {
    const i = this.isles.get(b.to)!, n = 30 + Math.min(90, b.power);
    if (b.outcome === "hit") {
      this.burst(p, n, [b.color, "#fff3b0", "#ff9d3c"], 9, 0.7, -9);
      this.burst(p, 26, ["#6d6670", "#8d8791"], 3.4, 1.3, 1.4);
      const s = new THREE.Color(HOUSE_3D[i.house].stone);
      for (let k = 0; k < Math.min(26, 8 + b.power / 6); k++) { const c = this.cData[this.cNext]; this.chunks.setColorAt(this.cNext, s); this.cNext = (this.cNext + 1) % 40; c.life = 1.5; c.p.copy(p); c.v.set((Math.random() - 0.5) * 11, 5 + Math.random() * 7, (Math.random() - 0.5) * 11); c.r.set(Math.random() * 6, Math.random() * 6, 0); }
      if (this.chunks.instanceColor) this.chunks.instanceColor.needsUpdate = true;
      i.shake = 1; i.smoke = 4;
    } else {
      i.flash = 1;
      this.burst(p, n, ["#bfeaff", "#58c6ff", b.color], 7, 0.6, -3);
    }
    const ring = this.rings.find((r) => r.t >= 1) ?? { m: new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false })), t: 1 };
    if (!this.rings.includes(ring)) { this.rings.push(ring); this.scene.add(ring.m); }
    ring.t = 0; ring.m.position.copy(p); (ring.m.material as THREE.MeshBasicMaterial).color.set(b.color); ring.m.visible = true;
    // the number that pops off the castle
    const el = document.createElement("div"); el.className = `hit-number ${b.outcome}`; el.textContent = b.label;
    const s = this.project(p); el.style.left = `${s.x}px`; el.style.top = `${s.y}px`;
    this.labels.appendChild(el); setTimeout(() => el.remove(), 1700);
    this.dirty();
  }
  /** Gold sparkles over a castle: buying, building, repairing. */
  sparkle(id: string, colors = ["#ffd34d", "#fff3b0"]) { const i = this.isles.get(id); if (i && !this.still) { this.burst(this.tmp.copy(i.group.position).setY(4), 60, colors, 6, 0.9, -3); this.wake(); } }
  private burst(p: THREE.Vector3, n: number, colors: string[], speed: number, life: number, g: number) {
    const pos = this.points.geometry.getAttribute("position") as THREE.BufferAttribute, col = this.points.geometry.getAttribute("color") as THREE.BufferAttribute;
    for (let k = 0; k < n; k++) {
      const j = this.pNext; this.pNext = (this.pNext + 1) % MAX_P;
      const d = this.pData[j]; d.max = d.life = life * (0.5 + Math.random()); d.g = g; d.size = 0.3 + Math.random() * 0.5;
      const a = Math.random() * Math.PI * 2, u = Math.random() * 1.6 - 0.6, s = speed * (0.35 + Math.random() * 0.65);
      d.v.set(Math.cos(a) * s, u * s, Math.sin(a) * s);
      pos.setXYZ(j, p.x, p.y, p.z); this.col.set(colors[k % colors.length]); col.setXYZ(j, this.col.r, this.col.g, this.col.b);
    }
    col.needsUpdate = true;
  }
  private project(p: THREE.Vector3) { const v = this.tmp.copy(p).project(this.cam); return { x: (v.x * 0.5 + 0.5) * this.host.clientWidth, y: (-v.y * 0.5 + 0.5) * this.host.clientHeight, behind: v.z > 1 }; }

  // ---------------------------------------------------------------- input
  private controls(el: HTMLElement) {
    const ids = new Map<number, [number, number]>();
    const gapOf = () => { const [a, b] = [...ids.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    el.addEventListener("pointerdown", (e) => { ids.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); this.drag = { x: e.clientX, y: e.clientY, moved: ids.size > 1 ? 99 : 0, ids, pinch: ids.size === 2 ? gapOf() : 0 }; });
    el.addEventListener("pointermove", (e) => {
      const d = this.drag; if (!d || !ids.has(e.pointerId)) return;
      const [px, py] = ids.get(e.pointerId)!; const dx = e.clientX - px, dy = e.clientY - py; ids.set(e.pointerId, [e.clientX, e.clientY]); d.moved += Math.abs(dx) + Math.abs(dy);
      if (ids.size === 2) { const g = gapOf(); if (d.pinch) this.zoom(d.pinch / g); d.pinch = g; return; }
      if (d.moved < 5) return;
      if (this.focused) { this.yaw -= dx * 0.006; this.pitch = Math.min(1.2, Math.max(0.3, this.pitch + dy * 0.004)); }
      else { const k = this.dist * 0.0011, s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.target.x += (-dx * c - dy * s * 1.4) * k; this.target.z += (dx * s - dy * c * 1.4) * k; }
      this.wake();
    });
    const up = (e: PointerEvent) => { const d = this.drag; ids.delete(e.pointerId); if (ids.size === 0) this.drag = null; if (e.type === "pointerup" && d && d.moved < 6) this.pick(e); };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", (e) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
  }
  private zoom(k: number) { this.dist = Math.min(this.focused ? 90 : 420, Math.max(24, this.dist * k)); this.wake(); }
  private pick(e: PointerEvent) {
    if (!this.opts.onPick) return;
    const r = this.host.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.cam);
    let best: { id: string; d: number } | null = null;
    for (const [id, i] of this.isles) { const s = new THREE.Sphere(this.tmp.copy(i.group.position).setY(1.5).clone(), ISLAND_R), h = ray.ray.intersectSphere(s, new THREE.Vector3()); if (h) { const d = h.distanceTo(this.cam.position); if (!best || d < best.d) best = { id, d }; } }
    if (best) this.opts.onPick(best.id);
  }

  // ---------------------------------------------------------------- loop
  private resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    if (!this.move) void this.focus(this.focused, 0); this.wake();
  }
  private wake = () => { if (!this.raf && !this.dead && !document.hidden && this.seen) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); } };
  private tick = (now: number) => {
    this.raf = 0;
    if (this.dead) return;
    const raw = (now - this.last) / 1000; this.last = now;
    this.step(Math.min(0.05, raw));
    // Watch the frame rate and step quality down if this device can't keep up.
    if (raw < 0.5) { this.frames++; this.slow += raw; if (this.frames >= 90) { const avg = this.slow / this.frames; this.frames = this.slow = 0; if (avg > 0.024) this.degrade(); } }
    const busy = !!this.move || this.bolts.length > 0 || this.rings.some((r) => r.t < 1) || this.pData.some((d) => d.life > 0) || !!this.drag;
    if (!document.hidden && this.seen && (!this.still || busy)) this.raf = requestAnimationFrame(this.tick);
  };
  private degrade() {
    if (this.quality > 1) this.quality = 1;
    else if (this.sun.castShadow) { this.sun.castShadow = false; this.quality = 0.85; }
    else return;
    this.renderer.setPixelRatio(this.quality); this.resize();
  }
  /** Advances the world by dt seconds and draws it. */
  step(dt: number) {
    this.clock += dt;
    if (this.move) {
      const m = this.move; m.t = Math.min(1, m.t + dt / m.dur); const k = ease(m.t);
      this.target.lerpVectors(m.a, m.b, k); const hop = Math.sin(k * Math.PI) * Math.min(40, m.a.distanceTo(m.b) * 0.5);
      this.dist = m.d0 + (m.d1 - m.d0) * k + hop; this.pitch = m.p0 + (m.p1 - m.p0) * k;
      if (m.t >= 1) { this.move = null; m.done(); }
    }
    if (this.opts.spin && !this.still && !this.drag) this.yaw += dt * 0.07;
    const cp = Math.cos(this.pitch);
    this.cam.position.set(this.target.x + Math.sin(this.yaw) * cp * this.dist, this.target.y + Math.sin(this.pitch) * this.dist, this.target.z + Math.cos(this.yaw) * cp * this.dist);
    this.cam.lookAt(this.target);
    const h = this.host.clientHeight, w = this.host.clientWidth;
    this.shiftX += (this.insetX - this.shiftX) * (this.still ? 1 : Math.min(1, dt * 7));
    if (this.inset || Math.abs(this.shiftX) > 0.5) this.cam.setViewOffset(w, h, this.shiftX / 2, this.inset / 2, w, h); else if (this.cam.view?.enabled) this.cam.clearViewOffset();
    this.cam.updateMatrixWorld();

    for (const i of this.isles.values()) {
      if (!this.still) i.group.position.y = Math.sin(this.clock * 0.7 + i.bob) * 0.16;
      for (const p of i.pops) { p.t = Math.min(1, p.t + dt / 0.55); const t = p.t - 1; p.mesh.scale.setScalar(Math.max(0.01, 1 + 2.7 * t * t * t + 1.7 * t * t)); if (p.t >= 1) this.dirty(); }
      if (i.pops.length) i.pops = i.pops.filter((p) => p.t < 1);
      i.shake = Math.max(0, i.shake - dt * 2.4);
      if (i.shake) i.group.rotation.z = Math.sin(this.clock * 60) * 0.018 * i.shake; else i.group.rotation.z = 0;
      const u = i.domeMat.uniforms; u.o.value += (i.domeTo - u.o.value) * (this.still ? 1 : Math.min(1, dt * 4)); i.flash = Math.max(0, i.flash - dt * 1.6); u.f.value = i.flash; u.t.value = this.clock;
      i.dome.visible = u.o.value > 0.01 || i.flash > 0.01;
      // soldiers march round the walls with a hop
      for (let k = 0; k < i.guards.count; k++) {
        const s = (((k / i.guards.count) * 40 + this.clock * 0.75) % 40) / 10, side = Math.floor(s), f = (s - side) * 10.6 - 5.3, R = 5.3;
        const [x, z, ry] = side === 0 ? [f, R, Math.PI / 2] : side === 1 ? [R, -f, Math.PI] : side === 2 ? [-f, -R, -Math.PI / 2] : [-R, f, 0];
        this.dummy.position.set(x, 0.05 + Math.abs(Math.sin(this.clock * 6 + k)) * 0.12, z); this.dummy.rotation.set(0, ry, Math.sin(this.clock * 6 + k) * 0.06); this.dummy.scale.setScalar(1.15); this.dummy.updateMatrix(); i.guards.setMatrixAt(k, this.dummy.matrix);
      }
      if (i.guards.count) i.guards.instanceMatrix.needsUpdate = true;
      if (i.view.damaged || i.smoke > 0) { i.smoke = Math.max(0, i.smoke - dt); if (!this.still && Math.random() < dt * (i.smoke > 0 ? 9 : 2.2)) this.burst(this.tmp.copy(i.group.position).add(V.set((Math.random() - 0.5) * 4, 3 + Math.random() * 2, (Math.random() - 0.5) * 4)), 1, ["#7b7680"], 0.5, 2.2, 1.6); }
      if (this.opts.labels !== false) {
        const s = this.project(V.copy(i.group.position).add(V2.set(0, this.focused === i.view.id ? 13.5 : 11.5, 0)));
        const show = !s.behind && (!this.focused || !!this.move);
        i.label.style.opacity = show ? "1" : "0"; if (show) i.label.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-50%)`;
      } else i.label.style.opacity = "0";
    }
    for (const b of this.bolts) {
      b.t = Math.min(1, b.t + dt / b.dur);
      const k = b.t * b.t * (1.6 - 0.6 * b.t);
      b.orb.position.lerpVectors(b.a, b.z, k); b.orb.position.y += Math.sin(k * Math.PI) * 7;
      this.burst(b.orb.position, 3, [b.b.color, "#ffffff"], 0.9, 0.45, 0);
      if (b.t >= 1) { this.scene.remove(b.orb); (b.orb.material as THREE.Material).dispose(); this.land(b.b, b.z); b.done(); }
    }
    if (this.bolts.length) this.bolts = this.bolts.filter((b) => b.t < 1);
    for (const r of this.rings) if (r.t < 1) { r.t = Math.min(1, r.t + dt / 0.5); r.m.scale.setScalar(0.5 + r.t * 7); r.m.quaternion.copy(this.cam.quaternion); (r.m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - r.t); if (r.t >= 1) r.m.visible = false; }
    const pos = this.points.geometry.getAttribute("position") as THREE.BufferAttribute, sz = this.points.geometry.getAttribute("s") as THREE.BufferAttribute;
    this.pData.forEach((d, j) => { if (d.life <= 0) return; d.life -= dt; d.v.y += d.g * dt; d.v.multiplyScalar(1 - dt * 1.4); pos.setXYZ(j, pos.getX(j) + d.v.x * dt, pos.getY(j) + d.v.y * dt, pos.getZ(j) + d.v.z * dt); sz.setX(j, d.life > 0 ? d.size * Math.min(1, (d.life / d.max) * 1.6) * (this.renderer.getPixelRatio() * h / 900) : 0); });
    pos.needsUpdate = sz.needsUpdate = true;
    this.cData.forEach((c, j) => { if (c.life > 0) { c.life -= dt; c.v.y -= 20 * dt; c.p.addScaledVector(c.v, dt); this.dummy.position.copy(c.p); this.dummy.rotation.set(c.r.x + this.clock * 5, c.r.y, this.clock * 4); this.dummy.scale.setScalar(Math.max(0, Math.min(1, c.life * 2))); } else { this.dummy.position.set(0, -999, 0); this.dummy.scale.setScalar(0); } this.dummy.updateMatrix(); this.chunks.setMatrixAt(j, this.dummy.matrix); });
    this.chunks.instanceMatrix.needsUpdate = true;
    this.clouds.forEach((c, k) => { c.position.x += dt * (0.5 + k * 0.07); if (c.position.x > 90) c.position.x = -90; });
    this.renderer.render(this.scene, this.cam);
  }
  /** Drifting clouds beneath the islands. */
  addClouds(n = 9) { for (let k = 0; k < n; k++) { const m = bake(cloud(k % 3)); m.castShadow = m.receiveShadow = false; m.position.set(((k * 47) % 170) - 85, -9 - (k % 3) * 3, ((k * 31) % 110) - 60); m.scale.setScalar(1.5 + (k % 3) * 0.8); this.clouds.push(m); this.scene.add(m); } this.wake(); }
  dispose() {
    this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.io.disconnect(); document.removeEventListener("visibilitychange", this.wake); this.move?.done(); this.bolts.forEach((b) => b.done());
    this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry && m.geometry !== ORB) m.geometry.dispose(); });
    this.renderer.dispose(); this.renderer.domElement.remove(); this.labels.remove();
  }
}
const ORB = new THREE.IcosahedronGeometry(1, 2);
const BURNT = new THREE.MeshLambertMaterial({ vertexColors: true, color: "#6f6468" });
const V = new THREE.Vector3(), V2 = new THREE.Vector3();
