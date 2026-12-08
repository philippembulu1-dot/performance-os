// Lectures et écritures partagées entre les pages.
import { useLiveQuery } from "dexie-react-hooks";
import { alive, db, fresh } from "./db";
import type { ActiveTimer, Project, Session, Task, TimerMode } from "./types";
import { closePauses, pause, resume } from "../domain/timer";
import { msByDay } from "../domain/time";

export const useProjects = () => useLiveQuery(async () => (await db.projects.toArray()).filter(alive).sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name)), []) ?? [];
export const useTasks = () => useLiveQuery(async () => (await db.tasks.toArray()).filter(alive), []) ?? [];
export const useSessions = () => useLiveQuery(async () => (await db.sessions.toArray()).filter(alive).sort((a, b) => b.startedAt - a.startedAt), []) ?? [];
export const useTimer = () => useLiveQuery(() => db.timer.get("active"), []);

export async function startTimer(o: { projectId: string | null; taskId: string | null; mode: TimerMode; workMin: number; breakMin: number }) {
  // Une seule fiche « active » : un deuxième onglet voit le même chrono au lieu d'en créer un autre.
  await db.transaction("rw", db.timer, async () => {
    if (await db.timer.get("active")) return;
    await db.timer.put({ id: "active", ...o, startedAt: Date.now(), pauses: [] });
  });
}

export async function updateTimer(f: (t: ActiveTimer) => ActiveTimer) {
  await db.transaction("rw", db.timer, async () => {
    const t = await db.timer.get("active");
    if (t) await db.timer.put(f(t));
  });
}
export const pauseTimer = () => updateTimer((t) => pause(t, Date.now()));
export const resumeTimer = () => updateTimer((t) => resume(t, Date.now()));

/** Arrête le chrono et enregistre la séance tout de suite (rien n'est perdu si l'onglet se ferme). Retourne l'id de la séance. */
export async function stopTimer(at = Date.now()): Promise<string | null> {
  let id: string | null = null;
  await db.transaction("rw", db.timer, db.sessions, async () => {
    const t = await db.timer.get("active");
    if (!t) return;
    const end = Math.max(at, t.startedAt);
    const pauses = closePauses(t, end).filter((p) => p.start < end).map((p) => ({ start: p.start, end: Math.min(p.end!, end) }));
    const s: Session = fresh({ projectId: t.projectId, taskId: t.taskId, startedAt: t.startedAt, endedAt: end, pauses, mode: t.mode, focus: null, energy: null, interruptions: 0, note: "", review: {}, source: "chrono" as const });
    await db.sessions.add(s);
    await db.timer.delete("active");
    id = s.id;
  });
  return id;
}

export const cancelTimer = () => db.timer.delete("active");

export function newProject(p: Partial<Project>): Project {
  return fresh({ name: "", description: "", goal: "", status: "actif" as const, priority: 2 as const, deadline: null, color: "#f2b01e", area: "", weeklyHoursTarget: null, nextAction: "", ...p });
}

export function newTask(p: Partial<Task>): Task {
  return fresh({ projectId: null, title: "", status: "todo" as const, plannedFor: null, due: null, estimateMin: null, top: false, doneAt: null, order: Date.now(), ...p });
}

/** Temps travaillé par jour logique (toutes séances, ou celles d'un projet) */
export function timeByDay(sessions: Session[], cutoff: number, projectId?: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sessions) {
    if (projectId !== undefined && s.projectId !== projectId) continue;
    for (const [d, ms] of Object.entries(msByDay(s.startedAt, s.endedAt, s.pauses, cutoff))) out[d] = (out[d] || 0) + ms;
  }
  return out;
}
