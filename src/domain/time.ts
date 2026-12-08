// Calculs de temps purs (sans base ni interface), couverts par des tests.
import type { Pause } from "../data/types";

const H = 3600e3;

const pad = (n: number) => String(n).padStart(2, "0");

/** Date locale AAAA-MM-JJ d'un horodatage */
export function localDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Jour logique : la journée commence à l'heure de coupure (ex. 4 h). Une séance à 1 h du matin compte pour la veille. */
export function logicalDay(ts: number, cutoffHour: number): string {
  const d = new Date(ts);
  if (d.getHours() < cutoffHour) d.setDate(d.getDate() - 1);
  return localDate(d.getTime());
}

/** Début (horodatage) d'un jour logique AAAA-MM-JJ */
export function dayStart(day: string, cutoffHour: number): number {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, cutoffHour, 0, 0, 0).getTime();
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const x = new Date(y, m - 1, d + n, 12);
  return localDate(x.getTime());
}

/** Premier jour de la semaine contenant ce jour */
export function weekStart(day: string, weekStartsOn: 0 | 1): string {
  const [y, m, d] = day.split("-").map(Number);
  const wd = new Date(y, m - 1, d, 12).getDay();
  const back = (wd - weekStartsOn + 7) % 7;
  return addDays(day, -back);
}

/** Intervalles de travail réels (début → fin, moins les pauses) */
export function workIntervals(start: number, end: number, pauses: Pause[]): [number, number][] {
  const ps = pauses
    .map((p) => [Math.max(start, p.start), Math.min(end, p.end ?? end)] as [number, number])
    .filter(([a, b]) => b > a)
    .sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  let cur = start;
  for (const [a, b] of ps) {
    if (a > cur) out.push([cur, a]);
    cur = Math.max(cur, b);
  }
  if (end > cur) out.push([cur, end]);
  return out;
}

/** Temps de travail effectif en millisecondes */
export function workedMs(start: number, end: number, pauses: Pause[]): number {
  return workIntervals(start, end, pauses).reduce((s, [a, b]) => s + (b - a), 0);
}

/** Temps de pause total */
export function pausedMs(start: number, end: number, pauses: Pause[]): number {
  return Math.max(0, end - start - workedMs(start, end, pauses));
}

/** Répartit le travail d'une séance par jour logique (une séance à cheval sur la coupure compte pour les deux jours) */
export function msByDay(start: number, end: number, pauses: Pause[], cutoffHour: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (let [a, b] of workIntervals(start, end, pauses)) {
    while (a < b) {
      const day = logicalDay(a, cutoffHour);
      const next = dayStart(addDays(day, 1), cutoffHour);
      const stop = Math.min(b, next);
      out[day] = (out[day] || 0) + (stop - a);
      a = stop;
    }
  }
  return out;
}

/** « 1 h 05 », « 42 min », « 0 min » */
export function fmtDur(ms: number): string {
  const m = Math.floor(Math.max(0, ms) / 60000);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${pad(m % 60)}`;
}

/** Chronomètre « 01:05:09 » */
export function fmtClock(ms: number): string {
  const s = Math.floor(Math.max(0, ms) / 1000);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

export const hours = (ms: number) => ms / H;
