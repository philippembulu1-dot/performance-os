import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { db, softDelete, touch, useSettings } from "../../data/db";
import { newTask, timeByDay, useProjects, useSessions, useTasks } from "../../data/actions";
import type { Task } from "../../data/types";
import { addDays, fmtDur, logicalDay, weekStart } from "../../domain/time";
import { Card, Kpi } from "../../ui/kit";
import ProjectForm, { STATUS } from "./ProjectForm";

export function TaskRow({ t, today, showProject }: { t: Task; today: string; showProject?: string }) {
  const planned = t.plannedFor === today;
  return (
    <div className="li">
      <input type="checkbox" checked={t.status === "done"} onChange={() => touch("tasks", t.id, t.status === "done" ? { status: "todo", doneAt: null } : { status: "done", doneAt: Date.now() })} />
      <span className="grow" style={{ textDecoration: t.status === "done" ? "line-through" : "none", color: t.status === "done" ? "var(--t3)" : undefined }}>{t.title}{showProject && <span className="muted small"> · {showProject}</span>}</span>
      {t.due && <span className="tag">{t.due}</span>}
      {t.status === "todo" && <button className="ghost small" title="Prévoir pour aujourd'hui" onClick={() => touch("tasks", t.id, planned ? { plannedFor: null, top: false } : { plannedFor: today })} style={{ color: planned ? "var(--acc)" : undefined }}>{planned ? "aujourd'hui" : "+ aujourd'hui"}</button>}
      <button className="ghost small" aria-label="Supprimer" onClick={() => softDelete("tasks", t.id)}>✕</button>
    </div>
  );
}

export default function ProjectDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const s = useSettings();
  const p = useProjects().find((x) => x.id === id);
  const tasks = useTasks().filter((t) => t.projectId === id).sort((a, b) => a.order - b.order);
  const sessions = useSessions();
  const [title, setTitle] = useState("");
  const [edit, setEdit] = useState(false);
  const today = logicalDay(Date.now(), s.dayCutoffHour);
  const ws = weekStart(today, s.weekStartsOn);
  const st = useMemo(() => {
    const by = timeByDay(sessions, s.dayCutoffHour, id);
    let total = 0, week = 0;
    for (const [d, ms] of Object.entries(by)) { total += ms; if (d >= ws && d < addDays(ws, 7)) week += ms; }
    return { total, week, n: sessions.filter((x) => x.projectId === id).length };
  }, [sessions, id, ws, s.dayCutoffHour]);

  if (!p) return <Card><div className="empty">Projet introuvable. <Link to="/projets">Retour</Link></div></Card>;
  const done = tasks.filter((t) => t.status === "done").length;
  async function add() {
    if (!title.trim()) return;
    await db.tasks.add(newTask({ projectId: p!.id, title: title.trim() }));
    setTitle("");
  }

  return (
    <>
      <div className="head">
        <div><Link to="/projets" className="small">← Projets</Link><h1 style={{ marginTop: 4 }}><span className="dot" style={{ display: "inline-block", background: p.color, marginRight: 8 }} />{p.name}</h1></div>
        <div className="row">
          <span className="tag">{STATUS.find(([v]) => v === p.status)?.[1]}</span>
          <button onClick={() => setEdit(true)}>Modifier</button>
          <button className="ghost danger" onClick={async () => { if (confirm("Supprimer ce projet ? Ses séances restent dans l'historique.")) { await softDelete("projects", p.id); nav("/projets"); } }}>Supprimer</button>
        </div>
      </div>
      <div className="grid">
        <div className="c3 k"><Kpi v={fmtDur(st.week)} l={p.weeklyHoursTarget ? `cette semaine / ${p.weeklyHoursTarget} h visées` : "cette semaine"} /></div>
        <div className="c3 k"><Kpi v={fmtDur(st.total)} l={`au total · ${st.n} séance${st.n > 1 ? "s" : ""}`} /></div>
        <div className="c3 k"><Kpi v={tasks.length ? `${done}/${tasks.length}` : "—"} l="tâches faites" /></div>
        <div className="c3 k"><Kpi v={p.deadline ?? "—"} l="échéance" /></div>
        <Card title="Tâches" className="c8">
          <div className="row" style={{ marginBottom: 8 }}>
            <input placeholder="Nouvelle tâche, Entrée pour ajouter" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} style={{ flex: 1 }} />
            <button onClick={add}>Ajouter</button>
          </div>
          {tasks.length === 0 && <div className="empty">Aucune tâche.</div>}
          <div className="list">{tasks.filter((t) => t.status === "todo").concat(tasks.filter((t) => t.status === "done")).map((t) => <TaskRow key={t.id} t={t} today={today} />)}</div>
        </Card>
        <Card title="Repères" className="c4">
          <div className="small muted">Prochaine action</div><div style={{ marginBottom: 10 }}>{p.nextAction || "—"}</div>
          <div className="small muted">Objectif</div><div style={{ marginBottom: 10 }}>{p.goal || "—"}</div>
          <div className="small muted">Description</div><div style={{ whiteSpace: "pre-wrap" }}>{p.description || "—"}</div>
        </Card>
      </div>
      {edit && <ProjectForm project={p} onClose={() => setEdit(false)} />}
    </>
  );
}
