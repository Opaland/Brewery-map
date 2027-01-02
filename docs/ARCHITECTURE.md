# Architecture

> Format repris de BMAD (`docs/METHODE.md`). Décrit l'état au 18/10/2026
> (après S295, revue lead : le fichier était resté à S29). Une story qui
> change une frontière ci-dessous met ce fichier à jour ; `/revue-sprint`
> le demande.

## 1. En une phrase

Une application web progressive **sans serveur**. Elle est servie en
fichiers statiques par GitHub Pages. Données, recherche, distances et
réglages vivent dans le navigateur.

## 2. Les données, de la source à l'écran

| Source | Fichier | Qui l'écrit | Validation |
|---|---|---|---|
| Fiches vérifiées | `data/breweries.json` | Cédric, ou ses règles du 18/10 et du 21/10 (`AGENTS.md` §0) ; les agents proposent dans `curation/` | `src/core/schema.ts` (Zod), **dans le build** (`build/valider-donnees.ts`) : un fichier invalide ne se publie pas |
| Événements (S417) | `data/evenements.json` | la règle du 21/10 ; la page lue et ses mots dans `curation/*-evenements.json` | `validerDonneesEvenements`, au build ; la garde de `data/` |
| Brasseries OpenStreetMap | `src/donnees-osm/brasseries-osm.json` (ODbL) | `outils/osm-france.ts` (Overpass, filtres, pays vérifié) | `validerDonneesOsm`, au build |
| Communes de France | `public/communes-france.json`, `public/communes/` | `outils/communes.ts` (INSEE via Etalab, points Wikidata) | au build |

La couche OSM est **à part** de `data/`, chargée par import dynamique avant
le premier rendu (`main.tsx`, attente de 3 s au plus), puis marquée « À
confirmer ».

### La garde de `data/` (S230)

`data/breweries.json` doit être exactement le fichier fourni le 15/10 (relu
dans git, empreinte fixée), auquel on rejoue les accords écrits de Cédric
(`curation/accords/`). `outils/garde-donnees.ts` le vérifie en CI à chaque
envoi sur une PR et sur `main` ; `.github/CODEOWNERS` désigne Cédric pour `data/` et les
accords, sans imposer sa revue (sa décision du 31/10, #209). La même garde
refuse un événement qui n'est pas dans un lot `curation/*-evenements.json`
avec les mots lus (S417).

## 3. Le code

- **`src/core/`** : la logique pure, sans DOM, en TDD (`tests/unit/`).
  - L'écran : schéma (`schema.ts`), recherche, distances, origine,
    préférences, horaires, fiche, bières, itinéraire, tournée, partage,
    filtres, signalement, sauvegarde, persistance, nouveautés, QR.
  - La curation : `curation.ts` (lots, `appliquerLot`), `regle.ts` (la
    règle du 18/10), `garde-donnees.ts`, `candidats.ts`, `decouverte.ts`,
    `osm-france.ts`, `osm-etiquettes.ts`, `completude.ts` (S295),
    `requetes.ts`, `sonde.ts`.
- **`src/*.tsx`** : l'interface React.
  - `App` tient l'état.
  - Les propositions de recherche (S810) : `usePropositions.ts` décide quoi
    proposer et charge `core/propositions` à la demande ;
    `PropositionsDepart.tsx`, chargé à part dès l'ouverture, l'affiche ;
    `App` fait les gestes et tient la région `status`.
  - La liste et la fiche : `Liste`, `Contact`, `Horaires`, `YAller`,
    `Bieres`, `LienExterne` (tout lien sortant, S295), `EnFrancais` (les
    textes des fiches quand l'interface est en anglais, S295).
  - La carte : `Carte` (MapLibre, chargée à l'approche par
    `CarteDifferee`).
  - Le reste : `PointDeDepart`, `ChampOuQuoi`, `MesFavoris`,
    `FiltreType`, `Sauvegarde`, `Affichette`, `ImageTournee`, `Installer`,
    `MiseAJour` ; les crochets dans `crochets.ts`.
- **`src/stockage.ts`** : IndexedDB (`mousse-de-poche`, magasin
  `reglages`). Il garde les réglages, les favoris, les visites et
  les notes ; jamais la position, seulement le choix « autour de moi ». Ils
  passent d'un onglet à l'autre par `BroadcastChannel`. Le thème a un
  miroir dans `localStorage` (`src/theme.ts`), lu avant le premier rendu.
- **`public/sw.js`** : le service worker.
  - Le précache est complet ou rien (`build/precache-sw.ts`) ; un fichier
    haché déjà dans un cache précédent est repris sans réseau (S295). Seules
    les communes de France peuvent manquer : reconnues à leur contenu, elles ne
    se redemandent que si elles ont changé (S803, #617).
  - Un fichier haché déjà en cache est rendu sans réseau (S559).
  - Pour le reste, le réseau d'abord, mais 4 s au plus quand le cache a le fichier
    (S295) ; repli sur le cache en cas de 404.
  - Un fichier du précache n'est jamais réécrit en service. Une page neuve
    n'est rendue qu'avec ses scripts et ses styles ; sinon la version gardée,
    entière, s'ouvre (S787, #601).
  - Une page statique ni gardée ni joignable ouvre `hors-ligne.html` (S803).
  - Les tuiles : 600 au plus, la moins récemment vue part la première. Passé
    l'`Expires` de son serveur, une tuile est rendue puis redemandée ; sans
    réseau, elle reste (S803).
  - « Tout effacer » (`src/cacheTuiles.ts`) retire les tuiles et ce qui dit la
    région consultée (communes par département, pages de brasserie et de
    département déjà vues) ; le précache reste (S787, #609).
  - Un bandeau dit qu'une nouvelle version est prête.

## 4. Les frontières de confidentialité

Ce qui part sur le réseau (vérifié par `tests/e2e/securite.spec.ts` et
`docs/AUDIT.md`) :
- **les tuiles** `tile.openstreetmap.org`, au zoom 14 au plus : la zone,
  à quelques kilomètres près ;
- **la liste des communes de la région du point de départ**, demandée à ce
  site ; avec « Autour de moi », sans départ choisi ou quand une recherche ne
  trouve rien, le fichier de toute la France, le même
  pour tous (`src/communesFrance.ts`) ;
- **les liens sortants** que la personne touche (Y aller, signaler,
  partager, une note sur OpenStreetMap) : ils ne portent que la fiche.

Rien d'autre. La politique de sécurité du contenu (`build/csp.ts`) ne
permet aucun autre hôte.

**Condition posée à S294** (revue d'architecture S295, AR3) : charger les
fiches par département ne doit rien dire de la position. Avec « Autour de
moi », l'ensemble et l'ordre des fichiers demandés ne dépendent pas de la
position (tout par le précache, ou un ordre fixe). Un e2e compare les
requêtes pour deux positions éloignées et les trouve identiques. La fixture
`tests/e2e/position.ts` ne cherche que des coordonnées : elle ne verrait
pas une requête `/donnees/69.json`. Le découpage se fait **au build**
(AR8) : `data/breweries.json` reste la source relue et gardée.

**Fait en S294 (20/10)** : deux parts seulement. Le premier écran porte la
région de Brignais (Auvergne-Rhône-Alpes) ; la suite, tout le
reste, est **un seul fichier, le même pour tous, toujours demandé** juste
après le premier rendu. La condition est tenue par construction, et
`tests/e2e/fiches-en-deux.spec.ts` compare les requêtes depuis Lyon et
depuis Brest (vu rouge quand la suite dépend de la position).

## 5. La qualité, mécanique

- **La porte** : lint, `tsc -b`, vitest, garde de `data/`, build, Playwright (Pixel 7). Elle
  tourne dans le hook avant chaque commit (`.claude/hooks/`) et dans la CI
  (`.github/workflows/ci.yml`).
- **Après le déploiement** : `tests/e2e/page-deployee.spec.ts` sonde la
  page publiée.
- **Les agents** :
  - `relecteur-adverse` ;
  - un agent par persona de `docs/PERSONAS.md`, angles de revue compris
    (`relecteur-de-workflows`, `contributrice-externe` ; table dans
    `AGENTS.md`, S353) ;
  - `relecteur-de-promesses` ;
  - `chasseur-de-jumeaux` ;
  - `verificateur-de-tests` ;
  - `verificateur-de-brasserie`.
- **Les skills** :
  - `porte` ;
  - `revue-sprint` ;
  - `revue-globale` ;
  - `lot-de-curation` ;
  - `veille` ;
  - `preparer-story` ;
  - `campagne-departement`.
