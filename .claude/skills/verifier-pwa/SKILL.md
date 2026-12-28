---
name: verifier-pwa
description: Vérifie la distribution en PWA de Mousse de Poche — manifeste, installation, hors ligne, mise à jour annoncée — sur la page construite puis publiée. À utiliser après un changement de public/sw.js, du manifeste, du précache ou du rechargement, et à la maintenance du mois.
---

# Vérifier la PWA

Lancer l'agent `verificateur-de-pwa`, ou faire les mêmes pas soi-même.

Jamais pendant qu'une porte tourne : le build réécrit `dist/` (`AGENTS.md`
§6quater).

```bash
npm run build
```

```bash
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test hors-ligne mise-a-jour installabilite version-publiee --trace off
```

```bash
npx vitest run tests/unit/pwa.test.ts tests/unit/sw.test.ts tests/unit/precache-sw.test.ts tests/unit/mise-a-jour.test.ts
```

Sur la page publiée : `curl -sS https://opaland.github.io/Brewery-map/manifest.webmanifest`
et `build.json` au même endroit.

## Ce que rien ici ne prouve

Une installation sur un vrai iPhone ou Android, et le retour d'une application
restée des jours en arrière-plan : `docs/LIVRAISON.md` (#58). Le dire.

Les captures du manifeste (`public/captures-pwa/`) ne se régénèrent pas
seules : si l'écran change beaucoup, les refaire sur la page construite, avec
un point de départ choisi et jamais la position d'une personne.
