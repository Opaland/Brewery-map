# Design system — « L'étiquette » (v3, S454), né de « cuivre et houblon » (v2, S28)

Demande de Cédric du 16/10 : « changement de design system », « la rendre
sexy ». Ce fichier dit les choix. Le code fait foi : `src/index.css`,
section « Design system v2 ».

## Intention

Un bistrot cuivré plutôt qu'un formulaire. Chaleureux sans être criard, et
lisible à vélo, en plein soleil. La marque est le cuivre ; les cinq
catégories de vente gardent leurs couleurs et leurs contrastes, mesurés
depuis S18.

**« L'étiquette » (S454, choix de Cédric du 26/12, `docs/DECISIONS.md`).**
Une étiquette de bouteille imprimée : du papier, de l'encre, un seul cuivre.
- Le cuivre ne dit plus que la marque et l'action principale ; la sélection
  (case cochée, raccourci actif, ligne ouverte) se dit à l'encre.
- Un filet d'un pixel à la place des ombres ; l'ombre reste à ce qui flotte
  (la liste des communes, l'aperçu de la carte, le lien d'évitement).
- La forme dit la catégorie autant que la couleur : « À confirmer » est un
  anneau creux.
- L'en-tête est d'un cuivre uni ; le dégradé de la marque reste aux images
  (tournée, aperçu de partage).
- Rayons : 10 et 14 px, la pilule pour les puces et les boutons.

Les lignes compactes sont livrées (S486 : la citation dans la fiche, la raison
d'un « À confirmer » sur deux lignes depuis S798), la barre du bas aussi (S495). Le reste de la proposition (tailles de texte en quatre pas,
sélecteur de moment) est dans
`docs/AUDIT-DESIGN-UX-2026-12-26.md` et viendra par stories.

## Jetons

Les couleurs ne s'écrivent que dans les jetons : une couleur littérale
ailleurs dans `src/index.css` fait rougir `tests/unit/jetons-css.test.ts`,
qui vérifie aussi que ce tableau cite chaque jeton de couleur du CSS, et
aucun qui n'y soit pas (S395, #339), et que chaque valeur chiffrée des
tableaux ci-dessous est celle du CSS, dans sa colonne (S775). Depuis S396, les jetons tiennent dans
un `:root` clair et un bloc sombre, et sept composants n'ont qu'une règle
(`.ligne`, la ligne ouverte, `.fiche`, `.compte`, `.categories` et ses
cases) ; hors `@media`, aucun sélecteur n'ouvre deux règles (S397, #359).

### Thème

| Jeton | Clair | Sombre | Usage |
|---|---|---|---|
| `--papier` | `#f7f1e6` | `#14100c` | fond de page |
| `--blanc-carte` | `#fffdf8` | `#1e1914` | cartes, champs |
| `--encre` | `#211a13` | `#f1e9dc` | texte, sélection (15,29:1 et 15,71:1 sur le papier) |
| `--encre-douce` | `#5a4f43` | `#bfb3a2` | texte secondaire (7,09:1 et 9,18:1) |
| `--gris-vert-clair` | `#cdbfa9` | `#4a4036` | le filet : bords et séparateurs |
| `--cuivre` | `#9c4a17` | `#e38a4c` | marque, bouton principal |
| `--cuivre-vif` | `#c0652a` | `#f0a066` | anneau de focus |
| `--cuivre-pale` | `#f6e6d6` | `#3a2617` | fond de la distance, fonds de survol des boutons |
| `--cuivre-appuye` | `#7a3410` | — | bouton principal survolé, en clair seulement (en sombre, le survol prend `--cuivre-vif`) |
| `--texte-sur-cuivre` | `#fff` | `#1a120b` | texte posé sur le cuivre |
| `--bord-champ` | `#8c7d6b` | `#8a7d6d` | bord des champs (3:1 au moins) |
| `--attention-fond` | `#fdf6e3` | `#332c16` | encadré d'avertissement |
| `--attention-bord` | `#a67c00` | `#d9a400` | bord de l'encadré d'avertissement, 3:1 (S566) |
| `--ombre`, `--ombre-forte` | ombres brunes | ombres noires | ce qui flotte seulement (S454) |

### Catégories de vente

Jamais seules : chaque pastille a son libellé en clair ; 3:1 au moins
contre le fond (WCAG 1.4.11), mesuré par `tests/e2e/accessibilite.spec.ts`.
Sur la carte, dont le fond reste clair, `.carte` et `.legende-carte` reprennent
les valeurs claires ; `tests/unit/couleurs-carte.test.ts` tient cette copie
d'accord avec le thème clair. Les pages statiques (`public/pages.css`,
S485) en portent une autre copie, dans les deux thèmes, tenue d'accord et
mesurée à 3:1 par `tests/unit/pages-css.test.ts`. Deux
exceptions, connues : sur autoroute et voie rapide, les catégories tombent à
2,2 à 3,2:1 (`tests/unit/couleurs-carte.test.ts`, BACKLOG) ; dans la légende
en thème sombre, la couleur seule descend à 2,46:1 (`--cat-4`), et c'est son
bord blanc de 2 px (`--marqueur-bord`) qui la détache du fond.

| Jeton | Clair | Sombre | Catégorie |
|---|---|---|---|
| `--cat-1` | `#2e7d32` | `#7bc67e` | acheter et consommer sur place |
| `--cat-4` | `#6a3d9a` | `#c7a6ec` | consommer sur place seulement |
| `--cat-2` | `#1d5f9a` | `#7fb6e8` | acheter seulement |
| `--cat-3` | `#5f6368` | `#b0b4b8` | pas de vente |
| `--cat-0` | `#a35200` | `#f0a050` | à confirmer |

### En-tête, carte, impression

Ces couleurs ne suivent pas le thème.

| Jeton | Valeur | Usage |
|---|---|---|
| `--entete-fin` | `#9c4a17` | aplat de la marque : l'en-tête (S454), la couleur du thème du navigateur (S508), l'image de la tournée et celle d'un lien partagé (S611), où il est recopié en dur (un test les tient d'accord) ; texte blanc : 6,17:1 |
| `--texte-sur-entete` | `#fff` | texte et focus de l'en-tête |
| `--entete-voile`, `--entete-voile-bord` | blanc à 14 % et 55 % | boutons de l'en-tête |
| `--voile` | `rgba(20, 14, 8, 0.55)` | ce qui est derrière un panneau modal (l'aide, S640) |
| `--carte-encre` | `#241c14` | texte et anneaux sur la carte (l'encre de la v2, gardée : la carte a son propre fond, #364) |
| `--carte-focus` | `#7a3410` | marqueur choisi |
| `--marqueur-bord` | `#fff` | bord des marqueurs et des pastilles |
| `--fond-pale` | `#fff` | fond d'un marqueur pâle : pas annoncée ouverte au moment choisi |
| `--ombre-marqueur` | ombre noire | marqueurs |
| `--groupe-fond`, `--texte-sur-groupe` | `#7a3410`, `#fff` | marqueur d'un groupe |
| `--depart-fond`, `--depart-bord` | `#fff`, `#1e2b23` | point de départ : un anneau sous les marqueurs, qui les déborde (S564) |
| `--impression-fond`, `--impression-encre` | `#fff`, `#000` | affichette imprimée |

### Formes

| Jeton | Valeur | Usage |
|---|---|---|
| `--rayon-sm` / `--rayon-md` / `--rayon-lg` | 4 px / 10 px / 14 px | groupe dans la légende / champs, lignes, groupes de la carte / cadres |

### Tailles de texte

Six pas, et rien d'autre à l'écran (S396, même test). L'affichette imprimée
garde ses points.

| Jeton | Valeur | Usage |
|---|---|---|
| `--taille-1` | 0,85 rem | texte secondaire, puces, badges, compte sur écran bas |
| `--taille-2` | 0,9375 rem | corps du texte, intitulés et sous-titres (h5) de la fiche |
| `--taille-3` | 1 rem | compte, sous-titre, titres de la fiche, légendes des blocs |
| `--taille-4` | 1,25 rem | nom d'une brasserie, « Point de départ » à choisir |
| `--taille-5` | 1,5 rem, 1,25 à 360 px de large | nom de l'application sur téléphone |
| `--taille-6` | 2 rem, 3 % de la largeur entre 900 et 1066 px | nom de l'application sur ordinateur |

### Espacements

Six pas : marges, retraits et écarts n'écrivent pas de longueur en dur, sauf
0, ±1 px pour compenser un bord, ou un `calc()` qui part d'un pas (S396).

| Jeton | Valeur |
|---|---|
| `--espace-1` | 2 px |
| `--espace-2` | 4 px |
| `--espace-4` | 8 px |
| `--espace-6` | 12 px |
| `--espace-7` | 16 px |
| `--espace-8` | 24 px |

- **Typographie** : Fraunces pour les titres, les noms de brasseries et le
  compte ; Inter pour le reste. Les deux sont hébergées par l'application
  (OFL), sous-ensemble latin seulement, soit environ 85 Ko.

## Composants

- **Boutons : trois allures** (S463, chacune écrite une fois dans
  `src/index.css`). **Principal** (« Autour de moi », la tournée,
  l'affichette, « Appeler ») : pilule pleine au cuivre. **Secondaire** (tous
  les autres) : pilule à bord d'encre, fond `--blanc-carte`. **Lien** :
  souligné, sans boîte. Deux cas à part : les boutons de l'en-tête, en voile
  sur le cuivre (« Aide » y est un lien souligné sur téléphone), et un raccourci de catégorie actif, plein à l'encre (un
  état, pas une allure ; en couleurs forcées, à l'encre du système, S775). Une forme à part : la **tuile** (S646), l'icône
  au-dessus d'un mot, pour les actions secondaires d'une fiche. Aucun bouton ne prend la couleur d'une catégorie.
- **Repli** (S465) : une seule boîte pour le titre, écrite une fois : cible de
  44 px, triangle du navigateur, hauteur de ligne qui suit le texte (20 px au
  moins). Un repli qui titre une partie de la page (« Plus de filtres »,
  « Quoi de neuf ? ») est en gras ; celui de la confidentialité est en
  `--encre-douce`.
- **Panneau modal** (l'aide, S640, `src/PanneauAide.tsx`) : `dialog` du
  navigateur, 40 rem au plus, fond `--papier`, derrière lui `--voile` ; titre
  et « Fermer » collés en haut ; six replis. « Retour », Échap et un toucher à
  côté le referment seul ; la page ne défile pas derrière.
- **Champ** (recherche, listes, note) : bord de 1,5 px `--bord-champ`, rayon
  de 10 px, fond `--blanc-carte`, écrit une fois.
- **Ligne de liste** : un cadre au filet, bande de 6 px à la couleur de sa
  catégorie. « À confirmer » est rayé : son orange se confond avec le cuivre
  (1,11:1), il faut donc un second indice que la couleur (WCAG 1.4.1).
- **Fiche** : continue la ligne ouverte, bord à l'encre, apparition de 180 ms,
  sans animation si l'on demande moins de mouvement.
- **Trois zones** (S565) : dès que la page fait 54 em (S741), filtres à gauche
  (20 rem, leur propre défilement), liste au milieu, carte et légende à
  droite, collées ; le compte sous la liste seule. En dessous, et à 200 % de
  texte, les filtres en colonnes au-dessus de la liste et de la carte.
- **Catégories** : des puces en grille de deux colonnes ; ce sont toujours de
  vraies cases à cocher.
- **Barre des écrans** (S495, téléphone seulement) : Liste · Carte · Mon
  carnet, fixée au bas de l'écran, trois parts égales, l'icône sur le
  libellé. L'écran montré : libellé à l'encre, en gras, filet de 3 px
  au-dessus (jamais la couleur seule). Des boutons dans une navigation, avec
  `aria-current`. Sa hauteur est mesurée : la page et la barre du compte se
  posent au-dessus.
- **Mon carnet** (S495, S562) : un résumé et l'ordre, puis une entrée par
  brasserie gardée, séparées d'un filet ; nom, commune et distance, état du
  moment, ce qu'on peut y faire avec ses réserves (`Badge`, partagé avec la
  liste), « Favori », « Visitée le… », la note en entier. « Voir la fiche »
  à côté du nom, en bas de l'entrée quand la place manque ; en dernier dans
  l'ordre de lecture. Fermées définitivement en dernier. Dessous : partage, tournée, ce qui est gardé.
- **Filtres rapides** (S618) : « Ouvert », « Boire sur place », « Acheter »,
  hors du repli, sur une rangée dès 360 px ; plein à l'encre quand actif.
  « Ouvert » est le « Maintenant » de « Quand ? », pas un second réglage.
- **Quand ?** (S487) : en tête de « Plus de filtres », les mêmes puces, en
  ligne qui se replie ; ce sont de vrais boutons radio, le choix se dit par
  le bord à l'encre. Avec un moment, la liste porte un titre par groupe
  (quatre au plus, « Fermées définitivement » en dernier), à la police des
  titres, sous un filet à l'encre, son nombre en encre douce ; la fiche et
  ses parties descendent alors d'un niveau de titre (`src/Titre.tsx`).
- **Par où commencer ?** (S488) : sans départ choisi, ce bloc est seul entre
  l'en-tête et le pied de page. « Autour de moi » est le seul bouton plein ;
  la commune, le département et le nom sont des champs déjà ouverts ;
  « Partir de Brignais (69) » vient en dernier, en bouton secondaire.
- **Compte** : une barre collée au bas de l'écran, au-dessus de la barre des écrans. Sous 700 px de hauteur,
  elle reste collée, plus fine et sur une ligne (revue adverse S28) ; plus
  haute qu'un quart de l'écran (texte agrandi), elle se décolle (S304).

## Ce qui ne change pas

Les cibles de 44 px, les contrastes mesurés par
`tests/e2e/accessibilite.spec.ts`, l'ordre de lecture, et aucune ressource
tierce (CSP).
