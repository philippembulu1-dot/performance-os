import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSettings } from "../../data/db";
import { timeByDay, useProjects, useSessions, useTasks } from "../../data/actions";
import type { Project } from "../../data/types";
import { addDays, fmtDur, logicalDay, weekStart } from "../../domain/time";
import { Card, Seg } from "../../ui/kit";
import ProjectForm, { STATUS } from "./ProjectForm";

export default function Projects() {
  const s = useSettings();
  const projects = useProjects();
  const tasks = useTasks();
  const sessions = useSessions();
  const [filter, setFilter] = useState<Project["status"] | "tous">("actif");
  const [form, setForm] = useState(false);
  const ws = weekStart(logicalDay(Date.now(), s.dayCutoffHour), s.weekStartsOn);
  const stats = useMemo(() => {
    const out: Record<string, { total: number; week: number }> = {};
    for (const p of projects) {
      const by = timeByDay(sessions, s.dayCutoffHour, p.id);
      let total = 0, week = 0;
      for (const [d, ms] of Object.entries(by)) { total += ms; if (d >= ws && d < addDays(ws, 7)) week += ms; }
      out[p.id] = { total, week };
    }
    return out;
  }, [projects, sessions, ws, s.dayCutoffHour]);
  const list = projects.filter((p) => filter === "tous" || p.status === filter);

  return (
    <>
      <div className="head">
        <h1>Projets</h1>
        <div className="row"><Seg value={filter} options={[...STATUS, ["tous", "Tous"]]} onChange={setFilter} /><button className="pri" onClick={() => setForm(true)}>+ Projet</button></div>
      </div>
      <div className="grid">
        {list.length === 0 && <Card className="c12"><div className="empty">Aucun projet dans cette catégorie.</div></Card>}
        {list.map((p) => {
          const pt = tasks.filter((t) => t.projectId === p.id);
          const done = pt.filter((t) => t.status === "done").length;
          const st = stats[p.id] ?? { total: 0, week: 0 };
          return (
            <Link key={p.id} to={`/projets/${p.id}`} className="card c4" style={{ color: "inherit", borderTop: `2px solid ${p.color}` }}>
              <div className="row"><h2 style={{ flex: 1 }}>{p.name}</h2><span className="tag">{["", "haute", "moyenne", "basse"][p.priority]}</span></div>
              <div className="small muted" style={{ margin: "4px 0 10px" }}>{p.area || "—"}{p.deadline ? ` · échéance ${p.deadline}` : ""}</div>
              {p.nextAction && <div className="small" style={{ marginBottom: 10 }}><span className="acc">→</span> {p.nextAction}</div>}
              <div className="row small mono">
                <span>{fmtDur(st.week)}{p.weeklyHoursTarget ? ` / ${p.weeklyHoursTarget} h` : ""} <span className="muted">sem.</span></span>
                <span className="sp" />
                <span className="muted">{pt.length ? `${done}/${pt.length} tâches` : "0 tâche"}</span>
              </div>
              {p.weeklyHoursTarget ? <div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${Math.min(100, (st.week / (p.weeklyHoursTarget * 3600e3)) * 100)}%`, background: p.color }} /></div> : null}
            </Link>
          );
        })}
      </div>
      {form && <ProjectForm onClose={() => setForm(false)} />}
    </>
  );
}
