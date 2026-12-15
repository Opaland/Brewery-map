# Lot dep-08-r2 — les Ardennes (S346)

Ce lot ajoute **2 fiches nouvelles**, par la règle de Cédric du 21/10 (`docs/DECISIONS.md`).

**Décompte** : 6 candidats = 2 proposés + 4 non proposés (tableau ci-dessous).
Catégories proposées : 1 « acheter et consommer », 1 « acheter seulement », 0 « pas de vente », 0 « à confirmer », 0 « consommer sur place seulement ».

**Comment le lot a été fait** (`.claude/skills/campagne-departement/SKILL.md`) : candidats du registre SIRENE et de la couche OpenStreetMap ; lecture par les agents (site officiel, puis Untappd et office de tourisme, au moins deux recherches par candidat ; un annuaire, un article ou un réseau social seuls ne suffisent pas) ; chaque extrait contrôlé sur sa page par `controler` ; positions par le géocodeur de l’IGN.

**Limite** : « rien sous ce nom » veut dire que ces recherches n’ont rien trouvé, pas que la brasserie n’existe pas.

## Non proposés, et pourquoi

| Candidat | Raison |
|---|---|
| L'ASSOCIATION DES BRASSEURS ARDENNAIS DE HAYBES (`sirene:911692556`) | lu le 15/12 : aucune page ne décrit cette association de la place de la Charité ; la Brasserie Ardennaise de Haybes de l'office est à une autre adresse (quai du Docteur Hamaide), aucun rattachement établi |
| Brasserie d'Yvois (`node/10237903301`) | lu le 15/12 : le site de la brasserie (brasseriedyvois.fr) répond 503 en http et en https ; annuaires seuls, contradictoires : à relancer |
| La Petite Brasserie Ardennaise (`node/3716835480`) | lu le 15/12 : la page de l'office de Charleville-Sedan refuse la lecture (403), non contournée ; un agrégateur de 2015 seulement, à une autre adresse qu'OSM : à relancer |
| Micro-Brasserie du Clos Belle Rose (`node/5859650075`) | lu le 15/12 : un agrégateur seul ; brasse pour un hôtel d'après un résumé de recherche, accueil du public non établi |

## Les fiches proposées

## Lot dep-08-r2 — 0 proposition(s), 2 fiche(s) nouvelle(s)

### 1. Signy Bière d'Abbaye — fiche nouvelle

- n : (vide) → Signy Bière d'Abbaye
- c : (vide) → Signy-l'Abbaye
- d : (vide) → 08
- lat : (vide) → 49.70028
- lon : (vide) → 4.42125
- km : (vide) → 448.3
- cat : (vide) → 1 (Acheter et consommer sur place)
- conf : (vide) → moyenne
- note : (vide) → La page « Visites » du site de la brasserie annonce l'accueil, la vente et la dégustation trois après-midi par semaine. La visite guidée avec dégustation se fait sur réservation seulement.
- addr : (vide) → 44 rue de l'Abbaye, 08460 Signy-l'Abbaye
- src : (vide) → https://signy.fr/visites/
- coordPrecision : (vide) → address
- beers : (vide) → []
- contact.site : (vide) → https://signy.fr/
- contact.source : (vide) → https://signy.fr/visites/
- contact.verifieLe : (vide) → 2026-12-15
- horaires.0.nature : (vide) → accueil
- horaires.0.lun : (vide) → fermé
- horaires.0.mar : (vide) → fermé
- horaires.0.mer : (vide) → 14 h 30 – 17 h
- horaires.0.jeu : (vide) → fermé
- horaires.0.ven : (vide) → fermé
- horaires.0.sam : (vide) → 14 h 30 – 17 h
- horaires.0.dim : (vide) → 14 h 30 – 17 h
- horaires.0.source : (vide) → https://signy.fr/visites/
- horaires.0.verifieLe : (vide) → 2026-12-15
- verifieLe : (vide) → 2026-12-15

Sources (vérifiée le 2026-12-15) : https://signy.fr/visites/ ; https://data.geopf.fr/geocodage/search?q=44+rue+de+l%27Abbaye%2C+08460+Signy-l%27Abbaye&limit=5

Extrait lu : « Accueil, vente et dégustation mercredi, samedi et dimanche de 14h30 à 17h »

Choix du vérificateur : Catégorie 1 : « Accueil, vente et dégustation » est écrit sur le site officiel, avec ses jours et ses heures. Confiance moyenne : la dégustation n'est pas décrite au-delà de ces mots. Adresse : celle de SIRENE, que la page « Contact » du site redit (« 44 rue de l'Abbaye »). Pas de téléphone : le site n'en publie pas ; le portable lu sur la page de l'office n'est pas repris (règle du 31/10). L'adresse www.signy.fr renvoie sur signy.fr : l'adresse finale est gardée. Pages relues à la main le 15/12.

**Aperçu de la fiche** (état du moment calculé le mardi 15 décembre 2026 à 07:56, heure de Paris) :

> - Ce qu’on peut y faire
> - Acheter et consommer sur place
> - Maintenant
> - À 7 h 56 (heure de Paris), accueil du public : fermé, d’après les horaires publiés. Prochaine ouverture : demain à 14 h 30.
> - Adresse
> - 44 rue de l'Abbaye, 08460 Signy-l'Abbaye
> - Pas encore dans la fiche : son téléphone et ses bières.
> - [Chercher sur Google Maps](https://www.google.com/maps/search/?api=1&query=Signy+Bi%C3%A8re+d%27Abbaye+Signy-l%27Abbaye)[Ses bières sur Untappd](https://untappd.com/search?q=Signy+Bi%C3%A8re+d%27Abbaye&type=brewery)
> - Google Maps cherche par le nom et la commune : vérifiez que c’est la bonne brasserie.
> - Joindre la brasserie
> - [Site de la brasserie](https://signy.fr/)
> - Horaires
> - Horaires d’accueil du public
> - Lundi | fermé
> - Mardi | fermé
> - Mercredi | 14 h 30 – 17 h
> - Jeudi | fermé
> - Vendredi | fermé
> - Samedi | 14 h 30 – 17 h
> - Dimanche | 14 h 30 – 17 h
> - Ils peuvent avoir changé depuis : la source ne dit pas jusqu’à quand ils valent.
> - Lu sur [signy.fr](https://signy.fr/visites/) le 15 décembre 2026. La source cite la vente ou l’accueil, avec des réserves ou des manques.

### 2. La Margoulette — fiche nouvelle

- n : (vide) → La Margoulette
- c : (vide) → Bergnicourt
- d : (vide) → 08
- lat : (vide) → 49.41933
- lon : (vide) → 4.25319
- km : (vide) → 418.1
- cat : (vide) → 2 (Acheter seulement)
- conf : (vide) → moyenne
- note : (vide) → D'après l'office de tourisme des Ardennes : vente directe à la brasserie, et visite par groupe de 12 personnes avec dégustation.
- addr : (vide) → Route du château, 08300 Bergnicourt
- src : (vide) → https://www.ardennes.com/producteur/la-margoulette/
- coordPrecision : (vide) → centre
- beers : (vide) → []
- contact.tel : (vide) → 03 24 38 17 81
- contact.source : (vide) → https://www.ardennes.com/producteur/la-margoulette/
- contact.verifieLe : (vide) → 2026-12-15
- horaires.0.nature : (vide) → vente
- horaires.0.lun : (vide) → fermé
- horaires.0.mar : (vide) → 14 h 30 – 18 h 30
- horaires.0.mer : (vide) → fermé
- horaires.0.jeu : (vide) → 14 h 30 – 18 h 30
- horaires.0.ven : (vide) → 14 h 30 – 18 h 30
- horaires.0.sam : (vide) → 15 h 30 – 18 h 30
- horaires.0.dim : (vide) → fermé
- horaires.0.source : (vide) → https://www.ardennes.com/producteur/la-margoulette/
- horaires.0.verifieLe : (vide) → 2026-12-15
- verifieLe : (vide) → 2026-12-15

Sources (vérifiée le 2026-12-15) : https://www.ardennes.com/producteur/la-margoulette/ ; https://data.geopf.fr/geocodage/search?q=Bergnicourt&type=municipality&limit=5

Extrait lu : « Vente directe et visite de la brasserie par groupe de 12 personnes »

Choix du vérificateur : Source : la page de l'office de tourisme seule (confiance moyenne au plus). Catégorie 2, pas 1 : la dégustation n'est décrite qu'avec la visite de groupe. Horaires : « Ouverte mardi, jeudi et vendredi 14h30-18h30 et le samedi 15h30-18h30 », même page ; les horaires datés de 2027 de la page ne sont pas repris. Téléphone : le fixe publié dans le bloc de contact de la brasserie sur l'office (règle du 31/10). Le site cité par l'office (bieres-la-margoulette.com) ne répond pas : non repris. Pages relues à la main le 15/12.

**Aperçu de la fiche** (état du moment calculé le mardi 15 décembre 2026 à 07:56, heure de Paris) :

> - Ce qu’on peut y faire
> - Acheter seulement
> - Maintenant
> - À 7 h 56 (heure de Paris), vente : fermé, d’après les horaires publiés. Prochaine ouverture : aujourd’hui à 14 h 30.
> - Adresse
> - Route du château, 08300 Bergnicourt
> - Pas encore dans la fiche : ses bières.
> - [Ses bières sur Untappd](https://untappd.com/search?q=La+Margoulette&type=brewery)
> - Joindre la brasserie
> - [Appeler le 03 24 38 17 81](tel:+33324381781)
> - Horaires
> - Horaires de vente
> - Lundi | fermé
> - Mardi | 14 h 30 – 18 h 30
> - Mercredi | fermé
> - Jeudi | 14 h 30 – 18 h 30
> - Vendredi | 14 h 30 – 18 h 30
> - Samedi | 15 h 30 – 18 h 30
> - Dimanche | fermé
> - Ils peuvent avoir changé depuis : la source ne dit pas jusqu’à quand ils valent.
> - Lu sur [ardennes.com](https://www.ardennes.com/producteur/la-margoulette/) le 15 décembre 2026. La source cite la vente ou l’accueil, avec des réserves ou des manques.

Empreinte du lot : 664cf52bf7a1
