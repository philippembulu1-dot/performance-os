// État du chronomètre calculé uniquement à partir des horodatages enregistrés.
import type { ActiveTimer } from "../data/types";
import { workedMs } from "./time";

export const isPaused = (t: ActiveTimer) => t.pauses.length > 0 && t.pauses[t.pauses.length - 1].end === null;

export const elapsed = (t: ActiveTimer, now: number) => workedMs(t.startedAt, now, t.pauses);

/** Durée de la pause en cours (0 si le chrono tourne) */
export const currentPauseMs = (t: ActiveTimer, now: number) => (isPaused(t) ? Math.max(0, now - t.pauses[t.pauses.length - 1].start) : 0);

export function pause(t: ActiveTimer, now: number): ActiveTimer {
  if (isPaused(t)) return t;
  return { ...t, pauses: [...t.pauses, { start: now, end: null }] };
}

export function resume(t: ActiveTimer, now: number): ActiveTimer {
  if (!isPaused(t)) return t;
  const ps = t.pauses.slice();
  ps[ps.length - 1] = { ...ps[ps.length - 1], end: Math.max(now, ps[ps.length - 1].start) };
  return { ...t, pauses: ps };
}

/** Pauses fermées à la fin de la séance (une pause ouverte se termine à l'arrêt) */
export const closePauses = (t: ActiveTimer, end: number) => t.pauses.map((p) => ({ start: p.start, end: p.end ?? end }));

/** Pomodoro : numéro du bloc de travail en cours (à partir de 1) et temps restant dans ce bloc */
export function pomodoro(t: ActiveTimer, now: number) {
  const block = t.workMin * 60000;
  const w = elapsed(t, now);
  const done = Math.floor(w / block);
  return { done, block: done + 1, remaining: block - (w % block), progress: (w % block) / block };
}
