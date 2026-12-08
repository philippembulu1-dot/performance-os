import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { alive, db, fresh, softDelete, touch, useSettings } from "../../data/db";
import type { Habit, HabitLog } from "../../data/types";
import { isDue, weeklyTarget } from "../../domain/habits";
import { addDays, logicalDay, weekStart } from "../../domain/time";
import { Card, Modal, Seg } from "../../ui/kit";

const WD = ["D", "L", "M", "M", "J", "V", "S"];
const NEXT: Record<string, HabitLog["state"] | null> = { none: "done", done: "rest", rest: null, skip: null };

async function cycle(h: Habit, day: string, cur?: HabitLog) {
  const next = NEXT[cur?.state ?? "none"];
  const id = `${h.id}|${day}`; // une seule fiche par habitude et par jour
  if (!next) await db.habitLogs.delete(id);
  else await db.habitLogs.put({ ...(cur ?? fresh({})), id, habitId: h.id, day, state: next, updatedAt: Date.now() } as HabitLog);
}

function HabitForm({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const s = useSettings();
  const today = logicalDay(Date.now(), s.dayCutoffHour);
  const [name, setName] = useState(habit?.name ?? "");
  const [area, setArea] = useState(habit?.area ?? "");
  const [type, setType] = useState<Habit["schedule"]["type"]>(habit?.schedule.type ?? "daily");
  const [times, setTimes] = useState(habit?.schedule.type === "weekly" ? habit.schedule.times : 3);
  const [days, setDays] = useState<number[]>(habit?.schedule.type === "days" ? habit.schedule.days : [1, 3, 5]);
  async function save() {
    if (!name.trim()) return;
    const schedule: Habit["schedule"] = type === "weekly" ? { type, times } : type === "days" ? { type, days } : { type: "daily" };
    if (habit) await touch("habits", habit.id, { name: name.trim(), area, schedule });
    else await db.habits.add(fresh({ name: name.trim(), area, schedule, startDay: today, archived: false }));
    onClose();
  }
  return (
    <Modal onClose={onClose}>
      <Card title={habit ? "Modifier l'habitude" : "Nouvelle habitude"}>
        <div className="form">
          <label className="f wide">Nom<input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} /></label>
          <label className="f">Domaine<select value={area} onChange={(e) => setArea(e.target.value)}><option value="">—</option>{s.areas.map((a) => <option key={a}>{a}</option>)}</select></label>
          <div className="f wide"><span className="small muted">Fréquence</span><Seg value={type} options={[["daily", "Chaque jour"], ["weekly", "X fois / semaine"], ["days", "Jours précis"]]} onChange={setType} /></div>
          {type === "weekly" && <label className="f">Fois par semaine<input type="number" min={1} max={7} value={times} onChange={(e) => setTimes(Math.min(7, Math.max(1, Number(e.target.value) || 1)))} /></label>}
          {type === "days" && <div className="f wide"><div className="row">{[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <button key={d} type="button" className={days.includes(d) ? "pri" : ""} style={{ width: 38 }} onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])}>{WD[d]}</button>
          ))}</div></div>}
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          {habit && <button className="danger" onClick={async () => { if (confirm("Supprimer cette habitude ?")) { await softDelete("habits", habit.id); onClose(); } }}>Supprimer</button>}
          {habit && <button onClick={async () => { await touch("habits", habit.id, { archived: !habit.archived }); onClose(); }}>{habit.archived ? "Réactiver" : "Archiver"}</button>}
          <span className="sp" /><button onClick={onClose}>Annuler</button>
          <button className="pri" disabled={!name.trim() || (type === "days" && !days.length)} onClick={save}>Enregistrer</button>
        </div>
      </Card>
    </Modal>
  );
}

export default function Habits() {
  const s = useSettings();
  const [offset, setOffset] = useState(0);
  const [form, setForm] = useState<{ h?: Habit } | null>(null);
  const [showArch, setShowArch] = useState(false);
  const today = logicalDay(Date.now(), s.dayCutoffHour);
  const ws = addDays(weekStart(today, s.weekStartsOn), offset * 7);
  const week = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const habits = useLiveQuery(async () => (await db.habits.toArray()).filter(alive).sort((a, b) => a.createdAt - b.createdAt), []) ?? [];
  const logs = useLiveQuery(() => db.habitLogs.where("day").between(week[0], week[6], true, true).toArray(), [ws]) ?? [];
  const list = habits.filter((h) => h.archived === showArch);

  return (
    <>
      <div className="head">
        <h1>Habitudes</h1>
        <div className="row">
          <button onClick={() => setOffset(offset - 1)}>←</button>
          <span className="mono small">{ws} → {week[6]}</span>
          <button onClick={() => setOffset(offset + 1)} disabled={offset >= 0}>→</button>
          <button className="pri" onClick={() => setForm({})}>+ Habitude</button>
        </div>
      </div>
      <Card title={showArch ? "Archivées" : "Cette semaine"} right={<button className="ghost small" onClick={() => setShowArch(!showArch)}>{showArch ? "actives" : "archivées"}</button>}>
        {list.length === 0 ? <div className="empty">{showArch ? "Aucune habitude archivée." : "Aucune habitude. Créez-en une pour commencer."}</div> : (
          <div className="hab">
            <span />
            {week.map((d) => <span key={d} className="h" style={{ color: d === today ? "var(--acc)" : undefined }}>{WD[new Date(d + "T12:00").getDay()]}<br />{d.slice(8)}</span>)}
            <span className="h">fait</span>
            {list.map((h) => {
              const done = logs.filter((l) => l.habitId === h.id && l.state === "done").length;
              const target = weeklyTarget(h, week);
              return [
                <button key={h.id} className="ghost" style={{ textAlign: "left", padding: "4px 0", color: "var(--t1)" }} onClick={() => setForm({ h })}>{h.name}{h.area && <span className="muted small"> · {h.area}</span>}</button>,
                ...week.map((d) => {
                  const l = logs.find((x) => x.habitId === h.id && x.day === d);
                  const future = d > today;
                  return <button key={h.id + d} className={"cell " + (l?.state ?? "") + (!isDue(h, d) ? " off" : "")} disabled={future || d < h.startDay} title={l?.state === "rest" ? "repos" : ""} onClick={() => cycle(h, d, l)}>{l?.state === "done" ? "✓" : l?.state === "rest" ? "–" : ""}</button>;
                }),
                <span key={h.id + "n"} className="mono small" style={{ textAlign: "right" }}>{done}/{target}</span>
              ];
            })}
          </div>
        )}
        <p className="small muted" style={{ marginBottom: 0 }}>Un clic : fait ✓ · deux clics : repos (–) · trois clics : vide.</p>
      </Card>
      {form && <HabitForm habit={form.h} onClose={() => setForm(null)} />}
    </>
  );
}
