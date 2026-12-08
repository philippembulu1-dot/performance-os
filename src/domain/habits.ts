import type { Habit } from "../data/types";

/** L'habitude est-elle prévue ce jour-là ? (les objectifs « X fois par semaine » sont possibles chaque jour) */
export function isDue(h: Habit, day: string): boolean {
  if (day < h.startDay) return false;
  if (h.schedule.type === "days") return h.schedule.days.includes(new Date(day + "T12:00").getDay());
  return true;
}

/** Nombre de fois visé sur une semaine de 7 jours (jours avant le début exclus) */
export function weeklyTarget(h: Habit, week: string[]): number {
  if (h.schedule.type === "weekly") return h.schedule.times;
  return week.filter((d) => isDue(h, d)).length;
}
