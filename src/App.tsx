import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import Today from "./features/today/Today";
import Tracker from "./features/tracker/Tracker";
import Projects from "./features/projects/Projects";
import ProjectDetail from "./features/projects/ProjectDetail";
import Habits from "./features/habits/Habits";
import Settings from "./features/settings/Settings";
import { useNow } from "./ui/kit";
import { useTimer } from "./data/actions";
import { elapsed, isPaused } from "./domain/timer";
import { fmtClock } from "./domain/time";

const I = (d: string) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const NAV: [string, string, JSX.Element][] = [
  ["/", "Aujourd'hui", I("M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z")],
  ["/chrono", "Chrono", I("M12 8v5l3 2M9 2h6M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16z")],
  ["/projets", "Projets", I("M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z")],
  ["/habitudes", "Habitudes", I("M4 12l5 5L20 6")],
  ["/reglages", "Réglages", I("M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4")]
];

function RunningPill() {
  const t = useTimer();
  const now = useNow();
  if (!t) return null;
  return <NavLink to="/chrono" className="tag" style={{ color: isPaused(t) ? "var(--t3)" : "var(--acc)" }}>{isPaused(t) ? "⏸" : "●"} {fmtClock(elapsed(t, now))}</NavLink>;
}

export default function App() {
  const links = NAV.map(([to, label, icon]) => (
    <NavLink key={to} to={to} end={to === "/"}>{icon}<span>{label}</span></NavLink>
  ));
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">PERFORMANCE <b>OS</b></div>
        <nav className="nav">{links}</nav>
        <div className="foot"><RunningPill /></div>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/chrono" element={<Tracker />} />
          <Route path="/projets" element={<Projects />} />
          <Route path="/projets/:id" element={<ProjectDetail />} />
          <Route path="/habitudes" element={<Habits />} />
          <Route path="/reglages" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
      <nav className="bottom">{links}</nav>
    </div>
  );
}
