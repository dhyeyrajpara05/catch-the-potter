import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useDB } from "../data/store";
import type { Notification } from "../data/types";
import { clock } from "../lib/format";
import { flap, hoot, rustle } from "./sound";

/**
 * Sends an owl to a point on the screen (fractions of the window) and resolves when the paper lands.
 * If the owl can't fly (reduced motion, no WebGL, page in the background), the paper simply arrives.
 */
export function useOwl() {
  const reduce = useReducedMotion();
  const stop = useRef<(() => void) | null>(null), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; stop.current?.(); }; }, []);
  return useCallback((x: number, y: number) => new Promise<void>((done) => {
    if (reduce || document.hidden) return done();
    stop.current?.();
    // News never waits long for the owl: on a very slow machine the flight is cut short and the paper lands.
    const late = setTimeout(() => { stop.current?.(); land(); }, 7000);
    const land = () => { clearTimeout(late); done(); };
    import("./owl").then(({ deliver }) => {
      if (!alive.current) return land();
      try { stop.current = deliver({ x, y, onDrop: () => { rustle(); land(); }, onDone: () => { stop.current = null; }, onFlap: flap, onCall: hoot }).stop; } catch { land(); }
    }, () => land());
  }), [reduce]);
}

/** A sheet of newsprint that lands rolled up and springs open. */
export function Unfurl({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <div style={{ perspective: 1400 }} className={className}>
      <motion.div initial={reduce ? { opacity: 0 } : { rotate: -9, scaleX: 0.62, y: -30 }} animate={reduce ? { opacity: 1 } : { rotate: 0, scaleX: 1, y: 0 }} exit={{ opacity: 0, y: 60, rotate: 5 }} transition={reduce ? { duration: 0.3 } : { type: "spring", stiffness: 120, damping: 13 }}>
        <motion.div style={{ transformOrigin: "50% 0%", overflow: "hidden" }} initial={reduce ? false : { height: 26, rotateX: 34 }} animate={{ height: "auto", rotateX: 0 }} transition={{ duration: 0.85, delay: 0.12, ease: [0.2, 0.75, 0.2, 1] }}>{children}</motion.div>
      </motion.div>
    </div>
  );
}

/** On any page but the Prophet's own: news arrives by owl in the corner, without covering what you're doing. */
export function OwlPost() {
  const db = useDB(), loc = useLocation(), fly = useOwl();
  const latest = db.notifications[0], last = useRef(latest?.id);
  const [paper, setPaper] = useState<Notification | null>(null);
  useEffect(() => {
    if (latest?.id === last.current) return;
    const isNew = latest && (!last.current || db.notifications.some((n) => n.id === last.current) || db.notifications.length === 1);
    last.current = latest?.id;
    if (!latest || !isNew || loc.pathname === "/notifications" || loc.pathname === "/results") return; // the podium speaks for itself
    setPaper(null);
    const small = innerWidth < 640;
    void fly(small ? 0.5 : 1 - 215 / innerWidth, small ? 0.66 : 1 - 300 / innerHeight).then(() => setPaper(latest));
  }, [latest, db.notifications, loc.pathname, fly]);
  useEffect(() => { if (!paper || paper.level === "important") return; const t = setTimeout(() => setPaper(null), 14_000); return () => clearTimeout(t); }, [paper]);
  useEffect(() => { if (loc.pathname === "/notifications" || loc.pathname === "/results") setPaper(null); }, [loc.pathname]);
  return (
    <AnimatePresence>
      {paper && (
        <div key={paper.id} className="fixed inset-x-3 bottom-4 z-[86] mx-auto max-w-[390px] sm:left-auto sm:right-5 sm:mx-0" role="status">
          <Unfurl>
            <article className="newsprint px-5 pb-4 pt-4">
              <p className="masthead text-center text-[31px]">The Daily Prophet</p>
              <p className="dateline mt-1 flex justify-between text-[12.5px]"><span>{paper.level === "important" ? "Special edition" : "Late edition"}</span><span className="tabular">{clock(paper.at)}</span></p>
              <h2 className="headline mt-3 text-center text-[26px]">{paper.title || "News from the organisers"}</h2>
              {paper.body && <p className="mt-2 max-h-[190px] overflow-y-auto whitespace-pre-line text-[16px] leading-snug">{paper.body}</p>}
              <div className="mt-3 flex justify-end gap-2 border-t border-[#3b2f1e]/50 pt-3"><button className="btn btn-line btn-sm" onClick={() => setPaper(null)}>Put it away</button><Link to="/notifications" className="btn btn-brass btn-sm" onClick={() => setPaper(null)}>Read the paper</Link></div>
            </article>
          </Unfurl>
        </div>
      )}
    </AnimatePresence>
  );
}
