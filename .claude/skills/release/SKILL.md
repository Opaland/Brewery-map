---
name: release
description: Publie une version de Mousse de Poche (numéro, trois points, notes, étiquette) à partir de ce qui a été mergé depuis la précédente. À utiliser à la fin de la routine « Backlog autonome », ou quand Cédric demande une release.
---

# La release

La méthode est `docs/RELEASE.md`, à lire en entier avant de commencer : elle
dit le numéro, les étapes et ce que le proxy refuse. Rien de mergé depuis la
dernière entrée de `src/core/releases.ts` : pas de release.

1. Lister ce qui est mergé depuis la dernière version (`git log`,
   `CHANGELOG.md`).
2. Suivre les étapes de `docs/RELEASE.md`, dans l'ordre.
3. Mettre en ligne par le skill `publier`.

Ne pas inventer un point : chacun renvoie à un commit mergé. Une autre
session travaille sur le dépôt ? Ne pas choisir un numéro sans lire les PR
ouvertes.
