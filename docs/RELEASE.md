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
2. Choisir trois points, dits simplement, vrais, traduits (`src/textes/en.ts`).
3. Documentation : `CHANGELOG.md`, `docs/SPRINTS.md`, `docs/ETAT.md`, l'état
   de `CLAUDE.md`.
4. Issues : fermer ce qui est fait ; pour ce qui l'est en partie, réécrire la
   description (ce qui reste) et les étiquettes.
5. PR, CI verte, merge, sonde.
6. Étiqueter le commit mergé : `git tag vX.Y.Z <sha> && git push origin vX.Y.Z`.
7. Ménage : `git worktree prune`, retirer les worktrees finis ; lister les
   branches dont la PR est mergée au même commit. Une branche sans PR, ou
   dont la PR n'est pas mergée, ne se supprime pas sans Cédric.

Dans une session cloud, le proxy refuse de supprimer une branche par l'API
(vu le 28/12) : la liste va à Cédric. Il refuse de même de pousser une étiquette :
Cédric la pose depuis son poste.
