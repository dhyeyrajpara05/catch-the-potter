import { useState } from "react";
import { Badge, Coin, HOUSE } from "../../components/icons";
import { Empty, useRun } from "../../components/ui";
import { scoreboard } from "../../data/scoring";
import { useBackend, useDB, useNow } from "../../data/store";
import { castleLevel, fullWorth, HOUSES, PHASE_NAME, shieldNow, soldiersNow, soldiersTraining, teamWar, warOf, warPhase, type HouseId, type LedgerEntry, type WarConfig, type WarMode } from "../../data/war";
import { clock, downloadText, toCSV } from "../../lib/format";
import { mmss } from "../../war/util";
import { PageHead } from "./Admin";

const KIND: Record<string, string> = { bonus: "Bonus", build: "Build", repair: "Repair", shield: "Shield", soldiers: "Soldiers", spell: "Spell", scout: "Scout", damage: "Damage", admin: "Organiser", reversal: "Reversal", war: "War" };
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** Every number a team can feel, typed as a plain form. Saved together so half-finished edits never go live. */
function Rules({ cfg }: { cfg: WarConfig }) {
  const be = useBackend(), run = useRun();
  const [c, setC] = useState<WarConfig>(() => structuredClone(cfg));
  const dirty = JSON.stringify(c) !== JSON.stringify(cfg);
  const num = (label: string, value: number, set: (n: number) => void, hint = "") => (
    <label className="block text-[13.5px] font-bold">{label}<input className="field mt-1 !py-1.5" type="number" step="any" value={value} onChange={(e) => set(Number(e.target.value))} />{hint && <span className="font-medium text-deep/80">{hint}</span>}</label>
  );
  const top = (k: keyof WarConfig, label: string, hint = "") => num(label, c[k] as number, (n) => setC({ ...c, [k]: n }), hint);
  const cell = (v: number, set: (n: number) => void, label: string) => <td className="py-1 pr-2"><input aria-label={label} className="field !w-24 !px-2 !py-1" type="number" value={v} onChange={(e) => set(Number(e.target.value))} /></td>;
  return (
    <section className="panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-[22px]">Rules and prices</h2><p className="text-[14.5px]">Changes go live for everyone as soon as you save.</p></div>
        <div className="flex gap-2"><button className="btn btn-line btn-sm" disabled={!dirty} onClick={() => setC(structuredClone(cfg))}>Undo edits</button><button className="btn btn-kelp btn-sm" disabled={!dirty} onClick={() => run(be.updateWarConfig(c), "War rules saved")}>Save rules</button></div>
      </div>
      <h3 className="mt-5 text-[18px]">Timing and fair play</h3>
      <div className="mt-2 grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {top("truceMin", "Truce at the start (min)")}{top("battleMin", "Final battle starts (min before the end)")}{top("closeMin", "War closes (min before the end)")}{top("battleMultiplier", "Final battle power multiplier")}
        {top("castGapSec", "Wait between spells (s)")}{top("safeSec", "Protection after a hit (s)")}{top("siegeMax", "Attacks allowed on one castle")}{top("siegeWindowMin", "… within this many minutes")}
        {top("shieldFadeMin", "Shields fade after (min)")}{top("trainSec", "Soldier training (s)")}{top("scoutCost", "Revelio cost")}{top("revealSec", "Revelio lasts (s)")}
      </div>
      <label className="mt-3 flex items-center gap-2 text-[15px] font-bold"><input type="checkbox" className="h-5 w-5" checked={c.underdog} onChange={(e) => setC({ ...c, underdog: e.target.checked })} />Underdog rule: teams in the bottom quarter take 25% less damage</label>
      <div className="mt-5 grid gap-6 xl:grid-cols-2">
        <div className="overflow-x-auto"><h3 className="text-[18px]">Spells</h3><table className="mt-1 text-left text-[14px]"><thead><tr className="text-[13px]"><th className="pr-3">Spell</th><th>Cost</th><th>Power</th><th>Level</th><th>Cooldown (s)</th><th>Uses (0 = any)</th></tr></thead><tbody>
          {c.spells.map((s, i) => { const set = (p: object) => setC({ ...c, spells: c.spells.map((x, j) => (j === i ? { ...x, ...p } : x)) }); return <tr key={s.id}><th className="whitespace-nowrap pr-3">{s.name}</th>{cell(s.cost, (n) => set({ cost: n }), `${s.name} cost`)}{cell(s.power, (n) => set({ power: n }), `${s.name} power`)}{cell(s.level, (n) => set({ level: n }), `${s.name} level`)}{cell(s.cooldownSec, (n) => set({ cooldownSec: n }), `${s.name} cooldown`)}{cell(s.uses, (n) => set({ uses: n }), `${s.name} uses`)}</tr>; })}
        </tbody></table></div>
        <div className="overflow-x-auto"><h3 className="text-[18px]">Castle tiers</h3><table className="mt-1 text-left text-[14px]"><thead><tr className="text-[13px]"><th className="pr-3">Tier</th><th>Cost</th><th>Bonus</th><th>Shield limit</th><th>Soldier limit</th></tr></thead><tbody>
          {c.tiers.map((t, i) => { const set = (p: object) => setC({ ...c, tiers: c.tiers.map((x, j) => (j === i ? { ...x, ...p } : x)) }); return <tr key={i}><th className="whitespace-nowrap pr-3">{t.name}</th>{cell(t.cost, (n) => set({ cost: n }), `${t.name} cost`)}{cell(t.bonus, (n) => set({ bonus: n }), `${t.name} bonus`)}{cell(t.shieldCap, (n) => set({ shieldCap: n }), `${t.name} shield limit`)}{cell(t.soldierCap, (n) => set({ soldierCap: n }), `${t.name} soldier limit`)}</tr>; })}
        </tbody></table>
          <p className="mt-3 text-[13.5px] text-coral">Change tier costs only before teams start building: a castle's worth is worked out from these prices.</p></div>
      </div>
    </section>
  );
}

export default function WarAdmin() {
  const be = useBackend(), db = useDB(), run = useRun(), now = useNow(1000).getTime();
  const war = warOf(db), cfg = war.config, { phase, until } = warPhase(db, now);
  const rows = scoreboard(db);
  const [adj, setAdj] = useState({ team: "", n: "", why: "" });
  const mode = (m: WarMode, msg: string) => run(be.setWarMode(m), msg);
  return (
    <div className="space-y-6">
      <PageHead title="Castle war">Run the war, sort the houses and tune every price.</PageHead>
      <section className="panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div><p className="font-display text-[30px] leading-tight">{PHASE_NAME[phase]}</p><p className="text-[15px]">{war.mode === "auto" ? (until ? `Next phase in ${mmss(until - now)}, by the event clock.` : "Follows the event clock.") : "Set by hand. The event clock's phases are ignored until you go back to automatic."}</p></div>
        <div className="flex flex-wrap gap-2">
          {war.mode === "frozen" ? <button className="btn btn-kelp" onClick={() => mode("auto", "War resumed")}>Resume the war</button> : <button className="btn btn-red" onClick={() => mode("frozen", "War paused. Nobody can attack.")}>Pause the war</button>}
          {war.mode !== "battle" && <button className="btn btn-brass" onClick={() => mode("battle", "The final battle has begun")}>Start the final battle now</button>}
          {war.mode !== "auto" && war.mode !== "frozen" && <button className="btn btn-line" onClick={() => mode("auto", "Back on the event clock")}>Back to automatic</button>}
        </div>
      </section>

      <section className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-[22px]">Every castle</h2><p className="text-[14.5px]">The full picture, defences included. Players never see this.</p></div>
          <button className="btn btn-line btn-sm" disabled={!db.teams.length} onClick={() => { if (confirm("Give every team a new random house? Their castles stay, only the colours change.")) void run(be.sortHouses(), "Teams sorted into houses"); }}>Sort all teams at random</button></div>
        {!rows.length ? <div className="mt-4"><Empty title="No teams yet">Register teams first; each one gets a house automatically.</Empty></div> : (
          <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-[14.5px]">
            <thead><tr className="border-b-2 border-[#6E5528] text-[13px]">{["Team", "House", "Level", "Vault", "Castle", "Shield", "Soldiers", "Score"].map((h) => <th key={h} className="py-1.5 pr-3">{h}</th>)}</tr></thead>
            <tbody>{rows.map((r) => { const w = teamWar(db, r.teamId), sh = shieldNow(w, now), tr = soldiersTraining(w, now); return (
              <tr key={r.teamId} className="border-b border-fin-200">
                <th className="py-1.5 pr-3">{r.teamName}</th>
                <td className="pr-3"><span className="flex items-center gap-2"><Badge house={w.house} size={24} /><select aria-label={`${r.teamName}'s house`} className="field !w-auto !py-1 !text-[14px]" value={w.house} onChange={(e) => run(be.setHouse(r.teamId, e.target.value as HouseId), `${r.teamName} moved to ${HOUSE[e.target.value as HouseId].name}`)}>{HOUSES.map((h) => <option key={h} value={h}>{HOUSE[h].name}</option>)}</select></span></td>
                <td className="pr-3 tabular">{castleLevel(cfg, w)}{castleLevel(cfg, w) < w.built && <span className="text-coral"> of {w.built}</span>}</td><td className="pr-3 tabular">{r.vault}</td><td className="pr-3 tabular">{w.worth} / {fullWorth(cfg, w.built)}</td>
                <td className="pr-3 tabular">{sh}{sh > 0 && <span className="text-deep/80"> ({mmss(w.shieldUntil - now)})</span>}</td><td className="pr-3 tabular">{soldiersNow(w, now)}{tr > 0 && <span className="text-deep/80"> +{tr}</span>}</td><td className="font-display text-[17px] tabular">{r.score}</td>
              </tr>); })}</tbody></table></div>
        )}
      </section>

      <form className="panel grid items-end gap-3 p-5 sm:grid-cols-[1fr_9rem_2fr_auto]" onSubmit={(e) => { e.preventDefault(); void run(be.adjustGalleons(adj.team, Number(adj.n), adj.why), "Galleons adjusted").then((ok) => { if (ok) setAdj({ team: "", n: "", why: "" }); }); }}>
        <div className="sm:col-span-4"><h2 className="text-[22px]">Give or take Galleons</h2><p className="text-[14.5px]">Goes in the ledger with your reason. Use a minus sign to take some away.</p></div>
        <label className="label">Team<select className="field mt-1" required value={adj.team} onChange={(e) => setAdj({ ...adj, team: e.target.value })}><option value="">Choose a team</option>{db.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <label className="label">Galleons<input className="field mt-1" type="number" required value={adj.n} onChange={(e) => setAdj({ ...adj, n: e.target.value })} /></label>
        <label className="label">Reason<input className="field mt-1" required maxLength={120} value={adj.why} onChange={(e) => setAdj({ ...adj, why: e.target.value })} /></label>
        <button className="btn btn-kelp mb-1.5"><Coin size={20} />Apply</button>
      </form>
      <Rules key={JSON.stringify(cfg)} cfg={cfg} />
    </div>
  );
}

export function Ledger() {
  const be = useBackend(), db = useDB(), run = useRun();
  const [team, setTeam] = useState(""), [kind, setKind] = useState(""), [n, setN] = useState(80);
  const name = new Map(db.teams.map((t) => [t.id, t.name])), who = new Map(db.users.map((u) => [u.id, u.displayName]));
  const list = [...warOf(db).ledger].reverse().filter((e) => (!team || e.teamId === team) && (!kind || e.kind === kind));
  const reverse = (e: LedgerEntry) => { const why = prompt(`Reverse "${e.note}" for ${name.get(e.teamId)}?\nThis adds an opposite entry. Type a reason:`); if (why) void run(be.reverseEntry(e.id, why), "Entry reversed"); };
  return (
    <div>
      <PageHead title="Galleon ledger" actions={<button className="btn btn-line" onClick={() => downloadText("catch-the-potter-ledger.csv", toCSV([["time", "team", "type", "vault", "castle", "note", "by"], ...list.map((e) => [e.at, name.get(e.teamId) ?? "", e.kind, String(e.vault), String(e.castle), e.note, who.get(e.by) ?? ""])]), "text/csv")}>Export CSV</button>}>
        Every Galleon spent, won or lost in the war. Entries are never edited: mistakes are fixed by adding the opposite.
      </PageHead>
      <div className="mb-4 flex flex-wrap gap-3">
        <select aria-label="Team" className="field !w-auto" value={team} onChange={(e) => setTeam(e.target.value)}><option value="">All teams</option>{db.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <select aria-label="Type" className="field !w-auto" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Every type</option>{Object.entries(KIND).filter(([k]) => k !== "war").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </div>
      {!list.length ? <Empty title="Nothing here yet">Entries appear when teams build, defend or cast.</Empty> : (
        <div className="panel overflow-x-auto p-4"><table className="w-full min-w-[720px] text-left text-[14.5px]">
          <thead><tr className="border-b-2 border-[#6E5528] text-[13px]">{["Time", "Team", "Type", "Vault", "Castle", "What happened", "By", ""].map((h) => <th key={h} className="py-1.5 pr-3">{h}</th>)}</tr></thead>
          <tbody>{list.slice(0, n).map((e) => (
            <tr key={e.id} className={`border-b border-fin-200 ${e.reversed ? "text-deep/80 line-through" : ""}`}>
              <td className="py-1.5 pr-3 tabular">{clock(e.at)}</td><td className="pr-3 font-bold">{name.get(e.teamId)}</td><td className="pr-3">{KIND[e.kind]}</td>
              <td className={`pr-3 font-bold tabular ${e.vault < 0 ? "text-coral" : e.vault > 0 ? "text-kelp-600" : ""}`}>{signed(e.vault)}</td><td className={`pr-3 font-bold tabular ${e.castle < 0 ? "text-coral" : e.castle > 0 ? "text-kelp-600" : ""}`}>{signed(e.castle)}</td>
              <td className="pr-3">{e.note}</td><td className="pr-3">{who.get(e.by) ?? ""}</td>
              <td>{!e.reversed && ["damage", "spell", "scout", "admin"].includes(e.kind) && <button className="btn btn-line btn-sm" onClick={() => reverse(e)}>Reverse</button>}</td>
            </tr>))}</tbody></table>
          {list.length > n && <button className="btn btn-line btn-sm mt-3" onClick={() => setN(n + 200)}>Show more</button>}
        </div>
      )}
    </div>
  );
}
