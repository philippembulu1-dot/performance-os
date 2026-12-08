import { useEffect, useMemo, useRef, useState } from "react";
import { db, useSettings } from "../../data/db";
import { cancelTimer, pauseTimer, resumeTimer, startTimer, stopTimer, useProjects, useSessions, useTasks, useTimer } from "../../data/actions";
import type { Session, TimerMode } from "../../data/types";
import { currentPauseMs, elapsed, isPaused, pomodoro } from "../../domain/timer";
import { addDays, fmtClock, fmtDur, logicalDay, msByDay, workedMs } from "../../domain/time";
import { Card, Seg, bip, fromInput, toInput, useNow } from "../../ui/kit";
import SessionForm from "./SessionForm";

export default function Tracker() {
  const s = useSettings();
  const timer = useTimer();
  const projects = useProjects();
  const tasks = useTasks();
  const sessions = useSessions();
  const now = useNow(timer ? 500 : 30000);
  const [mode, setMode] = useState<TimerMode>("libre");
  const [projectId, setProject] = useState("");
  const [taskId, setTask] = useState("");
  const [edit, setEdit] = useState<{ s?: Session } | null>(null);
  const [stopAt, setStopAt] = useState<string | null>(null);
  const pname = (id: string | null) => projects.find((p) => p.id === id)?.name ?? "Sans projet";

  // Alarme de fin de bloc pomodoro (une seule fois par bloc, même après rechargement)
  const notified = useRef<string>("");
  const pomo = timer && timer.mode === "pomodoro" ? pomodoro(timer, now) : null;
  useEffect(() => {
    if (!timer || !pomo || pomo.done === 0 || isPaused(timer)) return;
    const key = `pomo-${timer.startedAt}`;
    if (Number(localStorage.getItem(key) || 0) >= pomo.done) return;
    localStorage.setItem(key, String(pomo.done));
    if (notified.current === `${key}-${pomo.done}`) return;
    notified.current = `${key}-${pomo.done}`;
    bip();
    if ("Notification" in window && Notification.permission === "granted") new Notification(`Bloc ${pomo.done} terminé`, { body: `Pause de ${timer.breakMin} min.` });
  }, [pomo?.done]);

  const forgotten = timer && now - timer.startedAt > s.forgottenAfterH * 3600e3;

  async function start() {
    if (mode === "pomodoro" && "Notification" in window && Notification.permission === "default") Notification.requestPermission();
    await startTimer({ projectId: projectId || null, taskId: taskId || null, mode, workMin: s.pomodoroWork, breakMin: s.pomodoroBreak });
  }
  const [endSession, setEndSession] = useState<Session | null>(null);
  async function stop(at?: number) {
    const id = await stopTimer(at);
    setStopAt(null);
    if (id) setEndSession((await db.sessions.get(id)) ?? null);
  }

  // Historique : 14 derniers jours logiques
  const today = logicalDay(now, s.dayCutoffHour);
  const days = useMemo(() => {
    const out: { day: string; total: number; list: Session[] }[] = [];
    for (let i = 0; i < 14; i++) {
      const d = addDays(today, -i);
      const list = sessions.filter((x) => logicalDay(x.startedAt, s.dayCutoffHour) === d);
      const total = sessions.reduce((a, x) => a + (msByDay(x.startedAt, x.endedAt, x.pauses, s.dayCutoffHour)[d] || 0), 0);
      if (list.length || total) out.push({ day: d, total, list });
    }
    return out;
  }, [sessions, today, s.dayCutoffHour]);

  const openTasks = tasks.filter((t) => t.status === "todo" && (!projectId || t.projectId === projectId));

  return (
    <>
      <div className="head"><h1>Chrono</h1><button onClick={() => setEdit({})}>+ Séance manuelle</button></div>
      {forgotten && timer && (
        <div className="banner">
          <b>Chrono lancé depuis {fmtDur(now - timer.startedAt)}.</b> Oublié ? <div className="row" style={{ marginTop: 8 }}>
            <button onClick={() => setStopAt(toInput(Math.min(now, timer.startedAt + 3600e3)))}>Arrêter à une heure précise</button>
            <button className="ghost" onClick={() => stop()}>Arrêter maintenant</button>
          </div>
        </div>
      )}
      {stopAt && timer && (
        <div className="banner row">
          <span>Heure réelle de fin :</span>
          <input type="datetime-local" style={{ width: "auto" }} value={stopAt} onChange={(e) => setStopAt(e.target.value)} />
          <button className="pri" onClick={() => stop(Math.min(Date.now(), fromInput(stopAt)))}>Valider</button>
          <button className="ghost" onClick={() => setStopAt(null)}>Annuler</button>
        </div>
      )}
      <div className="grid">
        <Card className="c12">
          {timer ? (
            <div className="row" style={{ alignItems: "flex-end", gap: 24 }}>
              <div>
                <div className="small muted">{pname(timer.projectId)}{timer.taskId ? " · " + (tasks.find((t) => t.id === timer.taskId)?.title ?? "") : ""}</div>
                <div className={"clock" + (isPaused(timer) ? " paused" : "")}>{pomo && !isPaused(timer) ? fmtClock(pomo.remaining) : fmtClock(elapsed(timer, now))}</div>
                <div className="small muted mono" style={{ marginTop: 6 }}>
                  {pomo ? `bloc ${pomo.block} · ${pomo.done} terminé${pomo.done > 1 ? "s" : ""} · total ${fmtClock(elapsed(timer, now))}` : `début ${new Date(timer.startedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`}
                  {isPaused(timer) && ` · en pause depuis ${fmtClock(currentPauseMs(timer, now))}${pomo ? ` / ${timer.breakMin} min` : ""}`}
                </div>
                {pomo && !isPaused(timer) && <div className="bar" style={{ marginTop: 8, width: 260 }}><i style={{ width: `${pomo.progress * 100}%` }} /></div>}
                {pomo && pomo.done > 0 && !isPaused(timer) && pomo.progress < 0.1 && <div className="small acc" style={{ marginTop: 6 }}>Bloc terminé : prenez votre pause de {timer.breakMin} min.</div>}
              </div>
              <span className="sp" />
              <div className="row">
                {isPaused(timer) ? <button className="pri" onClick={resumeTimer}>Reprendre</button> : <button onClick={pauseTimer}>Pause</button>}
                <button className="pri" onClick={() => stop()}>Terminer</button>
                <button className="ghost" onClick={() => confirm("Annuler ce chrono sans l'enregistrer ?") && cancelTimer()}>Annuler</button>
              </div>
            </div>
          ) : (
            <div className="form">
              <label className="f">Projet
                <select value={projectId} onChange={(e) => { setProject(e.target.value); setTask(""); }}>
                  <option value="">Sans projet</option>
                  {projects.filter((p) => p.status !== "termine").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <label className="f">Tâche (facultatif)
                <select value={taskId} onChange={(e) => setTask(e.target.value)}>
                  <option value="">—</option>
                  {openTasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </label>
              <div className="f"><span className="small muted">Mode</span>
                <Seg value={mode} options={[["libre", "Libre"], ["pomodoro", `Pomodoro ${s.pomodoroWork}/${s.pomodoroBreak}`]]} onChange={setMode} />
              </div>
              <div className="f" style={{ justifyContent: "flex-end" }}><button className="pri" onClick={start}>Démarrer</button></div>
            </div>
          )}
        </Card>
        <Card title="Historique" className="c12" right={<span className="small muted">14 derniers jours</span>}>
          {days.length === 0 && <div className="empty">Aucune séance enregistrée.</div>}
          {days.map((d) => (
            <div key={d.day} style={{ marginBottom: 10 }}>
              <div className="row small" style={{ padding: "6px 0", borderBottom: "1px solid var(--line)" }}>
                <b style={{ color: "var(--t1)" }}>{d.day === today ? "Aujourd'hui" : new Date(d.day + "T12:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "short" })}</b>
                <span className="sp" /><span className="mono acc">{fmtDur(d.total)}</span>
              </div>
              <div className="list">
                {d.list.map((x) => (
                  <div className="li" key={x.id} onClick={() => setEdit({ s: x })} style={{ cursor: "pointer" }}>
                    <span className="mono small muted">{new Date(x.startedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}–{new Date(x.endedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>
                    <span className="dot" style={{ background: projects.find((p) => p.id === x.projectId)?.color ?? "#555" }} />
                    <span className="grow">{pname(x.projectId)}{x.note ? <span className="muted"> · {x.note}</span> : null}</span>
                    {x.focus != null && <span className="tag">C{x.focus}</span>}
                    {x.energy != null && <span className="tag">É{x.energy}</span>}
                    {x.source === "manuel" && <span className="tag">manuel</span>}
                    <span className="mono">{fmtDur(workedMs(x.startedAt, x.endedAt, x.pauses))}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </Card>
      </div>
      {edit && <SessionForm session={edit.s} projects={projects} onClose={() => setEdit(null)} />}
      {endSession && <SessionForm session={endSession} projects={projects} endMode onClose={() => setEndSession(null)} />}
    </>
  );
}
