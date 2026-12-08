import { describe, expect, it } from "vitest";
import type { Habit } from "../data/types";
import { isDue, weeklyTarget } from "./habits";

const h = (schedule: Habit["schedule"], startDay = "2026-01-01"): Habit => ({ id: "h", createdAt: 0, updatedAt: 0, name: "x", area: "", schedule, startDay, archived: false });
const week = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]; // lundi → dimanche

describe("habitudes", () => {
  it("jours précis", () => {
    const x = h({ type: "days", days: [1, 3, 5] });
    expect(isDue(x, "2026-12-07")).toBe(true);
    expect(isDue(x, "2026-12-08")).toBe(false);
    expect(weeklyTarget(x, week)).toBe(3);
  });
  it("pas avant la date de début", () => {
    const x = h({ type: "daily" }, "2026-12-10");
    expect(isDue(x, "2026-12-09")).toBe(false);
    expect(weeklyTarget(x, week)).toBe(4);
  });
  it("X fois par semaine", () => expect(weeklyTarget(h({ type: "weekly", times: 3 }), week)).toBe(3));
});
