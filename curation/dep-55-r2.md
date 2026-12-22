# Lot dep-55-r2 — la Meuse (S346)

Ce lot ajoute **1 fiche nouvelle**, par la règle de Cédric du 21/10 (`docs/DECISIONS.md`).

**Décompte** : 5 candidats = 1 proposés + 4 non proposés (tableau ci-dessous).
Catégories proposées : 0 « acheter et consommer », 0 « acheter seulement », 0 « pas de vente », 1 « à confirmer », 0 « consommer sur place seulement ».

**Comment le lot a été fait** (`.claude/skills/campagne-departement/SKILL.md`) : candidats du registre SIRENE et de la couche OpenStreetMap ; lecture par les agents (site officiel, puis Untappd et office de tourisme, au moins deux recherches par candidat ; un annuaire, un article ou un réseau social seuls ne suffisent pas) ; chaque extrait contrôlé sur sa page par `controler` ; positions par le géocodeur de l’IGN.

**Limite** : « rien sous ce nom » veut dire que ces recherches n’ont rien trouvé, pas que la brasserie n’existe pas.

## Non proposés, et pourquoi

| Candidat | Raison |
|---|---|
| BRASSERIE LA MANDALE (`sirene:828481572`) | La Mandale : un annuaire seul (info-lux) en deux passages, ni site, ni office, ni Untappd, ni téléphone |
| AQUA AMARA (`sirene:907847495`) | Brasserie Amara : le site répond, mais aucune page ne porte de date et ses pages datent de 2023 (une seule modifiée en juillet 2026 d'après le plan du site) ; un annuaire la dit fermée ; son activité actuelle n'est pas établie (comme Eleos, 21/12) |
| BRASSERIE DE NETTANCOURT (`sirene:789163086`) | Brasserie de Nettancourt : un annuaire seul (info-lux) en deux passages, ni site, ni office, ni téléphone |
| Brasserie de Nettancourt (`way/97729953`) | Brasserie de Nettancourt (OSM, Nettancourt) : même nom que sirene:789163086 (Revigny-sur-Ornain), aucune page ne relie les deux adresses ; rien lu en deux passages |

## Les fiches proposées

## Lot dep-55-r2 — 0 proposition(s), 1 fiche(s) nouvelle(s)

### 1. Brasserie La Dunoise — fiche nouvelle

- n : (vide) → Brasserie La Dunoise
- c : (vide) → Milly-sur-Bradon
- d : (vide) → 55
- lat : (vide) → 49.39723
- lon : (vide) → 5.20496
- km : (vide) → 415.3
- cat : (vide) → 0 (À confirmer)
- conf : (vide) → (vide)
- note : (vide) → Le site de la brasserie la présente comme une microbrasserie et distillerie artisanale et parle d'un lieu d'accueil ouvert au public, sans dire ni jours ni heures, ni ce qu'on peut y acheter ou y boire ; il vend ses bières en ligne.
- addr : (vide) → 22 Route de Dun, 55110 Milly-sur-Bradon
- src : (vide) → https://www.ladunoise.fr/notre-brasserie-artisanale/
- coordPrecision : (vide) → centre
- beers.0.type : (vide) → ipa
- beers.0.libelle : (vide) → La Blonde IPA
- beers.0.url : (vide) → https://www.ladunoise.fr/product/la-dunoise-blonde-ipa/
- beers.1.type : (vide) → blonde
- beers.1.libelle : (vide) → La Blonde Ale
- beers.1.url : (vide) → https://www.ladunoise.fr/product/la-dunoise-blonde-ale/
- beers.2.type : (vide) → ambree
- beers.2.libelle : (vide) → La Bombarde
- beers.2.url : (vide) → https://www.ladunoise.fr/product/la-bombarde-ambree/
- beers.3.type : (vide) → ipa
- beers.3.libelle : (vide) → La Black IPA
- beers.3.url : (vide) → https://www.ladunoise.fr/product/la-dunoise-black-i-p-a/
- beers.4.type : (vide) → autre
- beers.4.libelle : (vide) → La Grand Cru
- beers.4.url : (vide) → https://www.ladunoise.fr/product/la-dunoise-grand-cru/
- beers.5.type : (vide) → ipa
- beers.5.libelle : (vide) → L'Imperial IPA
- beers.5.url : (vide) → https://www.ladunoise.fr/product/la-dunoise-imperial-i-p-a/
- contact.tel : (vide) → 06 85 49 65 83
- contact.site : (vide) → https://www.ladunoise.fr/
- contact.source : (vide) → https://www.ladunoise.fr/contacter-la-dunoise/
- contact.verifieLe : (vide) → 2026-12-22
- verifieLe : (vide) → 2026-12-22

Sources (vérifiée le 2026-12-22) : https://www.ladunoise.fr/notre-brasserie-artisanale/ ; https://www.ladunoise.fr/contacter-la-dunoise/ ; https://data.geopf.fr/geocodage/search?q=Milly-sur-Bradon&type=municipality&limit=5

Extrait lu : « La Dunoise est une microbrasserie et distillerie artisanale engagée, productrice de boissons premium. »

Choix du vérificateur : SIRENE l'enregistre sous l'enseigne « BOMBARDE » ; les mentions légales du site donnent le même SIRET de siège (Dun-sur-Meuse) et l'adresse de production à Milly-sur-Bradon, retenue. Catégorie 0 : le site parle d'un « lieu d'accueil ouvert au public » et son bandeau, lu le 22/12/2026, annonce « Noël à la brasserie ce samedi 19 décembre », sans dire de vente ni de bar à la brasserie ; un annuaire (info-lux) et un agrégateur (Cirkwi) parlent d'un bar le vendredi et d'un retrait en semaine, non repris. Téléphone : un portable, seul numéro publié par la brasserie (règle du 21/10). Bières : les six de la page d'accueil, chacune avec sa page produit ; le type n'est repris que quand la page produit l'écrit (« Bière Blonde IPA », « bière blonde Ale », « Bière ambrée », « notre bière black IPA », « Cette imperial IPA », persona la-brasserie) ; La Grand Cru reste « autre », sa page la disant « Belgian Golden Strong Ale » ; Untappd n'a rien rendu de lisible. Activité récente : ce bandeau, qui annonce aussi une pause du 20 décembre au 4 janvier, laissée hors de la note pour qu'elle ne se périme pas (persona Cédric, 22/12). Aucun nom de personne repris (la page d'histoire en cite). Le lecteur a signalé une consigne dans une page du site ; rien de tel dans le HTML brut relu le 22/12. Extrait et contact relus sur la page brute le 22/12.

**Aperçu de la fiche** (état du moment calculé le mardi 22 décembre 2026 à 07:59, heure de Paris) :

> - Ce qu’on peut y faire
> - À confirmer
> - Adresse
> - 22 Route de Dun, 55110 Milly-sur-Bradon
> - Pas encore dans la fiche : ses horaires.
> - [Chercher sur Google Maps](https://www.google.com/maps/search/?api=1&query=Brasserie+La+Dunoise+Milly-sur-Bradon)
> - Google Maps cherche par le nom et la commune : vérifiez que c’est la bonne brasserie.
> - Joindre la brasserie
> - [Appeler le 06 85 49 65 83](tel:+33685496583)
> - [Site de la brasserie](https://www.ladunoise.fr/)
> - Ses bières
> - [La Blonde IPA · IPA](https://www.ladunoise.fr/product/la-dunoise-blonde-ipa/) — très houblonnée, souvent amère
> - [La Blonde Ale · Blonde](https://www.ladunoise.fr/product/la-dunoise-blonde-ale/) — claire et légère
> - [La Bombarde · Ambrée](https://www.ladunoise.fr/product/la-bombarde-ambree/) — cuivrée, notes de caramel
> - [La Black IPA · IPA](https://www.ladunoise.fr/product/la-dunoise-black-i-p-a/)
> - [La Grand Cru](https://www.ladunoise.fr/product/la-dunoise-grand-cru/)
> - [L'Imperial IPA · IPA](https://www.ladunoise.fr/product/la-dunoise-imperial-i-p-a/)
> - Lu sur [ladunoise.fr](https://www.ladunoise.fr/notre-brasserie-artisanale/) le 22 décembre 2026. Rien n’établit encore ce qu’on peut y faire.

Empreinte du lot : 01576e37a47a
