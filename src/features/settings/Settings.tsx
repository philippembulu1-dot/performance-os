import { useEffect, useRef, useState } from "react";
import { askPersist, db, saveSettings, useSettings } from "../../data/db";
import { exportAll, importAll } from "../../data/backup";
import { Card, Seg } from "../../ui/kit";

// Tous les réglages sont remplis par l'utilisateur ; les valeurs de départ ne sont que des points de départ modifiables.
export default function Settings() {
  const s = useSettings();
  const [persist, setPersist] = useState<boolean | null>(null);
  const [msg, setMsg] = useState("");
  const [areas, setAreas] = useState("");
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { navigator.storage?.persisted?.().then(setPersist).catch(() => setPersist(null)); }, []);
  useEffect(() => setAreas(s.areas.join(", ")), [s.areas.join("|")]);

  const num = (v: string, min: number, max: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : min;
  };

  async function doImport(f: File) {
    if (!confirm("Remplacer toutes les données actuelles par celles de ce fichier ? Faites d'abord une sauvegarde si besoin.")) return;
    try {
      const n = await importAll(await f.text());
      setMsg(`Import réussi : ${n} fiches.`);
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  return (
    <>
      <div className="head"><h1>Réglages</h1></div>
      <div className="grid">
        <Card title="Journée et semaine" className="c6">
          <div className="form">
            <label className="f">Heure de début de journée
              <input type="number" min={0} max={12} value={s.dayCutoffHour} onChange={(e) => saveSettings({ dayCutoffHour: num(e.target.value, 0, 12) })} />
              <span className="small">Le travail fait avant cette heure compte pour la veille.</span>
            </label>
            <label className="f">Objectif d'heures par jour
              <input type="number" min={0} max={16} step={0.5} placeholder="aucun" value={s.dailyHoursTarget ?? ""} onChange={(e) => saveSettings({ dailyHoursTarget: e.target.value === "" ? null : Math.min(16, Math.max(0, Number(e.target.value))) })} />
            </label>
            <div className="f wide"><span className="small muted">La semaine commence le</span>
              <Seg value={s.weekStartsOn} options={[[1, "lundi"], [0, "dimanche"]]} onChange={(v) => saveSettings({ weekStartsOn: v })} />
            </div>
          </div>
        </Card>
        <Card title="Chrono" className="c6">
          <div className="form">
            <label className="f">Pomodoro : travail (min)
              <input type="number" min={5} max={180} value={s.pomodoroWork} onChange={(e) => saveSettings({ pomodoroWork: num(e.target.value, 5, 180) })} />
            </label>
            <label className="f">Pomodoro : pause (min)
              <input type="number" min={1} max={60} value={s.pomodoroBreak} onChange={(e) => saveSettings({ pomodoroBreak: num(e.target.value, 1, 60) })} />
            </label>
            <label className="f">Signaler un chrono oublié après (h)
              <input type="number" min={1} max={24} value={s.forgottenAfterH} onChange={(e) => saveSettings({ forgottenAfterH: num(e.target.value, 1, 24) })} />
            </label>
          </div>
        </Card>
        <Card title="Domaines de vie" className="c6">
          <label className="f">Séparés par des virgules
            <input value={areas} onChange={(e) => setAreas(e.target.value)} onBlur={() => saveSettings({ areas: areas.split(",").map((x) => x.trim()).filter(Boolean) })} />
          </label>
        </Card>
        <Card title="Sauvegarde" className="c6">
          <p className="small muted" style={{ marginTop: 0 }}>Les données restent sur cet appareil. Exportez régulièrement un fichier de sauvegarde.</p>
          <div className="row">
            <button className="pri" onClick={exportAll}>Exporter (JSON)</button>
            <button onClick={() => file.current?.click()}>Importer…</button>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = ""; }} />
          </div>
          <p className="small">Dernière sauvegarde : <span className="mono">{s.lastExportAt ? new Date(s.lastExportAt).toLocaleString("fr-FR") : "jamais"}</span></p>
          <p className="small">Stockage protégé contre l'effacement : {persist === true ? <span className="up">oui</span> : persist === false ? <><span className="down">non</span> <button className="ghost" onClick={async () => setPersist(await askPersist())}>demander</button></> : <span className="muted">inconnu</span>}</p>
          {msg && <div className="banner small">{msg}</div>}
        </Card>
        <Card title="Zone sensible" className="c12">
          <button className="danger" onClick={async () => {
            if (!confirm("Effacer définitivement toutes les données de cet appareil ? Cette action est irréversible.")) return;
            await db.delete(); location.reload();
          }}>Tout effacer sur cet appareil</button>
        </Card>
      </div>
    </>
  );
}
