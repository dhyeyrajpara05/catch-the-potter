import { useEffect, useRef, useState } from "react";
import type { CastleView, Realm } from "./realm";

/** The 3D world as a React component. The three.js code loads only when a page needs it. */
export function RealmView({ castles, focus, interactive, labels, spin, onPick, onReady, className = "", inset = 0, insetX = 0, gloom = 0, intro = false }: {
  castles: CastleView[]; focus?: string | null; interactive?: boolean; labels?: boolean; spin?: boolean; inset?: number; insetX?: number; gloom?: number; intro?: boolean;
  onPick?: (id: string) => void; onReady?: (r: Realm) => void; className?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [realm, setRealm] = useState<Realm | null>(null);
  const [failed, setFailed] = useState(false);
  const pick = useRef(onPick); pick.current = onPick;
  const first = useRef(true), latest = useRef(castles), leave = useRef<((r: Realm) => void) | null>(null); latest.current = castles;
  useEffect(() => {
    let r: Realm | null = null, gone = false;
    import("./realm").then(async (m) => {
      await m.prepare(latest.current);
      if (gone || !host.current) return;
      try { r = m.enter(host.current, { interactive, labels, spin, onPick: (id) => pick.current?.(id) }); leave.current = m.leave; setRealm(r); onReady?.(r); }
      catch { setFailed(true); }
    }, () => setFailed(true));
    return () => { gone = true; if (r) leave.current?.(r); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const key = JSON.stringify(castles);
  useEffect(() => { realm?.setCastles(castles); }, [realm, key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!realm) return; realm.inset = inset; if (first.current && intro && focus) void realm.intro(focus); else void realm.focus(focus ?? null, first.current ? 0 : undefined); first.current = false; }, [realm, focus, inset]);
  useEffect(() => { if (realm) realm.insetX = innerWidth >= 1024 || insetX > 0 && innerWidth >= 640 ? insetX : 0; }, [realm, insetX]);
  useEffect(() => { realm?.setGloom(gloom); }, [realm, gloom]);
  useEffect(() => { void realm?.show(); }, [realm]);
  return (
    <div ref={host} className={`relative overflow-hidden ${className}`}>
      {failed && <p className="absolute inset-0 grid place-items-center px-6 text-center text-[15px] font-bold text-white">This browser can't draw the 3D castles, but every button still works.</p>}
    </div>
  );
}
