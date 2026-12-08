# Performance OS

Système de pilotage personnel : chrono de travail, projets, habitudes. Données sur l'appareil (IndexedDB), hors ligne, sauvegarde JSON.

- Développement : `npm run dev` · tests : `npm test` · compilation : `npm run build`
- Sous Windows avec « & » dans le chemin : `node node_modules/vitest/vitest.mjs run`, `node node_modules/vite/bin/vite.js build`
- Mise en ligne automatique sur GitHub Pages à chaque envoi sur `main` (`.github/workflows/deploy.yml`).
- Schéma de la base : ne jamais modifier `version(1)` dans `src/data/db.ts`, ajouter `version(2)`.
