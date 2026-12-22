/**
 * Castle war rules: castles, shields, soldiers and spells. Pure logic with no storage, so the browser
 * build, the server and the tests all run exactly the same rules.
 *
 * Money: a team's vault = points earned from challenges + every ledger entry's `vault`.
 *        Castle worth moves by every ledger entry's `castle`. Final score = vault + castle worth.
 */
import type { DB } from "./types";

export type HouseId = "gryffindor" | "slytherin" | "ravenclaw" | "hufflepuff";
export const HOUSES: HouseId[] = ["gryffindor", "slytherin", "ravenclaw", "hufflepuff"];

export interface Tier { name: string; cost: number; bonus: number; shieldCap: number; soldierCap: number }
export interface DefenceItem { id: string; name: string; points: number }
export interface Spell { id: string; name: string; cost: number; power: number; level: number; cooldownSec: number; /** 0 = no limit */ uses: number }
export interface WarConfig {
  truceMin: number; battleMin: number; closeMin: number; battleMultiplier: number;
  underdog: boolean; safeSec: number; siegeMax: number; siegeWindowMin: number; castGapSec: number;
  shieldFadeMin: number; trainSec: number; revealSec: number; scoutCost: number; scoutLevel: number;
  tiers: Tier[]; shields: DefenceItem[]; soldiers: DefenceItem[]; spells: Spell[];
}

export const DEFAULT_CONFIG: WarConfig = {
  truceMin: 30, battleMin: 30, closeMin: 10, battleMultiplier: 1.5,
  underdog: false, safeSec: 180, siegeMax: 3, siegeWindowMin: 10, castGapSec: 60,
  shieldFadeMin: 20, trainSec: 120, revealSec: 120, scoutCost: 15, scoutLevel: 2,
  tiers: [
    { name: "Outer Walls", cost: 150, bonus: 15, shieldCap: 100, soldierCap: 50 },
    { name: "Gatehouse & Great Hall", cost: 300, bonus: 30, shieldCap: 200, soldierCap: 100 },
    { name: "House Tower", cost: 450, bonus: 45, shieldCap: 300, soldierCap: 200 },
    { name: "Astronomy Tower", cost: 600, bonus: 60, shieldCap: 450, soldierCap: 300 },
    { name: "Grand Spire", cost: 800, bonus: 80, shieldCap: 600, soldierCap: 450 },
  ],
  shields: [
    { id: "protego", name: "Protego", points: 20 },
    { id: "protego-maxima", name: "Protego Maxima", points: 50 },
    { id: "protego-totalum", name: "Protego Totalum", points: 100 },
  ],
  soldiers: [
    { id: "armour", name: "Suits of Armour", points: 15 },
    { id: "guard", name: "Tower Guard", points: 40 },
    { id: "keepers", name: "Dragon Keepers", points: 100 },
  ],
  spells: [
    { id: "expelliarmus", name: "Expelliarmus", cost: 10, power: 10, level: 1, cooldownSec: 60, uses: 0 },
    { id: "stupefy", name: "Stupefy", cost: 20, power: 20, level: 1, cooldownSec: 60, uses: 0 },
    { id: "incendio", name: "Incendio", cost: 30, power: 30, level: 2, cooldownSec: 120, uses: 0 },
    { id: "confringo", name: "Confringo", cost: 50, power: 50, level: 2, cooldownSec: 120, uses: 0 },
    { id: "reducto", name: "Reducto", cost: 75, power: 75, level: 3, cooldownSec: 180, uses: 0 },
    { id: "bombarda", name: "Bombarda", cost: 100, power: 100, level: 3, cooldownSec: 180, uses: 0 },
    { id: "bombarda-maxima", name: "Bombarda Maxima", cost: 150, power: 150, level: 4, cooldownSec: 300, uses: 0 },
    { id: "fiendfyre", name: "Fiendfyre", cost: 250, power: 250, level: 5, cooldownSec: 60, uses: 1 },
  ],
};

export type LedgerKind = "bonus" | "build" | "repair" | "shield" | "soldiers" | "spell" | "scout" | "damage" | "admin" | "reversal" | "war";
export interface LedgerEntry {
  id: string; at: string; teamId: string; kind: LedgerKind;
  /** Change to the vault and to castle worth. Their sum is the change in score. */
  vault: number; castle: number;
  note: string; by: string; reversed?: boolean;
}
export interface Attack {
  id: string; at: string; from: string; to: string; by: string; spellId: string; spell: string; power: number;
  /** How much the shield and the soldiers absorbed. Only the target (and admins) see these. */
  shieldLost?: number; soldiersLost?: number;
  damage: number; outcome: "hit" | "repelled";
}
/** What anyone may know about a rival castle. */
export interface PublicCastle { level: number; built: number; damaged: boolean; aura: 0 | 1 | 2; safeUntil: number }
export interface TeamWar {
  house: HouseId;
  /** Tiers paid for, and the castle's current worth after damage. */
  built: number; worth: number;
  shield: number; shieldUntil: number;
  soldiers: { n: number; readyAt: number }[];
  safeUntil: number; lastCastAt: number;
  cooldowns: Record<string, number>; uses: Record<string, number>;
  /** Teams this one has scouted: team id -> visible until. */
  scouted: Record<string, number>;
  /** Set only on filtered copies sent to rivals: the exact numbers above are blanked. */
  pub?: PublicCastle;
  /** Set only on filtered copies, for a team that scouted this one. */
  exact?: { shield: number; soldiers: number; worth: number };
}
export type WarMode = "auto" | "frozen" | "open" | "battle";
export interface War { mode: WarMode; config: WarConfig; teams: Record<string, TeamWar>; ledger: LedgerEntry[]; attacks: Attack[] }

export const newWar = (config: WarConfig = structuredClone(DEFAULT_CONFIG)): War => ({ mode: "auto", config, teams: {}, ledger: [], attacks: [] });
export const newTeamWar = (house: HouseId): TeamWar =>
  ({ house, built: 0, worth: 0, shield: 0, shieldUntil: 0, soldiers: [], safeUntil: 0, lastCastAt: 0, cooldowns: {}, uses: {}, scouted: {} });

const EMPTY = newWar();
export const warOf = (db: DB): War => db.war ?? EMPTY;
/** A team's war record (read only). Teams without one yet get a house from their place in the list. */
export function teamWar(db: DB, teamId: string): TeamWar {
  return warOf(db).teams[teamId] ?? newTeamWar(HOUSES[Math.max(0, db.teams.findIndex((t) => t.id === teamId)) % 4]);
}
/** The house with the fewest teams, so sorting stays balanced. */
export function nextHouse(db: DB): HouseId {
  const n = Object.fromEntries(HOUSES.map((h) => [h, 0])) as Record<HouseId, number>;
  for (const t of db.teams) n[teamWar(db, t.id).house]++;
  return [...HOUSES].sort((a, b) => n[a] - n[b])[0];
}

// ------------------------------------------------------------------ castle
export const fullWorth = (cfg: WarConfig, built: number) => cfg.tiers.slice(0, built).reduce((a, t) => a + t.cost, 0);
/** The level that counts right now. A tier stops working when more than half of it has been knocked down. */
export function castleLevel(cfg: WarConfig, w: Pick<TeamWar, "built" | "worth">): number {
  let lvl = 0, sum = 0;
  for (let i = 0; i < w.built; i++) { if (w.worth < sum + cfg.tiers[i].cost / 2) break; sum += cfg.tiers[i].cost; lvl = i + 1; }
  return lvl;
}
export const shieldNow = (w: TeamWar, now: number) => (now < w.shieldUntil ? w.shield : 0);
export const soldiersNow = (w: TeamWar, now: number) => w.soldiers.reduce((a, s) => a + (s.readyAt <= now ? s.n : 0), 0);
export const soldiersTraining = (w: TeamWar, now: number) => w.soldiers.reduce((a, s) => a + (s.readyAt > now ? s.n : 0), 0);
export const capOf = (cfg: WarConfig, level: number, key: "shieldCap" | "soldierCap") => (level > 0 ? cfg.tiers[level - 1][key] : 0);

export function publicCastle(cfg: WarConfig, w: TeamWar, now: number): PublicCastle {
  if (w.pub) return w.pub;
  const s = shieldNow(w, now);
  return { level: castleLevel(cfg, w), built: w.built, damaged: w.worth < fullWorth(cfg, w.built), aura: s <= 0 ? 0 : s < 75 ? 1 : 2, safeUntil: w.safeUntil };
}
/** A scouted rival's exact numbers, or null if `viewer` hasn't scouted it (or the look has run out). */
export function scoutReport(db: DB, viewer: string | null, target: string, now: number) {
  const w = teamWar(db, target);
  if (!viewer || (teamWar(db, viewer).scouted[target] ?? 0) <= now) return null;
  return w.exact ?? { shield: shieldNow(w, now), soldiers: soldiersNow(w, now), worth: w.worth };
}

// ------------------------------------------------------------------ phases
export type Phase = "waiting" | "truce" | "war" | "battle" | "closed" | "frozen" | "ended";
export const PHASE_NAME: Record<Phase, string> = {
  waiting: "Before kickoff", truce: "Hogwarts Truce", war: "Open War", battle: "Battle of Hogwarts", closed: "War closed", frozen: "War paused", ended: "Event over",
};
/** Which phase it is, and when the next one starts (null = no fixed time). */
export function warPhase(db: DB, now: number): { phase: Phase; until: number | null } {
  const { mode, config: c } = warOf(db);
  const start = db.settings.startsAt ? Date.parse(db.settings.startsAt) : null;
  const end = db.settings.endsAt ? Date.parse(db.settings.endsAt) : null;
  if (start === null || now < start) return { phase: "waiting", until: start };
  if (end !== null && now >= end) return { phase: "ended", until: null };
  if (mode === "frozen") return { phase: "frozen", until: null };
  if (mode === "open") return { phase: "war", until: null };
  if (mode === "battle") return { phase: "battle", until: null };
  const close = end === null ? Infinity : end - c.closeMin * 60_000;
  const battle = close - (end === null ? 0 : Math.max(0, c.battleMin - c.closeMin) * 60_000);
  const truce = start + c.truceMin * 60_000;
  const fin = (n: number) => (Number.isFinite(n) ? n : null);
  if (now >= close) return { phase: "closed", until: end };
  if (now < truce) return { phase: "truce", until: truce };
  if (now >= battle) return { phase: "battle", until: fin(close) };
  return { phase: "war", until: fin(battle) };
}
export const canAttack = (p: Phase) => p === "war" || p === "battle";
/** Building, repairing and buying defences works while the event clock runs. */
export const canBuild = (p: Phase) => p !== "waiting" && p !== "ended";

// ------------------------------------------------------------------ attack rule
/** Shield absorbs first, then soldiers; whatever is left is damage. An exact match counts as a block. */
export function resolve(power: number, shield: number, soldiers: number) {
  const shieldLost = Math.min(power, shield);
  const soldiersLost = Math.min(power - shieldLost, soldiers);
  return { shieldLost, soldiersLost, damage: power - shieldLost - soldiersLost };
}
/** Removes `n` trained soldiers, oldest first. */
export function loseSoldiers(w: TeamWar, n: number, now: number) {
  for (const s of w.soldiers) { if (n <= 0) break; if (s.readyAt > now) continue; const k = Math.min(n, s.n); s.n -= k; n -= k; }
  w.soldiers = w.soldiers.filter((s) => s.n > 0);
}

/** Why a spell can't be cast right now, or null if it can. The same check runs in the browser (to grey buttons out) and on the server. */
export function castProblem(db: DB, from: string, to: string | null, s: Spell, vault: number, now: number): string | null {
  const { config: c, attacks } = warOf(db);
  const me = teamWar(db, from);
  const { phase } = warPhase(db, now);
  if (!canAttack(phase)) return phase === "truce" ? "No attacks during the Hogwarts Truce." : phase === "frozen" ? "The organisers have paused the war." : "Attacks are closed.";
  if (castleLevel(c, me) < s.level) return `Needs castle level ${s.level}.`;
  if (s.uses > 0 && (me.uses[s.id] ?? 0) >= s.uses) return `${s.name} can only be cast ${s.uses === 1 ? "once" : `${s.uses} times`} per event.`;
  const wait = Math.max(me.lastCastAt + c.castGapSec * 1000, me.cooldowns[s.id] ?? 0) - now;
  if (wait > 0) return `Your wand needs ${Math.ceil(wait / 1000)}s to recover.`;
  if (vault < s.cost) return `You need ${s.cost} Galleons; your vault has ${Math.max(0, vault)}.`;
  if (to === null) return null;
  if (to === from) return "You can't attack your own castle.";
  if (publicCastle(c, teamWar(db, to), now).safeUntil > now) return "That castle is protected for a few minutes after its last hit.";
  if (attacks.filter((a) => a.to === to && Date.parse(a.at) > now - c.siegeWindowMin * 60_000).length >= c.siegeMax) return "That castle is under siege already. Try again in a few minutes.";
  return null;
}

/** Checks a config an admin sends. Returns a clean copy or throws a readable message. */
export function cleanConfig(input: Partial<WarConfig>, old: WarConfig): WarConfig {
  const out = structuredClone(old);
  const num = (v: unknown, min: number, max: number, what: string, whole = true) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${what} must be between ${min} and ${max}.`);
    return whole ? Math.round(n) : Math.round(n * 100) / 100;
  };
  const R: [keyof WarConfig, number, number, string][] = [
    ["truceMin", 0, 600, "Truce length"], ["battleMin", 0, 600, "Battle start"], ["closeMin", 0, 600, "War close"], ["safeSec", 0, 3600, "Protection time"],
    ["siegeMax", 1, 100, "Siege limit"], ["siegeWindowMin", 1, 600, "Siege window"], ["castGapSec", 0, 3600, "Time between casts"],
    ["shieldFadeMin", 1, 600, "Shield lifetime"], ["trainSec", 0, 3600, "Training time"], ["revealSec", 10, 3600, "Revelio time"], ["scoutCost", 0, 10000, "Revelio cost"], ["scoutLevel", 0, 5, "Revelio level"],
  ];
  for (const [k, lo, hi, what] of R) if (input[k] !== undefined) (out as unknown as Record<string, number>)[k] = num(input[k], lo, hi, what);
  if (input.battleMultiplier !== undefined) out.battleMultiplier = num(input.battleMultiplier, 1, 5, "Battle multiplier", false);
  if (input.underdog !== undefined) out.underdog = !!input.underdog;
  if (Array.isArray(input.tiers)) out.tiers = out.tiers.map((t, i) => { const x = input.tiers![i] ?? t; return { name: String(x.name || t.name).slice(0, 40), cost: num(x.cost, 1, 100000, `${t.name} cost`), bonus: num(x.bonus, 0, 100000, `${t.name} bonus`), shieldCap: num(x.shieldCap, 0, 100000, `${t.name} shield limit`), soldierCap: num(x.soldierCap, 0, 100000, `${t.name} soldier limit`) }; });
  if (Array.isArray(input.spells)) out.spells = out.spells.map((s) => { const x = input.spells!.find((y) => y?.id === s.id) ?? s; return { ...s, cost: num(x.cost, 0, 100000, `${s.name} cost`), power: num(x.power, 1, 100000, `${s.name} power`), level: num(x.level, 1, 5, `${s.name} level`), cooldownSec: num(x.cooldownSec, 0, 36000, `${s.name} cooldown`), uses: num(x.uses, 0, 1000, `${s.name} uses`) }; });
  for (const k of ["shields", "soldiers"] as const) if (Array.isArray(input[k])) out[k] = out[k].map((s) => ({ ...s, points: num((input[k]!.find((y) => y?.id === s.id) ?? s).points, 1, 100000, `${s.name} points`) }));
  return out;
}
