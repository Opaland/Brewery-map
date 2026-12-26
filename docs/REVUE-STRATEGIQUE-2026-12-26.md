# Revue stratégique du 26/12/2026 : l'application doit-elle prendre un virage ?

Demande de Cédric du 26/12 : regarder si l'application doit prendre un virage, ou tout changer, et ce qui manque d'évident ; puis faire avancer l'application.

**Réponse courte.** Ne rien refaire : le produit est fini et sain. Mais changer de cap. Depuis deux mois, l'effort va aux fonctions et à la méthode ; ce qui manque est ailleurs : **des personnes qui trouvent l'application**, **des fiches qui répondent à la question**, et **des fiches qui restent vraies**. Refaire l'application ne résoudrait aucun des trois.

## Comment cette revue a été faite

Quatre regards indépendants, le 26/12, sur `main` (commit `301450c`, 975 fiches), plus le mien sur l'écran :

- une persona nouvelle, **Nora** (34 ans, Nantes, reçoit un lien, accorde 60 secondes), sur un téléphone émulé, depuis Nantes, Lille et Die ;
- un audit de **découvrabilité** : ce qu'un moteur de recherche lit ;
- une mesure des **données** : ce que les fiches disent, et leur âge ;
- un regard d'**architecte sans attache** : le poids du procédé, le code, les plafonds.

Chaque chiffre ci-dessous sort d'un script ou d'une commande lancés ce jour-là sur le dépôt. Aucun entretien, aucune mesure d'usage : il n'en existe pas (c'est l'un des constats).

## Les constats

### 1. Personne ne peut tomber sur l'application

- Le site publié n'avait qu'une page, `index.html` : 3 223 octets, sans aucun nom de brasserie, de commune ni de département lisible sans JavaScript.
- Ni plan du site, ni page par brasserie ou par département. Une fiche partagée (`#fiche=<nom>`) affiche l'aperçu générique de l'accueil.
- Aucun signe d'usage extérieur : aucun signalement reçu, aucune étoile, toutes les issues viennent du propriétaire. Rien ne mesure les visites, par choix (« zéro traceur »).
- Le plan de diffusion (`docs/MARKETING.md`) est manuel et rien n'y est consigné comme fait.

### 2. La promesse est tenue pour un tiers des fiches

La promesse : « avant de faire 20 km, savoir si on peut y boire une bière ».

| Mesure | Fiches |
|---|---|
| Fiches | 975 |
| « À confirmer » | 356 |
| Lieux d'accueil (catégories 1, 2, 4) | 606 |
| … avec des horaires | 323 |
| Avec des bières | 197 |
| Placées au centre de leur commune | 354 |

Autour des grandes villes, à 15 km à vol d'oiseau, les lieux où boire sur place dont l'horaire du samedi est connu :

| Paris | Lyon | Lille | Nantes | Marseille | Bordeaux | Strasbourg | Rennes | Toulouse |
|---|---|---|---|---|---|---|---|---|
| 4 | 5 | 6 | 3 | 2 | 1 | 1 | 1 | 0 |

Trois gisements se rattrapent **sans nouvelle recherche** :

- 14 fiches « À confirmer » ont déjà une grille d'horaires d'accueil ; une quinzaine disent en toutes lettres qu'on y boit. Elles restent en catégorie 0 parce que la vente à emporter n'est pas dite, alors que la catégorie 4 (« Consommer sur place seulement ») existe depuis S368.
- 17 fiches attendent le premier lancement du workflow des grilles d'horaires (S402).
- 314 des 356 « À confirmer » ont une source déjà notée, donc relisible.

### 3. Les fiches vont toutes vieillir en même temps

- 606 fiches ont été vérifiées en octobre, 266 en novembre, 74 n'ont pas de date.
- La veille mensuelle relit 20 fiches par mois : **un tour complet des fiches établies prendrait 62 mois**.
- Au 1er mai 2027, 680 fiches auront plus de six mois ou aucune date.
- L'application dit « vérifiée le », mais rien ne prévient quand cette date devient ancienne.

### 4. Les soixante premières secondes

Parcours de Nora, à Nantes :

- Elle arrive sur « 45 brasseries à moins de 30 km de Brignais », sans explication.
- Elle tape « Nantes » dans « Une commune » : seule proposition, « Nantes-en-Ratier (38) ». Elle cale. *(Corrigé ce jour : S433.)*
- La liste commence à un écran et demi ; aucune carte entière n'est visible après le choix d'un départ.
- Les lignes disaient « Fermé au public maintenant », sans dire quand ça rouvre. *(Corrigé ce jour : S434.)*
- Le tri est la distance seule : autour de Nantes, les deux lieux les plus proches sont « À confirmer ».
- Sans géolocalisation : quatre touches, une saisie et deux défilements avant la première réponse utile.

### 5. Le procédé pèse plus que le produit

| Zone | Lignes |
|---|---|
| Code de la page (atteignable depuis `main.tsx`) | 9 903 |
| Tests | 19 190 |
| Documentation (274 fichiers, dont 197 stories) | 28 792 |
| Curation (1 898 fichiers) | 292 373 |

- `CLAUDE.md` et `AGENTS.md` font 48 ko, lus à chaque session ; l'« état de reprise » est un journal de deux mois.
- `src/App.tsx` : 1 366 lignes, 29 états, 40 % de plus qu'à la revue d'architecture du 17/10.
- Un quart du code de la page et un tiers des tests e2e servent la périphérie : carnet, notes, image de tournée, QR, affichette, sauvegarde, mot du mois.
- 128 ko de fiches d'Auvergne-Rhône-Alpes sont dans le premier écran de tout le monde, parce que le départ par défaut est Brignais.
- La chaîne « IA dans Actions » compte trois workflows ; un seul a tourné, et le mot du mois de décembre échoue à sa propre grille.

## Le virage proposé

Passer de « construire » à **« faire trouver, faire répondre, tenir à jour »**. Geler les fonctions nouvelles tant que les trois chantiers ci-dessous n'ont pas avancé.

| Chantier | But | Premier pas | Qui |
|---|---|---|---|
| **A. Trouvable** | qu'une recherche « brasserie artisanale + lieu » mène ici | pages par département (fait ce jour, S432) ; puis une page par brasserie | agents ; l'identifiant stable attend Cédric (question 1) |
| **B. Répondre** | faire monter la part de fiches utiles, d'abord dans les villes | la règle de la catégorie 4 (question 2) ; lancer les grilles (question 3) ; campagnes « horaires » sur les neuf villes | Cédric décide, agents exécutent |
| **C. Tenir à jour** | qu'une fiche ancienne se voie et se relise | afficher l'âge de la vérification ; recontrôler chaque mois les sources déjà notées avec `controler`, sans agent ni recherche | agents |
| **D. Premier contact** | une réponse utile en dix secondes | un départ qui n'est pas Brignais (question 4) ; « ouvert maintenant » comme tri | Cédric décide du départ |
| **E. Alléger** | des sessions moins chères, un code qui se lit | état de reprise réduit à l'état courant ; outils de curation hors de `src/core` ; `App.tsx` découpé | agents, sur son accord (question 5) |

Ce qui **ne** change pas : rien d'inventé, la position ne quitte jamais le navigateur, ni compte ni traceur, JSON dans git et GitHub Pages. Aucun de ces invariants n'est un plafond pour les chantiers A à E.

## Ce qui a été fait ce jour

- **S434** : la ligne de liste dit « jusqu'à 22 h » quand c'est ouvert, et « ouvre aujourd'hui à 15 h » quand c'est fermé.
- **S432** : une page par département, lisible sans JavaScript, avec un index et un plan du site ; l'application y mène par son pied de page.
- **S433** : sans départ choisi, « Nantes » trouve Nantes (44).

## Les questions à Cédric

1. **L'identifiant stable (#192).** J'ajoute un champ `id` aux 975 fiches, de la forme `<département>-<commune>-<nom>`, figé une fois pour toutes (aucune collision aujourd'hui) : oui ou non ? Il débloque la page par brasserie (#380), et protège favoris et liens partagés d'un renommage.
2. **La catégorie 4 pour les « À confirmer » qui accueillent.** Quand la source déjà notée établit qu'on y boit sur place, sans rien dire de la vente à emporter, la fiche passe-t-elle en « Consommer sur place seulement » ? Une trentaine de fiches, relues une par une, listées dans la PR.
3. **Lancer le workflow des grilles d'horaires** (`grilles-horaires.yml`, à la main, par toi) : 17 fiches prêtes.
4. **Le départ par défaut.** Garder Brignais, ou n'afficher aucune liste tant qu'un départ n'est pas choisi (« Par où commencer ? » seul) ? Le second allège aussi le premier écran de 128 ko.
5. **Alléger la méthode.** Réduire l'état de reprise de `CLAUDE.md` à l'état courant (l'historique reste dans git et `docs/SPRINTS.md`), et ne plus exiger de story pour une relance de département qui ne livre que des données : oui ou non ?
6. **Déclarer le plan du site** dans Google Search Console (un fichier de vérification à déposer, ton compte Google) : c'est aussi la seule mesure d'usage qui n'ajoute rien à la page.
7. **Un canal hors GitHub pour les brasseries (#38).** Un lien `mailto:` prérempli, sans serveur : il faut une adresse de contact, la tienne à choisir.

## Ce qui n'est pas proposé

- **Refaire l'application** ou changer de pile : aucun des manques n'en vient.
- **Un serveur** (#329, refusé le 04/12) : rien ci-dessus n'en demande.
- **Avis, notes, photos** : Nora les attend, mais ils sont hors périmètre (PRD §6) et ne se tiennent pas sans modération.
- **Les bars et caves qui ne brassent pas** : à Die, c'est la seule réponse à sa question. C'est un autre produit ; à garder comme idée, pas comme sprint.
