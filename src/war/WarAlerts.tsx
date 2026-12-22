import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { SpellIcon } from "../components/icons";
import { sfx } from "../components/sfx";
import { useDB, useUser } from "../data/store";
import { warOf, type Attack } from "../data/war";

/** The Howler: shouts at the whole team, on whatever page they are, when their castle is attacked. */
export function WarAlerts() {
  const db = useDB(), user = useUser(), loc = useLocation();
  const me = user?.role === "player" ? user.teamId : null;
  const mine = me ? warOf(db).attacks.filter((a) => a.to === me) : [];
  const newest = mine[0]?.id;
  const last = useRef<{ team: string | null; id?: string }>({ team: me, id: newest });
  const [show, setShow] = useState<Attack | null>(null);
  useEffect(() => {
    if (last.current.team !== me) { last.current = { team: me, id: newest }; return; }
    if (!newest || newest === last.current.id) return;
    last.current.id = newest;
    // In the war room the spell is still in the air: let it land first.
    const t = setTimeout(() => { setShow(mine[0]); sfx.howl(); }, loc.pathname === "/war" ? 1150 : 0);
    return () => clearTimeout(t);
  }, [newest, me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!show) return; const t = setTimeout(() => setShow(null), 6500); return () => clearTimeout(t); }, [show]);
  const from = show && (db.teams.find((t) => t.id === show.from)?.name ?? "A rival");
  return (
    <AnimatePresence>
      {show && (
        <motion.div key={show.id} role="alert" className={`fixed inset-x-3 z-[70] mx-auto max-w-[400px] ${loc.pathname === "/war" ? "top-[190px] sm:top-24" : "bottom-5 sm:left-auto sm:right-5 sm:mx-0"}`} initial={{ y: loc.pathname === "/war" ? -160 : 160, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: loc.pathname === "/war" ? -120 : 120, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 20 }}>
          <div className={`relative rounded-2xl border-[4px] border-deep p-4 pt-9 text-white shadow-[0_10px_0_rgb(0_0_0/.3)] ${show.outcome === "hit" ? "bg-coral" : "bg-kelp"}`} style={{ animation: "howl .16s linear 7" }}>
            {/* envelope flap */}
            <svg viewBox="0 0 400 60" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-9 w-full rounded-t-xl" aria-hidden="true"><path d="M0 0h400L200 56z" fill="#000" opacity=".2" /></svg>
            <div className="flex items-center gap-3">
              <span className="rounded-xl border-2 border-deep bg-white p-1"><SpellIcon id={show.spellId} size={42} /></span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-[23px] leading-tight">{show.outcome === "hit" ? "We've been hit!" : "Attack repelled!"}</p>
                <p className="text-[15px] font-bold leading-snug">{from} cast {show.spell}. {show.outcome === "hit" ? `We lost ${show.damage}.` : `Our defences took all ${show.power}.`}</p>
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button className="btn btn-line btn-sm" onClick={() => setShow(null)}>Dismiss</button>
              {loc.pathname !== "/war" && <Link to="/war" className="btn btn-brass btn-sm" onClick={() => setShow(null)}>To the castle</Link>}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const KEY = (uid: string) => `ctp:sorted:${uid}`;
import { Badge, HOUSE } from "../components/icons";
import { teamWar } from "../data/war";
/** Shown once per player: which house their team is in. */
export function HouseReveal() {
  const db = useDB(), user = useUser();
  const [done, setDone] = useState(false);
  const me = user?.role === "player" && user.teamId && !user.mustChangePassword ? user : null;
  let seen = true; try { seen = !me || localStorage.getItem(KEY(me.id)) === "1"; } catch { /* storage blocked: skip */ }
  if (!me || seen || done) return null;
  const house = teamWar(db, me.teamId!).house, h = HOUSE[house], team = db.teams.find((t) => t.id === me.teamId);
  const close = () => { try { localStorage.setItem(KEY(me.id), "1"); } catch { /* ignore */ } setDone(true); };
  return (
    <motion.div className="fixed inset-0 z-[75] grid place-items-center overflow-hidden bg-deep px-5 text-center text-white" initial={{ opacity: 1 }} role="dialog" aria-modal="true" aria-label={`Your team is in ${h.name}`}>
      <motion.div className="pointer-events-none absolute h-[150vmax] w-[150vmax] opacity-25" style={{ background: `repeating-conic-gradient(${h.a} 0 10deg, transparent 10deg 20deg)` }} animate={{ rotate: 360 }} transition={{ duration: 60, repeat: Infinity, ease: "linear" }} />
      <div className="relative">
        <p className="text-[19px] font-bold">{team?.name}, your house is</p>
        <motion.div className="my-4 flex justify-center" initial={{ rotateY: 900, scale: 0.4 }} animate={{ rotateY: 0, scale: 1 }} transition={{ duration: 1.6, ease: [0.15, 0.8, 0.25, 1] }}><Badge house={house} size={190} /></motion.div>
        <motion.h2 className="inked text-[clamp(52px,11vw,112px)] leading-none" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.35, type: "spring", stiffness: 260, damping: 12 }}>{h.name}</motion.h2>
        <p className="mt-4 text-[18px] font-bold">{h.motto}</p>
        <button className="btn btn-brass mt-7 !px-8 !text-[21px]" autoFocus onClick={close}>Enter the common room</button>
      </div>
    </motion.div>
  );
}
