import { useState } from "react";
import { db, fresh, softDelete, touch } from "../../data/db";
import type { Project, Session } from "../../data/types";
import { Card, Modal, Scale, fromInput, toInput } from "../../ui/kit";
import { fmtDur, workedMs } from "../../domain/time";

type Props = { session?: Session; projects: Project[]; endMode?: boolean; onClose: () => void };

/** Fin de séance (endMode), modification ou ajout manuel. */
export default function SessionForm({ session, projects, endMode, onClose }: Props) {
  const now = Date.now();
  const [projectId, setProject] = useState(session?.projectId ?? "");
  const [start, setStart] = useState(toInput(session?.startedAt ?? now - 3600e3));
  const [end, setEnd] = useState(toInput(session?.endedAt ?? now));
  const [focus, setFocus] = useState<number | null>(session?.focus ?? null);
  const [energy, setEnergy] = useState<number | null>(session?.energy ?? null);
  const [interr, setInterr] = useState(session?.interruptions ?? 0);
  const [note, setNote] = useState(session?.note ?? "");
  const [rv, setRv] = useState(session?.review ?? {});
  const [more, setMore] = useState(!endMode);
  const [err, setErr] = useState("");

  const a = fromInput(start), b = fromInput(end);
  // Les pauses sont gardées seulement si les heures n'ont pas changé.
  const keepPauses = session && a === Math.floor(session.startedAt / 60000) * 60000 && b === Math.floor(session.endedAt / 60000) * 60000;
  const st = keepPauses ? session!.startedAt : a, en = keepPauses ? session!.endedAt : b;
  const pauses = keepPauses ? session!.pauses : [];

  async function save() {
    if (!(en > st)) return setErr("La fin doit être après le début.");
    if (en - st > 24 * 3600e3) return setErr("Une séance ne peut pas dépasser 24 h.");
    const data = { projectId: projectId || null, startedAt: st, endedAt: en, pauses, focus, energy, interruptions: interr, note: note.trim(), review: rv };
    if (session) await touch("sessions", session.id, data);
    else await db.sessions.add(fresh({ ...data, taskId: null, mode: "libre" as const, source: "manuel" as const }));
    onClose();
  }

  return (
    <Modal onClose={onClose}>
      <Card title={endMode ? "Séance terminée" : session ? "Modifier la séance" : "Ajouter une séance"} right={<span className="mono acc">{fmtDur(workedMs(st, Math.max(st, en), pauses))}</span>}>
        <div className="form">
          {!endMode && <>
            <label className="f">Début<input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></label>
            <label className="f">Fin<input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
          </>}
          <label className="f wide">Projet
            <select value={projectId} onChange={(e) => setProject(e.target.value)}>
              <option value="">Sans projet</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <Scale label="Concentration" value={focus} onChange={setFocus} />
          <Scale label="Énergie" value={energy} onChange={setEnergy} />
          <div className="f"><span className="small muted">Interruptions</span>
            <div className="row"><button type="button" onClick={() => setInterr(Math.max(0, interr - 1))}>−</button><span className="mono" style={{ minWidth: 24, textAlign: "center" }}>{interr}</span><button type="button" onClick={() => setInterr(interr + 1)}>+</button></div>
          </div>
          {!more && <button type="button" className="ghost wide" style={{ justifySelf: "start" }} onClick={() => setMore(true)}>+ note et bilan</button>}
          {more && <>
            <label className="f wide">Note<textarea value={note} onChange={(e) => setNote(e.target.value)} /></label>
            <label className="f wide">Ce que j'ai accompli<input value={rv.done ?? ""} onChange={(e) => setRv({ ...rv, done: e.target.value })} /></label>
            <label className="f">Appris<input value={rv.learned ?? ""} onChange={(e) => setRv({ ...rv, learned: e.target.value })} /></label>
            <label className="f">Blocages<input value={rv.blockers ?? ""} onChange={(e) => setRv({ ...rv, blockers: e.target.value })} /></label>
          </>}
        </div>
        {err && <div className="banner bad small" style={{ marginTop: 10 }}>{err}</div>}
        <div className="row" style={{ marginTop: 14 }}>
          {session && <button className="danger" onClick={async () => { if (confirm("Supprimer cette séance ?")) { await softDelete("sessions", session.id); onClose(); } }}>Supprimer</button>}
          <span className="sp" />
          <button onClick={onClose}>{endMode ? "Plus tard" : "Annuler"}</button>
          <button className="pri" onClick={save}>Enregistrer</button>
        </div>
      </Card>
    </Modal>
  );
}
