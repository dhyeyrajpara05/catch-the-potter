import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useBackend, useDB, useUser } from "../data/store";
import { TimerPill } from "./chrome";
import { vaultOf } from "../data/scoring";
import { teamWar } from "../data/war";
import { Badge, Coin } from "./icons";
import { CountUp, Logo, useToast } from "./ui";

const seenKey = (uid: string | undefined) => `ctp:seen:${uid ?? "guest"}`;

export function useUnread() {
  const db = useDB();
  const user = useUser();
  const [seen, setSeen] = useState(() => Number(localStorage.getItem(seenKey(user?.id)) ?? 0));
  useEffect(() => {
    const sync = () => setSeen(Number(localStorage.getItem(seenKey(user?.id)) ?? 0));
    sync();
    window.addEventListener("ctp:seen", sync);
    return () => window.removeEventListener("ctp:seen", sync);
  }, [user?.id]);
  const unread = db.notifications.filter((n) => Date.parse(n.at) > seen).length;
  const markRead = () => { localStorage.setItem(seenKey(user?.id), String(Date.now())); window.dispatchEvent(new Event("ctp:seen")); };
  return { unread, markRead };
}

export function SiteHeader({ dark = false }: { dark?: boolean }) {
  const user = useUser();
  const db = useDB();
  const be = useBackend();
  const nav = useNavigate();
  const toast = useToast();
  const { unread } = useUnread();
  const team = db.teams.find((t) => t.id === user?.teamId);
  const latest = db.notifications[0];
  const lastId = useRef(latest?.id);
  useEffect(() => {
    if (latest && lastId.current && latest.id !== lastId.current && user?.role === "player") toast(`New notification: ${latest.title || latest.body}`, "info");
    lastId.current = latest?.id;
  }, [latest, toast, user?.role]);

  const link = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap rounded-lg px-3 py-1.5 font-display text-[17px] transition-colors ${dark ? (isActive ? "bg-[#13204a] text-white" : "text-[#13204a] hover:bg-white/50") : isActive ? "bg-white text-deep" : "text-white hover:bg-white/20"}`;
  const links = (
    <>
      {user?.role === "player" && <><NavLink to="/war" className={link}>Castle</NavLink><NavLink to="/play" className={link}>Classes</NavLink></>}
      {(db.finals?.published || user?.role === "admin") && (
        <NavLink to="/results" className={(a) => `${link(a)} ${db.finals?.published && !a.isActive ? (dark ? "text-brass" : "text-brass-600") : ""}`}>
          <span className="inline-flex items-center gap-1.5">{db.finals?.published && <span aria-hidden="true">🏆</span>}Results</span>
        </NavLink>
      )}
      <NavLink to="/live" className={link}>Map</NavLink>
      <NavLink to="/scoreboard" className={link}>Points</NavLink>
      <NavLink to="/notifications" className={link}>
        <span className="inline-flex items-center gap-1.5">Daily Prophet
          {unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full border-2 border-white bg-coral px-1 text-[13px] font-bold text-white" aria-label={`${unread} unread`}>{unread}</span>}
        </span>
      </NavLink>
      <NavLink to="/faq" className={link}>Rules</NavLink>
      {user?.role === "admin" && <NavLink to="/admin" className={link}>Ministry</NavLink>}
    </>
  );
  return (
    <header className={`relative z-20 ${dark ? "" : "border-b-4 border-house-dark bg-house"}`}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
        <Link to="/" aria-label="Home"><Logo light={!dark} /></Link>
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">{links}</nav>
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex"><TimerPill dark={dark} /></span>
          {user ? (
            <>
              {team ? (
                <Link to="/war" className="hidden items-center gap-2 rounded-xl bg-deep/85 py-1 pl-1.5 pr-3 text-white sm:inline-flex" title={`${user.displayName}, ${team.name}`}>
                  <Badge house={teamWar(db, team.id).house} size={28} /><span className="inline-flex items-center gap-1 font-display text-[18px]"><Coin size={20} /><CountUp value={Math.max(0, vaultOf(db, team.id))} /></span>
                </Link>
              ) : <span className="hidden text-[14px] font-bold text-white xl:block">{user.displayName}</span>}
              <button className={"btn btn-sm btn-line whitespace-nowrap"} onClick={() => { be.logout(); nav("/"); }}>Log out</button>
            </>
          ) : (
            <Link to="/login" className={"btn btn-sm btn-brass whitespace-nowrap"}>Log in</Link>
          )}
        </div>
      </div>
      <nav className="flex items-center gap-1 overflow-x-auto px-5 pb-3 lg:hidden" aria-label="Main mobile">
        <span className="mr-1 sm:hidden"><TimerPill dark={dark} /></span>{links}
      </nav>
    </header>
  );
}
