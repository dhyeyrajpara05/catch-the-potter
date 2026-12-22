/**
 * Every building, tree and soldier in the game, modelled in code. Each function returns plain coloured
 * shapes; `bake` merges them into one mesh, so a whole castle tier costs a single draw call.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { HouseId } from "../data/war";

export const HOUSE_3D: Record<HouseId, { roof: string; roof2: string; trim: string; stone: string; flag: string }> = {
  gryffindor: { roof: "#c8322b", roof2: "#9c1f1f", trim: "#f5b92e", stone: "#d9cdbb", flag: "#e23b2f" },
  slytherin: { roof: "#1f9a5a", roof2: "#127044", trim: "#dfe7ea", stone: "#b9c6c2", flag: "#23b069" },
  ravenclaw: { roof: "#2f62c9", roof2: "#1f4596", trim: "#d99a4e", stone: "#c3cbdc", flag: "#3a78ea" },
  hufflepuff: { roof: "#f2b417", roof2: "#c98a0c", trim: "#4a3626", stone: "#dccfae", flag: "#ffc62b" },
};

type Part = THREE.BufferGeometry;
const color = new THREE.Color();
function paint(g: Part, hex: string, shade = 0): Part {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute("uv");
  color.set(hex);
  const p = n.getAttribute("position"), out = new Float32Array(p.count * 3);
  n.computeBoundingBox();
  const lo = n.boundingBox!.min.y, h = Math.max(0.001, n.boundingBox!.max.y - lo);
  // A touch darker towards the ground: cheap ambient shading that makes shapes read as chunky.
  for (let i = 0; i < p.count; i++) { const k = 1 - shade * (1 - (p.getY(i) - lo) / h); out[i * 3] = color.r * k; out[i * 3 + 1] = color.g * k; out[i * 3 + 2] = color.b * k; }
  n.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return n;
}
const at = (g: Part, x: number, y: number, z: number, ry = 0) => { if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
const box = (w: number, h: number, d: number, c: string, r = 0.08, shade = 0.22) => at(paint(new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), c, shade), 0, h / 2, 0);
const cyl = (r1: number, r2: number, h: number, c: string, seg = 14, shade = 0.22) => at(paint(new THREE.CylinderGeometry(r1, r2, h, seg), c, shade), 0, h / 2, 0);
const cone = (r: number, h: number, c: string, seg = 14) => at(paint(new THREE.ConeGeometry(r, h, seg), c, 0.35), 0, h / 2, 0);
const ball = (r: number, c: string, detail = 1, shade = 0.3) => paint(new THREE.IcosahedronGeometry(r, detail), c, shade);

/** A pitched roof along z. */
function gable(w: number, h: number, d: number, c: string): Part {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
  g.translate(0, 0, -d / 2);
  return paint(g, c, 0.3);
}
/** Battlements round the top of a tower. */
function crown(r: number, y: number, n: number, c: string): Part[] {
  return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return at(box(0.26, 0.3, 0.2, c, 0.04), Math.cos(a) * r, y, Math.sin(a) * r, -a + Math.PI / 2); });
}
function windows(r: number, y: number, n: number, off = 0): Part[] {
  return Array.from({ length: n }, (_, i) => { const a = off + (i / n) * Math.PI * 2; return at(box(0.2, 0.42, 0.08, "#ffdf7a", 0.03, 0), Math.cos(a) * r, y, Math.sin(a) * r, -a + Math.PI / 2); });
}
function banner(x: number, y: number, z: number, ry: number, c: string, trim: string, h = 0.95): Part[] {
  const s = new THREE.Shape(); s.moveTo(-0.22, 0); s.lineTo(0.22, 0); s.lineTo(0.22, -h); s.lineTo(0, -h + 0.2); s.lineTo(-0.22, -h); s.closePath();
  const g = paint(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }), c, 0.2);
  return [at(g, x, y, z, ry), at(box(0.56, 0.08, 0.1, trim, 0.03), x, y - 0.02, z, ry)];
}
function flag(y: number, c: string, x = 0, z = 0): Part[] {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.85, -0.22); s.lineTo(0, -0.48); s.closePath();
  return [at(cyl(0.035, 0.035, 1, "#6b4a2b", 6), x, y, z), at(ball(0.08, "#ffd34d", 0, 0), x, y + 1, z), at(paint(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }), c, 0), x, y + 0.95, z, -0.5)];
}
function tower(x: number, z: number, r: number, h: number, H: (typeof HOUSE_3D)[HouseId], roofH = 1.5): Part[] {
  const parts = [cyl(r, r * 1.14, h, H.stone, 16), at(cyl(r * 1.2, r * 1.06, 0.3, H.stone, 16), 0, h - 0.15, 0), at(cyl(r * 1.16, r * 1.16, 0.12, H.trim, 16), 0, h + 0.12, 0), at(cone(r * 1.38, roofH, H.roof, 16), 0, h + 0.2, 0), at(ball(0.12, "#ffd34d", 0, 0), 0, h + roofH + 0.24, 0), ...windows(r * 1.03, h * 0.6, 4, 0.4)];
  return parts.map((p) => at(p, x, 0, z));
}

const material = new THREE.MeshLambertMaterial({ vertexColors: true });
export function bake(parts: Part[], mat: THREE.Material = material): THREE.Mesh {
  const m = new THREE.Mesh(mergeGeometries(parts)!, mat);
  parts.forEach((p) => p.dispose());
  m.castShadow = m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------------ castle tiers
const WALL = 4.1;
export const TIERS: ((H: (typeof HOUSE_3D)[HouseId]) => Part[])[] = [
  // 1. Outer walls with four corner turrets
  (H) => {
    const out: Part[] = [];
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      for (const half of s === 0 ? [-1, 1] : [0]) {
        const len = s === 0 ? WALL - 1.5 : WALL * 2, off = half * (WALL + 1.5) / 2;
        const seg: Part[] = [box(len, 1.25, 0.62, H.stone, 0.08), at(box(len, 0.14, 0.8, H.trim, 0.04), 0, 1.2, 0)];
        for (let k = 0; k < Math.floor(len / 0.62); k++) seg.push(at(box(0.32, 0.34, 0.7, H.stone, 0.05), -len / 2 + 0.36 + k * 0.62, 1.3, 0));
        for (const p of seg) out.push(at(at(p, off, 0, WALL), 0, 0, 0, a));
      }
    }
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push(...tower(x * WALL, z * WALL, 0.72, 2.1, H, 1.25));
    return out;
  },
  // 2. Gatehouse and Great Hall
  (H) => {
    const out: Part[] = [...tower(-1.25, WALL, 0.66, 2.7, H, 1.35), ...tower(1.25, WALL, 0.66, 2.7, H, 1.35)];
    out.push(at(box(2, 2.1, 0.85, H.stone), 0, 0, WALL), at(box(1.2, 1.5, 0.95, "#6b4326", 0.1), 0, 0, WALL), at(box(1.3, 0.12, 1, H.trim, 0.04), 0, 1.5, WALL));
    for (let i = -1; i <= 1; i++) out.push(at(box(0.07, 1.4, 1, "#4b2d18", 0.02), i * 0.32, 0.03, WALL), at(box(0.34, 0.32, 0.9, H.stone, 0.05), i * 0.62, 2.1, WALL));
    out.push(...banner(-1.25, 2.1, WALL + 0.74, 0, H.flag, H.trim), ...banner(1.25, 2.1, WALL + 0.74, 0, H.flag, H.trim));
    // hall
    const hall: Part[] = [box(2.3, 1.9, 4.2, H.stone), at(gable(2.7, 1.5, 4.5, H.roof), 0, 1.88, 0), at(box(0.24, 0.24, 4.6, H.trim, 0.06), 0, 3.24, 0)];
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) hall.push(at(box(0.08, 0.9, 0.42, "#ffdf7a", 0.03, 0), s * 1.16, 0.6, -1.5 + i), at(box(0.3, 1.7, 0.2, H.stone, 0.04), s * 1.22, 0, -2 + i));
    hall.push(at(cyl(0.42, 0.42, 0.1, "#ffdf7a", 14, 0).rotateX(Math.PI / 2), 0, 2.35, 2.33));
    out.push(...hall.map((p) => at(p, -1.9, 0, -0.6)));
    return out;
  },
  // 3. House tower
  (H) => [...tower(2.2, -1.9, 1.15, 4.6, H, 2.5), ...tower(3.15, -0.9, 0.5, 3.1, H, 1.2), ...crown(1.3, 2.5, 10, H.stone).map((p) => at(p, 2.2, 0, -1.9)), at(cyl(1.32, 1.2, 0.25, H.stone, 16), 2.2, 2.35, -1.9), ...banner(2.2, 4.2, -0.68, 0, H.flag, H.trim, 1.35), ...flag(7.2, H.flag, 2.2, -1.9)],
  // 4. Astronomy tower: open dome with a brass telescope
  (H) => {
    const x = -2.5, z = -3.1, out: Part[] = [cyl(0.95, 1.15, 5.6, H.stone, 16), at(cyl(1.35, 0.98, 0.5, H.stone, 16), 0, 5.4, 0), at(cyl(1.38, 1.38, 0.12, H.trim, 16), 0, 5.9, 0), ...crown(1.24, 5.95, 10, H.stone), ...windows(1.02, 2.2, 4), ...windows(1, 4, 4, 0.8)];
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.78; out.push(at(cyl(0.09, 0.09, 1.2, H.trim, 8), Math.cos(a) * 0.85, 5.95, Math.sin(a) * 0.85)); }
    const dome = paint(new THREE.SphereGeometry(1.12, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), H.roof, 0.35);
    out.push(at(dome, 0, 7.1, 0), at(ball(0.16, "#ffd34d", 0, 0), 0, 8.3, 0));
    const scope = cyl(0.1, 0.16, 1.5, "#e0a030", 10); scope.rotateX(0.95); out.push(at(scope, 0, 6.2, 0.1));
    return out.map((p) => at(p, x, 0, z));
  },
  // 5. Grand spire in the middle, with bridges and a glowing star
  (H) => {
    const out: Part[] = [cyl(1.35, 1.7, 4.2, H.stone, 8), at(cyl(1.6, 1.35, 0.35, H.trim, 8), 0, 4.1, 0), at(cyl(1, 1.25, 2.6, H.stone, 8), 0, 4.4, 0), at(cyl(1.3, 1.02, 0.35, H.trim, 8), 0, 6.8, 0), at(cone(1.45, 3.8, H.roof, 8), 0, 7.1, 0), ...crown(1.5, 4.4, 8, H.stone), ...windows(1.55, 2.4, 4, 0.78), ...windows(1.14, 5.4, 4, 0.78)];
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.39; out.push(at(cyl(0.34, 0.24, 1.5, H.stone, 8), Math.cos(a) * 1.35, 4.3, Math.sin(a) * 1.35), at(cone(0.48, 1.3, H.roof2, 8), Math.cos(a) * 1.35, 5.8, Math.sin(a) * 1.35)); }
    const star = new THREE.OctahedronGeometry(0.42, 0); out.push(at(paint(star, "#fff0a0", 0), 0, 11.3, 0));
    out.push(at(box(2.2, 0.28, 0.6, H.stone), -1.1, 3.1, -2.2, 0.9), at(box(2, 0.28, 0.6, H.stone), 1.2, 3.1, -1.1, 0.7), ...banner(0, 3.8, 1.66, 0, H.flag, H.trim, 1.9));
    return out.map((p) => at(p, 0.35, 0, -0.9));
  },
];
/** What stands on the island before the first tier: tents, crates and a half-dug foundation. */
export const camp = (H: (typeof HOUSE_3D)[HouseId]): Part[] => {
  const tent = (x: number, z: number, s: number, ry: number) => [cone(1.1 * s, 1.5 * s, H.roof, 6), at(cone(0.4 * s, 0.8 * s, "#3a2718", 4), 0, 0, 0.62 * s), ...flag(1.3 * s, H.flag)].map((p) => at(p, x, 0, z, ry));
  const out = [...tent(-1.6, 0.4, 1.2, 0.4), ...tent(1.7, -1, 0.95, -0.3)];
  for (const [x, z, w, d] of [[0, -2.6, 5, 0.5], [-2.5, -1, 0.5, 3.4], [2.8, -1.2, 0.5, 2.6]]) out.push(at(box(w, 0.35, d, H.stone), x, 0, z));
  for (const [x, z, s] of [[0.6, 1.6, 0.6], [1.1, 1.2, 0.45], [0.7, 1.55, 0.4]]) out.push(at(box(s, s, s, "#a9733f", 0.05), x, s === 0.4 ? 0.6 : 0, z, 0.3));
  return out;
};

// ------------------------------------------------------------------ island and scenery
/** A small seeded random, so an island looks the same on every visit. */
export function seeded(seed: string) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
export const ISLAND_R = 8.6;
export function island(seed: string): Part[] {
  const rnd = seeded(seed), out: Part[] = [];
  const disc = (top: number, bottom: number, h: number, y: number, c: string, shade: number, wob: number) => {
    const g = new THREE.CylinderGeometry(top, bottom, h, 40, 1), p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r < 0.1) continue; const a = Math.atan2(z, x), k = 1 + wob * (Math.sin(a * 3 + 1) + Math.sin(a * 5 + 2.4) * 0.6); p.setX(i, x * k); p.setZ(i, z * k); }
    g.computeVertexNormals();
    return at(paint(g, c, shade), 0, y, 0);
  };
  out.push(disc(ISLAND_R, ISLAND_R * 0.985, 0.55, -0.275, "#8fd14f", 0.12, 0.02), disc(ISLAND_R * 0.97, ISLAND_R * 0.84, 1.5, -1.2, "#b98a55", 0.35, 0.024), disc(ISLAND_R * 0.8, ISLAND_R * 0.42, 2.6, -3, "#8d6b4c", 0.4, 0.03), disc(ISLAND_R * 0.4, 0.6, 2.4, -5.3, "#6f5440", 0.4, 0.03));
  // lighter mown square under the castle, and the path from the gate
  out.push(at(box(9.9, 0.06, 9.9, "#a5de62", 0.02, 0), 0, 0, 0), at(box(1.5, 0.09, 4.4, "#e3c48f", 0.03, 0), 0, 0.01, 6.1), at(box(7.4, 0.08, 7.4, "#d8c6a0", 0.03, 0), 0, 0.01, 0));
  const tree = (x: number, z: number, s: number, pine: boolean) => {
    const t: Part[] = [cyl(0.14 * s, 0.2 * s, 0.7 * s, "#8a5a33", 7)];
    if (pine) for (let i = 0; i < 3; i++) t.push(at(cone((0.85 - i * 0.2) * s, 1 * s, i % 2 ? "#2f8f4e" : "#287f45", 9), 0, (0.5 + i * 0.55) * s, 0));
    else t.push(at(ball(0.72 * s, "#5cb83c"), 0, 1.2 * s, 0), at(ball(0.5 * s, "#74cc4a"), 0.42 * s, 1.5 * s, 0.2 * s), at(ball(0.42 * s, "#4fa535"), -0.42 * s, 1.35 * s, -0.15 * s));
    out.push(...t.map((p) => at(p, x, 0, z)));
  };
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, r = 6.2 + rnd() * 1.7, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if ((Math.abs(x) < 1.5 && z > 0) || (Math.abs(x) < 5.1 && Math.abs(z) < 5.1)) continue;
    const k = rnd();
    if (k < 0.62) tree(x, z, 0.7 + rnd() * 0.55, rnd() < 0.55);
    else if (k < 0.82) out.push(at(ball(0.3 + rnd() * 0.3, "#b7b9bd", 0), x, 0.12, z));
    else for (let f = 0; f < 4; f++) out.push(at(ball(0.11, ["#ff8fb1", "#ffe066", "#ffffff", "#c79bff"][Math.floor(rnd() * 4)], 0, 0), x + rnd() * 0.8, 0.12, z + rnd() * 0.8));
  }
  return out;
}
/** A stout enchanted suit of armour. */
export const soldier = (H: (typeof HOUSE_3D)[HouseId]): Part[] => [
  at(box(0.17, 0.26, 0.2, "#7d8794", 0.05), -0.12, 0, 0), at(box(0.17, 0.26, 0.2, "#7d8794", 0.05), 0.12, 0, 0),
  at(box(0.5, 0.48, 0.36, "#aab5c2", 0.12), 0, 0.24, 0), at(box(0.3, 0.36, 0.06, H.flag, 0.03), 0, 0.3, 0.19),
  at(ball(0.23, "#c3ccd6"), 0, 0.9, 0), at(box(0.3, 0.07, 0.1, "#2b3040", 0.02, 0), 0, 0.86, 0.18), at(cone(0.1, 0.32, H.flag, 6), 0, 1.08, 0),
  at(cyl(0.03, 0.03, 1.35, "#7a5230", 6), 0.36, 0, 0.1), at(cone(0.08, 0.24, "#dfe6ee", 6), 0.36, 1.33, 0.1),
];
export const cloud = (seed: number): Part[] => [ball(1.5, "#ffffff", 2, 0.12), at(ball(1.1, "#ffffff", 2, 0.12), 1.5, -0.2, 0.2), at(ball(0.95, "#ffffff", 2, 0.12), -1.45, -0.25, 0.1), at(ball(0.8, "#ffffff", 2, 0.12), 0.5 + seed * 0.4, 0.6, -0.5)];
