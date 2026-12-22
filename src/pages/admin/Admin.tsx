import { useEffect, useRef } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { TimerPill } from "../../components/chrome";
import { Logo, useToast } from "../../components/ui";
import { useBackend, useDB, useUser } from "../../data/store";
import Dashboard from "./Dashboard";
import Post from "./Post";
import Library from "./Library";
import Teams from "./Teams";
import Soundboard from "./Soundboard";
import Archive from "./Archive";
import Finals from "./Finals";
import { NotificationsAdmin, Settings, Submissions } from "./Misc";
import MyPassword from "./MyPassword";
import WarAdmin, { Ledger, WarRules } from "./War";

/** Seven places, named after what an organiser wants to do. Related pages sit together as tabs. */
const SECTIONS: { to: string; label: string; icon: JSX.Element; tabs?: [string, string][] }[] = [
  { to: "", label: "Home", icon: <path d="M4 11.500 12 5l8 6.500V20h-5.500v-5h-5v5H4z" /> },
  { to: "library", label: "Challenges", icon: <path d="M12 6.500C9.500 5 6.500 4.700 3.500 5v13c3-.3 6 0 8.500 1.500 2.500-1.500 5.500-1.800 8.500-1.500V5c-3-.3-6 0-8.500 1.500zM12 6.500v13" />, tabs: [["library", "All challenges"], ["post", "Add new"], ["archive", "Archive"]] },
  { to: "teams", label: "Teams", icon: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3 3-5 6-5s6 2 6 5M16 11a3 3 0 1 0 0-6M21 20c0-2-1.500-4-4-4.600" /></>, tabs: [["teams", "Teams and logins"], ["submissions", "Submitted flags"]] },
  { to: "war", label: "War", icon: <path d="M4 20V9h3V6h3v3h4V6h3v3h3v11zM10 20v-5h4v5" />, tabs: [["war", "Castles"], ["ledger", "Galleon ledger"], ["rules", "Rules and prices"]] },
  { to: "notifications", label: "News", icon: <path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7.500 9h6M7.500 12.500h6M7.500 16h3" /> },
  { to: "finals", label: "Results", icon: <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M10 17h4" /> },
  { to: "settings", label: "Settings", icon: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>, tabs: [["settings", "Event"], ["soundboard", "Sounds"], ["password", "My password"]] },
];

export default function Admin() {
  const db = useDB(), be = useBackend(), user = useUser(), nav = useNavigate(), toast = useToast();
  const page = useLocation().pathname.replace(/^\/admin\/?/, "").split("/")[0];
  const section = SECTIONS.find((s) => s.to === page || s.tabs?.some(([to]) => to === page)) ?? SECTIONS[0];
  const latestAlert = db.adminAlerts?.[0];
  const lastAlertId = useRef(latestAlert?.id);
  useEffect(() => {
    if (latestAlert && latestAlert.id !== lastAlertId.current) toast(latestAlert.message, "bad");
    lastAlertId.current = latestAlert?.id;
  }, [latestAlert, toast]);
  const leave = () => { be.logout(); nav("/"); };
  return (
    <div className="admin min-h-screen lg:grid lg:grid-cols-[13.5rem_1fr]">
      <aside className="border-[#2b2f3a] lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-r">
        <div className="hidden px-5 pb-7 pt-6 lg:block"><Link to="/"><Logo light size={26} /></Link></div>
        <nav className="flex gap-1 overflow-x-auto border-b border-[#2b2f3a] px-3 py-2 lg:flex-col lg:border-0 lg:py-0" aria-label="Admin">
          {SECTIONS.map((s) => { const on = s === section; return (
            <Link key={s.to} to={`/admin/${s.to}`} aria-current={on ? "page" : undefined}
              className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-[17px] ${on ? "bg-[#E9DDBF] font-bold text-[#22190c]" : "text-[#D5D0C4] hover:bg-white/5 hover:text-white"}`}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{s.icon}</svg>
              {s.label}
            </Link>); })}
        </nav>
        <div className="mt-auto hidden space-y-1 px-6 pb-6 text-[15px] text-[#B9B4A8] lg:block">
          <p>{user?.displayName}</p>
          <button className="underline underline-offset-4 hover:text-white" onClick={leave}>Log out</button>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="flex items-center justify-between gap-3 px-5 pt-5 sm:px-10">
          <p className="min-w-0 text-[15px] text-[#B9B4A8]">
            {import.meta.env.VITE_BACKEND !== "remote" ? <span title="Changes stay in this browser. Players on other devices won't see them. Use the Vercel version for the real event."><b className="text-[#E8C67C]">Demo site.</b> Changes stay in this browser only.</span> : db.settings.eventName}
          </p>
          <div className="flex shrink-0 items-center gap-3"><TimerPill /><button className="text-[15px] text-[#D5D0C4] underline underline-offset-4 lg:hidden" onClick={leave}>Log out</button></div>
        </header>
        <main className="max-w-[1180px] px-5 pb-16 pt-6 sm:px-10">
          {section.tabs && (
            <nav className="mb-6 flex gap-6 overflow-x-auto border-b border-[#2b2f3a]" aria-label={section.label}>
              {section.tabs.map(([to, label]) => <NavLink key={to} to={`/admin/${to}`} className={({ isActive }) => `-mb-px shrink-0 border-b-2 pb-2.5 text-[17px] ${isActive ? "border-[#E8C67C] font-bold text-white" : "border-transparent text-[#B9B4A8] hover:text-white"}`}>{label}</NavLink>)}
            </nav>
          )}
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="post" element={<Post />} />
            <Route path="library" element={<Library />} />
            <Route path="archive" element={<Archive />} />
            <Route path="finals" element={<Finals />} />
            <Route path="war" element={<WarAdmin />} />
            <Route path="rules" element={<WarRules />} />
            <Route path="ledger" element={<Ledger />} />
            <Route path="teams" element={<Teams />} />
            <Route path="notifications" element={<NotificationsAdmin />} />
            <Route path="soundboard" element={<Soundboard />} />
            <Route path="submissions" element={<Submissions />} />
            <Route path="settings" element={<Settings />} />
            <Route path="password" element={<MyPassword />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export function PageHead({ title, children, actions }: { title: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[30px]">{title}</h1>
        {children && <p className="mt-1 max-w-2xl text-[16px] text-[#C9C4B8]">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
