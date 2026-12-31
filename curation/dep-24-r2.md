# Lot dep-24-r2 — la Dordogne (S813)

Ce lot ajoute **1 fiche nouvelle**, par la règle de Cédric du 21/10 (`docs/DECISIONS.md`).

**Décompte** : 6 candidats = 1 proposé + 5 non proposés (tableau ci-dessous).
Catégories proposées : « acheter et consommer » : 0, « acheter seulement » : 1, « pas de vente » : 0, « à confirmer » : 0, « consommer sur place seulement » : 0.

**Comment le lot a été fait** (`.claude/skills/campagne-departement/SKILL.md`) : candidats du registre SIRENE et de la couche OpenStreetMap ; lecture par les agents (site officiel, puis Untappd et office de tourisme, au moins deux recherches par candidat ; un annuaire, un article ou un réseau social seuls ne suffisent pas) ; chaque extrait contrôlé sur sa page par `controler` ; positions par le géocodeur de l’IGN.

**Limite** : « rien sous ce nom » veut dire que ces recherches n’ont rien trouvé, pas que la brasserie n’existe pas.

## Non proposés, et pourquoi

| Candidat | Raison |
|---|---|
| LA CHAVAGN' (`sirene:812164135`) | La Chavagn' : son site répond 503 et la page de l'office 404 : à relancer |
| BRASSERIE DES 3 CROQUANTS (`sirene:818722746`) | Brasserie des 3 Croquants : son domaine est détourné (liste des sites détournés), aucune autre source lue ne dit la vente ni l'accueil |
| FAB (`sirene:841069636`) | FAB : son site ne se résout pas depuis le conteneur, rien de récent ailleurs : à relancer |
| BRASSERIE CHAMPDORE (`sirene:818316457`) | Champdoré : son site limite les lectures (429) : à relancer |
| Biere de la Bastide (`node/10998481738`) | Bière de la Bastide : bar et vente lus sur son site, mais il répond 202 à l'outil de contrôle, qui n'a pas la page : à relancer |

## Les fiches proposées

## Lot dep-24-r2 — 0 proposition(s), 1 fiche(s) nouvelle(s)

### 1. Brasserie Grung — fiche nouvelle

- n : (vide) → Brasserie Grung
- c : (vide) → Grun-Bordas
- d : (vide) → 24
- lat : (vide) → 45.04678
- lon : (vide) → 0.65136
- cat : (vide) → 2 (Acheter seulement)
- conf : (vide) → faible
- note : (vide) → L'office de tourisme signale une boutique et demande de prendre rendez-vous : le numéro est sur sa page. Il ne dit ni quels jours venir ni si l'on peut boire sur place.
- addr : (vide) → impasse du Châtenet, 24380 Grun-Bordas
- src : (vide) → https://www.tourisme-grandperigueux.fr/fiche/brasserie-grung
- coordPrecision : (vide) → centre
- beers.0.type : (vide) → blonde
- beers.0.libelle : (vide) → La Blondinette
- beers.0.url : (vide) → https://untappd.com/b/brasserie-grung-le-chatenet-la-blondinette/5612270
- verifieLe : (vide) → 2026-12-31

Sources (vérifiée le 2026-12-31) : https://www.tourisme-grandperigueux.fr/fiche/brasserie-grung ; https://data.geopf.fr/geocodage/search?q=Grun-Bordas&type=municipality&limit=5

Extrait lu : « Sur rdv au »

Choix du vérificateur : Catégorie 2, confiance faible : la vente ne tient qu'aux mots « Boutique » et « Sur rdv » de l'office. Aucun contact : le seul numéro est un portable publié par l'office, et le site de la brasserie répond 503.

**Aperçu de la fiche** (état du moment calculé le jeudi 31 décembre 2026 à 08:02, heure de Paris) :

> - Ce qu’on peut y faire
> - Acheter seulement (à vérifier)
> - Adresse
> - impasse du Châtenet, 24380 Grun-Bordas
> - Pas encore dans la fiche : son téléphone et ses horaires.
> - [Chercher sur Google Maps](https://www.google.com/maps/search/?api=1&query=Brasserie+Grung+Grun-Bordas)
> - Google Maps cherche par le nom et la commune : vérifiez que c’est la bonne brasserie.
> - Ses bières
> - [La Blondinette · Blonde](https://untappd.com/b/brasserie-grung-le-chatenet-la-blondinette/5612270) — claire et légère
> - Lu sur [tourisme-grandperigueux.fr](https://www.tourisme-grandperigueux.fr/fiche/brasserie-grung) le 31 décembre 2026. Ce qu’on peut y faire est probable, pas établi par la source : lisez-la avant d’y aller.

Empreinte du lot : fef578e2913c
