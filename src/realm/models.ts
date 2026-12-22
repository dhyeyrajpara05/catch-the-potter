/**
 * The castles, modelled in code: an original gothic design built from towers, naves, buttresses and spires.
 * Each function returns shapes tagged with a surface kind; `bake` merges them into one mesh.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { HouseId } from "../data/war";
import { KIND, world } from "./material";

type K = keyof typeof KIND;
type Part = THREE.BufferGeometry;
export const HOUSE_3D: Record<HouseId, { roof: string; flag: string; trim: string; fire: string; stone: string }> = {
  gryffindor: { roof: "#5a2c25", flag: "#8f1414", trim: "#c08a32", fire: "#ff5a14", stone: "#a79a87" },
  slytherin: { roof: "#2c4a40", flag: "#0d5a35", trim: "#a9b4b6", fire: "#20ff86", stone: "#8f9892" },
  ravenclaw: { roof: "#2c3d62", flag: "#17348a", trim: "#a87a4c", fire: "#3c8cff", stone: "#959cab" },
  hufflepuff: { roof: "#5c4526", flag: "#b98a12", trim: "#d0a03a", fire: "#ffb01c", stone: "#aca189" },
};
type H = (typeof HOUSE_3D)[HouseId];

const col = new THREE.Color();
let salt = 1;
const rnd = () => { salt = (salt * 16807) % 2147483647; return salt / 2147483647; };
function tag(g: Part, kind: K, hex: string, seed = rnd()): Part {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute("uv");
  const c = n.getAttribute("position").count; col.set(hex);
  const cs = new Float32Array(c * 3); for (let i = 0; i < c; i++) { cs[i * 3] = col.r; cs[i * 3 + 1] = col.g; cs[i * 3 + 2] = col.b; }
  n.setAttribute("color", new THREE.BufferAttribute(cs, 3));
  n.setAttribute("kind", new THREE.BufferAttribute(new Float32Array(c).fill(KIND[kind]), 1));
  n.setAttribute("seed", new THREE.BufferAttribute(new Float32Array(c).fill(seed), 1));
  // Distance along the wall, so stone courses run evenly round towers as well as along flat walls.
  const p = n.getAttribute("position"), nm = n.getAttribute("normal"), lu = new Float32Array(c), round = /Cylinder|Cone|Lathe/.test(g.type);
  const P = p.array as Float32Array, N = nm.array as Float32Array;
  for (let i = 0; i < c; i += 3) {
    if (!round) { for (let k = i; k < i + 3; k++) lu[k] = Math.abs(N[k * 3]) > Math.abs(N[k * 3 + 2]) ? P[k * 3 + 2] : P[k * 3]; continue; }
    let r = 0, a0 = 0;
    for (let k = i; k < i + 3; k++) r = Math.max(r, Math.hypot(P[k * 3], P[k * 3 + 2]));
    for (let k = i; k < i + 3; k++) { let t = Math.atan2(P[k * 3], P[k * 3 + 2]); if (k === i) a0 = t; else if (t - a0 > Math.PI) t -= Math.PI * 2; else if (a0 - t > Math.PI) t += Math.PI * 2; lu[k] = t * r; }
  }
  n.setAttribute("lu", new THREE.BufferAttribute(lu, 1));
  return n;
}
const at = (g: Part, x: number, y: number, z: number, ry = 0) => { if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
const all = (ps: Part[], x: number, y: number, z: number, ry = 0) => ps.map((p) => at(p, x, y, z, ry));
const box = (w: number, h: number, d: number, kind: K, c: string) => at(tag(new THREE.BoxGeometry(w, h, d), kind, c), 0, h / 2, 0);
const cyl = (top: number, bot: number, h: number, kind: K, c: string, seg = 20, open = false) => at(tag(new THREE.CylinderGeometry(top, bot, h, seg, 1, open), kind, c), 0, h / 2, 0);

/** A steep spire that flares at the eaves, as real slate roofs do. */
function spire(r: number, h: number, c: string, seg = 20): Part {
  const pts = [[r * 1.16, 0], [r * 1.0, h * 0.05], [r * 0.78, h * 0.2], [r * 0.4, h * 0.56], [r * 0.12, h * 0.88], [0.012, h]].map(([x, y]) => new THREE.Vector2(x, y));
  return tag(new THREE.LatheGeometry(pts, seg), "slate", c);
}
const finial = (y: number, c: string, s = 1): Part[] => [at(cyl(0.012 * s, 0.03 * s, 0.7 * s, "metal", c, 6), 0, y - 0.08, 0), at(tag(new THREE.SphereGeometry(0.06 * s, 8, 6), "metal", c), 0, y + 0.16 * s, 0)];
/** A pointed gothic arch outline. */
function arch(w: number, h: number) {
  const s = new THREE.Shape(), k = h - w * 0.95;
  s.moveTo(-w / 2, 0); s.lineTo(-w / 2, k); s.quadraticCurveTo(-w / 2, h - w * 0.28, 0, h); s.quadraticCurveTo(w / 2, h - w * 0.28, w / 2, k); s.lineTo(w / 2, 0); s.closePath(); return s;
}
/** A lit lancet window with its stone surround, facing +z. */
function lancet(w: number, h: number, stone: string, bars = 1): Part[] {
  const out: Part[] = [];
  const outer = arch(w * 1.42, h * 1.12); const hole = arch(w, h); outer.holes.push(new THREE.Path(hole.getPoints(5).map((p) => new THREE.Vector2(p.x, p.y + h * 0.04))));
  out.push(tag(new THREE.ExtrudeGeometry(outer, { depth: 0.09, bevelEnabled: false, curveSegments: 5 }), "trim", stone));
  out.push(at(tag(new THREE.ShapeGeometry(hole, 5), "glass", "#ffffff"), 0, h * 0.04, 0.025));
  for (let i = 1; i <= bars; i++) out.push(at(box(0.028, h * 0.9, 0.06, "trim", stone), -w / 2 + (w * i) / (bars + 1), h * 0.04, 0.03));
  return out;
}
/** Windows set around a round tower. */
const ring = (r: number, y: number, n: number, w: number, h: number, stone: string, off = 0): Part[] =>
  Array.from({ length: n }, (_, i) => { const a = off + (i / n) * Math.PI * 2; return all(lancet(w, h, stone, 0), Math.sin(a) * r, y, Math.cos(a) * r, a); }).flat();
const teeth = (r: number, y: number, n: number, c: string, s = 1): Part[] =>
  Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return at(box((Math.PI * r) / n * 1.1, 0.3 * s, 0.13, "stone", c), Math.sin(a) * r, y, Math.cos(a) * r, a); });
const corbels = (r: number, y: number, n: number, c: string): Part[] =>
  Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return at(box(0.09, 0.24, 0.2, "trim", c), Math.sin(a) * r, y, Math.cos(a) * r, a); });
const pinnacle = (h: number, H: H, s = 0.2): Part[] => [box(s, h, s, "stone", H.stone), at(box(s * 1.35, 0.07, s * 1.35, "trim", H.stone), 0, h, 0), at(spire(s * 0.62, s * 5, H.roof, 4).rotateY(Math.PI / 4), 0, h + 0.07, 0)];

interface T { seg?: number; roof?: number; rows?: [number, number][]; w?: number; crown?: boolean; belts?: number[]; dark?: boolean }
/** A tower: battered foot, string courses, corbelled wall-walk, battlements and spire. */
function tower(x: number, z: number, r: number, h: number, H: H, o: T = {}): Part[] {
  const seg = o.seg ?? 22, st = H.stone, out: Part[] = [cyl(r * 1.0, r * 1.05, h, "stone", st, seg), cyl(r * 1.06, r * 1.34, h * 0.13, "stone", st, seg)];
  for (const b of o.belts ?? [0.36, 0.68]) out.push(at(cyl(r * 1.09, r * 1.06, 0.1, "trim", st, seg), 0, h * b, 0));
  if (o.crown !== false) {
    const R = r * 1.24;
    out.push(...corbels(r * 1.1, h - 0.52, Math.round(r * 18), st), at(cyl(R, R, 0.42, "stone", st, seg), 0, h - 0.3, 0), ...teeth(R - 0.05, h + 0.1, Math.max(7, Math.round(r * 9)), st), at(cyl(r * 0.92, r * 0.92, 0.7, "stone", st, seg), 0, h, 0), ...ring(r * 0.92, h + 0.12, Math.max(4, Math.round(r * 6)), 0.13, 0.42, st));
  }
  const ry = o.crown === false ? h : h + 0.68, rr = o.crown === false ? r * 1.1 : r * 0.98, rh = o.roof ?? r * 4.1;
  out.push(at(spire(rr, rh, H.roof, seg), 0, ry, 0), ...finial(ry + rh, H.trim, 0.7 + r * 0.4).map((p) => at(p, 0, 0, 0)));
  for (const [y, n] of o.rows ?? [[0.45, 3], [0.74, 4]]) out.push(...ring(r * 1.015, h * y, n, o.w ?? 0.17 + r * 0.05, 0.55 + r * 0.16, st, y * 9));
  return all(out, x, 0, z);
}
/** A long gabled building along z: buttresses with pinnacles, tall windows, dormers and a rose window. */
function nave(w: number, h: number, d: number, roofH: number, H: H, bays: number): Part[] {
  const st = H.stone, out: Part[] = [box(w, h, d, "stone", st), at(box(w + 0.16, 0.14, d + 0.16, "trim", st), 0, h - 0.06, 0), box(w + 0.3, 0.5, d + 0.3, "stone", st)];
  const prof = new THREE.Shape(); prof.moveTo(-w / 2 - 0.16, 0); prof.lineTo(-w * 0.2, roofH * 0.62); prof.lineTo(0, roofH); prof.lineTo(w * 0.2, roofH * 0.62); prof.lineTo(w / 2 + 0.16, 0); prof.closePath();
  const roof = new THREE.ExtrudeGeometry(prof, { depth: d - 0.3, bevelEnabled: false }); roof.translate(0, h, -d / 2 + 0.15); out.push(tag(roof, "slate", H.roof));
  for (const s of [1, -1]) {
    const g = new THREE.Shape(); g.moveTo(-w / 2 - 0.05, 0); g.lineTo(0, roofH * 1.12); g.lineTo(w / 2 + 0.05, 0); g.closePath();
    const wall = new THREE.ExtrudeGeometry(g, { depth: 0.24, bevelEnabled: false }); wall.translate(0, h, s > 0 ? d / 2 - 0.24 : -d / 2); out.push(tag(wall, "stone", st));
    const R = Math.min(w * 0.23, 0.72), face: Part[] = [at(tag(new THREE.TorusGeometry(R, 0.07, 6, 22), "trim", st), 0, h + roofH * 0.26, 0.05), at(tag(new THREE.CircleGeometry(R, 22), "glass", "#fff", 0.71), 0, h + roofH * 0.26, 0.03)];
    for (let i = 0; i < 6; i++) face.push(at(tag(new THREE.BoxGeometry(R * 2, 0.035, 0.05).rotateZ((i * Math.PI) / 6), "trim", st), 0, h + roofH * 0.26, 0.05));
    for (const x of [-w * 0.27, 0, w * 0.27]) face.push(...all(lancet(w * 0.17, h * (x ? 0.62 : 0.74), st, 1), x, h * 0.13, 0));
    out.push(...all(face, 0, 0, s * (d / 2 + 0.005), s > 0 ? 0 : Math.PI).map((p) => p), ...all(finial(h + roofH * 1.12, H.trim), 0, 0, s * (d / 2 - 0.12)));
    for (const x of [-1, 1]) out.push(...all(pinnacle(h + 0.75, H, 0.3), x * (w / 2 + 0.06), 0, s * (d / 2 - 0.1)));
  }
  const step = d / bays;
  for (let i = 0; i < bays; i++) for (const s of [-1, 1]) {
    const z = -d / 2 + step * (i + 0.5), ry = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    out.push(...all(lancet(step * 0.44, h * 0.68, st, 1), s * (w / 2 + 0.005), h * 0.17, z, ry));
    if (i) { const b: Part[] = [box(0.2, h * 0.6, 0.62, "stone", st), at(box(0.18, h * 0.32, 0.36, "stone", st), 0, h * 0.58, -0.12), ...all(pinnacle(0.5, H, 0.17), 0, h * 0.9, -0.14)]; out.push(...all(b, s * (w / 2 + 0.2), 0, z - step / 2, ry)); }
    if (i % 2 === 0) { const dm: Part[] = [box(0.36, 0.5, 0.5, "stone", st), at(tag(new THREE.ConeGeometry(0.36, 0.62, 4).rotateY(Math.PI / 4), "slate", H.roof), 0, 0.8, 0), ...all(lancet(0.17, 0.36, st, 0), 0, 0.06, 0.255)]; out.push(...all(dm, s * w * 0.3, h + roofH * 0.2, z, ry)); }
  }
  return out;
}
/** A long house banner hanging down a wall, facing +z. */
function banner(w: number, h: number, H: H): Part[] {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, -h * 0.86); s.lineTo(0, -h); s.lineTo(-w / 2, -h * 0.86); s.closePath();
  const line = new THREE.Shape(); line.moveTo(-w * 0.34, -h * 0.06); line.lineTo(w * 0.34, -h * 0.06); line.lineTo(w * 0.34, -h * 0.8); line.lineTo(0, -h * 0.9); line.lineTo(-w * 0.34, -h * 0.8); line.closePath();
  const hole = new THREE.Path(); hole.moveTo(-w * 0.27, -h * 0.1); hole.lineTo(w * 0.27, -h * 0.1); hole.lineTo(w * 0.27, -h * 0.77); hole.lineTo(0, -h * 0.86); hole.lineTo(-w * 0.27, -h * 0.77); hole.closePath(); line.holes.push(hole);
  return [tag(new THREE.ShapeGeometry(s), "cloth", H.flag), at(tag(new THREE.ShapeGeometry(line), "cloth", H.trim), 0, 0, 0.012), at(box(w * 1.2, 0.05, 0.08, "metal", H.trim), 0, 0, 0)];
}
const brazier = (H: H, s = 1): Part[] => [cyl(0.05 * s, 0.09 * s, 0.7 * s, "metal", "#3a3634", 6), at(cyl(0.24 * s, 0.11 * s, 0.2 * s, "metal", "#3a3634", 10), 0, 0.68 * s, 0), at(tag(new THREE.ConeGeometry(0.16 * s, 0.62 * s, 7), "flame", H.fire), 0, 1.14 * s, 0)];

// ------------------------------------------------------------------ castle tiers
/** The curtain wall follows the crag, so it is a lopsided ring rather than a square. */
const WALL: [number, number, number][] = [[-2.1, 8.3, 0], [-6.4, 6.3, 3.6], [-8.5, 1.2, 4.7], [-7.4, -4.6, 3.9], [-2.4, -8.2, 5.2], [3.7, -7.9, 4.1], [7.9, -3.8, 5.6], [8.2, 2.1, 3.8], [5.7, 6.6, 4.4], [2.1, 8.3, 0]];
export const TIERS: ((H: H) => Part[])[] = [
  // 1. Outer walls
  (H) => {
    const out: Part[] = [], st = H.stone;
    for (let i = 0; i < WALL.length - 1; i++) {
      const [x0, z0] = WALL[i], [x1, z1] = WALL[i + 1], len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2, seg: Part[] = [box(len, 2.1, 0.56, "stone", st), box(len, 0.5, 0.86, "stone", st), at(box(len, 0.1, 0.78, "trim", st), 0, 2.02, 0)];
      const n = Math.floor(len / 0.5); for (let k = 0; k < n; k++) seg.push(at(box(0.28, 0.36, 0.16, "stone", st), -len / 2 + (len / n) * (k + 0.5), 2.1, -0.28));
      for (let k = 1; k < 4; k++) seg.push(...all(lancet(0.09, 0.5, st, 0), -len / 2 + (len * k) / 4, 0.85, -0.285, Math.PI));
      out.push(...all(seg, (x0 + x1) / 2, 0, (z0 + z1) / 2, ry));
    }
    WALL.forEach(([x, z, h], i) => { if (h) out.push(...tower(x, z, 0.72 + (i % 3) * 0.12, h, H, { seg: i % 2 ? 8 : 18, roof: i % 3 === 1 ? 2.3 : 3.2, belts: [0.55], rows: [[0.62, 3]] })); });
    return out;
  },
  // 2. Gatehouse and Great Hall
  (H) => {
    const st = H.stone, out: Part[] = [];
    for (const s of [-1, 1]) { out.push(...tower(s * 1.75, 8.4, 0.92, 5.4, H, { seg: 8, roof: 4.1, rows: [[0.42, 4], [0.7, 4]] }), ...all(banner(0.62, 2.5, H), s * 1.75, 4.5, 9.38), ...all(brazier(H, 1.25), s * 1.35, 0, 10.3)); }
    const gate: Part[] = [box(2.4, 4.1, 1.3, "stone", st), at(box(2.6, 0.12, 1.5, "trim", st), 0, 4, 0), ...Array.from({ length: 5 }, (_, i) => at(box(0.28, 0.36, 0.16, "stone", st), -0.96 + i * 0.48, 4.1, 0.62))];
    gate.push(at(tag(new THREE.ExtrudeGeometry(arch(1.5, 2.6), { depth: 0.05, bevelEnabled: false }), "wood", "#5a3b22"), 0, 0, 0.655));
    const fr = arch(1.95, 2.95); fr.holes.push(new THREE.Path(arch(1.5, 2.6).getPoints(6))); gate.push(at(tag(new THREE.ExtrudeGeometry(fr, { depth: 0.2, bevelEnabled: false }), "trim", st), 0, 0, 0.65));
    for (let i = -2; i <= 2; i++) gate.push(at(box(0.05, 2.2, 0.03, "metal", "#4a443c"), i * 0.28, 0.05, 0.72)); for (const x of [-0.5, 0, 0.5]) gate.push(...all(lancet(0.2, 0.62, st, 0), x, 3.1, 0.655));
    out.push(...all(gate, 0, 0, 8.4));
    const hall = nave(3.1, 4.1, 8.4, 3.3, H, 6);
    hall.push(...all([cyl(0.36, 0.42, 1.1, "stone", st, 8), ...ring(0.37, 0.25, 4, 0.16, 0.6, st), at(spire(0.44, 3.2, H.roof, 8), 0, 1.1, 0), ...finial(4.3, H.trim)], 0, 7.1, 0.4));
    out.push(...all(hall, -4.1, 0, -0.3, 0.1));
    return out;
  },
  // 3. House tower
  (H) => {
    const out = [...tower(4.5, 1.3, 1.75, 9.2, H, { seg: 26, roof: 6.4, belts: [0.24, 0.5, 0.76], rows: [[0.13, 4], [0.32, 5], [0.57, 6], [0.8, 7]], w: 0.24 })];
    out.push(...tower(6.05, 0.2, 0.62, 10.8, H, { seg: 10, roof: 3, rows: [[0.3, 2], [0.6, 3], [0.85, 3]], belts: [0.4, 0.7, 0.9] }));
    const hang = tower(0, 0, 0.55, 2.4, H, { crown: false, roof: 2.4, belts: [0.1, 0.9], rows: [[0.35, 4]] }); out.push(...all(hang, 2.95, 5.4, 2.35), at(tag(new THREE.ConeGeometry(0.57, 1.5, 22).rotateX(Math.PI), "stone", H.stone), 2.95, 4.65, 2.35));
    out.push(...all(banner(0.95, 4.2, H), 4.5 + Math.sin(0.5) * 1.84, 7.6, 1.3 + Math.cos(0.5) * 1.84, 0.5));
    out.push(...all(nave(1.8, 2.7, 3.6, 2, H, 3), 1.8, 0, 3.4, 1.15));
    return out;
  },
  // 4. Astronomy tower
  (H) => {
    const st = H.stone, x = -5.1, z = -5.2, body: Part[] = [cyl(1.12, 1.42, 11.6, "stone", st, 8), cyl(1.46, 1.75, 1.3, "stone", st, 8)];
    for (const y of [2.6, 5.2, 7.8, 10.4]) body.push(at(cyl(1.42 - y * 0.02, 1.36 - y * 0.02, 0.12, "trim", st, 8), 0, y, 0));
    for (const [y, r] of [[1.4, 1.38], [3.4, 1.33], [6, 1.26], [8.6, 1.19]]) body.push(...ring(r * 0.94, y, 4, 0.26, 1.15, st, Math.PI / 8));
    body.push(...corbels(1.2, 11.05, 24, st), at(cyl(1.62, 1.55, 0.36, "stone", st, 8), 0, 11.3, 0), ...teeth(1.52, 11.66, 16, st, 0.8));
    // open lantern stage with a brass armillary sphere inside
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; body.push(...all(pinnacle(2.5, H, 0.17), Math.sin(a) * 1.02, 11.6, Math.cos(a) * 1.02, a)); }
    body.push(at(cyl(1.2, 1.12, 0.26, "stone", st, 8), 0, 14, 0), at(spire(1.12, 7.6, H.roof, 8), 0, 14.26, 0), ...finial(21.9, H.trim, 1.4));
    for (const t of [0, 1.05, 2.1]) body.push(at(tag(new THREE.TorusGeometry(0.62, 0.035, 6, 30).rotateY(t).rotateX(t * 0.5), "metal", "#d8a040"), 0, 12.8, 0));
    body.push(at(tag(new THREE.SphereGeometry(0.2, 12, 8), "flame", "#ffd79a"), 0, 12.8, 0));
    return [...all(body, x, 0, z, 0.2), ...tower(-6.7, -4, 0.55, 7.4, H, { seg: 10, roof: 2.8, rows: [[0.5, 2], [0.8, 3]] })];
  },
  // 5. Grand spire: the great keep
  (H) => {
    const st = H.stone, k: Part[] = [box(4.3, 10.6, 4.3, "stone", st), box(4.8, 1.4, 4.8, "stone", st)];
    for (const y of [3.4, 6.8, 10.1]) k.push(at(box(4.5, 0.14, 4.5, "trim", st), 0, y, 0));
    for (let s = 0; s < 4; s++) { const f: Part[] = []; for (const x of [-1.25, 0, 1.25]) f.push(...all(lancet(0.5, 1.9, st, 1), x, 1.05, 2.155), ...all(lancet(0.46, 1.9, st, 1), x, 4.2, 2.155)); f.push(at(tag(new THREE.TorusGeometry(0.82, 0.09, 6, 28), "metal", H.trim), 0, 8.5, 2.2), at(tag(new THREE.CircleGeometry(0.8, 28), "glass", "#fff", 0.9), 0, 8.5, 2.17), at(tag(new THREE.BoxGeometry(0.06, 0.66, 0.04), "metal", "#241c12"), 0, 8.78, 2.22), at(tag(new THREE.BoxGeometry(0.46, 0.06, 0.04), "metal", "#241c12"), 0.18, 8.5, 2.22), ...Array.from({ length: 8 }, (_, i) => at(box(0.3, 0.42, 0.17, "stone", st), -1.96 + i * 0.56, 10.6, 2.12))); k.push(...all(f, 0, 0, 0, (s * Math.PI) / 2)); }
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.push(...tower(x * 2.2, z * 2.2, 0.56, 12.2, H, { seg: 8, roof: 4, rows: [[0.3, 4], [0.6, 4], [0.88, 4]], belts: [0.32, 0.64, 0.95] }));
    k.push(at(cyl(1.5, 1.72, 3.6, "stone", st, 8), 0, 10.6, 0), ...all(ring(1.5, 0.7, 8, 0.4, 2, st, Math.PI / 8), 0, 10.6, 0), at(cyl(1.78, 1.55, 0.3, "trim", st, 8), 0, 14.1, 0));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.push(...all(pinnacle(1.2, H, 0.2), Math.sin(a) * 1.62, 14.2, Math.cos(a) * 1.62, a)); }
    k.push(at(spire(1.5, 11.6, H.roof, 8), 0, 14.4, 0), ...finial(26.1, H.trim, 2)); k.push(...all(banner(1.15, 4.6, H), 0, 7.4, 2.26));
    return [...all(k, 0.9, 0, -3.7, 0.08), ...all(nave(1.9, 3.2, 3.8, 2.2, H, 3), 4.9, 0, -4.4, 1.3)];
  },
];
/** Before the first tier: an expedition camp among old foundations. */
export const camp = (H: H): Part[] => {
  const tent = (s: number) => { const p = [[1.05, 0], [0.98, 0.7], [0.5, 1.25], [0.02, 2]].map(([a, b]) => new THREE.Vector2(a * s, b * s)); return [tag(new THREE.LatheGeometry(p, 10), "cloth", H.flag), at(tag(new THREE.ShapeGeometry(arch(0.5 * s, 0.85 * s)), "glass", "#fff", 0.5), 0, 0, 1.03 * s)]; };
  const out = [...all(tent(1.5), -2.4, 0, 1.4, 0.5), ...all(tent(1.15), 2.3, 0, -0.6, -0.3), ...all(tent(1), 0.6, 0, -3, 0.2), ...all(brazier(H, 1.6), 0.3, 0, 2.2)];
  for (const [x, z, w, d, h] of [[-4.6, -3, 0.6, 4, 0.7], [0, -5.4, 7, 0.6, 0.5], [4.9, -2.5, 0.6, 4.6, 0.9], [4.8, 3.2, 0.6, 2, 0.4]]) out.push(at(box(w, h, d, "stone", H.stone), x, 0, z));
  return out;
};

// ------------------------------------------------------------------ crag, forest, soldiers
export function seeded(seed: string) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
export const ISLAND_R = 12;
/** The crag each castle stands on, with a road down from the gate and pines clinging to the slopes. */
export function crag(seed: string): Part[] {
  const r0 = seeded(seed), ph = Array.from({ length: 6 }, () => r0() * 6.28);
  const wob = (a: number) => Math.sin(a * 2 + ph[0]) * 0.55 + Math.sin(a * 3 + ph[1]) * 0.45 + Math.sin(a * 7 + ph[2]) * 0.28;
  const height = (r: number, a: number) => {
    const road = Math.exp(-Math.pow(Math.atan2(Math.sin(a), Math.cos(a)) / 0.34, 2)), edge = 10.6 + wob(a) * 0.7, d = r - edge;
    if (d <= 0) return -0.02 - Math.max(0, r - 9.8) * 0.12;
    const j = Math.sin(a * 13 + r * 1.3 + ph[3]) * 0.5 + Math.sin(a * 23 + r * 2.1 + ph[4]) * 0.3 + Math.sin(a * 5 - r * 0.7 + ph[5]) * 0.8;
    return -(Math.pow(d, 0.82) * 2.6 + j * Math.min(1, d * 0.5)) * (1 - road * 0.66) - 0.05;
  };
  const RINGS = 40, SEG = 108, R = 27, pos: number[] = [], path: number[] = [];
  const P = (i: number, j: number) => { const t = i / RINGS, r = R * (t < 0.38 ? t : 0.38 + (t - 0.38)), a = (j / SEG) * Math.PI * 2; return [Math.sin(a) * r, height(r, a), Math.cos(a) * r, Math.abs(Math.sin(a) * r + Math.sin(r * 0.5) * 0.7 * (r > 10.6 ? 1 : 0)) < 1 && Math.cos(a) > 0 && r > 8.5 ? 1 : 0]; };
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); for (const v of i === 0 ? [a, b, c] : [a, b, c, a, c, d]) { pos.push(v[0], v[1], v[2]); path.push(v[3]); } }
  let g: THREE.BufferGeometry = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  // smooth the normals across shared points
  const nn = g.getAttribute("normal") as THREE.BufferAttribute, m = new Map<number, [number, number, number]>(), key = (i: number) => Math.round(pos[i * 3] * 100 + 5000) * 10007 + Math.round(pos[i * 3 + 2] * 100 + 5000);
  for (let i = 0; i < nn.count; i++) { const k = key(i), v = m.get(k); if (v) { v[0] += nn.getX(i); v[1] += nn.getY(i); v[2] += nn.getZ(i); } else m.set(k, [nn.getX(i), nn.getY(i), nn.getZ(i)]); }
  for (const v of m.values()) { const l = Math.hypot(...v) || 1; v[0] /= l; v[1] /= l; v[2] /= l; }
  for (let i = 0; i < nn.count; i++) { const v = m.get(key(i))!; nn.setXYZ(i, v[0], v[1], v[2]); }
  g = tag(g, "rock", "#7d7a78", 0); g.setAttribute("seed", new THREE.Float32BufferAttribute(path, 1));
  const out: Part[] = [g];
  for (let i = 0; i < 95; i++) {
    const a = r0() * Math.PI * 2, r = 10.4 + Math.pow(r0(), 0.7) * 11, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (off < 0.2) continue;
    const y = height(r, a), s = 0.55 + r0() * 0.75, slope = height(r + 0.5, a) - y; if (slope < -1.7) continue;
    const tree: Part[] = [cyl(0.05 * s, 0.09 * s, 0.8 * s, "wood", "#33261a", 5)];
    for (let k = 0; k < 5; k++) tree.push(at(tag(new THREE.ConeGeometry((0.72 - k * 0.13) * s, 0.95 * s, 7).rotateY(k), "pine", "#1d3324"), 0, (0.85 + k * 0.5) * s, 0));
    out.push(...all(tree, Math.sin(a) * r, y - 0.15, Math.cos(a) * r, r0() * 6));
  }
  return out;
}
/** An enchanted suit of armour on patrol, lantern in hand. */
export const soldier = (H: H): Part[] => [
  at(cyl(0.05, 0.045, 0.34, "metal", "#8a8f98", 6), -0.075, 0, 0), at(cyl(0.05, 0.045, 0.34, "metal", "#8a8f98", 6), 0.075, 0, 0), at(cyl(0.16, 0.11, 0.36, "metal", "#9aa0aa", 9), 0, 0.33, 0), at(box(0.2, 0.42, 0.03, "cloth", H.flag), 0, 0.16, -0.13),
  at(tag(new THREE.SphereGeometry(0.095, 9, 7), "metal", "#a9afb8"), 0, 0.8, 0), at(tag(new THREE.ConeGeometry(0.035, 0.2, 5), "cloth", H.flag), 0, 0.96, 0), at(cyl(0.013, 0.013, 1.35, "wood", "#4a3520", 5), 0.2, 0, 0.05), at(tag(new THREE.ConeGeometry(0.04, 0.2, 4), "metal", "#c9ced6"), 0.2, 1.43, 0.05), at(tag(new THREE.SphereGeometry(0.055, 7, 6), "flame", "#ffa23c"), -0.2, 0.42, 0.12),
];
/** Far peaks ringing the valley. */
export function peaks(): THREE.BufferGeometry {
  const SEG = 420, RINGS = 34, pos: number[] = [], idx: number[] = [];
  const ridge = (x: number, z: number) => { let v = 0, amp = 1, f = 0.013; for (let o = 0; o < 6; o++) { const n = Math.sin(x * f + Math.sin(z * f * 1.3 + o * 2.1) * 1.7) * Math.cos(z * f * 1.1 - Math.sin(x * f * 0.9 + o) * 1.6); v += amp * (1 - Math.abs(n)); amp *= 0.5; f *= 2.07; } return v; };
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SEG; j++) {
    const r = 215 + (360 * i) / RINGS, a = (j / SEG) * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r, e = Math.sin(Math.min(1, (r - 215) / 300) * Math.PI * 0.62);
    pos.push(x, -28 + Math.pow(Math.max(0, ridge(x, z) - 0.55), 1.7) * 38 * e, z);
    if (i < RINGS && j < SEG) { const k = i * (SEG + 1) + j; idx.push(k, k + SEG + 1, k + SEG + 2, k, k + SEG + 2, k + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export const LIVE = world(), RUIN = world(true);
/**
 * Each shape is modelled once and shared by every castle. A house's version reuses the same buffers and only
 * swaps in its own colours, so eight castles cost about as much to build as one. Never dispose these.
 */
const PAINT = ["roof", "flag", "trim", "fire", "stone"] as const;
// Marker colours no model uses, so each vertex can be traced back to the paint it asked for.
const MARK = Object.fromEntries(PAINT.map((k, i) => [k, `#00${(i + 1).toString(16).padStart(2, "0")}ff`])) as H;
const shapes = new Map<string, { geo: THREE.BufferGeometry; slot: Uint8Array }>(), painted = new Map<string, THREE.BufferGeometry>();
export function shape(name: string, make: (h: H) => Part[], house: HouseId): THREE.BufferGeometry {
  const id = `${name}:${house}`; let g = painted.get(id); if (g) return g;
  let s = shapes.get(name);
  if (!s) {
    const geo = weld(mergeGeometries(make(MARK))!); geo.computeBoundingSphere();
    const c = geo.getAttribute("color").array, slot = new Uint8Array(c.length / 3), marks = PAINT.map((k) => new THREE.Color(MARK[k]));
    for (let i = 0; i < slot.length; i++) if (c[i * 3] === 0 && c[i * 3 + 2] > 0.999) { let best = 0; for (let k = 1; k < 5; k++) if (Math.abs(marks[k].g - c[i * 3 + 1]) < Math.abs(marks[best].g - c[i * 3 + 1])) best = k; slot[i] = best + 1; }
    s = { geo, slot }; shapes.set(name, s);
  }
  g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(s.geo.attributes)) if (k !== "color") g.setAttribute(k, a);
  g.setIndex(s.geo.index);
  const c = new Float32Array(s.geo.getAttribute("color").array), paint = PAINT.map((k) => new THREE.Color(HOUSE_3D[house][k]));
  for (let i = 0; i < s.slot.length; i++) if (s.slot[i]) { const p = paint[s.slot[i] - 1]; c[i * 3] = p.r; c[i * 3 + 1] = p.g; c[i * 3 + 2] = p.b; }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3)); g.boundingSphere = s.geo.boundingSphere; painted.set(id, g); return g;
}
export function solid(g: THREE.BufferGeometry): THREE.Mesh { const m = new THREE.Mesh(g, LIVE); m.castShadow = m.receiveShadow = true; return m; }
/** Shares identical corners between triangles, so the graphics card works each one out once. */
function weld(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const names = Object.keys(g.attributes), src = names.map((k) => g.getAttribute(k) as THREE.BufferAttribute), n = src[0].count;
  const bits = src.map((a) => new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length)), size = src.map((a) => a.itemSize);
  let cap = 1; while (cap < n * 2) cap *= 2; const table = new Int32Array(cap).fill(-1), index = new Uint32Array(n), keep = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (let a = 0; a < bits.length; a++) for (let k = 0; k < size[a]; k++) { h = Math.imul(h ^ bits[a][i * size[a] + k], 16777619); h ^= h >>> 15; }
    let s = h & (cap - 1);
    probe: for (;; s = (s + 1) & (cap - 1)) {
      const j = table[s]; if (j < 0) { table[s] = m; keep[m] = i; index[i] = m++; break; }
      const o = keep[j]; for (let a = 0; a < bits.length; a++) for (let k = 0; k < size[a]; k++) if (bits[a][i * size[a] + k] !== bits[a][o * size[a] + k]) continue probe;
      index[i] = j; break;
    }
  }
  const out = new THREE.BufferGeometry(); out.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(index) : index, 1));
  names.forEach((k, a) => { const w = size[a], from = src[a].array, to = new Float32Array(m * w); for (let i = 0; i < m; i++) for (let q = 0; q < w; q++) to[i * w + q] = from[keep[i] * w + q]; out.setAttribute(k, new THREE.BufferAttribute(to, w)); });
  return out;
}
const pause = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
/** Builds every shape these castles need, a few milliseconds at a time, so the page never freezes. */
export async function prepare(castles: { id: string; house: HouseId; built: number }[]) {
  const jobs: (() => unknown)[] = castles.flatMap((v) => [() => cragOf(v.id), () => shape("soldier", soldier, v.house), ...(v.built ? TIERS.slice(0, v.built).map((make, k) => () => shape(`tier${k}`, make, v.house)) : [() => shape("camp", camp, v.house)])]);
  let t = performance.now();
  for (const job of jobs) { job(); if (performance.now() - t > 8) { await pause(); t = performance.now(); } }
}
/** Four different crags, shared out by team. */
export const cragOf = (id: string) => { const n = Math.floor(seeded(id)() * 4); return shape(`crag${n}`, () => crag(`crag-${n}`), "gryffindor"); };
