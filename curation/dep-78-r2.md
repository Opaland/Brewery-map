# Lot dep-78-r2 — les Yvelines (S345)

Ce lot ajoute **2 fiches nouvelles**, par la règle de Cédric du 21/10 (`docs/DECISIONS.md`).

**Décompte** : 5 candidats = 2 proposés + 3 non proposés (tableau ci-dessous).
Catégories proposées : 1 « acheter et consommer », 1 « acheter seulement », 0 « pas de vente », 0 « à confirmer », 0 « consommer sur place seulement ».

**Comment le lot a été fait** (`.claude/skills/campagne-departement/SKILL.md`) : candidats du registre SIRENE et de la couche OpenStreetMap ; lecture par les agents (site officiel, puis Untappd et office de tourisme, au moins deux recherches par candidat ; un annuaire, un article ou un réseau social seuls ne suffisent pas) ; chaque extrait contrôlé sur sa page par `controler` ; positions par le géocodeur de l’IGN.

**Limite** : « rien sous ce nom » veut dire que ces recherches n’ont rien trouvé, pas que la brasserie n’existe pas.

## Non proposés, et pourquoi

| Candidat | Raison |
|---|---|
| THE CHUBBY BREWING COMPANY (`sirene:920046893`) | relu le 09/12 (deuxième passage) : ni site officiel, ni page Untappd de la brasserie, ni office, ni mairie ; des revendeurs et des annuaires seuls, qui ne citent ni Bouafle ni les Yvelines ; à relancer |
| TRICYCLHOP (`sirene:893014662`) | relu le 09/12 (deuxième passage) : l'article de la ville de Mantes-la-Jolie (mars 2024) refuse toujours une connexion sûre (certificat), non contourné ; ni site officiel ni Untappd trouvés ; à relancer |
| Distrikt Beer (`node/3512397640`) | même brasserie que sirene:793900473 (Distrikt), fiche à Maule d'après le site officiel ; le point OSM de Thiverval-Grignon et son ancien site (distriktbeer.com, sans DNS) ne sont pas repris |

## Les fiches proposées

## Lot dep-78-r2 — 0 proposition(s), 2 fiche(s) nouvelle(s)

### 1. Brasserie Distrikt — fiche nouvelle

- n : (vide) → Brasserie Distrikt
- c : (vide) → Maule
- d : (vide) → 78
- lat : (vide) → 48.91087
- lon : (vide) → 1.85388
- km : (vide) → 421.1
- cat : (vide) → 1 (Acheter et consommer sur place)
- conf : (vide) → moyenne
- note : (vide) → Le site de la brasserie publie ses horaires, du mercredi au samedi : le brewpub accueille midi et soir, fermé l'après-midi, et la boutique ouvre de 10 h à 21 h.
- addr : (vide) → 47 boulevard Paul Barré, 78580 Maule
- src : (vide) → https://distriktbrewing.com/
- coordPrecision : (vide) → address
- beers : (vide) → []
- contact.tel : (vide) → 01 78 80 57 77
- contact.site : (vide) → https://distriktbrewing.com/
- contact.source : (vide) → https://distriktbrewing.com/
- contact.verifieLe : (vide) → 2026-12-09
- horaires.0.nature : (vide) → vente
- horaires.0.mer : (vide) → 10 h – 21 h
- horaires.0.jeu : (vide) → 10 h – 21 h
- horaires.0.ven : (vide) → 10 h – 21 h
- horaires.0.sam : (vide) → 10 h – 21 h
- horaires.0.source : (vide) → https://distriktbrewing.com/
- horaires.0.verifieLe : (vide) → 2026-12-09
- horaires.1.nature : (vide) → accueil
- horaires.1.mer : (vide) → 11 h 30 – 14 h, 17 h 30 – 22 h
- horaires.1.jeu : (vide) → 11 h 30 – 14 h, 17 h 30 – 22 h
- horaires.1.ven : (vide) → 11 h 30 – 14 h, 17 h 30 – 22 h 30
- horaires.1.sam : (vide) → 11 h 30 – 14 h, 17 h 30 – 22 h 30
- horaires.1.source : (vide) → https://distriktbrewing.com/
- horaires.1.verifieLe : (vide) → 2026-12-09
- verifieLe : (vide) → 2026-12-09

Sources (vérifiée le 2026-12-09) : https://distriktbrewing.com/ ; https://data.geopf.fr/geocodage/search?q=47+boulevard+Paul+Barr%C3%A9%2C+78580+Maule&limit=5

Extrait lu : « que ce soit pour manger au brewpub, chiller en terrasse ou boire un verre entre amis »

Choix du vérificateur : Catégorie 1 : le site publie un brewpub (« boire un verre entre amis », salle « avec vue sur les cuves ») et une boutique avec ses horaires et un retrait « Click & Collect boutique ». Confiance moyenne : « à emporter » n'est écrit que pour la cuisine, la boutique ne dit pas en toutes lettres qu'elle vend la bière. Adresse, téléphone (fixe) et SIRET 79390047300026 lus dans le pied de page du site, relu brut le 09/12 ; le SIRET est celui du candidat SIRENE. Le point OSM « Distrikt Beer » (Thiverval-Grignon, ancien site distriktbeer.com qui ne répond plus) n'est pas repris : deux pages trouvées par recherche parlent d'une suite à la ferme de Grignon, mais le site officiel ne cite que Maule. Horaires de la cuisine non repris (c'est la cuisine, pas la bière).

**Aperçu de la fiche** (état du moment calculé le mercredi 9 décembre 2026 à 08:01, heure de Paris) :

> - Ce qu’on peut y faire
> - Acheter et consommer sur place
> - Maintenant
> - À 8 h 01 (heure de Paris), accueil du public : fermé, d’après les horaires publiés. Prochaine ouverture : aujourd’hui à 11 h 30.
> - Adresse
> - 47 boulevard Paul Barré, 78580 Maule
> - Pas encore dans la fiche : ses bières.
> - [Ses bières sur Untappd](https://untappd.com/search?q=Brasserie+Distrikt&type=brewery)
> - Joindre la brasserie
> - [Appeler le 01 78 80 57 77](tel:+33178805777)
> - [Site de la brasserie](https://distriktbrewing.com/)
> - Horaires
> - À 8 h 01 (heure de Paris), vente : fermé, d’après les horaires publiés. Prochaine ouverture : aujourd’hui à 10 h.
> - Horaires de vente
> - Lundi | non précisé
> - Mardi | non précisé
> - Mercredi | 10 h – 21 h
> - Jeudi | 10 h – 21 h
> - Vendredi | 10 h – 21 h
> - Samedi | 10 h – 21 h
> - Dimanche | non précisé
> - Ils peuvent avoir changé depuis : la source ne dit pas jusqu’à quand ils valent.
> - Horaires d’accueil du public
> - Lundi | non précisé
> - Mardi | non précisé
> - Mercredi | 11 h 30 – 14 h, 17 h 30 – 22 h
> - Jeudi | 11 h 30 – 14 h, 17 h 30 – 22 h
> - Vendredi | 11 h 30 – 14 h, 17 h 30 – 22 h 30
> - Samedi | 11 h 30 – 14 h, 17 h 30 – 22 h 30
> - Dimanche | non précisé
> - Ils peuvent avoir changé depuis : la source ne dit pas jusqu’à quand ils valent.
> - Lu sur [distriktbrewing.com](https://distriktbrewing.com/) le 9 décembre 2026. La source cite la vente ou l’accueil, avec des réserves ou des manques.

### 2. Brasserie Respekt — fiche nouvelle

- n : (vide) → Brasserie Respekt
- c : (vide) → Achères
- d : (vide) → 78
- lat : (vide) → 48.96513
- lon : (vide) → 2.05656
- km : (vide) → 418.6
- cat : (vide) → 2 (Acheter seulement)
- conf : (vide) → moyenne
- note : (vide) → La boutique de la brasserie ouvre le lundi et le vendredi de 16 h à 18 h. Sa TapRoom, ouverte en mai 2026, est fermée l'hiver, sauf événement.
- addr : (vide) → 11 rue des Maraîchers, 78260 Achères
- src : (vide) → https://brasserie-respekt.fr/contact/
- coordPrecision : (vide) → address
- beers : (vide) → []
- contact.tel : (vide) → 06 84 22 87 90
- contact.site : (vide) → https://brasserie-respekt.fr/
- contact.source : (vide) → https://brasserie-respekt.fr/contact/
- contact.verifieLe : (vide) → 2026-12-09
- horaires.0.nature : (vide) → vente
- horaires.0.lun : (vide) → 16 h – 18 h
- horaires.0.ven : (vide) → 16 h – 18 h
- horaires.0.source : (vide) → https://brasserie-respekt.fr/contact/
- horaires.0.verifieLe : (vide) → 2026-12-09
- verifieLe : (vide) → 2026-12-09

Sources (vérifiée le 2026-12-09) : https://brasserie-respekt.fr/contact/ ; https://data.geopf.fr/geocodage/search?q=11+rue+des+Mara%C3%AEchers%2C+78260+Ach%C3%A8res&limit=5

Extrait lu : « la boutique est ouverte le lundi »

Choix du vérificateur : Catégorie 2 : une boutique avec ses horaires ; la TapRoom (« Ouverture de la Taproom le Jeudi 7 mai 2026 ») est fermée l'hiver d'après la même page et n'a aucun horaire publié, donc la fiche ne promet pas de consommer sur place (persona Cédric, 09/12) ; la note la dit saisonnière. Confiance moyenne : la TapRoom rouvrira sans date écrite. Le site sert une vérification de l'âge (« Age Gate »), passée par controler après S423. Téléphone : un portable, seule ligne publiée par la brasserie (règle du 21/10). Horaires de la seule boutique ; aucun horaire de TapRoom publié. Relu brut le 09/12.

**Aperçu de la fiche** (état du moment calculé le mercredi 9 décembre 2026 à 08:01, heure de Paris) :

> - Ce qu’on peut y faire
> - Acheter seulement
> - Maintenant
> - À 8 h 01 (heure de Paris), vente : la source ne dit pas les heures de ce jour.
> - Adresse
> - 11 rue des Maraîchers, 78260 Achères
> - Pas encore dans la fiche : ses bières.
> - [Ses bières sur Untappd](https://untappd.com/search?q=Brasserie+Respekt&type=brewery)
> - Joindre la brasserie
> - [Appeler le 06 84 22 87 90](tel:+33684228790)
> - [Site de la brasserie](https://brasserie-respekt.fr/)
> - Horaires
> - Horaires de vente
> - Lundi | 16 h – 18 h
> - Mardi | non précisé
> - Mercredi | non précisé
> - Jeudi | non précisé
> - Vendredi | 16 h – 18 h
> - Samedi | non précisé
> - Dimanche | non précisé
> - Ils peuvent avoir changé depuis : la source ne dit pas jusqu’à quand ils valent.
> - Lu sur [brasserie-respekt.fr](https://brasserie-respekt.fr/contact/) le 9 décembre 2026. La source cite la vente ou l’accueil, avec des réserves ou des manques.

Empreinte du lot : 726db2003c6f
