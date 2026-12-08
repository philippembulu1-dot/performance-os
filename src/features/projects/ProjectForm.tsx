import { useState } from "react";
import { db, touch, useSettings } from "../../data/db";
import { newProject } from "../../data/actions";
import type { Project } from "../../data/types";
import { Card, Modal, Seg } from "../../ui/kit";

export const STATUS: [Project["status"], string][] = [["a_venir", "À venir"], ["actif", "Actif"], ["pause", "En pause"], ["termine", "Terminé"]];
const COLORS = ["#f2b01e", "#5aa9e6", "#e0607e", "#c084fc", "#34d399", "#fb923c", "#94a3b8", "#ef4444"];

export default function ProjectForm({ project, onClose }: { project?: Project; onClose: () => void }) {
  const s = useSettings();
  const [p, setP] = useState<Project>(project ?? newProject({ area: s.areas[0] ?? "" }));
  const set = (patch: Partial<Project>) => setP({ ...p, ...patch });
  async function save() {
    if (!p.name.trim()) return;
    const data = { ...p, name: p.name.trim() };
    if (project) await touch("projects", p.id, data);
    else await db.projects.add(data);
    onClose();
  }
  return (
    <Modal onClose={onClose}>
      <Card title={project ? "Modifier le projet" : "Nouveau projet"}>
        <div className="form">
          <label className="f wide">Nom<input autoFocus value={p.name} onChange={(e) => set({ name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && save()} /></label>
          <div className="f wide"><span className="small muted">Statut</span><Seg value={p.status} options={STATUS} onChange={(v) => set({ status: v })} /></div>
          <div className="f"><span className="small muted">Priorité</span><Seg value={p.priority} options={[[1, "Haute"], [2, "Moyenne"], [3, "Basse"]]} onChange={(v) => set({ priority: v })} /></div>
          <label className="f">Domaine
            <select value={p.area} onChange={(e) => set({ area: e.target.value })}>
              <option value="">—</option>
              {[...new Set([...s.areas, p.area].filter(Boolean))].map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label className="f">Échéance<input type="date" value={p.deadline ?? ""} onChange={(e) => set({ deadline: e.target.value || null })} /></label>
          <label className="f">Heures visées par semaine<input type="number" min={0} step={0.5} placeholder="aucune" value={p.weeklyHoursTarget ?? ""} onChange={(e) => set({ weeklyHoursTarget: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) })} /></label>
          <label className="f wide">Prochaine action<input value={p.nextAction} onChange={(e) => set({ nextAction: e.target.value })} /></label>
          <label className="f wide">Objectif<input value={p.goal} onChange={(e) => set({ goal: e.target.value })} /></label>
          <label className="f wide">Description<textarea value={p.description} onChange={(e) => set({ description: e.target.value })} /></label>
          <div className="f wide"><span className="small muted">Couleur</span>
            <div className="row">{COLORS.map((c) => <button key={c} type="button" aria-label={c} onClick={() => set({ color: c })} style={{ width: 26, height: 26, padding: 0, borderRadius: 7, background: c, borderColor: p.color === c ? "var(--t1)" : "transparent", borderWidth: 2 }} />)}</div>
          </div>
        </div>
        <div className="row" style={{ marginTop: 14 }}><span className="sp" /><button onClick={onClose}>Annuler</button><button className="pri" disabled={!p.name.trim()} onClick={save}>Enregistrer</button></div>
      </Card>
    </Modal>
  );
}
