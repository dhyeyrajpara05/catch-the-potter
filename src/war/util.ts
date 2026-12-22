import { publicCastle, scoutReport, shieldNow, soldiersNow, teamWar, warOf } from "../data/war";
import type { DB } from "../data/types";
import type { CastleView } from "../realm/realm";

/** Every castle as the 3D world draws it. Rivals show only what this viewer may know. */
export function castleViews(db: DB, me: string | null, now: number, admin = false): CastleView[] {
  const cfg = warOf(db).config;
  const list = db.teams.map((t) => {
    const w = teamWar(db, t.id), p = publicCastle(cfg, w, now), mine = t.id === me;
    const seen = mine || (admin && !w.pub) ? { shield: shieldNow(w, now), soldiers: soldiersNow(w, now) } : scoutReport(db, me, t.id, now);
    return { id: t.id, name: t.name, house: w.house, level: p.level, built: p.built, damaged: p.damaged, aura: p.aura, soldiers: seen?.soldiers ?? 0, safe: p.safeUntil > now, mine };
  });
  // The player's own island sits in the middle of the map.
  return list.sort((a, b) => Number(b.mine) - Number(a.mine));
}
export const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
export const AURA = ["No shield seen", "Faint shield", "Bright shield"];
