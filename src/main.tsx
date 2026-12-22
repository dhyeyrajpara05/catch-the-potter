import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import "./index.css";
import { BackendProvider, useDB, useUser } from "./data/store";
import { ToastProvider } from "./components/ui";
import Landing from "./pages/Landing";
import LiveBoard from "./pages/LiveBoard";
import Login from "./pages/Login";
import Scoreboard from "./pages/Scoreboard";
import Play from "./pages/Play";
import ChangePassword from "./pages/ChangePassword";
import Admin from "./pages/admin/Admin";
import Notifications from "./pages/Notifications";
import Faq from "./pages/Faq";
import Results from "./pages/Results";
import WarRoom from "./war/WarRoom";
import { HouseReveal, WarAlerts } from "./war/WarAlerts";
import { teamWar } from "./data/war";
import { OwlPost } from "./owl/OwlPost";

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
    <Routes>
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
    </Routes>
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
