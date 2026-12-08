// Modèle de données (format 1). Chaque fiche est prête pour une future synchronisation :
// identifiant unique, dates de création / modification, marque de suppression.
export type ID = string;

export interface Base {
  id: ID;
  createdAt: number; // horodatage en millisecondes (temps universel)
  updatedAt: number;
  deletedAt?: number | null;
}

export type ProjectStatus = "a_venir" | "actif" | "pause" | "termine";

export interface Project extends Base {
  name: string;
  description: string;
  goal: string;
  status: ProjectStatus;
  priority: 1 | 2 | 3; // 1 = haute
  deadline: string | null; // AAAA-MM-JJ
  color: string;
  area: string;
  weeklyHoursTarget: number | null;
  nextAction: string;
}

export interface Task extends Base {
  projectId: ID | null;
  title: string;
  status: "todo" | "done";
  plannedFor: string | null; // jour logique AAAA-MM-JJ
  due: string | null;
  estimateMin: number | null;
  top: boolean; // l'une des 3 priorités du jour prévu
  doneAt: number | null;
  order: number;
}

export interface Pause {
  start: number;
  end: number | null;
}

export type TimerMode = "libre" | "pomodoro";

export interface SessionReview {
  done?: string;
  learned?: string;
  blockers?: string;
}

export interface Session extends Base {
  projectId: ID | null;
  taskId: ID | null;
  startedAt: number;
  endedAt: number;
  pauses: Pause[];
  mode: TimerMode;
  focus: number | null; // 1 à 5
  energy: number | null; // 1 à 5
  interruptions: number;
  note: string;
  review: SessionReview;
  source: "chrono" | "manuel";
}

// Chronomètre en cours : une seule fiche, écrite à chaque action. Le temps est toujours recalculé
// à partir de ces horodatages : il reste juste après une fermeture, une actualisation ou une mise en veille.
export interface ActiveTimer {
  id: "active";
  projectId: ID | null;
  taskId: ID | null;
  mode: TimerMode;
  workMin: number;
  breakMin: number;
  startedAt: number;
  pauses: Pause[];
}

export interface Habit extends Base {
  name: string;
  area: string;
  schedule: { type: "daily" } | { type: "weekly"; times: number } | { type: "days"; days: number[] };
  startDay: string;
  archived: boolean;
}

export interface HabitLog extends Base {
  habitId: ID;
  day: string;
  state: "done" | "skip" | "rest";
}

export interface Settings {
  id: "settings";
  dayCutoffHour: number; // heure à laquelle commence la journée (ex. 4 : une séance finie à 1 h compte pour la veille)
  weekStartsOn: 0 | 1; // 0 = dimanche, 1 = lundi
  pomodoroWork: number;
  pomodoroBreak: number;
  dailyHoursTarget: number | null;
  forgottenAfterH: number; // au-delà, le chrono est signalé comme probablement oublié
  areas: string[];
  lastExportAt: number | null;
}

export const DEFAULT_SETTINGS: Settings = {
  id: "settings",
  dayCutoffHour: 4,
  weekStartsOn: 1,
  pomodoroWork: 25,
  pomodoroBreak: 5,
  dailyHoursTarget: null,
  forgottenAfterH: 4,
  areas: ["Travail", "Apprentissage", "Personnel"],
  lastExportAt: null
};
