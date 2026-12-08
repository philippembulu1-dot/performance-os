import { describe, expect, it } from "vitest";
import type { ActiveTimer } from "../data/types";
import { closePauses, elapsed, isPaused, pause, pomodoro, resume } from "./timer";

const MIN = 60000;
const T0 = Date.UTC(2026, 11, 8, 9);
const base: ActiveTimer = { id: "active", projectId: null, taskId: null, mode: "pomodoro", workMin: 25, breakMin: 5, startedAt: T0, pauses: [] };

describe("chronomètre", () => {
  it("le temps se recalcule depuis les horodatages (après fermeture de l'onglet)", () => {
    expect(elapsed(base, T0 + 90 * MIN)).toBe(90 * MIN);
  });
  it("pause puis reprise", () => {
    let t = pause(base, T0 + 10 * MIN);
    expect(isPaused(t)).toBe(true);
    expect(pause(t, T0 + 11 * MIN)).toBe(t); // double clic sans effet
    expect(elapsed(t, T0 + 30 * MIN)).toBe(10 * MIN);
    t = resume(t, T0 + 15 * MIN);
    expect(isPaused(t)).toBe(false);
    expect(elapsed(t, T0 + 30 * MIN)).toBe(25 * MIN);
  });
  it("arrêt pendant une pause : la pause est fermée à l'arrêt", () => {
    const t = pause(base, T0 + 20 * MIN);
    expect(closePauses(t, T0 + 40 * MIN)).toEqual([{ start: T0 + 20 * MIN, end: T0 + 40 * MIN }]);
  });
  it("blocs pomodoro", () => {
    const p = pomodoro(base, T0 + 30 * MIN);
    expect(p.done).toBe(1);
    expect(p.block).toBe(2);
    expect(p.remaining).toBe(20 * MIN);
  });
});
