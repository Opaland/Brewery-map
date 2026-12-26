# Audit design, UX et direction artistique du 26/12/2026

> Demande de Cédric du 26/12, mot pour mot : « Fait aussi un audit design et
> ui/ux. Tu peux proposer un meilleur design system et une DA meilleur. »

Suite de l'audit du 02/12 (`docs/AUDIT-DESIGN-UX-2026-12-02.md`) et de la revue stratégique du même jour (`docs/REVUE-STRATEGIQUE-2026-12-26.md`). Ce document ne redit pas leurs constats : il dit ce qui est réglé, ce qui reste, et ce qu'ils n'avaient pas vu.

## Méthode

Deux relecteurs ont piloté l'application construite (`main` du 26/12 plus S435), avec Playwright :

- **un lead designer, directeur artistique** : téléphone 390×844 et ordinateur 1280×800, thèmes clair et sombre ; lecture de `src/index.css` et de `docs/DESIGN.md` ; contrastes calculés ;
- **un UX** : sept parcours sur téléphone, depuis une première visite, comptés en gestes et en pixels, sans puis avec la localisation (Nantes, Paris).

Plus trois primo-visiteurs le matin (issues #462 à #465).

Non vu : un vrai téléphone, le clavier virtuel, Safari, un lecteur d'écran réel, le hors-ligne, l'anglais, le texte à 200 %, un autre jour qu'un samedi matin. Aucune durée n'a été mesurée, seulement des gestes et des pixels.

## Verdict

1. **La direction artistique tient.** Cuivre, papier crème et Fraunces font une identité reconnaissable dans les deux thèmes. Elle doit évoluer, pas changer.
2. **Le chantier prioritaire est la structure, pas la peinture** : la page unique empilée (filtres, liste, carte, pied de page) coûte un à deux écrans de défilement à chaque geste. #342 et #346 passent avant toute palette.
3. **L'écran ne sait répondre qu'à « maintenant ».** La promesse (« avant de faire 20 km ») se joue sur « ce soir » et « samedi », que rien ne permet de demander.

## Réglé depuis le 02/12 (mesuré)

| Mesure | 02/12 | 26/12 |
|---|---|---|
| Première brasserie sur téléphone | 739 px | 482 px |
| Hauteur de la fiche | 2 002 px | 1 353 px |
| « Nantes » dans « Une commune » | Nantes-en-Ratier (38) | Nantes (44) |
| Ligne fermée | « Fermé au public maintenant » | « ouvre aujourd'hui à 12 h » |
| Geste « retour », fiche ouverte | quitte l'application | referme la fiche (S435) |

## Ce qui reste, déjà connu

- Carte à 9 391 px sur une page de 10 781 px ; « Plus de filtres » déplié : 1 108 px (#342).
- Ordinateur : première brasserie à 609 px, sous 500 px de filtres (#346).
- Deux champs de recherche (#344) ; aide dispersée, pied de page de 896 px (#345).
- Logo vert sur l'en-tête cuivre : 1,63 à 2,39:1 (#340).
- Une ville tapée dans la recherche de brasseries (#463) ; le départ par défaut (#464).

## Ce que personne n'avait vu

| # | Constat | Preuve | Gravité |
|---|---|---|---|
| N1 | « Ouvertes ce week-end » avec « Boire sur place » garde un bar dont l'accueil du week-end n'est pas dit : seule sa boutique ouvre le samedi | Annecy, Brasserie La Rochoise ; `jugeCeWeekEnd` accepte l'accueil **ou** la vente (`src/core/recherche.ts`) | haute |
| N2 | Aucun moyen de demander « ce soir » ou « samedi » ; le filtre de week-end ne nomme pas le jour | parcours B : 15 → 2 lignes, puis une fiche à ouvrir par ligne | haute |
| N3 | L'aperçu d'un point de la carte ne dit ni l'ouverture ni « Y aller » | `src/Carte.tsx`, bloc de l'aperçu | haute |
| N4 | Les pages par département (S432), seules pages indexables, sont hors du design system : police du système, ni en-tête ni logo, aucune couleur de catégorie, 16 876 px pour le Rhône | capture `tel-light-7-dep69` | haute |
| N5 | Sur la carte, un groupe (`#7a3410`) et un « À confirmer » (`#a35200`) : 1,62:1, même forme ronde | contraste calculé | moyenne |
| N6 | Une puce de filtre cochée ne se distingue du papier qu'à 1,13:1 ; seule la case de 18 px dit l'état | contraste calculé | moyenne |
| N7 | Les lignes font 150 à 381 px (la citation « Ce que dit la source » entière) : trois brasseries par écran | parcours C : 23 lignes sur 6 000 px | moyenne |
| N8 | Un filtre touché ne montre pas son effet : la liste commence à 1 717 px, seul le compte change | parcours A | moyenne |
| N9 | Neuf allures de bouton, cinq de repli ; la fiche empile quatre rangées d'actions à 390 px | sélecteurs ci-dessous | moyenne |
| N10 | « D'où vient cette fiche, la signaler, l'imprimer » n'a aucun signe de repli (`summary` en `flex`) ; dedans, le seul bouton plein est l'affichette, « Signaler » est un lien | `src/index.css`, `.fiche details > summary` | moyenne |
| N11 | À 1280 px, l'écran dit « Votre position reste dans ce téléphone » ; Échap ne referme pas la fiche ; « Y aller » propose ensemble Apple et Android | captures de l'UX | basse |

## Direction artistique proposée : « L'étiquette »

**Parti pris** (jugement du designer) : une étiquette de bouteille imprimée. Du papier, de l'encre, un seul cuivre, des filets à la place des ombres. Aujourd'hui le cuivre fait trois métiers (marque, action, sélection) et tout est une carte arrondie ombrée : rien ne hiérarchise. Demain : le cuivre pour la marque et l'action principale, l'encre pour la sélection, la forme pour la catégorie autant que la couleur.

| Rôle | Clair | Sombre | Contraste calculé |
|---|---|---|---|
| Papier / carte | `#f7f1e6` / `#fffdf8` | `#14100c` / `#1e1914` | |
| Encre / encre douce | `#211a13` / `#5a4f43` | `#f1e9dc` / `#bfb3a2` | 15,29 et 7,09 ; 15,71 et 9,18 |
| Filet | `#cdbfa9` | `#4a4036` | 1,61 et 1,87 sur le papier |
| Cuivre | `#9c4a17` | `#e38a4c` | 6,17 sous du blanc ; 7,05 |
| Attention | `#946c00` | `#d9a400` | 4,69 sur une carte |
| Groupe (carte) | `#211a13` | `#211a13` | 3,08 contre « À confirmer » |

- **Typographie** : Fraunces et Inter gardées, aucun octet de plus. Fraunces pour les noms et les titres seulement ; chiffres tabulaires pour les horaires et les distances (à vérifier dans le sous-ensemble embarqué).
- **Forme** : rayons 6, 10 et 14 px ; la pilule réservée aux puces de filtre ; un filet de 1 px ; l'ombre seulement pour ce qui flotte.
- **En-tête** : cuivre uni, logo d'une seule couleur crème (5,76:1), ce qui règle #340.
- **Catégories** : couleurs inchangées. « À confirmer » devient un anneau creux tireté, cohérent avec sa bande rayée ; le groupe, un carré arrondi à l'encre.
- **Ton** : factuel, sans imagerie festive ; mention sanitaire inchangée (Loi Évin).

**Pistes écartées** : « l'ardoise de bar » (fond sombre par défaut : illisible au soleil) ; « tout système, sans Inter » (48 ko gagnés, mais un rendu qui change selon le téléphone et toutes les références visuelles à refaire).

## Design system v3

**Jetons** (`src/index.css`) : `--rayon-md` 12 → 10, `--rayon-lg` 18 → 14, nouveau `--rayon-sm` 6 ; `--ombre` retirée des cartes ; `--taille-1` à `--taille-4` : 0,875, 1, 1,125 et 1,375 rem (les pas de 13,6, 15 et 16 px d'aujourd'hui ne se distinguent pas) ; palette ci-dessus.

**Composants à normaliser** :
- boutons, neuf allures → trois (principal, secondaire, lien) : `.depart-actions button`, `.bouton-principal`, `.bouton-lien`, `.raccourci-categorie`, `.tout-afficher`, `.aller-vers`, `.entete button`, `.lien-bouton`, `.bouton-appeler` ;
- replis, cinq → un : `.plus-de-filtres`, `.installer-repli`, `.quoi-de-neuf`, `.confidentialite`, `.fiche details` ;
- champs : un seul bord ; cartes : une seule recette, pages de département comprises ;
- puce de filtre cochée : fond à l'encre.

## Architecture proposée pour le téléphone

```
ACCUEIL
[Depuis Nantes ▾]                         [Aide]
[Maintenant | Ce soir | Samedi | Dimanche]
[Boire sur place] [Acheter]        [Filtres (n)]
— Ouvertes à ce moment (n) —
Nom · 3 km · Ouvert jusqu'à 2 h   ● Boire + acheter
— Horaires inconnus (n) —   — À confirmer (n, replié) —
[ Liste | Carte | Carnet ]

FICHE
Nom · commune · distance
État au moment choisi
[Y aller] [Appeler] [★]
Horaires · Adresse · Bières · Ma note
[Signaler une erreur]      Source, affichette (replié)

CARTE
plein écran ; aperçu = état + [Y aller] [Fiche]
```

Elle retire : la citation de source des lignes, le curseur de rayon du premier écran, la liste des départements du repli, la carte sous la liste, le carnet et la tournée des filtres, le pavé du pied de page (dans l'aide).

## Issues ouvertes

#467 (N1), #468 (N2), #469 (N3), #470 (N4), #471 (N5, N6), #472 (N7, N8), #473 (N9), #474 (N10, N11), #475 (la direction artistique et les jetons v3), #478 (les villes que la recherche ne voit pas encore). Défauts d'écran du matin : #462 (réglé, S435), #463 (S436), #464, #465.

## Ordre proposé

| Lot | Contenu | Décision de Cédric |
|---|---|---|
| 1 | Défauts sans débat : N10, N11, N6 ; l'état et « Y aller » dans l'aperçu de la carte (N3) | non |
| 2 | Pages de département dans le design system (N4) | non |
| 3 | Boutons, replis et champs normalisés (N9) | non |
| 4 | Barre du bas (#342), trois zones (#346) | déjà actée |
| 5 | N1 : le week-end jugé sur l'accueil quand on cherche où boire | oui : la règle change ce qui est calculé (§2) |
| 6 | Le sélecteur de moment (N2) et la liste groupée | oui : le seuil de « ce soir », l'ordre qui remplace la distance seule |
| 7 | Lignes compactes (N7) | oui : la citation en liste est un choix ancien |
| 8 | Jetons v3, en-tête uni et logo, formes des marqueurs | oui, sur un avant/après |

La structure (lots 4 et 6) pèse plus que la peinture (lot 8).
