# Direction artistique v3 : une seconde voie, « la borne et la bouteille »

**Tranché le 26/12 : voie A, « L'étiquette » (`docs/DECISIONS.md`, S451).** Ce fichier reste comme trace de la voie B et des mesures du second audit.

Demande de Cédric du 26/12 : « Tu peux proposer un meilleur design system et une DA meilleur ». Ce fichier propose ; rien n'est appliqué. Le design system en place reste `docs/DESIGN.md` (« cuivre et houblon », v2, choisi le 16/10).

Deux sessions ont reçu cette demande le même jour. L'autre a écrit l'audit `docs/AUDIT-DESIGN-UX-2026-12-26.md` (PR #482) et propose de faire évoluer la direction actuelle : « L'étiquette » (#475), appelée ici voie A. Ce fichier ajoute une voie B, en rupture, et les mesures d'un second audit indépendant (en annexe). Le choix revient à Cédric, sur maquette (#475).

Maquette des deux écrans et de la planche du système (voie B) : un canevas privé de Cédric, « Mousse de Poche — proposition de direction artistique v3 », lié dans la PR qui apporte ce fichier.

## Ce que les deux voies ont en commun

Ces points ne dépendent pas du goût ; l'audit les mesure. Ils se font dans l'une comme dans l'autre.

| # | Changement | Mesure de l'annexe |
|---|---|---|
| 1 | Un seul habillage pour l'application, les pages par département et les pages par brasserie : mêmes jetons, même en-tête, mêmes polices | 6 |
| 2 | Quatre tailles de texte (14, 16, 20, 28 ou 30 px) et trois graisses, au lieu de dix tailles et six graisses ; le corps à 16 px | 4 |
| 3 | La couleur de marque ne dit que « marque » et « action » ; la sélection et l'état passent en neutre ; « À confirmer » en retrait plutôt qu'en alerte | 7, 3 |
| 4 | Trois niveaux de bouton nommés (plein, trait, texte) et un bouton-icône ; un seul bouton plein par écran | 8 |
| 5 | Des lignes compactes dans la liste : la citation de la source se lit dans la fiche | 1, 3 |
| 6 | L'état d'ouverture en deuxième ligne de chaque brasserie et en bandeau de fiche, « Horaires inconnus » compris | (S434, S435) |
| 7 | Le départ en une puce une fois connu ; une barre du bas Liste, Carte, Carnet (#342) | 1, 10 |

## Voie A : garder « cuivre et houblon », le finir (« L'étiquette », #475)

C'est la recommandation des deux audits : l'identité tient, elle s'arrête à l'en-tête. On garde le cuivre, le papier crème, Fraunces sur les noms, et on applique les sept points ci-dessus. Le détail (palette, rayons, échelle) est dans `docs/AUDIT-DESIGN-UX-2026-12-26.md`. Le logo (#340) donne le trait des pictogrammes.

- Pour : aucun risque de marque, les contrastes et les références visuelles bougent peu, le travail de S395 à S401 est gardé tel quel.
- Contre : crème, serif à fort contraste et accent terre cuite forment aujourd'hui le style le plus répandu des sites récents ; l'application se confond avec eux. L'orange « À confirmer » reste voisin du cuivre (1,11:1), il faut le changer de toute façon.

## Voie B : « la borne et la bouteille »

Partir de ce que l'application fait de singulier : dire à combien de kilomètres on peut boire une bière, et si c'est ouvert.

**La borne.** La borne kilométrique des routes de France, chapeau coloré sur pierre blanche, devient le signe de chaque brasserie. Elle porte la distance en gros chiffres ; son chapeau prend la couleur de la catégorie, toujours doublée de son libellé. Elle remplace trois éléments d'aujourd'hui : la pastille de distance, le liseré coloré à gauche des cartes et le point de catégorie. Sur la carte, le marqueur peut reprendre sa silhouette (#364).

**La palette.** Le verre d'une bouteille plutôt que le cuivre d'un comptoir.

| Jeton proposé | Clair | Rôle | Remplace |
|---|---|---|---|
| `--bouteille` | `#12261E` | encre, en-tête | `--encre`, `--entete-debut`, `--entete-fin` |
| `--verre` | `#EEF2EC` | fond de page | `--papier` |
| `--mousse` | `#FFFFFF` | listes, fiches | `--blanc-carte` |
| `--blonde` | `#F2B705` | l'action principale, une par écran | `--cuivre` (action) |
| `--filet` | `#C9D3CB` | séparateurs | `--gris-vert-clair` |
| `--capsule` | `#B3261E` | fermée, erreur | (nouveau) |

Les cinq couleurs de catégorie ne changent pas. Contrastes à mesurer avant tout code (§6sexies) : encre sur verre et sur blonde, encre douce sur verre, chaque catégorie sur blanc ; à l'œil ils passent, aucun n'est encore calculé. Le thème sombre (fond bouteille très sombre, même blonde) reste à dessiner et à mesurer.

**La typographie.** Bricolage Grotesque, en largeur resserrée, pour les noms et les titres : dessinée en France, du caractère en grande taille, et un nom long tient sur une ligne de téléphone. Atkinson Hyperlegible Next pour le texte : conçue pour la basse vision (0 et O, 1 et l distincts), c'est la promesse « lisible à vélo, en plein soleil » tenue par la lettre. Les deux sont libres (OFL) et se servent depuis le site, comme Fraunces et Inter aujourd'hui : aucune ressource tierce. Leur poids est à mesurer contre le budget du premier écran (208 000 octets) avant de s'engager.

**Les formes.** Des lignes séparées par un filet, pas des cartes arrondies à ombre. Rayon 6 px pour les boutons et les encadrés, la pilule pour les seuls filtres, le chapeau rond pour la seule borne.

- Pour : une image qui n'appartient qu'à ce produit ; cinq brasseries au premier écran de la maquette contre une et demie mesurée aujourd'hui ; le jaune ne se confond avec aucune catégorie.
- Contre : c'est une rupture, donc toutes les références visuelles et les captures du README à refaire, le logo (#340) à redessiner dans ce trait, l'image d'aperçu et l'affichette aussi ; le thème sombre et les contrastes ne sont pas encore prouvés.

## Comment s'y prendre, quelle que soit la voie

1. Les points communs 1, 2 et 4 d'abord : ils se font sans choisir, et préparent les deux voies (les jetons sont déjà en une couche depuis S396). Le point 1 est commencé : S442 (#470).
2. Le choix de Cédric : A, B, ou B pour la borne seulement sur la palette de A.
3. Si B : une story pour les jetons et les polices (un seul fichier, `src/index.css`, plus les pages statiques), contrastes mesurés d'abord ; puis la ligne de liste avec la borne ; puis la fiche ; puis le logo et les images.

## Questions à Cédric

- Voie A, voie B, ou la borne seule sur la palette actuelle ?
- La liste en lignes compactes, sans la citation de la source : d'accord ? (Elle reste dans la fiche.)
- « À confirmer » en retrait (gris, compact) plutôt qu'en orange : d'accord ?

## Annexe : mesures du second audit (26/12)

Audit en lecture seule par un agent, sur l'application construite depuis `main` avec la PR #460 : 60 captures, téléphone 390×844 et ordinateur 1440×900, clair et sombre. Les captures ne sont pas dans le dépôt. Ce qui recoupe l'audit de la PR #482 n'est pas redit ; voici ce qu'il ajoute ou confirme par un chiffre.

| # | Mesure | Issue |
|---|---|---|
| 1 | Téléphone : la première brasserie commence à 482 px sur 844 (57 %) ; la barre du compte prend 73 px de plus ; une seule brasserie entière | #472 |
| 2 | Ordinateur, 1440×900 : la première brasserie commence à 609 px (68 %) ; « Plus de filtres » est ouvert par défaut et prend 497 px | #346 |
| 3 | Liste autour de Brignais : 23 lignes sur 45 sont « À confirmer » (51 %) ; une ligne fait 186 px en moyenne (153 à 279) | #472 |
| 4 | 62 % des textes rendus sont à 13,6 px (445 nœuds sur 719, liste et filtres ouverts) ; le corps de 15 px n'en fait que 30 % ; six graisses à l'écran | #475 |
| 5 | Fiche : cinq actions sur quatre rangées (200 px) ; titres de section à 16 px pour un corps de 15 ; « Y aller » deux fois | #473 |
| 6 | Pages statiques : trois en-têtes, dix tailles de texte avec l'application, liens du sommaire des départements de 17 px de haut (98 sur 99 sous 24 px) | #470, S442 |
| 7 | Le cuivre porte quatre sens (marque, action, sélection, focus) ; les six puces de filtre cochées ont le même fond | #471, #475 |
| 8 | 10 styles de contrôle au premier écran, 15 fiche ouverte ; le bouton de l'affichette sortait en Arial 13,3 px | #473, S442 |
| 9 | Pied de page : 6 333 px sur téléphone quand « Quoi de neuf ? » est ouvert | PR #480 |
| 10 | Carte : elle commence à 9 391 px sur 10 781 sur téléphone | #342 |

Mesuré et sans défaut : contrastes de texte (tous au-dessus de 6:1, clair et sombre), cibles des actions de la fiche (44 px), quatre rayons, quatre ombres.
