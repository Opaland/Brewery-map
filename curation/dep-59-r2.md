# Lot dep-59-r2 — le Nord (S344)

Ce lot ajoute **1 fiche nouvelle**, par la règle de Cédric du 21/10 (`docs/DECISIONS.md`).

**Décompte** : 20 candidats = 1 proposés + 19 non proposés (tableau ci-dessous).
Catégories proposées : 1 « acheter et consommer », 0 « acheter seulement », 0 « pas de vente », 0 « à confirmer », 0 « consommer sur place seulement ».

**Comment le lot a été fait** (`.claude/skills/campagne-departement/SKILL.md`) : candidats du registre SIRENE et de la couche OpenStreetMap ; lecture par les agents (site officiel, puis Untappd et office de tourisme, au moins deux recherches par candidat ; un annuaire, un article ou un réseau social seuls ne suffisent pas) ; chaque extrait contrôlé sur sa page par `controler` ; positions par le géocodeur de l’IGN.

**Limite** : « rien sous ce nom » veut dire que ces recherches n’ont rien trouvé, pas que la brasserie n’existe pas.

## Non proposés, et pourquoi

| Candidat | Raison |
|---|---|
| LA MALTERIE (`sirene:433202892`) | lu le 05/12 : restaurant de la Brasserie du Cateau (Vivat), même SIREN ; annuaires seuls, le site de Vivat ne se résout pas depuis la session : à relancer avec elle |
| LA BRASSERIE DU GOULOT (`sirene:854024254`) | lu le 05/12 : existe à Roubaix (91 bd de Fourmies) d'après la presse de 2020 seule ; le site répond 503 : à relancer quand le site répond |
| TRIPOINT BREW CO (`sirene:849903406`) | lu le 05/12 : aucun lieu d'accueil ni de vente établi à Tourcoing d'après Untappd, qui la dit brasserie nomade (« on the look out for a permanent home », sans date) |
| BRASSERIE DES PACHAS (`sirene:938920220`) | lu le 05/12 : le site refuse toujours la lecture (403), rien d'autre sous ce nom : à relancer quand le site répond |
| BRASSERIE KMEHO (`sirene:922464227`) | lu le 05/12 : trois recherches sans aucune page sur elle (résultats de Nivelles, en Belgique) : existence non établie |
| BRASSERIE ANGELUS (`sirene:458506870`) | lu le 05/12 : existe (annuaire Gault&Millau, 185 rue Léo Lagrange) ; le site langelus.fr répond 503 : à relancer quand le site répond ; probablement le même lieu que node/6067309876, d'après des annuaires |
| BRASSERIE BELLENAERT (`sirene:824167787`) | lu le 05/12 : le site s'arrête à une vérification de l'âge « Oui / Non » qui n'est pas le formulaire « Age Gate » (S386), non contournée ; Untappd ne dit pas l'usage ; même brasserie que way/81173253 ; question posée à Cédric : apprendre à controler cette autre forme |
| BRASSERIE DUYCK (`sirene:401162201`) | lu le 05/12 : existe (Jenlain) ; le site renvoie vers un « site anniversaire » et sa page visite répond 404 ; annuaire seul : à relancer quand le nouveau site est connu |
| Brasserie Historique de l'Abbaye du Cateau (`node/10186505081`) | lu le 05/12 : existe (Vivat, 16 rue du Marché aux Chevaux) d'après des annuaires seuls ; le site de Vivat ne se résout pas depuis la session : à relancer |
| Kino Beer (`node/10734692924`) | lu le 05/12 : kinobeer.fr ne se résout pas ; seule une carte de l'office de Lille (PDF 2023), sans description : à relancer |
| Brasserie de Wagnonville (`node/10881748933`) | lu le 05/12 : le site répond toujours 503 ; annuaire seul : à relancer quand le site répond |
| Brasserie Deplus (`node/11366210064`) | lu le 05/12 : ni site ni Untappd ; une annonce légale du 30/06/2026 dit close la liquidation amiable de la société : point OSM probablement périmé, signalé à Cédric |
| Houblons-Nous (`node/11518982458`) | lu le 05/12 : « Houblons Nous » est une association de plantation de houblon, pas une brasserie |
| Brasserie Lepers (`node/6067309876`) | lu le 05/12 : partie à Douai en 2012 d'après la presse et des annuaires (probablement sirene:458506870) ; site en 503 : à relancer avec elle |
| Brasserie La Gueule de (`node/9352179617`) | lu le 05/12 : le site ne montre que son menu, sans corps lisible ; aucune autre source directe : à relancer |
| Brasserie Osseus (`node/9603320053`) | lu le 05/12 : le site répond, mais sa page porte des paragraphes de casino sans rapport et un texte adressé aux assistants d'IA ; contenu peut-être détourné, aucune adresse ni horaire : pas de lecture, signalé à Cédric |
| Brasserie Dreum (`way/236993308`) | lu le 05/12 : le site officiel répond 503 ; agrégateurs seuls : à relancer quand le site répond |
| Brasserie Forest (`way/75634475`) | lu le 05/12 : une fiche du Département de 2018 marquée « État incertain » et des annuaires ; aucun site officiel |
| Brasserie Bellenaert (`way/81173253`) | lu le 05/12 : même brasserie que sirene:824167787, à Bailleul (pas à Merris) ; même vérification de l'âge « Oui / Non » non passée |

## Les fiches proposées

## Lot dep-59-r2 — 0 proposition(s), 1 fiche(s) nouvelle(s)

### 1. Brasserie Les Tours du Malt — fiche nouvelle

- n : (vide) → Brasserie Les Tours du Malt
- c : (vide) → Hem
- d : (vide) → 59
- lat : (vide) → 50.66151
- lon : (vide) → 3.20388
- km : (vide) → 566.3
- cat : (vide) → 1 (Acheter et consommer sur place)
- conf : (vide) → solide
- note : (vide) → Le site de la brasserie dit ses bières « à déguster au bar de la brasserie ou à emporter », et donne le bar ouvert vendredi et samedi de 16 h à 23 h. Le jeudi, le site écrit deux heures de fermeture différentes (21 h et 23 h) : jeudi à partir de 16 h, à confirmer. Visites sur réservation.
- addr : (vide) → 36 Rue Braquaval, 59510 Hem
- src : (vide) → https://www.lestoursdumalt.fr/
- coordPrecision : (vide) → address
- beers : (vide) → []
- contact.tel : (vide) → 06 76 85 43 47
- contact.site : (vide) → https://www.lestoursdumalt.fr/
- contact.source : (vide) → https://www.lestoursdumalt.fr/
- contact.verifieLe : (vide) → 2026-12-05
- horaires.0.nature : (vide) → accueil
- horaires.0.ven : (vide) → 16 h – 23 h
- horaires.0.sam : (vide) → 16 h – 23 h
- horaires.0.source : (vide) → https://www.lestoursdumalt.fr/
- horaires.0.verifieLe : (vide) → 2026-12-05
- verifieLe : (vide) → 2026-12-05

Sources (vérifiée le 2026-12-05) : https://www.lestoursdumalt.fr/ ; https://data.geopf.fr/geocodage/search?q=36+Rue+Braquaval%2C+59510+Hem&limit=5

Extrait lu : « à déguster au bar de la brasserie ou à emporter. »

Choix du vérificateur : Page relue brute le 05/12 avec l'en-tête de controler. Catégorie 1 : « à déguster au bar de la brasserie ou à emporter » écrit sur le site. Le seul numéro publié est un portable, retenu car c'est la seule ligne de la brasserie (règle du 21/10). Horaires : vendredi et samedi 16h-23h, identiques dans le bandeau et dans les données de la page ; le jeudi est écrit 16h-23h à trois endroits visibles (bandeau, section du bar, pied de page) et 16h-21h dans les données structurées de la page : retiré de la grille, dit dans la note (persona Cédric). Les horaires d'un annuaire (mer-sam) ne sont pas repris. Aucune page Untappd citée par le site : ni lien ni bières.

**Aperçu de la fiche** (état du moment calculé le samedi 5 décembre 2026 à 07:58, heure de Paris) :

> - Ce qu’on peut y faire
> - Acheter et consommer sur place
> - Maintenant
> - À 7 h 58 (heure de Paris), accueil du public : fermé, d’après les horaires publiés. Prochaine ouverture : aujourd’hui à 16 h.
> - Adresse
> - 36 Rue Braquaval, 59510 Hem
> - Pas encore dans la fiche : ses bières.
> - [Ses bières sur Untappd](https://untappd.com/search?q=Brasserie+Les+Tours+du+Malt&type=brewery)
> - Joindre la brasserie
> - [Appeler le 06 76 85 43 47](tel:+33676854347)
> - [Site de la brasserie](https://www.lestoursdumalt.fr/)
> - Horaires
> - Horaires d’accueil du public
> - Lundi | non précisé
> - Mardi | non précisé
> - Mercredi | non précisé
> - Jeudi | non précisé
> - Vendredi | 16 h – 23 h
> - Samedi | 16 h – 23 h
> - Dimanche | non précisé
> - Ils peuvent avoir changé depuis : la source ne dit pas jusqu’à quand ils valent.
> - Lu sur [lestoursdumalt.fr](https://www.lestoursdumalt.fr/) le 5 décembre 2026. La source décrit précisément ce qu’on peut faire sur place.

Empreinte du lot : 190f5195f756
