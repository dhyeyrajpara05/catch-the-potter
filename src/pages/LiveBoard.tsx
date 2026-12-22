import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, CastleIcon, Coin, SPELL_LOOK, SpellIcon } from "../components/icons";
import { TimerPill } from "../components/chrome";
import { CountUp, Logo } from "../components/ui";
import { scoreboard } from "../data/scoring";
import { useDB, useNow, useUser } from "../data/store";
import { PHASE_NAME, publicCastle, teamWar, warOf, warPhase, type Attack } from "../data/war";
import type { Realm } from "../realm/realm";
import { RealmView } from "../realm/RealmView";
import { ago } from "../lib/format";
import { castleViews, mmss } from "../war/util";

/** The Marauder's Map: every castle in one live view with standings and battle headlines. Made for the projector. */
export default function LiveBoard() {
  const db = useDB(), user = useUser(), nowD = useNow(1000), now = nowD.getTime();
  const admin = user?.role === "admin";
  const [focus, setFocus] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const realm = useRef<Realm | null>(null);
  const frozen = db.settings.freezeAt && !admin && Date.parse(db.settings.freezeAt) < now ? new Date(db.settings.freezeAt) : undefined;
  const hidden = !db.settings.scoreboardVisible && !admin;
  const rows = scoreboard(db, { until: frozen });
  const war = warOf(db), { phase, until } = warPhase(db, now);
  const views = useMemo(() => castleViews(db, user?.teamId ?? null, now, admin), [db, user, now, admin]);
  const nameOf = (id: string) => db.teams.find((t) => t.id === id)?.name ?? "A former team";
  const last = useRef(war.attacks[0]?.id);
  const [headline, setHeadline] = useState<Attack | null>(null);
  useEffect(() => {
    const a = war.attacks[0];
    if (!a || a.id === last.current) return;
    last.current = a.id;
    void realm.current?.cast({ from: a.from, to: a.to, color: SPELL_LOOK[a.spellId]?.c ?? "#ff5a4d", power: a.power, outcome: a.outcome, label: a.outcome === "hit" ? `-${a.damage}` : "Repelled!" }).then(() => setHeadline(a));
  }, [war.attacks]);
  useEffect(() => { if (!headline) return; const t = setTimeout(() => setHeadline(null), 6000); return () => clearTimeout(t); }, [headline]);
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); document.addEventListener("fullscreenchange", f); return () => document.removeEventListener("fullscreenchange", f); }, []);

  return (
    <div className="sky relative flex min-h-[100dvh] flex-col overflow-hidden lg:h-[100dvh]">
      <RealmView className="!absolute inset-x-0 top-0 h-[62dvh] lg:h-full lg:!right-[370px] lg:w-auto" castles={views} focus={focus} interactive gloom={phase === "battle" ? 1 : 0} onPick={(id) => setFocus(focus === id ? null : id)} onReady={(r) => { realm.current = r; }} />
      <header className="relative z-10 flex flex-wrap items-center gap-2 p-3 sm:p-4 lg:mr-[370px]">
        <Link to="/" className="hud hidden px-3 py-1.5 sm:block" aria-label="Home"><Logo light size={28} /></Link>
        <p className="hud px-3 py-1.5 font-display text-[18px]">{PHASE_NAME[phase]}{until && <span className="tabular ml-2 text-brass">{mmss(until - now)}</span>}</p>
        <span className="flex-1" />
        {focus && <button className="btn btn-brass btn-sm" onClick={() => setFocus(null)}>Whole map</button>}
        <button className="btn btn-line btn-sm" onClick={() => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); }}>{full ? "Exit full screen" : "Full screen"}</button>
        <Link to={user?.role === "player" ? "/war" : admin ? "/admin" : "/"} className="btn btn-line btn-sm">{user?.role === "player" ? "My castle" : "Back"}</Link>
      </header>
      <AnimatePresence>
        {headline && (
          <motion.div key={headline.id} role="status" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} className="panel absolute inset-x-3 top-[44dvh] z-20 mx-auto flex max-w-xl items-center gap-3 px-4 py-3 lg:bottom-6 lg:left-6 lg:right-[394px] lg:top-auto">
            <SpellIcon id={headline.spellId} size={48} />
            <p className="font-display text-[22px] leading-tight">{headline.outcome === "hit" ? `${headline.spell} rocks ${nameOf(headline.to)}! ${headline.damage} damage from ${nameOf(headline.from)}.` : `${nameOf(headline.to)} shrugs off ${headline.spell} from ${nameOf(headline.from)}.`}</p>
          </motion.div>
        )}
      </AnimatePresence>
      <aside className="relative z-10 mt-[50dvh] flex flex-col gap-4 border-[#D9B566]/35 bg-gradient-to-b from-black/85 to-black/95 p-4 text-deep lg:absolute lg:inset-y-0 lg:right-0 lg:mt-0 lg:w-[370px] lg:overflow-y-auto lg:border-l">
        <div className="flex items-center justify-between gap-2"><h1 className="text-[23px] leading-tight">The Marauder's Map</h1><TimerPill /></div>
        {hidden ? <p className="panel p-4 font-bold">Scores are hidden for now. The organisers will reveal them soon.</p> : (
          <section>
            {frozen && <p className="mb-2 rounded-[3px] bg-brass-100 px-3 py-1.5 text-[14px] font-bold text-brass-600">Scores are frozen until the reveal.</p>}
            <ol className="space-y-2">
              {rows.map((r) => { const w = teamWar(db, r.teamId), c = publicCastle(war.config, w, now); return (
                <motion.li layout key={r.teamId}>
                  <button onClick={() => setFocus(r.teamId)} className={`flex w-full items-center gap-2.5 rounded-[3px] border px-2.5 py-1.5 text-left ${focus === r.teamId ? "border-[#F0D08A] bg-[#D9B566]/20" : "border-[#D9B566]/25 bg-white/5 hover:bg-white/10"}`}>
                    <span className="w-6 text-center font-display text-[22px]">{r.rank}</span>
                    <Badge house={w.house} level={c.level} size={34} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-display text-[17px] leading-tight">{r.teamName}</span><span className="text-[13px] font-bold text-deep/80">{r.solves} solved{c.damaged ? ", castle damaged" : ""}</span></span>
                    <span className="inline-flex items-center gap-1 font-display text-[20px]"><CountUp value={r.score} /><Coin size={20} /></span>
                  </button>
                </motion.li>); })}
            </ol>
          </section>
        )}
        <section>
          <h2 className="flex items-center gap-2 text-[21px]"><CastleIcon size={24} />Latest battles</h2>
          <ul className="mt-2 space-y-1.5 text-[14.5px]">
            {war.attacks.slice(0, 8).map((a) => <li key={a.id} className="flex items-center gap-2"><SpellIcon id={a.spellId} size={24} /><span className="flex-1"><b>{nameOf(a.from)}</b> {a.outcome === "hit" ? `hit ${nameOf(a.to)} for ${a.damage}` : `was repelled by ${nameOf(a.to)}`}</span><span className="shrink-0 text-[13px] text-deep/80">{ago(a.at, nowD)}</span></li>)}
            {!war.attacks.length && <li>All quiet. No spells have been cast.</li>}
          </ul>
        </section>
      </aside>
    </div>
  );
}
