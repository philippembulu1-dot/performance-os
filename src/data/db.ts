import Dexie, { type Table } from "dexie";
import { useLiveQuery } from "dexie-react-hooks";
import type { ActiveTimer, Habit, HabitLog, Project, Session, Settings, Task } from "./types";
import { DEFAULT_SETTINGS } from "./types";

// Base locale (IndexedDB). Toute évolution du schéma passe par une nouvelle version (this.version(2)…),
// jamais par la modification de la version 1 : les données existantes sont ainsi conservées.
class PerfDB extends Dexie {
  projects!: Table<Project, string>;
  tasks!: Table<Task, string>;
  sessions!: Table<Session, string>;
  timer!: Table<ActiveTimer, string>;
  habits!: Table<Habit, string>;
  habitLogs!: Table<HabitLog, string>;
  settings!: Table<Settings, string>;

  constructor() {
    super("performance-os");
    this.version(1).stores({
      projects: "id, status, updatedAt",
      tasks: "id, projectId, status, plannedFor, updatedAt",
      sessions: "id, projectId, taskId, startedAt, updatedAt",
      timer: "id",
      habits: "id, updatedAt",
      habitLogs: "id, habitId, day, [habitId+day]",
      settings: "id"
    });
  }
}

export const db = new PerfDB();
export const TABLES = ["projects", "tasks", "sessions", "timer", "habits", "habitLogs", "settings"] as const;
export const FORMAT_VERSION = 1;

export const uid = (): string => crypto.randomUUID();

export function fresh<T extends object>(o: T): T & { id: string; createdAt: number; updatedAt: number; deletedAt: null } {
  const now = Date.now();
  return { ...o, id: uid(), createdAt: now, updatedAt: now, deletedAt: null };
}

export async function touch<K extends "projects" | "tasks" | "sessions" | "habits" | "habitLogs">(table: K, id: string, patch: object) {
  await (db[table] as Table<any, string>).update(id, { ...patch, updatedAt: Date.now() });
}

// Suppression « douce » : la fiche reste marquée (utile pour la synchronisation future), elle n'apparaît plus.
export async function softDelete(table: "projects" | "tasks" | "sessions" | "habits", id: string) {
  await touch(table, id, { deletedAt: Date.now() });
}

export const alive = <T extends { deletedAt?: number | null }>(x: T) => !x.deletedAt;

export function useSettings(): Settings {
  const s = useLiveQuery(() => db.settings.get("settings"), []);
  return { ...DEFAULT_SETTINGS, ...(s || {}) };
}

export async function saveSettings(patch: Partial<Settings>) {
  const cur = (await db.settings.get("settings")) || DEFAULT_SETTINGS;
  await db.settings.put({ ...DEFAULT_SETTINGS, ...cur, ...patch, id: "settings" });
}

// Demande au navigateur de ne pas effacer les données (important sur iPhone)
export async function askPersist(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}
