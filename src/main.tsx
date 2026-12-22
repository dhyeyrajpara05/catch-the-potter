import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import "./index.css";
import { BackendProvider, useDB, useUser } from "./data/store";
import { ToastProvider } from "./components/ui";
import Landing from "./pages/Landing";
import { HouseReveal, WarAlerts } from "./war/WarAlerts";
import { teamWar } from "./data/war";
import { OwlPost } from "./owl/OwlPost";

// Each page is its own small download. Once the first page is up, the rest are fetched while the browser is idle,
// so moving between them is instant.
const loads: (() => Promise<unknown>)[] = [];
function page<T extends React.ComponentType>(load: () => Promise<{ default: T }>) { loads.push(load); return React.lazy(load); }
const Login = page(() => import("./pages/Login")), WarRoom = page(() => import("./war/WarRoom")), Play = page(() => import("./pages/Play"));
const LiveBoard = page(() => import("./pages/LiveBoard")), Notifications = page(() => import("./pages/Notifications")), Scoreboard = page(() => import("./pages/Scoreboard"));
const Faq = page(() => import("./pages/Faq")), Results = page(() => import("./pages/Results")), ChangePassword = page(() => import("./pages/ChangePassword")), Admin = page(() => import("./pages/admin/Admin"));
const idle = (fn: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 1200));
function fetchAhead(i = 0) { if (i < loads.length) idle(() => { loads[i]().catch(() => {}).then(() => fetchAhead(i + 1)); }); else void import("./owl/owl").catch(() => {}); }

function Guard({ role, children }: { role: "player" | "admin"; children: React.ReactNode }) {
  const user = useUser();
  const loc = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (user.mustChangePassword) return <Navigate to="/password" replace />;
  if (user.role !== role) return <Navigate to={user.role === "admin" ? "/admin" : "/war"} replace />;
  return <>{children}</>;
}

/** Dresses the whole page in the player's house colours. */
function HouseSkin() {
  const db = useDB(), user = useUser();
  const house = user?.role === "player" && user.teamId ? teamWar(db, user.teamId).house : "";
  React.useLayoutEffect(() => { if (house) document.documentElement.dataset.house = house; else delete document.documentElement.dataset.house; }, [house]);
  return null;
}
/** New page, start at the top. */
function ScrollTop() { const { pathname } = useLocation(); React.useEffect(() => { window.scrollTo(0, 0); }, [pathname]); return null; }

function App() {
  return (<>
    <HouseSkin /><ScrollTop /><WarAlerts /><OwlPost /><HouseReveal />
    <React.Suspense fallback={<div className="min-h-screen" />}><Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/password" element={<ChangePassword />} />
      <Route path="/scoreboard" element={<Scoreboard />} />
      <Route path="/live" element={<LiveBoard />} />
      <Route path="/notifications" element={<Notifications />} />
      <Route path="/faq" element={<Faq />} />
      <Route path="/results" element={<Results />} />
      <Route path="/war" element={<Guard role="player"><WarRoom /></Guard>} />
      <Route path="/play" element={<Guard role="player"><Play /></Guard>} />
      <Route path="/admin/*" element={<Guard role="admin"><Admin /></Guard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes></React.Suspense>
  </>);
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {/* HashRouter: GitHub Pages has no server-side routing, so URLs look like /catch-the-potter/#/scoreboard */}
    <HashRouter>
      <BackendProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </BackendProvider>
    </HashRouter>
  </React.StrictMode>,
);
setTimeout(fetchAhead, 1500);
