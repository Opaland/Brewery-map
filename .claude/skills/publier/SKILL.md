---
name: publier
description: Mène une branche de Mousse de Poche jusqu'à la page publiée et vérifiée — main à jour, PR, CI complète, merge en squash, déploiement, sonde. À utiliser quand un travail est fini et doit être mis en ligne.
---

# Publier

La mécanique `gh` (le proxy n'accepte que l'API REST) est écrite dans
`docs/REPRISE-CLOUD.md` : la suivre, ne pas la recopier ici. Les règles sont
`AGENTS.md` §7, §7bis et §12.

## Les arrêts

Chacun arrête la publication ; le dire, ne pas contourner.

| Avant de… | Vérifier |
|---|---|
| ouvrir la PR | `main` est vert, `origin/main` est fusionné dans la branche, la porte passe (`/porte`) |
| merger | aucune ligne `porte` ni `visuel` en attente ou rouge, sur **ce** commit ; `behind_by` vaut 0 |
| dire « en ligne » | le déploiement **et** la sonde `page-publiee` sont verts, et `build.json` de la page publiée porte le commit mergé |

## La preuve de mise en ligne

```bash
curl -sS https://opaland.github.io/Brewery-map/build.json
```

Le `commit` rendu est celui du merge. Sinon, ce n'est pas publié (ou le cache
de GitHub Pages a encore dix minutes).

Une PR qui change `data/` liste ses lignes (§0).
