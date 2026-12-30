# Veille : applications proches de Mousse de Poche (16/10/2026)

Faite par un agent de recherche le 16/10, sur demande de Cédric (« recherche
sur le web et dans les dépôts GitHub GitLab si une application existe déjà
ou proche, pour le vin, le whisky… et prends les meilleures idées »). Tout
ce qui suit a été lu à l'URL citée. Limites : la recherche par API GitHub
était refusée depuis le conteneur (403) — recherche par le web et par
<https://github.com/topics/brewery> ; l'exploration GitLab n'a rien rendu
de lisible.

## Ce qui existe

### Bière

| Nom | Lien | Type | Notable |
|---|---|---|---|
| Open Brewery DB | <https://github.com/openbrewerydb/openbrewerydb> | Données (MIT) + API | `brewery_type` dont `closed`, `planning`, `brewpub`, `taproom` ; seulement 3 brasseries françaises d'après ses statistiques. |
| Open Brewery Map | <https://brewmap.openstreetmap.de/> | Open source, OSM | Légende à 3 types ; données OSM « mises à jour toutes les heures » ; lien « Bugs ». |
| BrewMap UK | <https://github.com/jones139/BrewMap> | Open source | Compteurs par type ; étendu au cidre, poiré, distilleries ; page « tagQueries » des lieux peut-être mal étiquetés. |
| OpenBeerMap | <https://openbeermap.github.io/> | Open source (MIT) | Bières pression lues dans OSM ; un lieu absent se signale par une note OSM. |
| biere-tourisme.fr | <https://www.biere-tourisme.fr/> | Organisation professionnelle | Entrée par région avec compteur ; formulaire « nouvelle brasserie ». |
| Untappd | <https://untappd.com/> | Commercial | Fiches vérifiées par le propriétaire, check-ins. |
| Route des Brasseurs (Mauricie) | <https://www.authentikcanada.com/fr/blog/la-route-des-microbrasseries-du-quebec> | Carte papier | Passeport tamponné, circuit. |

### Vin, whisky, cidre, ferme

| Nom | Lien | Type | Notable |
|---|---|---|---|
| GéoGrappe | <https://geograppe.fr> | Annuaire cartographique | Données INAO et OSM ; pages par région. |
| Rue des Vignerons | <https://www.ruedesvignerons.com/> | Commercial | Domaines ouverts en semaine ou le week-end. |
| Scotch Whisky Association | <https://scotch-whisky.org.uk/discover-scotch/distillery-map/> | Organisation professionnelle | Carte mise à jour chaque printemps ; circuits tout faits et « faites le vôtre » ; « vérifiez auprès de la distillerie avant de partir ». |
| Route du cidre | <https://en.normandie-tourisme.fr/itinerary/route-du-cidre/> | Itinéraire | Circuit balisé. |
| Bienvenue à la ferme | <https://www.bienvenue-a-la-ferme.com/> | Réseau des Chambres d'agriculture | Filtres par point de vente et par produit. |

## Les idées retenues, et leur sort

| # | Idée | Vue sur | Sort |
|---|---|---|---|
| 1 | « Vérifiez avant de partir » près des horaires et de « Y aller » | Scotch Whisky Association | **S27** (texte seul) |
| 2 | Légende des catégories visible sur la carte | Open Brewery Map | **S27** (présentation) |
| 3 | Entrée par région (département) avec compteur | biere-tourisme.fr | **S27** (calcul local) |
| 4 | « Ma tournée » : les favoris en un circuit, ouvert dans une appli d'itinéraire (étapes seules, jamais le départ) | circuits whisky, route du cidre | **S27** |
| 5 | « Corriger sur OpenStreetMap » pour une fiche dont la source est OSM | OpenBeerMap, Open Brewery Map | **S27** si une fiche a OSM pour source |
| 6 | « Vérifié le … » à côté de chaque information | OSM `check_date` | existe déjà (« Vérifiée le ») ; par champ : données, décision de Cédric |
| 7 | Écran « Sources et licences », mention ODbL | openstreetmap.org/copyright | pied de page existant ; obligatoire si des données OSM entrent dans `data/` |
| 8 | Statut « fermée » et date de version des données | Open Brewery DB `closed` | BACKLOG (décision de Cédric sur le schéma) |
| 9 | Candidates mal étiquetées pour la veille | BrewMap « tagQueries » | BACKLOG (outil de veille) |
| 10 | « Boire sur place » : avec ou sans cuisine | Brewers Association, OSM | BACKLOG (données à sourcer) |

## Écartées, et pourquoi

- Notes, avis, check-ins, abonnés (Untappd, Vivino) : comptes et serveur ;
  l'activité locale révèle des positions ; une note sans origine serait
  une donnée inventée.
- Fiches « vérifiées par le propriétaire », enrichissement payant : comptes,
  serveur, publicité.
- Questionnaire avec pourcentage de compatibilité : un score inventé.
- Scan d'étiquette : une image envoyée à un serveur.
- Achat ou réservation intégrés : serveur, paiement, compte.
- Édition OSM dans l'application : un compte, et des données qui
  changeraient sans accord de Cédric.
- Passeport tamponné : suivrait les visites de la personne.

## Jeux de données ouverts pour la France

- OSM `craft=brewery` : ODbL (attribution, partage à l'identique) — à
  trancher avec la licence de `data/` (S23).
- Open Brewery DB : MIT, 3 fiches françaises.
- Base SIRENE : Licence Ouverte 2.0 ; code NAF 11.05Z (fabrication de bière),
  non vérifié sur la nomenclature.
- « Caves à bière » (data.gouv.fr) : Île-de-France, mise à jour de 2020.

---

# Veille du 04/12/2026 : ce qui manque au-delà du besoin initial

Demande de Cédric du 04/12 : « Qu'est-ce qu'aujourd'hui il manquerait ? […] faire une recherche sur le web et créer l'ensemble des issues manquantes et les planifier dans des sprints futurs dans les routines ». Recherche faite par un agent, le 04/12. Les constats ont été vérifiés dans le code avant de créer les issues. Le lien `geo:` de « Y aller » existait déjà : la piste V2 a été corrigée en conséquence.

## Sources lues

| Source | Ce qui est notable |
|---|---|
| Brasseurs de France, *Livre blanc du tourisme brassicole* (01/2025) | Accessibilité des brasseries (PMR), circuits, mobilités douces (boucle vélo « Bières et houblonnières »), consommation responsable (transports, sans alcool), visites et ateliers, accords mets-bières ; la mention sanitaire en couverture |
| Brasseurs de France, bilan du marché 2025 (03/02/2026) | 213 ouvertures et 209 fermetures en 2025 ; sans alcool +11,5 % |
| Vin & Société, *Exemples concrets d'application de la loi Évin* | Un site internet est un support permis ; contenu objectif ; la mention sanitaire ; pas de pop-up |
| Cass. crim. 20/01/2026, n° 24-83.474 (JurisMétiers) | Le nom d'un produit est permis sur un site ; les visuels et slogans restent limités |
| schema.org/Brewery | Données structurées : horaires, position, téléphone, accès |
| GéoGrappe, biere-tourisme.fr | Une page par lieu et par région, avec des compteurs |
| OpenBeerMap | Un lieu manquant se signale par une note OSM, sans compte |
| Antwerp Beer Guide (2026) | Navigation par ligne de tram |
| *Lu seulement dans les résumés de recherche* : Untappd 2025, CoMaps, acceslibre, DATAtourisme, Agence Bio, « Arrêts de transport en France », OpenAgenda, passeports de brasseries (Raleigh, Québec), Moisson des Brasseurs | Événements, plus de 900 catégories, navigation hors ligne, données ouvertes d'accessibilité et de tourisme, bio, transports, agendas |

## Les pistes et leur sort

Les issues portent l'étiquette `veille`, et l'epic E39 les reprend. Elles sont rangées dans `docs/BACKLOG-AUTONOME.md`, « Veille du 04/12 ».

| # | Piste | Issue | Sort |
|---|---|---|---|
| V1 | La mention sanitaire sur chaque image partagée | #373 | S404, en premier |
| V2 | « Y aller » à pied, à vélo, en transports | #374 | S405 |
| V3 | Une page de couverture par département | #375 | S406 |
| V4 | Tournée : GPX, jours où tout est ouvert | #376 | S407 |
| V5 | Données ouvertes (JSON, CSV, GeoJSON) | #377 | S408, licence à Cédric |
| V6 | Grille « Loi Évin » pour les textes de l'IA | #378 | S409, décision |
| V7 | Rentrer sans conduire | #379 | S410, décision |
| V8 | Pages statiques par brasserie, JSON-LD | #380 | S411, décision ; #192 |
| V9 | Identifiants OSM et Wikidata | #381 | S412, décision |
| V10 | Signaler par une note OSM | #382 | S413, décision |
| V11 | Accessibilité des lieux | #383 | S414, décision |
| V12 | Visites et dégustations guidées | #384 | S415, décision |
| V13 | DATAtourisme | #385 | S416, décision |
| V14 | Événements, `.ics` | #386 | S417, décision |
| V15 | Bio (Agence Bio) | #387 | S418, décision |
| V16 | Arrêt de transport le plus proche | #388 | S419, décision |
| V17 | Circuits balisés | #389 | réglé le 30/12 dans la note de deux fiches |
| V18 | Cidre, spiritueux, vin | #390 | S421, décision de périmètre |
| V19 | Loi Évin, avis d'un juriste | #391 | question |
| — | Accords mets-bières | #61 | commentaire ajouté à l'issue existante |

Les pistes déjà ouvertes ailleurs n'ont pas eu de nouvelle issue :
- saisons (#302) et jours fériés (#298) ;
- nouveautés du mois (#49) ;
- canal hors GitHub (#38) ;
- styles de bière (#50) ;
- vrai téléphone (#58) ;
- grilles tirées des notes (#327).

## Écartées

Écartées parce qu'elles violent une règle du projet :
- **passeport ou check-in géolocalisé** : la position partirait sur un serveur, avec un compte, et les visites seraient suivies ;
- **notes et avis à la Untappd** : il faudrait des comptes et un serveur ;
- **traduction des notes** : décision du 04/12 ;
- **chat d'IA** : #329, décision du 04/12 ;
- **appels à acceslibre, DATAtourisme ou OpenAgenda depuis la page** : la clé se retrouverait dans la page, et la requête révélerait la zone consultée. Ces sources ne servent qu'au build ou dans les outils ;
- **label Accueil Vélo** : aucun jeu de données ouvert trouvé ;
- **fiches enrichies payantes** : à Cédric seul.
