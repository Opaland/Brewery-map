# Travailler sur Mousse de Poche

Les règles du projet (§0 à §13) sont dans `AGENTS.md`, source unique lue
aussi par les autres assistants, importée ici. Un renvoi « CLAUDE.md §n »
désigne la section §n d'`AGENTS.md`.

@AGENTS.md

---

## État de reprise

L'état courant, et lui seul (choix de Cédric du 26/12, S489) : ce qui est
faux aujourd'hui se corrige ou s'efface ici, rien ne s'y empile. Le passé
est dans `docs/SPRINTS.md` (un paragraphe par sprint), `CHANGELOG.md`,
`docs/stories/` et `git log`. Un test borne sa longueur
(`tests/unit/agents-md.test.ts`).

**Où lire quoi**

| Question | Fichier |
|---|---|
| Où en sont l'application et les fiches | `docs/ETAT.md` |
| Ce que Cédric a décidé, mot pour mot | `docs/DECISIONS.md` |
| La routine du matin, un département par jour | `docs/APPRENTISSAGES.md`, puis `docs/ROUTINE.md` (son état y est) |
| Le backlog autonome, tous les jours, et son ordre | `docs/BACKLOG-AUTONOME.md` |
| La release du jour, la maintenance du mois | `docs/RELEASE.md`, `docs/MAINTENANCE.md` |
| Ce qui reste à faire, sprint par sprint | `BACKLOG.md`, et les issues ouvertes |
| PR, CI, merge et déploiement dans une session cloud | `docs/REPRISE-CLOUD.md` |
| Reprendre sur le PC fixe sous Windows | `docs/REPRISE-POWERSHELL.md` |

**Ce que Claude peut faire seul**

- Merger une PR verte et sans conflit, puis vérifier le déploiement et la
  sonde (décision du 15/10).
- Merger les PR Dependabot vertes, sans go (28/12, `docs/DECISIONS.md`).
- Écrire dans `data/` ce que ses règles du 18/10 et du 21/10 couvrent, la PR
  listant ses lignes ; le retrait d'une fiche reste à lui.
- Sinon, le démarrage d'un sprint attend son go.

**Ce qui attend Cédric**

- Lancer à la main : `grilles-horaires.yml` (17 fiches prêtes),
  `relecture-ia.yml` (catégories et bières), le mot du mois.
- Déclarer le plan du site (`sitemap.xml`) dans la Search Console.
- Une adresse de contact hors GitHub (#38) ; le logo (#340) ; dire qu'un
  numéro vient d'un office (#257) ; les deux brasseries du Territoire de
  Belfort (#308) ; Paname (#400) ; les essais d'agents (#216).
- Envoyer (ou jeter) le brouillon de courriel pour Projet Amertume ; les trois
  questions de `docs/ETUDE-NETATMO.md` ; la liste `curation/A-MONTRER.md` ;
  garder ou non les deux portables lus sur un office (Flavigny, La
  Bistraille).
- Dérouler `docs/LIVRAISON.md` sur un vrai téléphone (#58).
- Ce que disent « ouvert » et « sous réserve » (questions de #551 et #552) ;
  les retraits (3 Mâts #447, doublon Sagesse / Dam Bière).
- Réunir les champs de la commune et de la recherche en un seul (#344) ?
- Les questions marquées « Question à Cédric » dans `BACKLOG.md`.

**Suites**

- Son plan du 26/12 est livré : barre du bas, trois zones, aide, catégorie 4
  par règle (S493). Ses restes sont dans les issues ouvertes.
- Avant Noël et chaque pont : relire les annonces de fermeture des sites et en
  faire un lot de grilles datées (modèle : `docs/stories/S578.md`).
- Relances de départements « à relancer », la plus ancienne d'abord :
  l'état et la suivante sont dans `docs/ROUTINE.md`.
- Puis l'ordre de `docs/BACKLOG-AUTONOME.md`, et les « Restes de S… » de
  `BACKLOG.md`.

**Pièges**

- **Plusieurs sessions travaillent en parallèle.** Avant de prendre un sujet
  ou un numéro de story : `git fetch`, lire `docs/stories/` sur `main`, les
  PR et les branches ouvertes (deux numéros se sont croisés le 26/12).
- La session s'endort entre deux routines : une PR verte se merge avant de
  finir, pas le lendemain.
- `visuel` rouge après un changement d'écran voulu : un commit dont le
  message contient « [références visuelles] » fait refaire les captures par
  la CI.
- Les tests de bout en bout partent d'un départ explicite (Brignais, posé
  par `tests/e2e/position.ts`) ; `test.use({ depart: 'aucun' })` pour la
  première visite.
- Le premier écran a un budget d'octets et de hauteur
  (`docs/PREMIER-ECRAN.md`, `tests/e2e/premier-ecran-lignes.spec.ts`).
  Depuis S721 (carnet chargé à part), la marge est de quelques milliers
  d'octets ; `tests/e2e/poids.spec.ts` la mesure.
- `navigateurs (webkit)` et `navigateurs (firefox)` sont informatifs (#250) et ne
  tournent que sur `main` (S621) ;
  S503 a lancé la suite sous WebKit dans le conteneur (`docs/stories/S503.md`).
