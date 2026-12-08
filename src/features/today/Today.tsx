import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { db, touch, useSettings } from "../../data/db";
import { newTask, pauseTimer, resumeTimer, timeByDay, useProjects, useSessions, useTasks, useTimer } from "../../data/actions";
import { elapsed, isPaused } from "../../domain/timer";
import { addDays, fmtClock, fmtDur, logicalDay, weekStart } from "../../domain/time";
import { Card, Kpi, useNow } from "../../ui/kit";
import { TaskRow } from "../projects/ProjectDetail";

const WD = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"];

export default function Today() {
  const s = useSettings();
  const now = useNow(1000);
  const timer = useTimer();
  const projects = useProjects();
  const tasks = useTasks();
  const sessions = useSessions();
  const [title, setTitle] = useState("");
  const today = logicalDay(now, s.dayCutoffHour);
  const ws = weekStart(today, s.weekStartsOn);
  const by = useMemo(() => timeByDay(sessions, s.dayCutoffHour), [sessions, s.dayCutoffHour]);
  const live = timer ? elapsed(timer, now) : 0;
  const todayMs = (by[today] || 0) + (timer && logicalDay(timer.startedAt, s.dayCutoffHour) === today ? live : 0);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const weekMs = weekDays.map((d) => (by[d] || 0) + (d === today && timer ? live : 0));
  const max = Math.max(...weekMs, 1);
  const pname = (id: string | null) => projects.find((p) => p.id === id)?.name ?? "";

  const top = tasks.filter((t) => t.plannedFor === today && t.top).sort((a, b) => a.order - b.order);
  const planned = tasks.filter((t) => t.plannedFor === today && !t.top && t.status === "todo");
  const late = tasks.filter((t) => t.status === "todo" && t.plannedFor && t.plannedFor < today);
  const soon = [
    ...projects.filter((p) => p.deadline && p.status !== "termine" && p.deadline <= addDays(today, 14)).map((p) => ({ id: p.id, label: p.name, d: p.deadline! })),
    ...tasks.filter((t) => t.due && t.status === "todo" && t.due <= addDays(today, 14)).map((t) => ({ id: t.id, label: t.title, d: t.due! }))
  ].sort((a, b) => a.d.localeCompare(b.d));
  const active = projects.filter((p) => p.status === "actif");
  const hasData = projects.length + tasks.length + sessions.length > 0;
  const needBackup = hasData && (!s.lastExportAt || now - s.lastExportAt > 7 * 864e5);

  async function addTop() {
    if (!title.trim()) return;
    await db.tasks.add(newTask({ title: title.trim(), plannedFor: today, top: top.length < 3 }));
    setTitle("");
  }

  return (
    <>
      <div className="head">
        <div><div className="small muted mono">{today}</div><h1>{new Date(today + "T12:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</h1></div>
        {timer ? (
          <Link to="/chrono" className="tile row" style={{ color: "inherit" }}>
            <span className="small muted">{pname(timer.projectId) || "Sans projet"}</span>
            <span className="mono" style={{ fontSize: 20, color: isPaused(timer) ? "var(--t3)" : "var(--t1)" }}>{fmtClock(live)}</span>
            <button onClick={(e) => { e.preventDefault(); isPaused(timer) ? resumeTimer() : pauseTimer(); }}>{isPaused(timer) ? "Reprendre" : "Pause"}</button>
          </Link>
        ) : <Link to="/chrono"><button className="pri">Démarrer le chrono</button></Link>}
      </div>
      {needBackup && <div className="banner small">{s.lastExportAt ? "Dernière sauvegarde il y a plus de 7 jours." : "Aucune sauvegarde encore."} <Link to="/reglages">Exporter maintenant</Link></div>}
      <div className="grid">
        <div className="c4 k"><Kpi v={fmtDur(todayMs)} l={s.dailyHoursTarget ? `aujourd'hui / ${s.dailyHoursTarget} h visées` : "travaillé aujourd'hui"} /></div>
        <div className="c4 k"><Kpi v={fmtDur(weekMs.reduce((a, b) => a + b, 0))} l="cette semaine" /></div>
        <div className="c4 k"><Kpi v={`${top.filter((t) => t.status === "done").length}/${top.length || 0}`} l="priorités du jour faites" /></div>

        <Card title="3 priorités du jour" className="c6" right={<span className="small muted">{top.length}/3</span>}>
          <div className="row" style={{ marginBottom: 6 }}>
            <input placeholder={top.length < 3 ? "Ajouter une priorité" : "Ajouter une tâche pour aujourd'hui"} value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTop()} style={{ flex: 1 }} />
          </div>
          {top.length === 0 && <div className="empty">Choisissez jusqu'à 3 tâches essentielles.</div>}
          <div className="list">{top.map((t) => <TaskRow key={t.id} t={t} today={today} showProject={pname(t.projectId)} />)}</div>
          {planned.length > 0 && <>
            <div className="small muted" style={{ marginTop: 12 }}>Aussi prévu aujourd'hui</div>
            <div className="list">{planned.map((t) => (
              <div key={t.id} className="row"><div style={{ flex: 1 }}><TaskRow t={t} today={today} showProject={pname(t.projectId)} /></div>
                {top.length < 3 && <button className="ghost small" onClick={() => touch("tasks", t.id, { top: true })}>★ priorité</button>}</div>
            ))}</div>
          </>}
          {late.length > 0 && <div className="small" style={{ marginTop: 10 }}><span className="down">{late.length} tâche{late.length > 1 ? "s" : ""} prévue{late.length > 1 ? "s" : ""} avant aujourd'hui non faite{late.length > 1 ? "s" : ""}.</span> <button className="ghost small" onClick={() => late.forEach((t) => touch("tasks", t.id, { plannedFor: today, top: false }))}>Reporter à aujourd'hui</button></div>}
        </Card>

        <Card title="Semaine" className="c6" right={<span className="small muted mono">{ws} → {addDays(ws, 6)}</span>}>
          <div className="week">
            {weekDays.map((d, i) => (
              <div key={d} className={"b" + (d === today ? " today" : "")} title={fmtDur(weekMs[i])}>
                <span>{weekMs[i] ? fmtDur(weekMs[i]).replace(" min", "m") : ""}</span>
                <i style={{ height: `${(weekMs[i] / max) * 80}%` }} />
                <span>{WD[new Date(d + "T12:00").getDay()]}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Projets actifs" className="c6" right={<Link to="/projets" className="small">tous</Link>}>
          {active.length === 0 && <div className="empty">Aucun projet actif. <Link to="/projets">Créer un projet</Link></div>}
          <div className="list">{active.map((p) => (
            <Link key={p.id} to={`/projets/${p.id}`} className="li" style={{ color: "inherit" }}>
              <span className="dot" style={{ background: p.color }} />
              <span className="grow"><b style={{ color: "var(--t1)", fontWeight: 500 }}>{p.name}</b>{p.nextAction ? <span className="muted"> → {p.nextAction}</span> : <span className="muted small"> · pas de prochaine action</span>}</span>
            </Link>
          ))}</div>
        </Card>

        <Card title="Échéances (14 jours)" className="c6">
          {soon.length === 0 && <div className="empty">Aucune échéance proche.</div>}
          <div className="list">{soon.map((x) => (
            <div key={x.id} className="li"><span className={"mono small " + (x.d < today ? "down" : x.d === today ? "acc" : "muted")}>{x.d}</span><span className="grow">{x.label}</span></div>
          ))}</div>
        </Card>
      </div>
    </>
  );
}
