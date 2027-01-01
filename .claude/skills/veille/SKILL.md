---
name: veille
description: La veille mensuelle de Mousse de Poche — signalements ouverts, fiches vendues les plus anciennement vérifiées, « À confirmer » jamais revus, nouvelles brasseries OSM — rendue en une PR de PROPOSITIONS que Cédric décide ligne par ligne. Lancée par une tâche planifiée, ou à la main.
---

# Veille

Ce que la veille ne fait **jamais** : modifier une ligne de `data/`, merger
une PR qui propose quelque chose, fermer une issue sans y répondre
(CLAUDE.md §0).

## 1. Ce qui est à revoir — 20 fiches au plus, plus les signalements

1. Les **signalements ouverts** (issues « Signalement : »), quelle que soit
   la catégorie — étape 1 du skill `lot-de-curation`. Une issue qui a déjà
   un commentaire de veille sans décision de Cédric n'est pas reprise : elle
   attend sa réponse.
2. **10 fiches des catégories 1 à 4**, jamais vérifiées d'abord (catégorie 1
   en tête), puis les plus anciennement vérifiées :
   `npx tsx outils/curation.ts lot 10 --veille`.
3. **10 « À confirmer » jamais revus** : `npx tsx outils/curation.ts lot 10`.
4. Retirer des listes 2 et 3 les fiches déjà visées par un signalement
   (pas de double revue).
5. **Nouvelles brasseries OSM** :
   `npx tsx outils/decouverte.ts --lot veille-AAAA-MM-osm` — l'outil refuse
   d'écraser un lot existant (le lot S14 attend peut-être encore Cédric).
   Puis les **mal étiquetées** (S729) :
   `npx tsx outils/mal-etiquetees.ts veille-AAAA-MM` écrit la section
   « Candidates » dans `curation/veille-AAAA-MM-candidates.md` : des lieux
   sans `craft=brewery`, à vérifier avant tout, jamais ajoutés sans Cédric.
   Ceux qui sont au même point qu'une fiche sont à part, en tête (S738).
   **Seuls les lieux jamais montrés** y sont (S746) : la liste complète est
   dans `curation/mal-etiquetees/toutes.md`, la mémoire des lieux montrés dans
   `curation/mal-etiquetees/montrees.json`. Committer les trois fichiers
   ensemble, sans retoucher la mémoire à la main ; tant que la PR n'est pas
   mergée, le passage suivant redonne les mêmes lignes.
   Le premier passage montre tout (691 le 28/12) : la liste ne compte pas dans
   les 20 fiches, la PR donne le nombre de nouvelles et le total.

6. **Les sources mortes** (S550) : `npx tsx outils/recontrole.ts --ecrire`
   relit chaque source déjà notée (une requête par source, sans agent), et
   depuis S804 les pages des horaires et du contact, puis réécrit
   `curation/RECONTROLE.md`. Pour ces pages, la dernière partie du rapport dit
   ce qui est à relire : les horaires, le contact, ou les deux. Les fiches « introuvable » et
   « injoignable » deux veilles de suite passent en tête de la liste 2 ou 3 ;
   le rapport seul ne change aucune fiche. Il relit aussi les pages citées pour
   l'entrée et les toilettes (S805) : un écart se relit à la main, et passe en
   liste 2. De même pour « La visite et la cuisine » (S816) : un extrait disparu
   ou contredit se relit à la main, et passe en liste 2.

7. **Les liens détournés** (S574) : `npx tsx outils/liens-detournes.ts` lit un
   lien par hôte cité par la carte et désigne les pages de jeux d'argent,
   d'escorte ou de domaine à vendre. Regarder chacune (La Géromoise et
   bieresbio.fr sont de vraies brasseries) ; un détournement confirmé s'ajoute
   à `src/core/sites-detournes.ts`, puis `npx tsx outils/osm-retirer.ts`.

**Une étape qui échoue** (réseau, outil) se dit dans la PR, et la veille
**continue les autres** : un échec d'OSM ne doit pas coûter les
signalements.

## 2. Le lot

Suivre `lot-de-curation`, étapes 2 à 4 : agents en parallèle, `diff`,
`controler`, une source sur cinq rouverte. Nom du lot : `veille-AAAA-MM`,
avec `revues` complet.

## 3. La PR

- Elle n'ajoute que des fichiers de `curation/` ; avant de l'ouvrir :
  `git diff --name-only origin/main | grep '^data/'` doit être vide, sinon
  s'arrêter.
- Elle dit : fiches revues, propositions, signalements repris, étapes en
  échec, et les questions pour Cédric (les « choix ») ; réponse attendue :
  « j'accepte … ».
- Avec au moins une proposition, elle **attend Cédric**. Sans aucune, elle
  le dit et peut se merger (elle ne touche que `curation/`).

## 4. Répondre aux signalements

Sur chaque issue reprise, un commentaire : « Revue le <date> dans la veille
<mois> : <proposition n° … / rien de lisible dans les sources> ; la décision
revient à l'éditeur de la carte. » Après la décision de Cédric : étape 6 de
`lot-de-curation` (réponse finale, puis fermeture).

## 5. La taille, pas les tokens

20 fiches et les signalements au plus : la taille se compte, un budget en
tokens ne se mesure pas depuis la session. Repère mesuré : 157 à 167 k pour
25 fiches (S12, S13).
