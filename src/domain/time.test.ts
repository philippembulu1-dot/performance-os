import { describe, expect, it } from "vitest";
import { addDays, fmtClock, fmtDur, logicalDay, msByDay, pausedMs, weekStart, workedMs } from "./time";

const t = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();
const MIN = 60000;

describe("jour logique", () => {
  it("avant l'heure de coupure, compte pour la veille", () => {
    expect(logicalDay(t(2026, 12, 9, 1, 30), 4)).toBe("2026-12-08");
    expect(logicalDay(t(2026, 12, 9, 4, 0), 4)).toBe("2026-12-09");
    expect(logicalDay(t(2026, 12, 9, 1, 30), 0)).toBe("2026-12-09");
  });
  it("change de mois et d'année", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(logicalDay(t(2027, 1, 1, 2), 4)).toBe("2026-12-31");
  });
  it("début de semaine lundi ou dimanche", () => {
    expect(weekStart("2026-12-09", 1)).toBe("2026-12-07"); // mercredi → lundi
    expect(weekStart("2026-12-09", 0)).toBe("2026-12-06"); // → dimanche
    expect(weekStart("2026-12-07", 1)).toBe("2026-12-07");
  });
});

describe("durées", () => {
  const s = t(2026, 12, 8, 10), e = t(2026, 12, 8, 12);
  it("sans pause", () => expect(workedMs(s, e, [])).toBe(120 * MIN));
  it("pauses retirées, y compris une pause encore ouverte", () => {
    const p = [{ start: t(2026, 12, 8, 10, 30), end: t(2026, 12, 8, 10, 45) }, { start: t(2026, 12, 8, 11, 50), end: null }];
    expect(workedMs(s, e, p)).toBe(95 * MIN);
    expect(pausedMs(s, e, p)).toBe(25 * MIN);
  });
  it("pauses qui se chevauchent ou débordent", () => {
    const p = [{ start: t(2026, 12, 8, 9), end: t(2026, 12, 8, 10, 10) }, { start: t(2026, 12, 8, 10, 5), end: t(2026, 12, 8, 10, 20) }];
    expect(workedMs(s, e, p)).toBe(100 * MIN);
  });
  it("répartition d'une séance à cheval sur la coupure de 4 h", () => {
    const r = msByDay(t(2026, 12, 9, 3), t(2026, 12, 9, 5), [], 4);
    expect(r["2026-12-08"]).toBe(60 * MIN);
    expect(r["2026-12-09"]).toBe(60 * MIN);
  });
  it("format", () => {
    expect(fmtDur(42 * MIN)).toBe("42 min");
    expect(fmtDur(65 * MIN)).toBe("1 h 05");
    expect(fmtClock(3909000)).toBe("01:05:09");
  });
});
