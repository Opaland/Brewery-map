# Audit « faut-il un virage ? » du 26/12/2026

> Demande de Cédric du 26/12, mot pour mot : « faire un audit, améliorer
> l'application […] prends les personas que tu as besoin, invente des
> nouveaux, mais fais avancer dans l'appli. Regarde, aujourd'hui si
> l'application doit prendre un virage, également. Regarde également si
> l'application doit complètement tout changer, s'il manque des choses
> aujourd'hui qui te paraissent évidentes. »

## Méthode

Trois relecteurs inventés pour l'occasion, aucun n'ayant de fiche dans
`docs/PERSONAS.md` : les personas du dépôt jugent ce que l'application fait ;
ceux-ci jugent si elle sert à quelqu'un.

- **Solène, stratège produit sceptique.** Elle a lu le PRD, les epics, le
  backlog, les décisions, la veille, le plan marketing et les issues.
- **Trois primo-visiteurs**, qui ont déroulé de vrais parcours sur le build
  du jour (Playwright, captures regardées) : Thomas, en week-end à Annecy,
  sur téléphone ; Nadia, qui prépare des vacances à Quimper, sur ordinateur ;
  Julien, brasseur, qui veut corriger sa fiche.
- **Malik, acquisition et performance.** Il a regardé ce qu'un moteur de
  recherche voit, ce qu'un lien partagé montre, et mesuré le premier écran
  (téléphone émulé, processeur ralenti quatre fois).

Ce qu'ils n'ont pas vu : un vrai téléphone (#58), la suite d'un signalement
côté GitHub, le menu de partage du système.

## Verdict

**Un virage, pas une refonte.** De « construire » vers « être trouvé et tenir
la promesse ». Le socle est bon et ne doit pas être refait.

Ce qui tient, mesuré le 26/12 :
- premier contenu en 0,5 s sans bridage et 1,8 s en 4G lente ; première ligne
  de la liste en 2,2 s ; 197 369 octets avant la première ligne (budget :
  208 000) ;
- le hors-ligne : une fiche se rouvre sans réseau après une visite ;
- l'honnêteté des fiches (« Ce que dit la source », « Pourquoi », la date de
  lecture) : les trois primo-visiteurs la citent comme la vraie différence
  avec Google Maps.

Ce qui ne tient pas :

| Constat | Mesure du 26/12 |
|---|---|
| Personne ne peut trouver l'application par une recherche | une seule adresse ; `<div id="root">` vide sans JavaScript ; ni sitemap ni adresse canonique ; la fiche vit dans un fragment |
| Aucun signe d'utilisateur extérieur | sur 457 issues et PR, 443 du propriétaire et 14 de Dependabot ; 0 étoile, 0 fork |
| La promesse « avant de faire 20 km » tient sur un tiers des fiches | sur 978 fiches : 356 « À confirmer » (36 %), 354 au centre de leur commune, 340 avec horaires (35 %), 200 avec bières |
| Les fiches vieillissent | 606 fiches vérifiées en octobre, 266 en novembre, 32 en décembre, 74 sans date |
| Une brasserie ne peut pas corriger sa fiche sans compte GitHub | #38, indécis depuis le 16/10 |
| L'effort récent va aux cas limites | part des sprints, par mots-clés des titres de `docs/SPRINTS.md` : fonctions visibles ≈ 38 %, données ≈ 32 %, outillage ≈ 26 %, design ≈ 4 % |

Le contre-argument le plus fort : si le but est un laboratoire de
développement par agents, l'absence d'utilisateurs n'est pas un échec. Le
plan marketing l'écrit presque (« c'est l'histoire qui intéresse un réseau
pro, plus que la bière »). C'est la première décision de Cédric ci-dessous.

## Ce que les primo-visiteurs ont vu à l'écran

| # | Constat reproductible | Gravité | Suite |
|---|---|---|---|
| P1 | Fiche ouverte, le bouton « retour » du navigateur quitte l'application au lieu de refermer la fiche ; ouvrir une fiche ne change pas l'adresse | haute | issue |
| P2 | Taper « Quimper » dans la recherche rend une fiche de Quimperlé « à ≈ 677 km », sans proposer de partir de Quimper | haute | issue |
| P3 | Le signalement exige un compte GitHub, tout en bas de la fiche, sous une ligne dépliable sans signe visuel | haute | #38, #412 |
| P4 | Première visite : la liste part de Brignais, même par un lien partagé (« ≈ 110 km ») ; « Revenir à Brignais » ne dit rien à un visiteur d'Annecy | haute | issue |
| P5 | « Boire sur place » est dans un repli fermé sur téléphone ; rien ne met en tête les lieux ouverts maintenant | moyenne | #347, issue |
| P6 | Les favoris ne se partagent qu'en image (ni texte, ni lien) | moyenne | issue |
| P7 | Sur téléphone, la phrase qui dit à quoi sert l'application n'est pas peinte | moyenne | issue |
| P8 | « Votre position reste dans ce téléphone » s'affiche sur ordinateur | basse | issue |

## Ce qui manque de façon évidente, par impact

1. **Être trouvable.** Pages lisibles par un moteur, sitemap, adresse
   canonique. Fait ce jour pour les départements (S411, ci-dessous). Reste :
   une page par brasserie (#380, après #192), et déclarer le sitemap.
2. **Savoir si quelqu'un vient.** Aucune mesure, par choix. Search Console
   n'ajoute aucun traceur à la page et dit par quelles recherches on arrive.
3. **Les horaires des fiches où l'on peut acheter ou boire.** 283 des 609 fiches en
   catégorie 1, 2 ou 4 n'en ont pas. Un champ de plus (arrêt de bus, bio,
   Wikidata : V9 à V17) vaut moins qu'un horaire.
4. **La boucle brasserie.** Sans canal hors GitHub (#38), le levier que
   `docs/MARKETING.md` nomme le plus fort reste fermé.
5. **La fraîcheur.** Aucun objectif chiffré de revérification.

## Ce qui a été fait ce jour-là

- **S411, première partie (#380)** : une page par département, écrite au
  build, lisible sans JavaScript, avec données structurées (`ItemList` de
  `Brewery`), un sommaire, `sitemap.xml`, l'adresse canonique de l'accueil,
  et `?dep=69` pour ouvrir l'application sur un département. La page par
  brasserie attend #192 ; la page par département n'en dépend pas (un code
  de département ne change pas), d'où cette moitié livrée avant.

## Proposition d'ordre pour la suite

Geler les champs nouveaux (V9 à V17) tant que ces quatre points ne sont pas
faits :

1. #192, l'identifiant stable, puis la page par brasserie (#380, seconde
   partie) : c'est elle qui répond à « nom de brasserie » dans un moteur.
2. P1, P2, P4 : trois défauts que tout nouveau venu rencontre dans sa
   première minute.
3. Une campagne « horaires » sur les fiches de catégorie 1 et 4 qui n'en ont
   pas, avec l'outillage de S402, par la règle du 21/10.
4. #38 : un canal sans compte pour les brasseries.

## Décisions qui n'appartiennent qu'à Cédric

1. **Le but** : un produit qui cherche des utilisateurs, ou un laboratoire
   de méthode ? La suite n'est pas la même.
2. **#192** : la forme de l'identifiant stable. Elle touche chaque ligne de
   `data/` (§0), et débloque #380 et #387.
3. **Déclarer `sitemap.xml`** dans Search Console (son compte Google) ; sans
   cela, les pages se découvrent par les liens, plus lentement.
4. **#38** : une adresse de contact pour les brasseries.
5. **Un nom de domaine** : il mettrait `robots.txt` à la racine, mais change
   l'origine, donc favoris, carnets et installations existants.
