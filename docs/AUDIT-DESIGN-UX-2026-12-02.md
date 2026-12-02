# Audit design et UX du 02/12/2026

> Demande de Cédric du 02/12, mot pour mot : « il faudra également que tu mettes
> en place une refonte complète et graphique de l'application. L'objectif étant
> aujourd'hui que tu fasses passer un lead designer et également un UX entier
> sur l'application, que tu regardes également le design système utilisé,
> l'accessibilité des choses, la faisabilité, est-ce qu'aujourd'hui les
> informations se situent au bon endroit, les pages help au bon endroit,
> est-ce qu'aujourd'hui le workflow de travail il est facile à faire, et en
> fonction de ton audit tu crées les différents issues pour la routine. »

## Méthode

Deux relecteurs ont regardé l'application réelle : `dist/` du 02/12, servi en
local et piloté avec Playwright.

- **Un lead designer.** Il a pris 54 captures : téléphone 390×844 et ordinateur
  1280×800, thème clair et sombre, français et anglais. Il a aussi relu
  `docs/DESIGN.md` et `src/index.css`.
- **Un UX.** Il a déroulé huit parcours sur téléphone, en comptant les gestes,
  et pris 27 captures. Il a relu les personas, le PRD, le BACKLOG et les issues
  ouvertes.

Ce qu'ils n'ont pas pu voir :
- un vrai téléphone et un vrai lecteur d'écran (#58) ;
- le hors-ligne réel ;
- l'installation ;
- l'image de la tournée ;
- les tuiles de la carte (réseau coupé).

Les captures citées sont dans `docs/captures/audit-2026-12/`.

## Ce qui marche

- **Une identité reconnaissable.** Le cuivre, le titre en Fraunces et le papier
  crème donnent un ton de bistrot. Le thème sombre est soigné.
- **Une accessibilité construite et mesurée.** Cibles de 44 px, focus visible,
  contrastes chiffrés, « À confirmer » distingué autrement que par la couleur,
  mouvement réduit respecté.
- **Une liste claire.** Chaque ligne donne le nom, la commune, la distance,
  l'état du moment et la catégorie.
- **Un anglais complet** pour l'interface. Rien ne déborde à 390 px.
- **Des refus bien expliqués.** Quand la localisation est refusée, le message
  est clair et propose une commune.

## Ce qui ne va pas (vérifié)

| # | Constat | Preuve | Gravité | Personas |
|---|---|---|---|---|
| 1 | Sur téléphone, le premier écran ne montre **aucune brasserie lisible** : la première commence à 739 px sur 844, sous la barre du compte. Les distances partent de « Brignais », que personne ne connaît. | `premier-ecran-telephone.png` | bloquant | Marie, Emma |
| 2 | La **carte est au bas d'une page de 10 800 px**, après les 45 brasseries. | captures du designer, 01b | bloquant | tous |
| 3 | **Deux champs de recherche presque identiques**, l'un sous l'autre, avec les mêmes exemples. | `premier-ecran-telephone.png`, `src/App.tsx:735-790` | gênant | Marie, Inès |
| 4 | **« Gers » tapé ne trouve pas le Gers** : il montre une brasserie d'Angers. Le bon chemin (« Ou parcourir un département ») demande 3 gestes qu'il faut connaître. | `recherche-gers.png` (#294) | bloquant | Marie, Emma, Hugo |
| 5 | **Le départ choisit la mauvaise commune** : « Paris » présélectionne Paris-l'Hôpital (71), « Saint-Flour » donne Saint-Flour-l'Étang. Toute la liste est recalculée depuis la mauvaise commune, sans que l'écran le dise. | `commune-paris.png`, `src/ChoixCommune.tsx` | gênant | Emma, Marie |
| 6 | **La fiche fait 2 002 px**, soit 2,4 écrans. « J'y suis allé·e » est à 1 434 px, sous la provenance. Le bouton le plus visible est l'affichette, le moins utile au visiteur ; « Appeler » et « Y aller » sont de simples liens. La catégorie est dite deux fois. | `fiche-entiere-telephone.png`, `fiche-haut.png` | gênant | Hugo, Cédric |
| 7 | **« Plus de filtres et mes favoris » mélange tout** : filtres, carnet, tournée, sauvegarde, effacement des données, confidentialité. Déplié, il fait plus de 1 000 px. | `src/App.tsx:826-966` | gênant | tous |
| 8 | **Le résumé dit « 2 filtres actifs » sans dire lesquels**, et rien ne les remet à zéro. Les filtres sont gardés d'une visite à l'autre. | `filtres-resume.png`, `src/core/filtres.ts:40-46` | gênant | Marie, Bernard |
| 9 | **Pour garder une seule catégorie, il faut décocher les quatre autres.** Les puces cochées ont toutes la même couleur. | captures 10 (UX) et 04b (designer) | gênant | Cédric, Hugo |
| 10 | **Le carnet n'est pas un écran.** Les notes ne se relisent qu'en rouvrant chaque fiche. La tournée n'apparaît qu'à partir de 2 favoris, au fond du repli. | captures 13 et 14 | gênant | Cédric |
| 11 | **Il n'y a pas d'aide.** Les explications sont dispersées en 7 endroits. Le pied de page commence à 9 945 px. Les catégories ne sont définies nulle part, et la confidentialité tient en un pavé d'environ 150 mots. | capture 15, `src/PointDeDepart.tsx:152` | gênant | Léa, Marie, Emma |
| 12 | **Le logo n'appartient pas à la palette** : tuile vert sapin héritée de Sentiers, qui jure sur le bandeau cuivre. | `src/App.tsx:719-723`, `public/icon.svg` | gênant (refonte) | — |
| 13 | **Le design system est empilé en couches.** `.ligne`, `.fiche`, `.compte` et `.categories` sont définis trois fois chacun. On compte 67 couleurs écrites en dur et une vingtaine de tailles de texte. `DESIGN.md` ne cite ni les couleurs de catégorie, ni le logo, ni d'échelle. | `src/index.css` | gênant (dette) | — |
| 14 | **Des contrôles natifs hors palette** : boutons radio bleus, croix de recherche bleue, zoom de la carte blanc en thème sombre. | captures du designer, `index.css:658` | cosmétique | — |
| 15 | **Sur ordinateur, les filtres prennent 78 % du premier écran**, découpés en deux colonnes qui ont l'air de deux panneaux. | `accueil-ordinateur.png`, `index.css:270-290` | gênant | — |
| 16 | **L'état vide énumère 94 codes de départements.** | capture 20 | mineur | Marie, Bernard |
| 17 | **Le signalement écrit encore « Confiance : moyenne »**, un mot que l'écran ne montre plus depuis S320. | `src/core/signalement.ts:118` | mineur (faux) | une brasserie |
| 18 | **Petits défauts d'accessibilité.** Le texte d'« Appeler » est collé au bord. Le lien de source fait 19 px de haut. Le clavier traverse 24 arrêts avant la première brasserie, et aucun lien d'évitement ne mène à la liste. | captures 07, mesures | mineur | Inès, Bernard |
| 19 | **Les icônes sont des glyphes de texte** (★ ✎ ✓ ▶) ; Appeler, Y aller, Site et Partager n'en ont aucune. | captures | cosmétique | — |

## La direction proposée

1. **Une marque unifiée.** Un logo dans le cuivre, décliné en favicon, icônes de l'application et en-tête.
2. **Un design system en une couche.** Des jetons nommés par leur rôle, une échelle de 6 tailles de texte et de 6 espacements, et un `DESIGN.md` qui reflète exactement les jetons. Les tests de contraste existants servent de filet.
3. **Une structure d'application mobile.**
   - un en-tête compact de 56 px ;
   - le départ résumé en une puce (« Depuis Lyon · changer ») ;
   - une barre du bas **Liste · Carte · Mon carnet** ;
   - au moins 2 brasseries visibles dès le premier écran.
4. **Un seul champ « Où ? Quoi ? »** pour une commune exacte, un département ou un nom de brasserie, avec « Autour de moi » à côté.
5. **Une fiche qui commence par les actions.**
   - une rangée d'actions : Y aller, Appeler, Site, Favori, J'y suis allé·e, Partager ;
   - puis « En bref », puis les sections repliables ;
   - la provenance, le signalement et l'affichette dans un repli final.
6. **Une aide en un seul endroit.** Un bouton « Aide » dans l'en-tête ouvre un panneau de 6 entrées : l'application, les catégories, la confiance, les horaires, la vie privée, corriger une fiche. Un « ? » à côté de chaque badge renvoie à la bonne entrée. Le pied de page est allégé.
7. **Des catégories lisibles d'un coup d'œil.** Deux raccourcis, « Boire sur place » et « Acheter ». Des puces courtes teintées par catégorie. Un pictogramme dans chaque marqueur de la carte, en plus de la couleur.
8. **Sur ordinateur, trois zones** : les filtres à gauche, la liste au centre, la carte à droite.
9. **Une douzaine d'icônes SVG maison**, sans dépendance. Elles accompagnent les libellés et ne les remplacent jamais.

**Faisabilité.** Tout tient en CSS, SVG et réorganisation React, sans nouvelle
dépendance. Deux contraintes à respecter :
- le budget du premier écran (S294) : les icônes restent un petit sprite en ligne ;
- les tests e2e et les tests visuels, à mettre à jour sprint par sprint.

## Les issues créées

Elles se suivent dans l'ordre du tableau de `docs/BACKLOG-AUTONOME.md`, section « Refonte du 02/12 ».

- **Lot R : les défauts réparables sans décision**, d'abord.
- **Lot D : la refonte**. Chaque story montre ses captures avant et après dans la PR, pour que Cédric juge sur pièce.

| Issue | Constats | Lot |
|---|---|---|
| #333 R1 | 14, 18 (cibles) | contrôles natifs, cibles de 24 px |
| #334 R2 | 5 | nom exact de la commune d'abord |
| #335 R3 | 8 | filtres actifs nommés, « Tout afficher » |
| #336 R4 | 17 | signalement en phrases |
| #337 R5 | 16 | état vide |
| #338 R6 | 18 (clavier) | lien d'évitement |
| #339 R7 | 13 | jetons en une couche |
| #340 D1 | 12 | logo (choix de Cédric) |
| #341 D2 | 1, 3 | premier écran du téléphone |
| #342 D3 | 2, 7, 10 | barre du bas, écran du carnet |
| #343 D4 | 6 | fiche qui commence par les actions |
| #344 D5 | 3, 4 | un seul champ (rejoint #294) |
| #345 D6 | 11 | aide en un seul endroit |
| #346 D7 | 15 | ordinateur en trois zones |
| #347 D8 | 9 | catégories lisibles |
| #348 D9 | 19 | icônes SVG |
