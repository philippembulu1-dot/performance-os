import { z } from "zod";
import { db, FORMAT_VERSION, saveSettings, TABLES } from "./db";

// Sauvegarde complète en JSON : toutes les tables, avec le numéro de format pour les futures migrations.
export async function exportAll(): Promise<void> {
  const tables: Record<string, unknown[]> = {};
  for (const name of TABLES) tables[name] = await (db as any)[name].toArray();
  const blob = new Blob([JSON.stringify({ app: "performance-os", format: FORMAT_VERSION, exportedAt: new Date().toISOString(), tables }, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `performance-os-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  await saveSettings({ lastExportAt: Date.now() });
}

const Row = z.object({ id: z.string() }).passthrough();
const File = z.object({
  app: z.literal("performance-os"),
  format: z.number().int().min(1),
  tables: z.record(z.array(Row))
});

/** Remplace toutes les données par celles du fichier. Retourne le nombre de fiches importées. */
export async function importAll(text: string): Promise<number> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("Ce fichier n'est pas un JSON lisible.");
  }
  const parsed = File.safeParse(raw);
  if (!parsed.success) throw new Error("Ce fichier n'est pas une sauvegarde Performance OS.");
  if (parsed.data.format > FORMAT_VERSION) throw new Error("Sauvegarde faite avec une version plus récente de l'application : mettez-la à jour d'abord.");
  let n = 0;
  await db.transaction("rw", TABLES.map((t) => (db as any)[t]), async () => {
    for (const name of TABLES) {
      const rows = parsed.data.tables[name] || [];
      await (db as any)[name].clear();
      if (rows.length) await (db as any)[name].bulkPut(rows);
      n += rows.length;
    }
  });
  return n;
}
