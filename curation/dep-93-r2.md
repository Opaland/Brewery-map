# Lot dep-93-r2 — la Seine-Saint-Denis (S345)

Ce lot ajoute **1 fiche nouvelle**, par la règle de Cédric du 21/10 (`docs/DECISIONS.md`).

**Décompte** : 6 candidats = 1 proposés + 5 non proposés (tableau ci-dessous).
Catégories proposées : 0 « acheter et consommer », 0 « acheter seulement », 0 « pas de vente », 1 « à confirmer », 0 « consommer sur place seulement ».

**Comment le lot a été fait** (`.claude/skills/campagne-departement/SKILL.md`) : candidats du registre SIRENE et de la couche OpenStreetMap ; lecture par les agents (site officiel, puis Untappd et office de tourisme, au moins deux recherches par candidat ; un annuaire, un article ou un réseau social seuls ne suffisent pas) ; chaque extrait contrôlé sur sa page par `controler` ; positions par le géocodeur de l’IGN.

**Limite** : « rien sous ce nom » veut dire que ces recherches n’ont rien trouvé, pas que la brasserie n’existe pas.

## Non proposés, et pourquoi

| Candidat | Raison |
|---|---|
| BRASSERIE LA PARISIENNE (`sirene:798950952`) | relu le 07/12 (deuxième passage) : le site officiel n'a pas pu être ouvert (lecteur limité en débit) ; presse seule (Time Out 2017), sans adresse ni horaires actuels : à relancer |
| BRASSERIE DE LA GOUTTE D'OR (`sirene:751467457`) | relu le 07/12 : même entreprise que la Brasserie de la Goutte d'Or de Paris (dep-75-r2) ; aucune source lue ne dit que le lieu d'Aubervilliers accueille le public |
| LA MONTREUILLOISE (`sirene:799884630`) | relu le 07/12 (deuxième passage) : le site la-montreuilloise.com ne répond pas (nom introuvable) ; un agrégateur et de la presse seuls, aux adresses contradictoires (un agrégateur la dit fermée) : à relancer |
| Demory Paris (`node/7632124298`) | relu le 07/12 : même entreprise que Demory Paris, proposée à Saint-Denis (sirene:518903695) ; le site officiel ne parle pas de Bobigny, que seuls la presse de 2019 et des agrégateurs citent |
| Paname Brewing Company (`node/7659450772`) | relu le 07/12 : le site de Paname Brewing Company présente Pantin (Cité Fertile) comme « notre ancien site de production » ; ses lieux d'accueil (taprooms) sont ailleurs, dont le 41 bis quai de la Loire (Paris 19e), qu'aucun candidat SIRENE ni OSM du 75 ne porte |

## Les fiches proposées

## Lot dep-93-r2 — 0 proposition(s), 1 fiche(s) nouvelle(s)

### 1. Demory Paris — fiche nouvelle

- n : (vide) → Demory Paris
- c : (vide) → Saint-Denis
- d : (vide) → 93
- lat : (vide) → 48.90871
- lon : (vide) → 2.35781
- km : (vide) → 402.4
- cat : (vide) → 0 (À confirmer)
- conf : (vide) → (vide)
- note : (vide) → Le site officiel a une boutique en ligne et une rubrique « Les visites ».
- addr : (vide) → 137 avenue du Président Wilson, 93210 Saint-Denis
- src : (vide) → https://demoryparis.com/
- coordPrecision : (vide) → address
- beers : (vide) → []
- contact.site : (vide) → https://demoryparis.com/
- contact.source : (vide) → https://demoryparis.com/
- contact.verifieLe : (vide) → 2026-12-07
- verifieLe : (vide) → 2026-12-07

Sources (vérifiée le 2026-12-07) : https://demoryparis.com/ ; https://data.geopf.fr/geocodage/search?q=137+avenue+du+Pr%C3%A9sident+Wilson%2C+93210+Saint-Denis&limit=5

Extrait lu : « 137 Avenue du Président Wilson 93210 Saint-Denis »

Choix du vérificateur : DPBC (SIRENE) et Demory Paris sont la même entreprise : l'adresse lue sur demoryparis.com est celle de DPBC dans SIRENE. Une seule fiche, à Saint-Denis ; le point OSM de Bobigny (node/7632124298), sur lequel le site ne dit rien, va aux raisons. Catégorie 0 : aucun passage ne dit qu'on peut boire ou acheter sur place. Aucun téléphone publié. Aucune page Untappd trouvée. Extrait relu sur la page brute le 07/12.

**Aperçu de la fiche** (état du moment calculé le lundi 7 décembre 2026 à 21:50, heure de Paris) :

> - Ce qu’on peut y faire
> - À confirmer
> - Adresse
> - 137 avenue du Président Wilson, 93210 Saint-Denis
> - Pas encore dans la fiche : son téléphone, ses horaires et ses bières.
> - [Chercher sur Google Maps](https://www.google.com/maps/search/?api=1&query=Demory+Paris+Saint-Denis)[Ses bières sur Untappd](https://untappd.com/search?q=Demory+Paris&type=brewery)
> - Google Maps cherche par le nom et la commune : vérifiez que c’est la bonne brasserie.
> - Joindre la brasserie
> - [Site de la brasserie](https://demoryparis.com/)
> - Lu sur [demoryparis.com](https://demoryparis.com/) le 7 décembre 2026. Rien n’établit encore ce qu’on peut y faire.

Empreinte du lot : 62d2755c1349
