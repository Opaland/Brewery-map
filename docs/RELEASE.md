# La release

Demande de Cédric du 28/12 (`docs/DECISIONS.md`). Elle se fait à la fin de la
routine « Backlog autonome », sur tout ce qui a été mergé depuis la
précédente. Rien de mergé : pas de release.

## Le numéro

| Numéro | Quand |
|---|---|
| X.0.0 | un changement majeur : un écran ou un usage refait, ou quelque chose qu'on perd |
| x.Y.0 | une possibilité nouvelle à l'écran |
| x.y.Z | des corrections, des données, du technique |

## Les étapes

1. Choisir le numéro ; l'écrire dans `package.json`, `package-lock.json` et
   `src/core/releases.ts` (`tests/unit/releases.test.ts` les tient d'accord).
   La nouvelle version est `DERNIERE` ; celle d'avant descend dans `RELEASES`.
2. Choisir trois points, dits simplement, vrais, traduits (`src/textes/en.ts`).
3. Notes de la page « Releases » : `docs/releases/vX.Y.Z.md`, pour un
   humain : « Application » puis « Moteur », et dessous « Nouvelles
   possibilités », « Préparation de nouveautés », « Corrections »,
   « Technique », chaque ligne avec ses tickets `(#n)`, sans numéro de sprint.
4. Documentation : `CHANGELOG.md`, `docs/SPRINTS.md`, `docs/ETAT.md`, l'état
   de `CLAUDE.md`.
5. Issues : fermer ce qui est fait ; pour ce qui l'est en partie, réécrire la
   description (ce qui reste) et les étiquettes.
6. PR, CI verte, merge, sonde.
7. L'étiquette `vX.Y.Z` : la CI la pose sur `main` après la sonde (job
   `etiquette`, S731). La CI publie aussi la Release avec ses notes. Vérifier
   qu'elles y sont.
8. Ménage : `git worktree prune`, retirer les worktrees finis ; lister les
   branches dont la PR est mergée au même commit. Une branche sans PR, ou
   dont la PR n'est pas mergée, ne se supprime pas sans Cédric.

Dans une session cloud, le proxy refuse de supprimer une branche par l'API
(vu le 28/12) : la liste va à Cédric.
