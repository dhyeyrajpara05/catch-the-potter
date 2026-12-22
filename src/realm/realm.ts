/**
 * The game world: one gothic castle per team on its own crag above a sea of mist, at night, drawn with three.js.
 *
 * Kept smooth by design: each castle tier is a single merged mesh, shadows are redrawn only when something
 * changes, particles come from fixed pools (nothing is created during a fight), rendering stops when the
 * page is hidden, and quality steps down by itself if a laptop can't hold the frame rate.
 */
import * as THREE from "three";
import type { HouseId } from "../data/war";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { LITE, mist, NOISE, noiseTex, storm, time } from "./material";
import { camp, cragOf, HOUSE_3D, ISLAND_R, LIVE, peaks, RUIN, shape, soldier, solid, TIERS } from "./models";
export { prepare } from "./models";

export interface CastleView { id: string; name: string; house: HouseId; level: number; built: number; damaged: boolean; aura: 0 | 1 | 2; soldiers: number; safe: boolean; mine?: boolean }
export interface Bolt { from: string | null; to: string; color: string; power: number; outcome: "hit" | "repelled"; label: string }
interface Isle {
  view: CastleView; group: THREE.Group; tiers: (THREE.Mesh | null)[]; camp: THREE.Mesh | null; house: HouseId;
  dome: THREE.Mesh; domeMat: THREE.ShaderMaterial; domeTo: number; flash: number; guards: THREE.InstancedMesh; smoke: number;
  pops: { mesh: THREE.Mesh; t: number }[]; label: HTMLDivElement; bob: number; wake: number;
}

const GAP = 62;
/** Hex spiral, so any number of islands stays compact. */
function spot(i: number): [number, number] {
  if (i === 0) return [0, 0];
  let ring = 1, k = i - 1;
  while (k >= ring * 6) { k -= ring * 6; ring++; }
  const dirs = [[0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1], [1, 0]];
  let q = ring, r = 0;
  outer: for (let s = 0; s < 6; s++) for (let j = 0; j < ring; j++) { if (k-- === 0) break outer; q += dirs[(s + 1) % 6][0]; r += dirs[(s + 1) % 6][1]; }
  // turned half a step so no neighbour sits straight behind the castle in view
  const x = GAP * (q + r / 2), z = GAP * r * 0.866;
  return [x * 0.88 - z * 0.475, x * 0.475 + z * 0.88];
}
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** A shield charm: a thin shell of light with drifting filaments, brightest where you look along it. */
const DOME = {
  uniforms: { c: { value: new THREE.Color() }, o: { value: 0 }, t: { value: 0 }, f: { value: 0 } },
  vertexShader: "varying vec3 n; varying vec3 v; varying vec3 p; void main(){ n=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.); v=normalize(-m.xyz); p=position; gl_Position=projectionMatrix*m; }",
  fragmentShader: `uniform vec3 c; uniform float o; uniform float t; uniform float f; varying vec3 n; varying vec3 v; varying vec3 p; ${NOISE}
    void main(){ float e=pow(max(0.,1.-abs(dot(n,v))),3.); vec3 q=p*.32+vec3(0.,t*.16,t*.05); float w=fbm(q*1.4+fbm(q)*2.4); float vein=pow(max(0.,1.-abs(w*2.-1.)),22.);
      float a=o*(e*.17+vein*.15*(.35+e)+.006)+f*(.12+vein*1.5+e*1.1); gl_FragColor=vec4(mix(c,vec3(.85,.95,1.),vein*.5+f*.4)*a*1.7,0.); }`,
};
/** Night sky: moon, stars, wind-torn cloud, and lightning inside the cloud during the final battle. */
const SKY = {
  vertexShader: "varying vec3 d; void main(){ d=position; vec4 q=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=q.xyww; }",
  fragmentShader: `varying vec3 d; uniform float t; uniform float s; uniform vec3 moon; ${NOISE}
    void main(){ vec3 v=normalize(d); float h=v.y; vec3 c=mix(vec3(.070,.092,.130),vec3(.007,.011,.022),smoothstep(-.02,.6,h)); c=mix(c,mix(vec3(.17,.075,.06),vec3(.030,.012,.022),smoothstep(-.02,.6,h)),clamp(s,0.,1.)*.75);
      float md=dot(v,moon); float disc=smoothstep(.99935,.9995,md); float face=disc>0.?.72+.4*fbm(v*42.):1.;
      vec3 g=floor(v*210.); float st=step(.9965,h31(g))*smoothstep(.62,.0,length(fract(v*210.)-.5))*h31(g+3.); c+=st*vec3(.8,.9,1.)*(.7+.5*sin(t*2.+h31(g)*40.))*smoothstep(.0,.25,h);
      vec2 u=v.xz/(abs(h)+.18); float cl=fb2(vec3(u*1.15+t*.008,t*.012)); cl=smoothstep(.40,.80,cl+.10*vn(vec3(u*4.5-t*.02,1.)))*smoothstep(-.02,.16,h);
      c+=pow(max(md,0.),900.)*.55*vec3(.75,.85,1.)+pow(max(md,0.),40.)*.13*vec3(.55,.68,.95); c=mix(c,vec3(2.3,2.4,2.5)*face,disc);
      vec3 cc=mix(vec3(.024,.031,.046),vec3(.30,.36,.47),pow(max(md,0.),18.)*.75); cc=mix(cc,vec3(.11,.045,.04),clamp(s,0.,1.)*.7); c=mix(c,cc,cl*.9);
      c+=max(s-1.,0.)*vec3(.7,.75,1.)*(.25+cl*1.3); gl_FragColor=vec4(c,1.); }`,
};
/** Drifting sheets of mist. */
const MIST = {
  vertexShader: "varying vec3 w; varying vec2 u; void main(){ u=uv; vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }",
  fragmentShader: `varying vec3 w; varying vec2 u; uniform float t; uniform vec3 c; uniform float o; ${NOISE}
    void main(){ float n=fb2(vec3(w.xz*.028+vec2(t*.03,t*.012),w.y+t*.03)); n=smoothstep(.36,.78,n); float e=smoothstep(.5,.28,length(u-.5)); gl_FragColor=vec4(c*(.75+.55*n),n*e*o); }`,
};
/** The mist floor. Uses the same formula as the foot of each crag, so rock dissolves into it with no edge. */
const FLOOR = {
  vertexShader: "varying vec3 w; void main(){ vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }",
  fragmentShader: `varying vec3 w; uniform float t; uniform vec3 c; ${NOISE}
    void main(){ float d=fb2(vec3(w.xz*.045,t*.05)); float far=smoothstep(120.,235.,length(w.xz-cameraPosition.xz)); gl_FragColor=vec4(mix(c*(.55+.6*d),vec3(.056,.074,.106),far),1.); }`,
};
/** Last pass: filmic tone curve, cool shadows and warm lights, vignette and a breath of grain. */
const GRADE = {
  uniforms: { tDiffuse: { value: null }, t: { value: 0 }, flash: { value: 0 } },
  vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float t; uniform float flash; varying vec2 u;
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    void main(){ vec3 c=min(max(texture2D(tDiffuse,u).rgb,0.),40.)*(1.35+flash); c=aces(c); float l=dot(c,vec3(.3,.6,.1)); c=mix(c*vec3(.93,.99,1.07),c*vec3(1.07,1.,.90),smoothstep(.08,.6,l)); c=pow(c,vec3(1./2.2));
      vec2 q=u-.5; c*=1.-dot(q,q)*.75; c+=(fract(sin(dot(u*vec2(1920.,1080.)+t,vec2(12.9898,78.233)))*43758.5453)-.5)*.022; gl_FragColor=vec4(c,1.); }`,
};
const MAX_P = 900;
export interface RealmOpts { interactive?: boolean; labels?: boolean; onPick?: (id: string) => void; spin?: boolean }
/** How far quality was stepped down on this device in the last day. */
const savedLevel = () => { try { const [n, t] = (localStorage.getItem("ctp:gfx") ?? "0:0").split(":").map(Number); return Date.now() - t < 864e5 ? Math.min(4, n || 0) : 0; } catch { return 0; } };
let parked: Realm | null = null;
/** Takes the world waiting from the last page, or makes one. */
export function enter(host: HTMLElement, opts: RealmOpts): Realm { const r = parked; parked = null; if (r) { r.attach(host, opts); return r; } return new Realm(host, opts); }
export function leave(r: Realm) { r.detach(); if (parked) r.dispose(); else parked = r; }

export class Realm {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(32, 1, 1, 1500);
  private sun = new THREE.DirectionalLight("#bfcce4", 3.7);
  private spark = new THREE.PointLight("#ffffff", 0, 60, 1.6);
  private composer: EffectComposer; private bloom: UnrealBloomPass; private grade: ShaderPass; private skyMat: THREE.ShaderMaterial; private mists: THREE.Mesh[] = []; private flash = 0; private gloom = 0; private strike = 0; private quake = 0;
  private isles = new Map<string, Isle>();
  private order: string[] = [];
  private labels = document.createElement("div");
  private target = new THREE.Vector3(); private dist = 62; private yaw = 0.5; private pitch = 0.3;
  private move: { a: THREE.Vector3; b: THREE.Vector3; d0: number; d1: number; p0: number; p1: number; t: number; dur: number; done: () => void; y0?: number; y1?: number } | null = null;
  private focused: string | null = null;
  private raf = 0; private last = 0; private clock = 0;
  private quality: number;
  private points: THREE.Points; private pData = Array.from({ length: MAX_P }, () => ({ life: 0, max: 1, v: new THREE.Vector3(), g: 0, size: 1, smoke: 0 })); private pNext = 0;
  private chunks: THREE.InstancedMesh; private cData = Array.from({ length: 40 }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3() })); private cNext = 0;
  private bolts: { b: Bolt; a: THREE.Vector3; z: THREE.Vector3; t: number; dur: number; orb: THREE.Mesh; done: () => void }[] = [];
  private rings: { m: THREE.Mesh; t: number }[] = [];
  private ro: ResizeObserver; private still: boolean; private drag: { x: number; y: number; moved: number; ids: Map<number, [number, number]>; pinch: number } | null = null;
  private dummy = new THREE.Object3D(); private tmp = new THREE.Vector3(); private col = new THREE.Color();
  private shiftX = 0; private seen = true; private io: IntersectionObserver; private dead = false;
  private far!: THREE.Mesh; private skip = 0;
  /** Room taken by panels at the bottom of the view (pixels), so the castle sits above them. */
  inset = 0; insetX = 0;

  private ready = false; private seenAt = 0; private rafAvg = 0; private rafN = 0; private strain = 0; private level = 0; private host!: HTMLElement; private opts: RealmOpts = {};

  constructor(host: HTMLElement, opts: RealmOpts = {}) {
    this.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.quality = LITE ? 0.6 : Math.min(devicePixelRatio || 1, 1.5);
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.NoToneMapping; this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setPixelRatio(this.quality);
    const el = this.renderer.domElement;
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV; // the check makes the page wait for the graphics driver
    Object.assign(el.style, { display: "block", width: "100%", height: "100%", opacity: "0", transition: "opacity .45s" });
    Object.assign(this.labels.style, { position: "absolute", inset: "0", overflow: "hidden", pointerEvents: "none" });
    this.scene.add(new THREE.HemisphereLight("#62759a", "#1e1a1e", 0.66), this.spark);
    this.scene.fog = new THREE.FogExp2("#121c30", 0.004);
    this.skyMat = new THREE.ShaderMaterial({ ...SKY, uniforms: { uN: noiseTex, t: time, s: storm, moon: { value: new THREE.Vector3(-0.68, 0.125, -0.72).normalize() } }, side: THREE.BackSide, depthWrite: false });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), this.skyMat); sky.frustumCulled = false; sky.renderOrder = 10 /* last, so it is only worked out where nothing covers it */; this.scene.add(sky);
    this.far = new THREE.Mesh(peaks(), new THREE.MeshLambertMaterial({ color: "#3b4352", fog: false })); this.far.frustumCulled = false; this.far.renderOrder = 8; this.scene.add(this.far);
    (this.far.material as THREE.Material).onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 q;").replace("#include <begin_vertex>", "#include <begin_vertex>\nq=position;"); sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 q;").replace("#include <opaque_fragment>", "#include <opaque_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb*(1.+smoothstep(4.,24.,q.y)*1.6),vec3(.056,.074,.106),clamp(length(q.xz)/700.+smoothstep(10.,-16.,q.y),0.,1.));"); };
    for (const [y, o] of (LITE ? [[-10, 0.45]] : [[-7, 0.22], [-9.5, 0.42], [-12, 0.62]])) { const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...MIST, uniforms: { uN: noiseTex, t: time, c: mist, o: { value: o } }, transparent: true, depthWrite: false })); m.position.y = y; m.renderOrder = 3; this.mists.push(m); this.scene.add(m); }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...FLOOR, uniforms: { uN: noiseTex, t: time, c: mist } })); floor.position.y = -15; floor.renderOrder = 9; this.mists.push(floor); this.scene.add(floor);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.06;
    this.scene.add(this.sun, this.sun.target);
    // particle pool: one draw call for every spark, puff of smoke and coin
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_P * 3).fill(-999), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(MAX_P * 3), 3));
    g.setAttribute("s", new THREE.BufferAttribute(new Float32Array(MAX_P), 1));
    g.setAttribute("k", new THREE.BufferAttribute(new Float32Array(MAX_P), 1));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexColors: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: "attribute float s; attribute float k; varying vec3 c; varying float w; varying float sm; void main(){ c=color; w=s>0.?1.:0.; sm=k; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=min(400.,s*1500./-m.z); gl_Position=projectionMatrix*m; }",
      fragmentShader: "varying vec3 c; varying float w; varying float sm; void main(){ float d=length(gl_PointCoord-.5); if(d>.5||w<.5) discard; float a=smoothstep(.5,.0,d); if(sm>0.) gl_FragColor=vec4(c*a*sm*.5,a*sm*.5); else gl_FragColor=vec4(c*a*a*3.2,0.); }" }));
    this.points.frustumCulled = false;
    this.chunks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.26, 0), new THREE.MeshStandardMaterial({ roughness: 1 }), 40);
    this.chunks.frustumCulled = false;
    this.scene.add(this.points, this.chunks);
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: LITE ? 0 : devicePixelRatio > 1.2 ? 2 : 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.75, 0.9); this.composer.addPass(this.bloom); this.bloom.enabled = !LITE;
    this.grade = new ShaderPass(GRADE); this.composer.addPass(this.grade);
    this.ro = new ResizeObserver(() => this.resize());
    this.io = new IntersectionObserver((es) => { this.seen = es[es.length - 1].isIntersecting; this.wake(); });
    document.addEventListener("visibilitychange", this.wake);
    this.controls(el);
    // start at the quality this device settled on last time
    if (!LITE) for (let n = savedLevel(); n > 0; n--) this.degrade(false);
    this.attach(host, opts);
  }
  /** Moves the world into a page. It stays alive between pages, so changing page costs nothing. */
  attach(host: HTMLElement, opts: RealmOpts) {
    this.host = host; this.opts = opts; const el = this.renderer.domElement;
    el.style.touchAction = opts.interactive ? "none" : "auto"; el.style.pointerEvents = opts.interactive ? "" : "none";
    this.inset = this.insetX = this.shiftX = 0; this.gloom = 0; storm.value = 0; this.focused = null; this.yaw = 0.5; this.seen = true; this.rafN = 0;
    host.append(el, this.labels); this.ro.observe(host); this.io.observe(host); this.resize(); this.wake();
  }
  detach() {
    cancelAnimationFrame(this.raf); this.raf = 0; this.ro.disconnect(); this.io.disconnect(); this.seen = false; this.drag = null;
    this.move?.done(); this.move = null; for (const b of this.bolts) { this.scene.remove(b.orb); b.done(); } this.bolts = [];
    this.pData.forEach((d) => { d.life = 0; }); (this.points.geometry.getAttribute("s").array as Float32Array).fill(0); this.cData.forEach((c) => { c.life = 0; });
    this.rings.forEach((r) => { r.t = 1; r.m.visible = false; }); this.flash = this.quake = this.strike = 0;
    this.renderer.domElement.remove(); this.labels.remove();
  }
  /** Prepares the shaders in the background, then fades the world in. */
  async show() {
    if (!this.ready) {
      // one hidden mesh for the scorched stone, so the first hit of the game doesn't stall
      const warm = new THREE.Mesh(shape("soldier", soldier, "gryffindor"), RUIN); warm.visible = false; this.scene.add(warm);
      this.renderer.setRenderTarget(this.composer.renderTarget1);
      const job = this.renderer.compileAsync(this.scene, this.cam); this.renderer.setRenderTarget(null);
      await Promise.race([job.catch(() => {}), new Promise((r) => setTimeout(r, 6000))]);
      if (this.dead) return; this.ready = true;
    }
    this.renderer.domElement.style.opacity = "1"; this.dirty();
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
    group.add(solid(cragOf(v.id)));
    const domeMat = new THREE.ShaderMaterial({ ...DOME, uniforms: { ...THREE.UniformsUtils.clone(DOME.uniforms), uN: noiseTex }, transparent: true, depthWrite: false, side: LITE ? THREE.FrontSide : THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(13.4, 56, 36), domeMat);
    dome.scale.y = 1.25; dome.position.y = -1.5; dome.visible = false; dome.renderOrder = 5;
    const guards = new THREE.InstancedMesh(shape("soldier", soldier, v.house), LIVE, 10); guards.count = 0; guards.castShadow = false;
    group.add(dome, guards);
    this.scene.add(group);
    const label = document.createElement("div"); label.className = "isle-label"; this.labels.appendChild(label);
    return { view: { ...v, built: -1 }, group, tiers: TIERS.map(() => null), camp: null, house: v.house, dome, domeMat, domeTo: 0, flash: 0, guards, smoke: 0, pops: [], label, bob: this.isles.size * 1.7, wake: 0 };
  }
  private update(i: Isle, v: CastleView) {
    const H = HOUSE_3D[v.house], old = i.view, first = old.built < 0;
    if (i.house !== v.house) {
      i.tiers.forEach((m, k) => { if (m) { i.group.remove(m); i.tiers[k] = null; } });
      if (i.camp) { i.group.remove(i.camp); i.camp = null; }
      i.guards.geometry = shape("soldier", soldier, v.house); i.house = v.house;
    }
    TIERS.forEach((make, k) => {
      if (k < v.built && !i.tiers[k]) {
        const m = solid(shape(`tier${k}`, make, v.house)); i.tiers[k] = m; i.group.add(m);
        if (!first && !this.still) { m.scale.set(1, 0.01, 1); i.pops.push({ mesh: m, t: 0 }); this.burst(this.tmp.copy(i.group.position).setY(1), 40, ["#ffd9a0", "#ffb45a"], 9, 1.2, -1); this.burst(this.tmp.copy(i.group.position).setY(0.5), 26, ["#3d3a3c"], 6, 2, 0.6, 0.5); }
      }
      const m = i.tiers[k];
      if (m) {
        // A knocked-out tier looks scorched until it is repaired.
        m.material = k >= v.level ? RUIN : LIVE;
      }
    });
    if (v.built === 0 && !i.camp) { i.camp = solid(shape("camp", camp, v.house)); i.group.add(i.camp); }
    if (v.built > 0 && i.camp) { i.group.remove(i.camp); i.camp = null; }
    i.domeMat.uniforms.c.value.set("#5aa8ff"); i.domeTo = v.aura === 0 ? 0 : v.aura === 1 ? 0.5 : 1;
    i.guards.count = Math.min(10, v.soldiers > 0 ? Math.max(1, Math.round(v.soldiers / 12)) : 0);
    if (old.name !== v.name || old.level !== v.level || old.safe !== v.safe || first || old.house !== v.house) {
      i.label.replaceChildren();
      const lv = document.createElement("b"); lv.textContent = String(v.level); lv.style.background = H.flag;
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
    this.fitSun(i.group.position, 19);
    const tall = [2.4, 3.6, 5.4, 7.4, 9.4, 11.6][i.view.built] ?? 3;
    return this.fly(new THREE.Vector3(i.group.position.x, tall, i.group.position.z), (this.portrait() ? 74 : 42) + tall * (this.portrait() ? 1.4 : 1.7), 0.115, dur);
  }
  /** Opening shot: sweeps in over the mist and settles on one castle. */
  async intro(id: string) {
    await this.focus(id, 0); if (this.still || LITE) return;
    const d = this.dist, p = this.pitch, y = this.yaw, b = this.target.clone();
    const a = b.clone().add(new THREE.Vector3(0, 14, 0));
    this.move = { a, b, d0: d * 2.3, d1: d, p0: 0.42, p1: p, t: 0, dur: 3.4, done: () => {}, y0: y - 1.15, y1: y }; this.wake();
  }
  private portrait() { return this.host.clientHeight > this.host.clientWidth * 1.05; }
  overview(now = false, dur = 1.1): Promise<void> {
    this.focused = null;
    const b = new THREE.Box3();
    for (const i of this.isles.values()) b.expandByPoint(i.group.position);
    if (b.isEmpty()) return Promise.resolve();
    const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
    const aspect = Math.max(0.4, this.host.clientWidth / Math.max(1, this.host.clientHeight));
    const reach = Math.max((s.x + s.z) * 0.72 / aspect, (s.x + s.z) * 0.5) + 44;
    this.fitSun(c, Math.max(s.x, s.z) / 2 + 20);
    return this.fly(c.setY(0), Math.min(520, reach * 1.36), 0.46, now ? 0 : dur);
  }
  private fitSun(c: THREE.Vector3, r: number) {
    this.sun.position.set(c.x - 34, 46, c.z + 26); this.sun.target.position.copy(c); this.sun.target.updateMatrixWorld();
    const s = this.sun.shadow.camera; s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = 150 + r; s.updateProjectionMatrix();
    this.dirty();
  }
  private fly(to: THREE.Vector3, dist: number, pitch: number, dur: number): Promise<void> {
    this.move?.done();
    if (dur <= 0 || this.still) { this.target.copy(to); this.dist = dist; this.pitch = pitch; this.move = null; this.wake(); return Promise.resolve(); }
    if (LITE) dur *= 0.6;
    return new Promise((done) => { this.move = { a: this.target.clone(), b: to, d0: this.dist, d1: dist, p0: this.pitch, p1: pitch, t: 0, dur, done }; this.wake(); });
  }

  // ---------------------------------------------------------------- effects
  /** Plays a spell flying in and landing. Resolves on impact. */
  cast(b: Bolt): Promise<void> {
    const to = this.isles.get(b.to);
    if (!to) return Promise.resolve();
    const z = to.group.position.clone().setY(b.outcome === "hit" ? 4.2 : 9);
    const toCam = this.tmp.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).clone();
    z.addScaledVector(toCam, b.outcome === "hit" ? 4 : 10.4);
    if (this.still) { this.land(b, z); return Promise.resolve(); }
    const from = b.from ? this.isles.get(b.from) : null;
    const a = from && from !== to && !this.focused ? from.group.position.clone().setY(13) : to.group.position.clone().addScaledVector(toCam, 34).add(new THREE.Vector3(toCam.z * 22, 13, -toCam.x * 22));
    const size = 0.16 + Math.min(1, b.power / 160) * 0.34;
    const orb = new THREE.Mesh(ORB, new THREE.MeshBasicMaterial({ color: new THREE.Color(b.color).lerp(new THREE.Color("#fff"), 0.45).multiplyScalar(5), fog: false }));
    orb.scale.setScalar(size); this.scene.add(orb);
    return new Promise((done) => { this.bolts.push({ b, a, z, t: 0, dur: 0.85, orb, done }); this.wake(); });
  }
  private land(b: Bolt, p: THREE.Vector3) {
    const i = this.isles.get(b.to)!, n = 30 + Math.min(90, b.power);
    this.spark.color.set(b.color); this.spark.position.copy(p); this.flash = 1;
    if (b.outcome === "hit") {
      this.quake = Math.min(1, 0.45 + b.power / 200);
      this.burst(p, n, [b.color, "#ffe2a8", "#ff7a22"], 13, 1.1, -8);
      this.burst(p, 40, ["#ff6a14", "#ff9d3c", "#ffcf7a"], 5, 0.8, 1.5, 0, 3.4);
      this.burst(p, 34, ["#1b1a1e", "#2a2829"], 4.2, 3, 1.2, 0.75, 6);
      const s = new THREE.Color(HOUSE_3D[i.house].stone);
      for (let k = 0; k < Math.min(26, 8 + b.power / 6); k++) { const c = this.cData[this.cNext]; this.chunks.setColorAt(this.cNext, s); this.cNext = (this.cNext + 1) % 40; c.life = 1.5; c.p.copy(p); c.v.set((Math.random() - 0.5) * 11, 5 + Math.random() * 7, (Math.random() - 0.5) * 11); c.r.set(Math.random() * 6, Math.random() * 6, 0); }
      if (this.chunks.instanceColor) this.chunks.instanceColor.needsUpdate = true;
      i.smoke = 7;
    } else {
      i.flash = 1;
      this.quake = 0.2; this.burst(p, n, ["#cfe6ff", "#6fb4ff", b.color], 11, 0.9, -4);
    }
    const ring = this.rings.find((r) => r.t >= 1) ?? { m: new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 72), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })), t: 1 };
    if (!this.rings.includes(ring)) { this.rings.push(ring); this.scene.add(ring.m); }
    ring.t = 0; ring.m.position.copy(p); (ring.m.material as THREE.MeshBasicMaterial).color.set(b.color).multiplyScalar(1.2); ring.m.visible = true;
    // the number that pops off the castle
    const el = document.createElement("div"); el.className = `hit-number ${b.outcome}`; el.textContent = b.label;
    const s = this.project(p); el.style.left = `${s.x}px`; el.style.top = `${s.y}px`;
    this.labels.appendChild(el); setTimeout(() => el.remove(), 1700);
    this.dirty();
  }
  /** Gold sparkles over a castle: buying, building, repairing. */
  sparkle(id: string, colors = ["#ffb84a", "#ffe6b0"]) { const i = this.isles.get(id); if (i && !this.still) { this.burst(this.tmp.copy(i.group.position).setY(5), 90, colors, 11, 1.6, -2); this.wake(); } }
  private burst(p: THREE.Vector3, n: number, colors: string[], speed: number, life: number, g: number, smoke = 0, size = 1) {
    const pos = this.points.geometry.getAttribute("position") as THREE.BufferAttribute, col = this.points.geometry.getAttribute("color") as THREE.BufferAttribute, kind = this.points.geometry.getAttribute("k") as THREE.BufferAttribute;
    for (let k = 0; k < n; k++) {
      const j = this.pNext; this.pNext = (this.pNext + 1) % MAX_P;
      const d = this.pData[j]; d.max = d.life = life * (0.5 + Math.random()); d.g = g; d.smoke = smoke; d.size = (0.16 + Math.random() * 0.3) * size; kind.setX(j, smoke);
      const a = Math.random() * Math.PI * 2, u = Math.random() * 1.6 - 0.6, s = speed * (0.35 + Math.random() * 0.65);
      d.v.set(Math.cos(a) * s, u * s, Math.sin(a) * s);
      pos.setXYZ(j, p.x, p.y, p.z); this.col.set(colors[k % colors.length]); col.setXYZ(j, this.col.r, this.col.g, this.col.b);
    }
    col.needsUpdate = kind.needsUpdate = true;
  }
  private project(p: THREE.Vector3) { const v = this.tmp.copy(p).project(this.cam); return { x: (v.x * 0.5 + 0.5) * this.host.clientWidth, y: (-v.y * 0.5 + 0.5) * this.host.clientHeight, behind: v.z > 1 }; }

  // ---------------------------------------------------------------- input
  private controls(el: HTMLElement) {
    const ids = new Map<number, [number, number]>();
    const gapOf = () => { const [a, b] = [...ids.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    el.addEventListener("pointerdown", (e) => { if (!this.opts.interactive) return; ids.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); this.drag = { x: e.clientX, y: e.clientY, moved: ids.size > 1 ? 99 : 0, ids, pinch: ids.size === 2 ? gapOf() : 0 }; });
    el.addEventListener("pointermove", (e) => {
      const d = this.drag; if (!d || !ids.has(e.pointerId)) return;
      const [px, py] = ids.get(e.pointerId)!; const dx = e.clientX - px, dy = e.clientY - py; ids.set(e.pointerId, [e.clientX, e.clientY]); d.moved += Math.abs(dx) + Math.abs(dy);
      if (ids.size === 2) { const g = gapOf(); if (d.pinch) this.zoom(d.pinch / g); d.pinch = g; return; }
      if (d.moved < 5) return;
      if (this.focused) { this.yaw -= dx * 0.006; this.pitch = Math.min(1.25, Math.max(0.06, this.pitch + dy * 0.004)); }
      else { const k = this.dist * 0.0011, s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.target.x += (-dx * c - dy * s * 1.4) * k; this.target.z += (dx * s - dy * c * 1.4) * k; }
      this.wake();
    });
    const up = (e: PointerEvent) => { const d = this.drag; ids.delete(e.pointerId); if (ids.size === 0) this.drag = null; if (e.type === "pointerup" && d && d.moved < 6) this.pick(e); };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", (e) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
  }
  private zoom(k: number) { this.dist = Math.min(this.focused ? 120 : 460, Math.max(26, this.dist * k)); this.wake(); }
  private pick(e: PointerEvent) {
    if (!this.opts.onPick) return;
    const r = this.host.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.cam);
    let best: { id: string; d: number } | null = null;
    for (const [id, i] of this.isles) { const s = new THREE.Sphere(this.tmp.copy(i.group.position).setY(3).clone(), ISLAND_R), h = ray.ray.intersectSphere(s, new THREE.Vector3()); if (h) { const d = h.distanceTo(this.cam.position); if (!best || d < best.d) best = { id, d }; } }
    if (best) this.opts.onPick(best.id);
  }

  // ---------------------------------------------------------------- loop
  private resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false); this.composer.setPixelRatio(this.quality); this.composer.setSize(w, h); this.bloom.setSize(w * this.quality * 0.5, h * this.quality * 0.5); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    if (!this.move) void this.focus(this.focused, 0); this.wake();
  }
  private wake = () => { if (!this.raf && this.ready && !this.dead && !document.hidden && this.seen) { this.last = this.seenAt = performance.now(); this.rafN = 0; this.raf = requestAnimationFrame(this.tick); } };
  private tick = (now: number) => {
    this.raf = 0;
    if (this.dead) return;
    const raw = (now - this.last) / 1000;
    const busy = !!this.move || this.bolts.length > 0 || this.rings.some((r) => r.t < 1) || this.flash > 0 || this.quake > 0 || !!this.drag || [...this.isles.values()].some((i) => i.pops.length);
    // Without a graphics card, a castle nobody is touching is redrawn twice a second, so buttons and menus stay quick.
    // With one, a quiet scene runs at 30 frames a second, which leaves the rest of the machine free for the page.
    const gap = (now - this.seenAt) / 1000; this.seenAt = now;
    if (!busy && raw < (LITE ? 0.5 : 0.03)) { this.watch(gap); this.raf = requestAnimationFrame(this.tick); return; }
    this.last = now;
    this.step(Math.min(LITE ? 0.12 : 0.05, raw));
    // Watch the frame rate and step quality down if this device can't keep up.
    this.watch(gap);
    if (!document.hidden && this.seen && (!this.still || busy || this.pData.some((d) => d.life > 0))) this.raf = requestAnimationFrame(this.tick);
  };
  private watch(gap: number) {
    if (LITE || gap > 2 || gap <= 0) return;
    if (++this.rafN <= 6) { this.rafAvg = 0; return; } // the first frames include one-off work
    this.rafAvg += gap; const n = this.rafN - 6, avg = this.rafAvg / n;
    // judge after 24 frames, or sooner when each one is painfully slow
    if (n >= 24 || (n >= 4 && this.rafAvg > 0.8)) { if (avg > 0.06) { this.degrade(); this.degrade(); } else if (avg <= 0.0215) this.strain = 0; else if (++this.strain >= 2) { this.strain = 0; this.degrade(); } this.rafN = 0; this.rafAvg = 0; }
  }
  private degrade(save = true) {
    if (this.level >= 5) return;
    this.level++; if (save) try { localStorage.setItem("ctp:gfx", `${this.level}:${Date.now()}`); } catch { /* private window */ }
    if (this.quality > 1) this.quality = 1;
    else if (this.composer.renderTarget1.samples > 0) { this.composer.renderTarget1.samples = this.composer.renderTarget2.samples = 0; this.composer.renderTarget1.dispose(); this.composer.renderTarget2.dispose(); this.quality = 0.85; }
    else if (this.mists.length > 2 && this.mists[0].visible) { this.mists.slice(0, -2).forEach((m) => { m.visible = false; }); }
    else if (this.bloom.enabled) { this.bloom.enabled = false; this.quality = 0.7; }
    else if (this.sun.castShadow) { this.sun.castShadow = false; this.quality = 0.55; }
    else return;
    this.renderer.setPixelRatio(this.quality); if (this.host) this.resize();
  }
  /** Advances the world by dt seconds and draws it. */
  step(dt: number) {
    this.clock += dt;
    if (this.move) {
      const m = this.move; m.t = Math.min(1, m.t + dt / m.dur); const k = ease(m.t);
      this.target.lerpVectors(m.a, m.b, k); const hop = m.y1 !== undefined ? 0 : Math.sin(k * Math.PI) * Math.min(60, m.a.distanceTo(m.b) * 0.5);
      this.dist = m.d0 + (m.d1 - m.d0) * k + hop; this.pitch = m.p0 + (m.p1 - m.p0) * k; if (m.y1 !== undefined) this.yaw = m.y0! + (m.y1 - m.y0!) * k;
      if (m.t >= 1) { this.move = null; m.done(); }
    }
    if (this.opts.spin && !this.still && !this.drag && !LITE) this.yaw += dt * 0.035;
    const cp = Math.cos(this.pitch);
    this.cam.position.set(this.target.x + Math.sin(this.yaw) * cp * this.dist, this.target.y + Math.sin(this.pitch) * this.dist, this.target.z + Math.cos(this.yaw) * cp * this.dist);
    this.cam.lookAt(this.target);
    this.quake = Math.max(0, this.quake - dt * 1.3);
    if (this.quake > 0 && !this.still) { const q = this.quake * this.quake * this.dist * 0.012; this.cam.position.x += Math.sin(this.clock * 71) * q; this.cam.position.y += Math.sin(this.clock * 83 + 1) * q; }
    time.value = this.clock; this.grade.uniforms.t.value = this.clock % 10;
    (this.scene.fog as THREE.FogExp2).density = 0.24 / this.dist;
    this.far.position.set(this.target.x, 0, this.target.z); this.mists.forEach((m) => { m.position.x = this.target.x; m.position.z = this.target.z; });
    this.flash = Math.max(0, this.flash - dt * 1.9); this.grade.uniforms.flash.value = this.flash * this.flash * 0.5;
    // lightning, only once the final battle starts
    if (this.gloom && !this.still && Math.random() < dt * 0.16) this.strike = 1;
    this.strike = Math.max(0, this.strike - dt * 2.2); const zap = this.strike * (Math.sin(this.clock * 55) > -0.2 ? 1 : 0.25);
    storm.value += (this.gloom + zap * 0.9 - storm.value) * (zap ? 1 : Math.min(1, dt * 2)); this.sun.intensity = 3.7 + zap * 5;
    const h = this.host.clientHeight, w = this.host.clientWidth;
    this.shiftX += (this.insetX - this.shiftX) * (this.still ? 1 : Math.min(1, dt * 7));
    if (this.inset || Math.abs(this.shiftX) > 0.5) this.cam.setViewOffset(w, h, this.shiftX / 2, this.inset / 2, w, h); else if (this.cam.view?.enabled) this.cam.clearViewOffset();
    this.cam.updateMatrixWorld();

    for (const i of this.isles.values()) {
      // a neighbour standing between the camera and the castle in view would block the shot
      i.group.visible = !this.focused || !!this.move || i.view.id === this.focused || i.group.position.distanceTo(V.set(this.cam.position.x, 0, this.cam.position.z)) > this.dist * 0.92;
      for (const p of i.pops) { p.t = Math.min(1, p.t + dt / 2.2); const t = 1 - Math.pow(1 - p.t, 3); p.mesh.scale.set(1, Math.max(0.01, t), 1); this.quake = Math.max(this.quake, 0.22 * (1 - p.t)); if (Math.random() < 0.5) this.burst(V.copy(i.group.position).add(V2.set((Math.random() - 0.5) * 12, 0.5, (Math.random() - 0.5) * 12)), 1, ["#3b383a"], 2, 1.6, 0.8, 0.5, 5); if (p.t >= 1) this.dirty(); }
      if (i.pops.length) i.pops = i.pops.filter((p) => p.t < 1);
      const u = i.domeMat.uniforms; u.o.value += (i.domeTo - u.o.value) * (this.still ? 1 : Math.min(1, dt * 4)); i.flash = Math.max(0, i.flash - dt * 1.6); u.f.value = i.flash; u.t.value = this.clock;
      i.dome.visible = u.o.value > 0.01 || i.flash > 0.01;
      // soldiers march round the walls with a hop
      for (let k = 0; k < i.guards.count; k++) {
        const a = (k / i.guards.count) * Math.PI * 2 + this.clock * 0.035, R = 9.75;
        this.dummy.position.set(Math.sin(a) * R, -0.02 + Math.abs(Math.sin(this.clock * 4 + k)) * 0.03, Math.cos(a) * R); this.dummy.rotation.set(0, a - Math.PI / 2, Math.sin(this.clock * 4 + k) * 0.03); this.dummy.scale.setScalar(1.25); this.dummy.updateMatrix(); i.guards.setMatrixAt(k, this.dummy.matrix);
      }
      if (i.guards.count) i.guards.instanceMatrix.needsUpdate = true;
      if (i.view.damaged || i.smoke > 0) { i.smoke = Math.max(0, i.smoke - dt); if (!this.still && Math.random() < dt * (i.smoke > 0 ? 22 : 7)) this.burst(this.tmp.copy(i.group.position).add(V.set((Math.random() - 0.5) * 7, 2.5 + Math.random() * 3, (Math.random() - 0.5) * 7)), 1, ["#1d1b1f"], 0.8, 4.5, 1.5, 0.55, 7); }
      if (this.opts.labels !== false) {
        const s = this.project(V.copy(i.group.position).add(V2.set(0, [8, 11, 13, 18, 25, 32][i.view.built] ?? 14, 0)));
        const show = !s.behind && (!this.focused || !!this.move);
        i.label.style.opacity = show ? "1" : "0"; if (show) i.label.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-50%)`;
      } else i.label.style.opacity = "0";
    }
    for (const b of this.bolts) {
      b.t = Math.min(1, b.t + dt / b.dur);
      const k = b.t * b.t * (1.6 - 0.6 * b.t);
      b.orb.position.lerpVectors(b.a, b.z, k); b.orb.position.y += Math.sin(k * Math.PI) * 7;
      this.burst(b.orb.position, 9, [b.b.color, b.b.color, "#ffffff"], 1.5, 0.7, -0.5);
      this.spark.color.set(b.b.color); this.spark.position.copy(b.orb.position); this.spark.intensity = 170;
      if (b.t >= 1) { this.scene.remove(b.orb); (b.orb.material as THREE.Material).dispose(); this.land(b.b, b.z); b.done(); }
    }
    if (!this.bolts.length || this.flash) this.spark.intensity = this.flash * this.flash * 620;
    if (this.bolts.length) this.bolts = this.bolts.filter((b) => b.t < 1);
    for (const r of this.rings) if (r.t < 1) { r.t = Math.min(1, r.t + dt / 0.7); r.m.scale.setScalar(0.5 + r.t * 13); r.m.quaternion.copy(this.cam.quaternion); (r.m.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - r.t) * (1 - r.t); if (r.t >= 1) r.m.visible = false; }
    const pos = this.points.geometry.getAttribute("position") as THREE.BufferAttribute, sz = this.points.geometry.getAttribute("s") as THREE.BufferAttribute;
    this.pData.forEach((d, j) => { if (d.life <= 0) return; d.life -= dt; d.v.y += d.g * dt; d.v.multiplyScalar(1 - dt * 1.4); pos.setXYZ(j, pos.getX(j) + d.v.x * dt, pos.getY(j) + d.v.y * dt, pos.getZ(j) + d.v.z * dt); sz.setX(j, d.life > 0 ? (d.smoke ? d.size * (1.5 - d.life / d.max) * Math.min(1, d.life) : d.size * Math.min(1, (d.life / d.max) * 1.6)) * (this.renderer.getPixelRatio() * h / 900) : 0); });
    pos.needsUpdate = sz.needsUpdate = true;
    this.cData.forEach((c, j) => { if (c.life > 0) { c.life -= dt; c.v.y -= 20 * dt; c.p.addScaledVector(c.v, dt); this.dummy.position.copy(c.p); this.dummy.rotation.set(c.r.x + this.clock * 5, c.r.y, this.clock * 4); this.dummy.scale.setScalar(Math.max(0, Math.min(1, c.life * 2))); } else { this.dummy.position.set(0, -999, 0); this.dummy.scale.setScalar(0); } this.dummy.updateMatrix(); this.chunks.setMatrixAt(j, this.dummy.matrix); });
    this.chunks.instanceMatrix.needsUpdate = true;
    this.embers(dt);
    this.composer.render(dt);
  }
  /** A few sparks always rise from the braziers of the castle in view. */
  private embers(dt: number) {
    const i = this.focused ? this.isles.get(this.focused) : null;
    if (!i || this.still || Math.random() > dt * 14) return;
    const s = Math.random() < 0.5 ? -1 : 1; this.burst(V.copy(i.group.position).add(V2.set(s * 1.4, 1.6, 10.2)), 1, [HOUSE_3D[i.house].fire, "#ffb45a"], 0.5, 2.6, 1.3, 0, 0.45);
  }
  /** 0 = clear night, 1 = the storm of the final battle. */
  setGloom(g: number) { this.gloom = g; this.wake(); }
  dispose() {
    this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.io.disconnect(); document.removeEventListener("visibilitychange", this.wake); this.move?.done(); this.bolts.forEach((b) => b.done());
    this.composer.dispose(); this.renderer.dispose(); this.renderer.domElement.remove(); this.labels.remove();
  }
}
const ORB = new THREE.IcosahedronGeometry(1, 2);
const V = new THREE.Vector3(), V2 = new THREE.Vector3();
