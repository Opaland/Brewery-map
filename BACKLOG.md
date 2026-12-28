# Backlog — Mousse de Poche

Ce qui n'est pas dans le sprint actif. Rien d'ici ne se développe sans sa story
(`docs/stories/`, CLAUDE.md §10bis). Une ligne livrée est barrée, avec sa preuve.

## Poids du premier écran *(27/12, S629)*

- 204 977 octets sur 205 000 (`poids.spec.ts`) : la prochaine fonction du premier écran doit d'abord en sortir quelque chose. Pas de CSS sans usage trouvé dans `src/index.css`.

## Position rendue au retour du carnet *(27/12, S629)*

- `barre-du-bas.spec.ts`, CA4 « Revenir au carnet » : sur la CI (Chromium), la liste revient parfois à 682 ou 691 px au lieu de 700, et y reste. Le test est exigeant à dessein et repasse à la relance ; la porte rougit quand même (test instable).
  - Écarté, mesuré : page trop courte (3 139 px de marge) ; couche OpenStreetMap livrée pendant le défilement, le carnet, la fiche ou le retour (700 à chaque fois) ; processeur ralenti de 4 à 12 fois (15 essais, 700 à chaque fois) ; position lue trop tôt par le test (lue au geste : 700).
  - **28/12 (S733)** : la position est reposée à l'image suivante, comme pour « Voir toute la liste ». La cause (le dernier pas du défilement animé de la fiche) est déduite et rejouée par un test, pas observée sur la CI : si 682 revient, reprendre ici.
  - Piste d'avant : un texte au-dessus de la liste qui raccourcit après le retour, que le navigateur compense. Garder la trace du premier échec, pas de la relance (`trace: 'retain-on-failure'` le temps de le voir).

## Demande de Cédric du 16/10 — « dans un prochain sprint »

Ce qu'il a écrit, découpé ; rien n'est commencé, chaque sprint attend son go.

1. **Partir de n'importe quelle commune de France.** Plus de commune par
   défaut ni de liste déroulante : un champ de recherche sur toutes les
   communes. Piste : le Code officiel géographique de l'INSEE, ou le jeu
   « communes » d'Etalab (data.gouv.fr), avec coordonnées, **embarqué dans
   l'application** (environ 35 000 communes, poids à mesurer) plutôt qu'une
   API interrogée à chaque frappe : la commune tapée ne quitte pas le
   navigateur (CLAUDE.md §0) et la recherche marche hors ligne. Question :
   que montre l'écran avant le premier choix (aucune distance ?).
2. **Le mode PWA.** Il existe depuis S6 : manifeste, installation,
   service worker, fiches consultables hors ligne (`tests/e2e/hors-ligne.spec.ts`).
   À préciser par Cédric : ce qui lui manque (bouton « Installer » visible ?
   icône ? mise à jour ?).
3. **Coordonnées depuis l'open data** (téléphone, adresse, site). Pistes :
   OpenStreetMap (étiquettes `phone`, `website`, `opening_hours`), la base
   SIRENE (adresse du siège, pas le téléphone ; l'API des entreprises était
   injoignable depuis l'environnement le 16/10). Elles passent par des lots
   de propositions comme le reste — **sauf si Cédric change la règle du
   §0** (accord ligne par ligne) pour ces champs : à lui de dire.
4. **La vraie position de chaque brasserie.** 101 fiches ont une position
   communale (S59 : pas des centres de commune, `docs/PRECISION.md`). Piste : géocoder l'adresse avec la Base Adresse
   Nationale (api-adresse.data.gouv.fr) et proposer les coordonnées en lot
   (précision `address`), adresse par adresse.
5. **Chaque mois : nouvelles brasseries, changements, fermetures, par
   région.** La veille (S15) produit déjà le lot du mois, non armée. Il
   manque : un statut « fermée » dans le schéma (question déjà posée), et
   **à l'écran une icône qui ouvre les nouveautés du mois, classées par
   région puis par commune**. Ce qui s'affiche serait ce que Cédric a
   accepté, jamais une proposition non lue.

Ordre proposé : 4 et 3 (données, en lots), 1 (recherche de commune), 5
(statut « fermée » puis écran des nouveautés), 2 selon sa réponse.

**Suite (16/10)** : 1 et 2 faits en S21 (recherche de communes, bouton
« Installer », localisation). Pour 3 (open data), Cédric : « fais ce que tu
penses être le mieux » → des lots de propositions comme le reste (§0),
regroupés par source pour qu'un lot entier puisse s'accepter d'une phrase.
Restent 3, 4 et 5.

## Restes de S368 (28/10)

- Sur la carte, le marqueur du 4 (violet `#6a3d9a`) et celui du 2 (bleu `#1d5f9a`) ne diffèrent que par la teinte (luminance 1,15:1, revue adverse) ; le libellé et la légende les distinguent. Même régime que le 1 et le 2 : une forme ou un signe par catégorie le réglerait pour toutes.
- Questions à Cédric (persona) : le libellé du 4, et la catégorie d'un bar de brasserie dont la source ne parle pas de vente à emporter.

## Routine quotidienne — restes

Demande de Cédric du 06/11 : chaque matin, la routine « Région du jour » (7 h 47, heure de Paris) traite d'abord les lignes de cette section, puis la région suivante, puis vérifie la mission avec les personas. Une ligne par point, datée ; une ligne faite est barrée.

- 06/11 : Mash Pit Brewpub (Seignosse) a la même adresse que La Séquère : savoir si c'est le même lieu avant de créer une fiche. *09/11 : non tranché. La fiche de l'office pour Mash Pit date de février 2026 ; le site de La Séquère tourne sur WordPress 5.6 (2020). Mash Pit a sans doute pris la place de La Séquère, mais rien ne le dit en toutes lettres : **question à Cédric** (le retrait d'une fiche est le sien).*
- ~~06/11 : Brasserie Lalune, Winterholer et Maison PIP ont été lues via des résumés : rouvrir leurs pages et confirmer les extraits.~~ 09/11 : `controler` a trouvé les trois extraits sur leur page avant l'application (PR #272).
- ~~06/11 : Brasserie Rainon : le point OSM est à Villegouge, le site dit Tauriac ; confirmer le lieu de vente.~~ 09/11 : le site écrit « 10 Route du Meine Bernard 33710 TAURIAC », relu par `controler` ; la fiche reste à Tauriac.
- 08/11 : la routine ne s'est pas déroulée (la session a redémarré au moment du déclenchement) ; reprise le 09/11.

## Restes de S348, Aude (12/11, issue #189)

- À relancer : la Brasserie des Voûtes (seule source : un PDF de l'office, que controler ne lit pas), Fute-Fûte (chercher sur un office), La Mandra, Blanque Fougasse, Saint-Christol (une seule recherche faite).
- `controler` ne lit pas les PDF : une fiche dont la seule source est un PDF ne peut pas entrer. À voir si une source en PDF doit être lue (issue à ouvrir si le cas revient).

## Restes de S348, Ariège (12/11, issue #189)

- À relancer : la brasserie d'Alzen (`personne:4`, nommée par l'agence de tourisme) ; Petite Sibérie, Les Paloufettes, La Fille de l'Orge / Les Terres de Solan, citées par l'agence mais absentes des candidats.
- Destral : « pas encore ouverte au public » d'après l'agence ; à revoir à la prochaine veille.
- Globe Trotter, La Boussole, Co-Hop, SOS Bière, BIM, La Bonne Foix et Kamris restent au centre de leur commune (#274, ou adresse non publiée).

## E38 — Claude dans le logiciel (11/11)

- S381 faite le 23/12 (#324) : le mot du mois dans « Quoi de neuf ? », s'il passe la grille de S409 ; rien ne s'affiche avant le prochain mot accepté (décembre ne la passe pas). Reste : le volet « ce qui a été envoyé », la relecture d'Inès, et un e2e du bloc avec le premier mot publiable.
- La routine « Département du jour » dans GitHub Actions (idée 3 de `docs/ETUDE-NETATMO.md`), en propositions seulement : après S381, sur go de Cédric.

## Restes de S347, Vienne (11/11, issue #188)

- À relancer : Bières de Montmorillon (site en 403), Brasserie Difre, La Nobilienne, Thirsty Steves, Cluricaume et Crafty Brewpub (domaines qui ne se résolvent pas depuis la session), 3 Brasseurs Poitiers (page locale en 404), Epikur (annuaire seul).
- La Manufacture de Bières : ses horaires (deux jeux sur deux pages, « 16-19h ») sont dans la note ; les mettre en créneaux quand une page donnera la saison.
- Pirates du Clain reste au centre de Ligugé (aucune adresse publiée).

## Restes de S347, Deux-Sèvres (10/11, issue #188)

- À relancer : La Chamoise (503), La Thouarsaise (domaine qui ne se résout pas), Brasserie du Val de Sèvre à Pamproux (503), et brasseriedumarais.fr (503), peut-être l'ancien site de Tête de Mule.
- Tête de Mule et La Gabarde restent au centre de leur commune tant que #274 n'est pas fait (l'IGN ne trouve pas « rue du Port de Brouillac » ni le lieu-dit « Roche Gabard »).
- Pelboise : le site n'a rien publié depuis juillet 2023 (« plus de stocks de bouteilles ») ; confiance faible, à revoir à la prochaine veille.

## Restes de S347, Pyrénées-Atlantiques (09/11, issue #188)

- À relancer : La Braspérie (adresse contradictoire), Greenwitch (adresse contradictoire), Etxeko Bob's Beer (503), Bipil, Kipett et La Clique (sites qui ne se résolvent pas), DC Beer Factory (404).
- Luma et La Clouque restent au centre de leur commune tant que #274 n'est pas fait.

## Restes de S347, deuxième partie (06/11, issue #188)

- À relancer : Azimut (429), Bon Voyage (injoignable), Brasserie du Bahus et Brasserie Naturelle des Landes (pages de l'office des Landes en 403), Aguiana (guide seul), La Ménagerie (brewpub sans adresse), le Centre de brassothérapie (vérification d'âge), Mad Occ', Cabestan, Les 3 Tertres, Mira, Tribu Zytha, « Y'a une sorcière dans ma bière » (plateforme seule), Natural Mystick (503), Zebull'in.

## Restes de S347, première partie (06/11, issue #188)

- À relancer (`campagne.ts relancer 16-r2` … `87-r2`) : Brasserie des Gabariers (son bar de Cognac), Big Hop, La Rainette, Fort Boyard, Garvoul, Science Infuse, Thiéfine, La Rieuse, Brasserie Autrement, Georgette, Petit Monde, La 23, La Chavagn', Les 3 Croquants, FAB, Grung, Bière de la Bastide, Champdoré, Michard.
- Les guides commerciaux (guide-du-perigord.com, guide-de-la-correze.com, guide-charente-maritime.com) ressemblent à des offices mais sont des annuaires : la consigne des agents ne les nomme pas. À ajouter à la consigne avant la deuxième partie.
- `outils/campagne.ts preparer` recopie l'enseigne SIRENE d'une entreprise individuelle dans `curation/campagne/<dép>-paquets.json`, et cette enseigne est parfois un nom de personne (24, `personne:3`). Rien n'en passe dans `data/`, mais le fichier est public : question à Cédric.

## Restes de S346, seconde partie (03/11, issue #187)

- À relancer (`campagne.ts relancer 67-r2`, `68-r2`, `88-r2`) : Météor (Hochfelden) et la Brasserie de Saint-Pierre, dont les sites refusent la connexion depuis le conteneur ; La Narcose (429), Le Refuge (403), 3 Mâts ; La Houblonnière (page d'office en 500) ; Brasserie du Réservoir (502), Brasserie du Vallon (404), Nagala ; Brasserie du Pays des Lacs, La Bonlohi (pages d'office en 404), La Brass'Potes, Le Van à Bières (403).
- Bicéphale (Blotzheim) : les sites de tourisme la placent à Sierentz ; la fiche reste à Blotzheim en confiance « faible », adresse à établir (persona Cédric).
- Saint-Louis : fixe et horaires lus sur la fiche de l'office du Pays de Barr, repris par la règle du 31/10.
- L'Altenbière : l'office écrit ses heures à l'anglaise (« Thu-Fri 4-7pm »), que `controler` ne relit pas ; elles restent dans la note.
- Réécrire un lot après `appliquer` le vide (il voit ses fiches dans `data/`) : vu le 03/11 sur dep-67 et dep-68, réparé en défaisant l'application. L'outil pourrait refuser `rendre` sur un lot déjà appliqué.

## Restes de S345, seconde partie (30/10, issue #186)

- À relancer : Crazy Hops (site lu, ni la vente régulière ni l'accueil établis), La Mousse de Bleau (domaine en vente), Second Degré (429), Microbrasserie du Saule (certificat expiré), Brew for Fun, Distrikt et Sapeur Brasseur (DNS), Respekt (vérification de l'âge), Tricyclhop (certificat du site de la ville), The Chubby Brewing Company, Inkraft (certificat), Brasserie Fondamentale, Brasserie Gus, Brasserie du Château à Montmorency.
- La Fabrique à Pression : a quitté Brunoy pour Évry-Grégy-sur-Yerres (77) d'après son site, vente sur rendez-vous. Absente des candidats du 77 : à ajouter à une relance.
- Rabourdin : le fixe s'écrit « + 33 1 64 25 76 05 » sur son site, `controler` ne relit pas ce « + 33 » détaché, et la fiche reste sans téléphone. L'outil est à élargir, puis le numéro à reprendre. Même cas pour le lien Untappd d'Orville, absent de la page contact, à lire sur une autre page.
- `src/donnees-osm/brasseries-osm.json` : le point `node/13098373138` portait un nom de personne ; écarté le 31/10 (S372).
## Restes de S345, première partie (29/10, issue #186)

- `campagne.ts rendre` écrit le compte rendu même quand `assembler` refuse une lecture (téléphone hors format, commune qui ne se géocode pas) : le lot annonce alors plus de fiches qu'il n'en porte, et `appliquer` n'en écrit qu'une partie, sans erreur. Vu le 29/10 (Soquee, Frogbeer). `rendre` devrait s'arrêter sur toute lecture refusée.
- Communes fusionnées : Pierrefitte-sur-Seine n'existe plus pour le géocodeur de l'IGN (Saint-Denis). Une lecture dont la commune a fusionné ne se géocode pas ; la fiche prend la commune nouvelle, et sa note le dit.
- À relancer : La Goutte d'Or (vérification de l'âge), Paname, La Montreuilloise, La Parisienne (sites injoignables depuis le conteneur), 3ienchs, Brasserie 925, Artemus, Demory, Homing Birds, Kintsugi.

## Restes de S344, seconde partie (29/10, issue #185)

- À relancer : Goulot (sa page répond 404 à l'outil de contrôle, 200 à un navigateur : l'en-tête envoyé par `controler` est sans doute en cause, à regarder), 2 Caps (403) et 7 Bonnettes (406), Tours du Malt (429), Bellenaert (vérification de l'âge, comme le Léman) ; sites en panne ou injoignables depuis le conteneur : Duyck, Osseus, Forest, Kino Beer, Wagnonville, Lepers, La Gueule de, Angelus, Artésienne, Paysanne de l'Artois, Terres d'Opale, Saint Rieul, Écol' aux Mousses, Brasserie à la Noye ; Dreum, Brasserie du Cateau (Vivat), Kmého, Tripoint.
- Deux sites de la Brasserie du Pays Flamand (Merville et Blaringhem) : deux fiches, un seul téléphone.

## Restes de S344, première partie (28/10, issue #185)

- Le Nord (59, 27 paquets) n'est pas lu : quota de recherches épuisé. Seconde partie de S344, avec un quota neuf.
- Douze candidats « à relancer » (`campagne.ts relancer 60-r2`, `62-r2`, `80-r2`) : sites en 503 ou en maintenance, 2 Caps (403) et un autre site (406) qui refusent la lecture automatique, Goulot (404 à l'outil seul), deux candidats OSM sans recherche faute de quota, L'Intemporelle (office seul, à mettre au même régime que Funquet et Clairmarais, catégorie 0 sur office, relevé par la persona Cédric).

## Restes de S365-S366 (27/10, issues #224 et #231)

- ~~`controler` ne sait pas lire un site derrière une page de vérification de l'âge~~ : fait en S386 (02/12, décision de Cédric) pour le formulaire « Age Gate ». Respekt, La Goutte d'Or, Bellenaert et le Léman se relisent à leur prochaine relance ; une autre forme de vérification se traitera quand une brasserie en aura besoin.
- Encore « à relancer » : L'Artense (63, site en 520), BE HERE Factory (74, 503), Brasserie du Comtat (84, 503).

## Restes de S363 (27/10, issue #221)

- Relevé le 03/11 : aucun échec de « Installer Chromium » en 75 installations (maximum 303 s). Si un rouge revient, essayer dans l'ordre : réduire ce qu'apt télécharge (les seules polices utiles aux écrans figés), `Acquire::Retries`, un autre miroir que `azure.archive.ubuntu.com`. Mesures dans `docs/stories/S363.md`.
- Jobs `navigateurs` (WebKit 140 Mo, Firefox 55 Mo) : au débit lent d'apt, environ 53 min pour WebKit ; leur délai reste 10 min, ils sont informatifs.

## Restes de S360 (27/10, issue #212)

- `visuel-references.yml` : un `push` exécute le workflow de la branche ; un compte en écriture peut retirer la garde dans sa branche. Une barrière réelle lirait le workflow depuis `main` (`workflow_run`). Relecteur de workflows, 27/10.
- Même job : aucun plafond de taille ni de nombre sur les PNG reçus (la signature seule est lue). Relecteur de workflows, 27/10.

## Revue du 21/10 (S334)

- **C10, la mutation hors du fichier de verrouillage** : Stryker est
  installé par `npm install --no-save`. Le mettre dans `devDependencies`
  imposerait `--legacy-peer-deps` à chaque `npm ci`. Une piste : un
  `package.json` à part pour la mutation.
- **Faux rouge possible de la sonde de version** (revue adverse S334) :
  si un commit plus récent se déploie pendant les deux minutes de la sonde,
  elle lit son empreinte et rougit. Elle ne peut jamais donner de faux vert.
- **Le rapport Playwright en échec** est un artefact gardé 7 jours ; il
  contient des traces des e2e (positions factices seulement, §0).

## Revue du 22/10 (S350, persona Bernard)

- **La case « Seulement les brasseries visitées ou avec ma note » (S561 ; « Seulement mon carnet » avant) ne se découvre pas** : elle est
  repliée sous « Plus de filtres » sur téléphone, et rien dans la fiche
  (après « J'y suis allé·e » ou la note) n'y renvoie. Un indice dans la
  fiche serait le complément minimal ; Cédric a choisi la case, pas un
  écran (22/10).
- **« (5) » sur la case, 2 lignes une fois cochée** : le nombre compte le
  carnet visible, la liste applique encore catégories, type, favoris et
  département. À essayer avec une vraie personne avant de changer quoi que
  ce soit (`docs/LIVRAISON.md`).
- **« notées »** peut se lire « avec une note de 1 à 5 » alors que la
  note est un texte libre : hypothèse de lecture, non mesurée.

## Revue du 21/10 (S333)

- **Rattacher plutôt qu'effacer** les visites et notes d'une fiche
  renommée (revue Bernard S333) : fait en S553 pour un point OSM devenu fiche.
- **Une couche OSM qui a échoué** ne se réessaie qu'au rechargement.

## Revue du 21/10 (S332)

- **Un mot de catégorie coupé sur ordinateur étroit, texte à 200 %** (revue
  adverse S332, non mesuré) : à 900 px, les deux colonnes de puces font
  environ 140 px ; `overflow-wrap: break-word` peut couper un mot. Le test
  A23 ne mesure que 320 px.
- **L'annonce d'un geste et le compte dans la même région** (revue Inès
  S332) : un lecteur d'écran peut couper la lecture de l'annonce quand le
  compte change ; à essayer avec NVDA ou VoiceOver (`docs/LIVRAISON.md`).

## Revue du 21/10 (S324)

- **Un point OSM renommé perd ses favoris.** « 3 Brasseurs (Poitiers) » est
  devenu « 3 Brasseurs » à la réextraction du 21/10 (`nomsUniques` : son
  homonyme a quitté la couche). L'identité tient au nom : un favori posé
  sous l'ancien nom est un orphelin (suivi depuis S553). Même cause que S231 (identifiant
  stable, décision de Cédric).

## Constats sur `data/breweries.json` (relevés le 15/10, sans modification)

> **Chiffres du 15/10, sur 166 lignes.** Le fichier en compte 358 au
> 18/10 ; l'état actuel, champ par champ, est dans `curation/A-CHERCHER.md`
> (relecture S295, persona Cédric : deux sources donnaient deux états).

Relevés par lecture du fichier fourni (166 lignes). **Aucun n'a été corrigé** :
chacun demande une décision ou une vérification de source.

| # | Constat | Mesure | À trancher en |
|---|---|---|---|
| D1 | `note` est un texte de justification, pas une note chiffrée. Le cahier des charges demande « une note et l'origine de cette note ». | 166/166 lignes | S3 — afficher `note` comme justification ; une note chiffrée reste absente tant qu'aucune origine n'existe |
| D2 | `conf` vaut `solide` / `moyenne` / `faible` ; le cahier des charges dit élevé / moyen / faible. | solide 18, moyenne 33, faible 14, vide 101 | S3 — libellé affiché « élevée » pour `solide` ? |
| D3 | Toutes les coordonnées sont `commune`. | 166/166 | S3 (affichage) ; S5 (curation) |
| D4 | 101 brasseries « À confirmer » (cat 0), dont 58 sans source. | cat 0 : 101 ; `src` vide : 58 | S5, deux lots de 25 au plus |
| D5 | Aucun type de bière renseigné. | `beers` vide : 166/166 | S5 ; le filtre par type sera vide avant (ordre de coupe n° 2) |
| D6 | `km` diffère de plus de 2 km de la distance à vol d'oiseau depuis Brignais pour deux lignes. | Brasserie Solstice 93 (calculé 96,2) ; Brasserie Kiltin' 93 (calculé 90,0) | **Tranché le 15/10** : l'application calcule ses distances (`core/distance.ts`) ; `km` reste dans le fichier, validé, jamais lu. Le retirer = modifier `data/`, à décider par Cédric. |
| D7 | Deux brasseries partagent exactement les mêmes coordonnées. | Le Brass'in et Single Track (même adresse, la note l'explique) | **Tranché le 15/10** : marqueurs groupés ; ces deux-là restent un groupe « 2 » à tout zoom (test e2e). |
| D9 | Catégorie 1 contredite par sa propre justification. | Val d'Ainan (« la FAQ dit pas de vente sur place »), L'Etincelle (« pas de licence pour servir de l'alcool au verre »), Bière bio des Monts d'Or (« fermée d'octobre à mai ») — revue métier S3 | **S12, en priorité** : vérification, proposition à Cédric |
| D10 | Justifications datées, non rafraîchies. | Brasserie du Dauphiné (« période 2024-2025 »), Ninkasi Fabriques (« Horaires 2024 ») | curation (S12 et suivants) |
| D8 | Une source est une page d'accueil générique avec une vente « déduite ». | Ninkasi Brignais (`https://www.ninkasi.fr/`, conf faible) | S5 |

## Fonctionnel

- Le point de départ (Brignais) est masqué par le groupe qui contient les
  brasseries de Brignais au zoom d'ouverture (constaté sur capture le 15/10).
  Il réapparaît en zoomant. À traiter si une revue de persona le juge gênant.
- ~~Contact : numéros d'outre-mer non gérés~~ — fait en S295 (#47) :
  `lienTelephone` donne son indicatif à l'outre-mer (`tests/unit/contact.test.ts`).
  Reste Saint-Pierre-et-Miquelon (+508), dont la numérotation nationale n'a
  pas été vérifiée ; aucune fiche n'y est.
- ~~« Tout effacer » (S295) : si le stockage et le cache des tuiles échouent l'un sans l'autre~~ : fait en S330 (effacement séquencé, phrase juste ; `tests/e2e/ecran-vrai.spec.ts`).
- ~~Contact : Brasserie Animus et Pleine Lune~~ : relues en S326 (`curation/s326-relues-du-poste.md`) : le numéro de Pleine Lune est déjà celui de sa fiche ; le déménagement d'Animus est proposé, son portable attend la réponse de Cédric.
- Les cinq numéros d'exemple de S4 attendent l'accord de Cédric
  (SPRINTS.md, S4).
- Types de bière : saison, triple/dubbel, porter, NEIPA, lambic/gose restent
  sous « Autre » et ne se filtrent pas séparément (revue métier S5).
- ~~Filtre « ouvert samedi »~~ : fait en S70 (« Ouvertes ce week-end », `docs/stories/S70.md`).
- Carte : le repli « fond de carte incomplet ou indisponible » s'allume sur
  une seule tuile en échec et peut clignoter (revue code S7).
- Une brasserie choisie qui est dans un groupe n'a pas de retour visuel sur
  la carte (revue adverse S2).
- La carte (MapLibre) pèse 282 ko gzip, chargée à part de la liste (mesuré
  au build du 15/10). Mesure Lighthouse en S6.
- Scripts de garde de Sentiers non repris (`listes`, `textes`, `chemins`) :
  à reprendre si un raté de la même famille se produit ici.

- Favoris (S9) : le bouton n'est que dans la fiche dépliée ; l'étoile de la
  ligne n'est pas un bouton. À juger avec Inès (S18) : un second bouton par
  ligne double le nombre d'arrêts au clavier (revue Marie S9).
- Filtres : le bloc s'allonge à chaque sprint (départ, recherche, distance,
  catégories, type, favoris) et repousse la liste ; hauteur non mesurée sur
  téléphone — à mesurer en S18/S20 (revue Marie S9).
- Favoris cachés : la liste est bornée à cinq noms depuis S24 ; elle ne dit
  pas quel filtre les cache ; hors du mode « seulement », un favori hors rayon
  n'est pas signalé (revue Marie S9).

- Signalement (S10) : **décision de Cédric** — une voie hors GitHub (une
  adresse de courriel dédiée ?) pour une brasserie sans compte. Aucune
  adresse n'est inventée ; l'écran dit qu'il n'y a pas d'autre moyen pour
  l'instant (revue métier S10).
- Signalement (S10) : le texte recopié dans l'issue (nom, adresse, source)
  n'a pas de longueur maximale au schéma ; le test de longueur ne garde que
  les lignes présentes (revue code S10, risque théorique : 929 caractères au
  plus mesurés pour 2 000 retenus).

- Curation (lu le 16/10 pendant le lot s11-exemples-s4) : la page TapRoom
  de Nomade Brewery publie ses horaires (« Mardi-mercredi 12h-22h
  Jeudi-vendredi 12h-23h30 Samedi 14h30-19h ») ; à proposer en S12 comme
  bloc `accueil`, avec l'extrait. La même page porte aussi un « 04 70 50 88
  53 » sous les foodtrucks, à la même adresse : écarté.

- Curation : **décision de Cédric** — prévenir une brasserie quand son
  numéro est repris sur la carte (revue métier S11). Aucun canal n'existe
  hors des issues.
- Curation : les mobiles seuls publiés (Kachmar, Montchat, lot
  s11-exemples-s4) suivent la règle « publié pour ses clients » ; s'ils sont
  personnels, seul Cédric peut le juger (revue métier S11).

- Curation S12, **décisions de Cédric** (pistes lues, non proposées) :
  - Platypus Brewpub : horaires lus seulement sur des annuaires
    (Privateaser, Schlouk Map : lun–mer 17h–minuit, jeu–sam jusqu'à 1h),
    contredits sur le lundi par un troisième ; téléphone 09 83 50 85 00
    affiché par Schlouk Map seulement. Un annuaire peut-il servir de source ?
  - Brasserie des Roches : mobile 06 72 22 73 77 publié par l'office de
    tourisme, pas par la brasserie ; horaires de l'office (vendredi 18h–1h,
    janvier–juillet) sans nature (accueil ou vente).
  - La Dame de Malt : seule source, le catalogue d'un grossiste
    (Dauphi-Bières) ; une photo montre un panneau « vente de bière ».
  - DWYN Brewing : site en 503 et Untappd en 404 le 16/10 ; à rouvrir.
  - La Fabrique du Faubourg : brasse les Bières Georges à Vénissieux ;
    aucune page sur l'accueil ou la vente.
- ~~Curation : **changer la commune ou la position** d'une fiche~~ : fait en S322 (un déménagement par lot, accord de Cédric du 20/10).
- Curation : 16 fiches n'ont aucune page à leur nom (liste dans
  SPRINTS.md §S12) ; la recherche web des agents n'ouvre ni Facebook, ni
  Instagram, ni Google Maps. Piste : les demander aux brasseries voisines,
  ou les passer « à retirer ? » avec l'accord de Cédric.

- Curation S12 : Brasserie Animus retirée du lot (mobile 06 95 10 82 98
  publié sur sa page Contact, note à corriger) en attendant la procédure de
  déplacement ; La Canute Lyonnaise : faut-il reprendre le 06 24 11 06 71,
  ligne de commande des professionnels ?

- Curation S13, **décisions de Cédric** (pistes lues, non proposées) :
  - Fiches dont l'identité, la commune ou l'adresse semble avoir changé
    (procédure de déplacement à décider) : La Gaudine (Brasserie de la
    Semène) — point de vente rouvert à Marlhes, nom « La Gaudine » introuvable ;
    Brasserie de la Sanne — annuaires à Salaise-sur-Sanne ; Brasserie
    Longue Vie — son lien mène à une brasserie de Saint-Félicien ; Malt
    Emoi — reprise sous le nom « Brasserie l'Ain Pressure » (résumés de
    recherche seulement).
  - Numéros publiés par un annuaire ou un office, pas par la brasserie :
    Bière des Frères Clavel (06 72 92 89 06), La Margau (04 82 28 37 86),
    Brasserie Longue Vie (06 72 71 67 45), Brasserie de la Sanne
    (06 52 50 53 05).
  - Miellerie Gachet : vente sur les marchés et en point de vente
    collectif ; catégorie 2 ou non ?
  - La Cadole : « vente de différents types de bières », sans dire où.
  - Pages illisibles ou mortes le 16/10 : Mozel'âne (domaine introuvable :
    la note « site bloqué » est à revoir), Graine 2 Bulles (403), Casino de
    Montrond (403), page « Où nous trouver » de Brasserie de la Loire.

- Liste : la confiance (dite en phrase depuis S320) n'apparaît que dans la
  fiche dépliée ; sur la ligne, le badge et le filtre de catégorie sont les
  mêmes quelle que soit la preuve (revue métier S13). Décision de Cédric.
- ~~Horaires : le schéma n'a pas de saisons~~ : fait en S299 (`periodeSchema`, `src/core/schema.ts`).
- **e2e instable `hors-ligne.spec.ts:60`** (S17, S18) : cause trouvée en
  S18 (écoute de `offline` attachée après la lecture de l'état), corrigée
  dans l'application et le test. Si l'échec revient, la cause était autre.
- ~~**Brasserie fermée**~~ : le statut existe (`fermee`, `src/core/schema.ts`) ; Cédric a choisi le 20/10 le statut « fermée » pour les fermées d'après SIRENE (`docs/DECISIONS.md`, #35 et réponses du 20/10). Les sept premières sont dans la PR #159, non mergée.
- Lot S17, pistes non suivies : `curation/s17-lot-4-sans-proposition.md`
  (La Dourbie, Grésiv'ale à rouvrir ; communes à confirmer pour La
  Montagnarde, Vellavia, Kiltin', Two Dudes). Horaires d'été de La Grange du
  Seigneur : saisons dans la remarque, comme les Ursulines.

- ~~**Ouvert maintenant dans la liste** (revue Hugo S19)~~ : fait en S295
  (`etatPourLaListe`, `tests/e2e/horaires.spec.ts`). Reste un filtre
  « ouvert maintenant », utile quand plus de 48 fiches sur 358 auront des
  horaires.
- ~~**« Centre de la commune »** (revue code S19)~~ : fait en S59. Les points
  ne sont pas des centres (mesure dans `docs/PRECISION.md`) ; la fiche ne le
  promet plus. Reste la question à Cédric : d'où viennent ces points ?

- Revue globale S22 — restes :
  - ~~la liste commence encore à 1,98 écran sur téléphone~~ : fait en S29
    (première ligne à 827 px sur Pixel 7) ;
  - ~~la recherche de commune ne marche hors ligne qu'après une première
    recherche en ligne~~ : fait en S42 (communes précachées,
    `tests/e2e/hors-ligne.spec.ts`) ;
  - rien n'est essayé sur un vrai téléphone.

- Revue UI/UX du 16/10 — restes :
  - ~~« Confiance : faible » donne la définition, pas quoi en faire~~ : fait en S27 (#39), puis S320 (une phrase par niveau) ;

- ~~S27 — restes de la revue adverse~~ : faits en S31.

- S28 — proposé par la revue UI/UX, pas fait :
  - ~~sur téléphone, la liste avant la carte, filtres repliés~~ : fait en S29 ;
  - mousse animée (SVG) dans l'en-tête, arrêtée si l'on demande moins de
    mouvement ;
  - « Partager ma tournée » : une image composée sur un canvas, dans le
    téléphone ;
  - fiche en feuille basculante (« bottom sheet ») sur téléphone.

## Lots de curation non faits

*(rempli en S5)*

- **S249, à relancer** : 12 candidats bretons cherchés une fois au plus,
  le quota de recherches web de la session étant épuisé (listés « À
  relancer » dans `curation/dep-35.md` et `curation/dep-56.md`).
- **Après S261-S262** : relire les lots normands (S247-S248) pour leurs
  contacts et horaires ; le lien Untappd de Louarn, à rattacher par une
  page qui le cite ; `horairesSurLaPage` ne lit pas l'anglais (« 3pm »,
  sOavenn).

- S36 — restes de la revue adverse :
  - deux onglets qui écrivent la même note : le dernier gagne, et le
    curseur de l'autre saute en fin de texte (S104) ;
  - notes et visites d'une brasserie disparue des données : gardées,
    invisibles, effacées seulement par « tout effacer » (S103) ;
  - une écriture IndexedDB à chaque frappe d'une note : non mesurée sur un
    téléphone lent (S111).
- S37 : à l'ouverture d'une sauvegarde, une note ou une visite présente
  des deux côtés avec un contenu différent garde celle de l'appareil, sans
  le dire (revue adverse S37).
- S42 : avec l'ancien service worker encore actif (mise à jour pas encore
  activée), le pied de page annonce déjà les communes hors ligne. Vérifier
  la présence du fichier dans le cache avant de le dire (revue S42/S44).

- **Anglais (revue adverse S50)** : le manifeste (`name`, `description`,
  raccourcis, `lang: fr`), le bloc `<noscript>` et les `<meta>` d'`index.html`
  restent en français : fichiers statiques, servis avant toute langue. Une
  PWA installée sur un téléphone anglais montre ses raccourcis en français.
  Story S188.

- **iPhone : la première brasserie sous la barre (S234, mesuré en CI sur
  WebKit, profil iPhone 13)** : 664 px utiles, la première ligne commence à
  772 px pour une barre à 619 px. Le test du premier écran est calibré sur le
  Pixel 7 ; il faut le même pour l'iPhone, et un premier écran plus court
  (story à préparer, epic E1).

- **`tsx` et deux avis « modérés » sur `esbuild` (S283, mesuré le 18/10)** :
  `npm audit` relève `esbuild` ≤ 0.24.2 sous `tsx` 4.19.2 (GHSA-67mh-4wv8-2f99,
  le serveur de développement d'esbuild, que `tsx` ne lance pas). Outil de
  développement seulement ; la porte ne bloque qu'au niveau « haute ». Mettre
  `tsx` à jour dans sa propre story, outils relancés.

- **Promesses non tenues, relevées par `relecteur-de-promesses` (S284, 18/10)**
  — chacune demande sa story :
  - **« Fiches vérifiées »** (`src/App.tsx:643`, `:652`, `:833`,
    `src/core/nouveautes.ts`, `en.ts` « checked ») désigne toutes les fiches
    de `data/`, dont 189 « À confirmer », 146 sans date de vérification et
    57 sans source (mesuré sur `data/breweries.json`). Le mot oppose à tort
    `data/` à la couche OSM « non vérifiée ». Proposer un mot juste
    (« fiches relues », « sélection ») à Cédric, puis toutes les surfaces
    (§3).
  - **Un lien partagé (ou le QR d'une affichette) annonce « Fiche ouverte
    depuis un lien partagé » sans montrer la fiche** quand les filtres
    gardés l'écartent (seulement les favoris, pas encore visitées, une
    catégorie ou un type décochés, couche OSM décochée) : `passeLesFiltres`
    (`src/core/recherche.ts`). Mesuré par sonde : `rechercher(…, texte:
    'Caribrew')` rend `[]` avec `seulement` ou `exclure`. Le lien devrait
    ouvrir la fiche quels que soient les filtres, ou le dire.
  - **« Sauvegarde lue : rien de nouveau, tout était déjà sur cet
    appareil »** (`src/Sauvegarde.tsx:57`) quand une note ou une date de
    visite différente du fichier a été écartée au profit de celle de
    l'appareil (`reunir`) : le dire (« 1 note différente gardée telle que
    sur cet appareil »).
  - **À préciser** : « vos coordonnées ne sont envoyées à personne » vaut
    pour ce site, pas pour le service de localisation du navigateur (« ce
    site ne les envoie à personne ») ; « seul ce choix est gardé, jamais la
    position » laisse croire que l'appareil ne garde rien de la zone, alors
    que le cache des tuiles (`public/sw.js`, 600 tuiles) garde la carte vue
    autour, et « Effacer » n'y touche pas.

- **Règles jumelles relevées par `chasseur-de-jumeaux` (S285, 18/10)** :
  - **`trier` relit le texte de `controler`** (`outils/curation.ts`, motif
    `/ABSENT|injoignable|: [45]\d\d$/`) alors que `controler` compte comme
    écart **tout** statut non 2xx : une source qui répond 999 (LinkedIn) ou
    302 serait un écart pour `controler`, mais « acceptée par la règle »
    pour `trier`, donc candidate à `data/`. Latent (aucune source LinkedIn
    dans `curation/` le 18/10). Remède : que `controler` rende la liste des
    numéros en écart, et que `trier` l'appelle au lieu de relire du texte.
  - ~~**Les chiffres du README et de `docs/MARKETING.md`**~~ : tenus par `tests/unit/chiffres-ecrits.test.ts` depuis S305.
  - **Les couleurs de `docs/DESIGN.md`** contre `src/index.css`, le
    manifeste et `index.html` : identiques le 18/10, tenues par rien.
  - **« plus de 1 Mo »** écrit en dur (`src/core/sauvegarde.ts`, `en.ts`)
    contre `TAILLE_MAX` : d'accord, tenu par rien.

- **Workflows, relevés par l'angle « relecteur de workflows » (S288, 18/10)** :
  - **Tranché le 31/10 (#209)** : `main` exige `porte` et `visuel`, pas la revue
    des propriétaires de code ; une PR exécute donc sa propre version de
    `ci.yml` et pourrait retirer la garde de `data/`, coût accepté. Reste :
    « Require approval for outside collaborators »
    dans les réglages Actions. Non vérifiable depuis la session (403).
  - Les actions officielles sont fixées par tag (`@v4`), pas par SHA ;
    `deploy-pages` tourne avec `id-token: write`. Fixer par SHA et laisser
    Dependabot (`github-actions`) les tenir à jour.
  - `mutation.yml` installe Stryker par `npm install --no-save` : ses
    dépendances ne sont pas verrouillées (job en lecture seule, sans secret).
  - Un commit poussé par `visuel-references` (jeton du dépôt) ne relance pas
    la CI, et un run lancé à la main ne compte pas pour la protection de
    `main` : le commit suivant de la branche la relance (`CONTRIBUTING.md`).
- **Contribution, relevé par l'angle « contributrice externe » (S288)** : le
  README parle de « Cédric » sans le présenter, renvoie à `docs/SPRINTS.md`
  (interne), et la licence des données est « à préciser » — à trancher par
  Cédric (une contribution aux fiches ne sait pas sous quelle licence elle
  serait reversée).

## Relecture d'ensemble S295 — restes

Le détail et les preuves sont dans `docs/REVUE-ENSEMBLE.md`.

- **BE2, le précache tout ou rien** (Bernard) : 5 Mo, dont 1,7 Mo de
  communes, à installer en une fois sur une 4G faible. Le « tout ou rien »
  vient de la revue S7 : un cache partiel effaçait l'ancien. Il faut une
  story pour sortir les communes de l'installation sans perdre la garantie.
- **AR5, deux PR de données en parallèle sont toujours en conflit** : les
  ajouts vont en fin de tableau, et l'empreinte des nouveautés change.
  Remède : une commande `curation.ts reconstruire`, qui écrit `data/` depuis
  la base et les accords avec le code de la garde. D'ici là, une PR de
  données à la fois.
- **LD7, presque aucun test de composant** pour App (861 lignes), Carte et
  Liste : chaque changement d'interface paie le build et les e2e.
  Commencer par Liste (fiche, favori, signalement), avec Testing Library.
- ~~LD9~~ — fait en S318 pour `outils/departement.ts lectures` (schéma, nom de fichier sûr) ; `assembler` relit ses propres fichiers. Constat d'origine : **des entrées écrites par des agents lues sans schéma**
  (`JSON.parse(...) as T`, par exemple `outils/departement.ts:204` et
  `:238`, `outils/centres-ajouts.ts:24`) : une validation Zod à l'entrée.
- **LD10, les dépendances en retard** : React 19, TypeScript 7 et Vitest 5
  demandent chacune leur story ; les versions mineures (tsx, Playwright,
  Vite, MapLibre) peuvent suivre en une PR.


- **S298 (revue adverse)** : `controler` n’ouvre pas les sources d’un retrait. Sans gravité tant que la règle ne l’accepte jamais, mais un retrait mériterait le même contrôle de page qu’une proposition.

## Reprise sous Windows S302 — restes

- **W5** (mineur) : `outils/geocodeur.ts:14` appelle `sleep`, `outils/requetes.ts:29` `curl`, `outils/captures.ts:110` `ffmpeg` ; `package.json` n'a pas de champ `engines`. Remède : `node:timers/promises`, `fetch` compté, `"engines": {"node": ">=22"}`.
- **Un réglage changé juste avant de fermer l'onglet peut se perdre** : `garderSaufVersionFuture` (`src/stockage.ts`) lit puis écrit dans une transaction que la fermeture interrompt. Vu par deux e2e qui rechargeaient trop tôt sous Windows (S302). Rien n'est perdu au-delà de quelques millisecondes ; à mesurer avant d'y toucher.
- ~~**C2 reste ouvert**~~ : fait en S306 (`estUnCommit`, filtre `if` retiré).
- **Restes de la revue adverse S306** : un alias git (`git ci`) n'est pas résolu ; une ligne `git commit` dans un heredoc ou un corps de PR lance la porte pour rien (côté sûr) ; la garde de `data/` dans un clone superficiel sans le commit `31cbd21` lèverait une pile au lieu d'un message lisible (inféré, non mesuré) ; le crochet de commit coûte ~225 ms par commande Bash (mesuré).
- **`gh` introuvable pour Node** quand Claude Code est lancé d'un terminal ouvert avant l'installation de `gh` : le crochet de démarrage dit alors « gh absent ». Ouvrir un nouveau terminal (noté dans `docs/REPRISE-POWERSHELL.md`).

## S305 — restes

- **Le tableau des jetons de `docs/DESIGN.md` est incomplet** (T4) : le comparer aux jetons de `src/index.css` par un test, comme `chiffres-ecrits.test.ts` le fait pour les chiffres.
- **Chiffres datés sans test** : `docs/DONNEES.md` (tableau « au 18/10 » : 227 `centre`, 13 `commune` ; 214 et 12 le 20/10), « 1 226 » de `sauvegarde.ts` et « 113 sur 348 » de `fiche.ts` (exacts le 20/10, revue adverse S305).
- **« 151 complétées les 18 et 19 octobre »** (« Quoi de neuf ») n'est tenu par aucun test : il se compte dans les accords (`curation/accords/`), pas dans `data/`.

## Revue adverse S304 — restes

- ~~**Budget du premier écran à 25 octets près**~~ : S294 l'a ramené à 189 402 octets pour un budget de 208 000 (`docs/PREMIER-ECRAN.md`, `tests/e2e/poids.spec.ts`).
- **S319 : le clavier virtuel après « Voir les brasseries autour du départ »** : barre décollée, le focus va au champ de recherche ; sur un vrai téléphone, cela ouvre peut-être le clavier sans qu'on ait demandé à saisir. Playwright ne le simule pas : à essayer avec `docs/LIVRAISON.md`. Repli possible : un titre visible, `tabIndex={-1}`.
- **Barre décollée, l'annonce d'un geste n'est plus à l'écran** pour la personne voyante. Piste : un retour près du bouton.
- **De 900 à ~1 150 px, la première brasserie reste sous la barre** (787 px à 1 024 et 1 100 px, mesuré le 20/10) : deux colonnes de filtres.
- **Les fragments de « Plus de filtres » sur trois colonnes** ne sont mesurés ni en anglais ni avec « Plus de filtres » replié.
- **W9 ailleurs** : `outils/curation.ts:243` et `outils/captures.ts` appellent `rmSync` ; sous Node 24 et Windows, dans un chemin accentué, il ne supprime rien. Le dossier temporaire de `curation.ts` est sous `tmpdir()` (nom court, ASCII, sur ce poste) : à vérifier, puis passer à `fs.promises.rm`.

## S294 — restes

- ~~La couche OSM attendue avant le premier rendu ; la suite demandée seulement après~~ — mesuré en S310 (`docs/PREMIER-ECRAN.md`) : ne plus attendre la couche gagne moins que le bruit (84 ms pour un écart de 120) ; annoncer la suite dans le HTML perd 88 ms. Rien changé ; à refaire quand le premier écran grossit.
- **Une visite notée juste avant de recharger ou de fermer l'onglet peut se perdre** : vu par `carnet.spec.ts` (5 échecs sur 15 sous Windows, le 20/10), qui attend maintenant l'écriture. Rejoint le reste « réglage perdu » de S302.

## Revue adverse S307 — restes

- **Marqueurs sur autoroute et voie rapide : 2,2 à 3,2:1** (fonds `#e892a2` et `#f9b29c` d'openstreetmap-carto), sous les 3:1 de WCAG 1.4.11 ; le bord blanc et l'ombre du marqueur aident sans suffire à la mesure. Y tenir 3:1 demande une palette des catégories plus sombre, sur toute l'application : décision de design, à prendre à part. `tests/unit/couleurs-carte.test.ts` borne l'écart à 2,2.
- **Focus d'un marqueur choisi** : `#7a3410` contre `#241c14`, 1,86:1 ; c'est le second anneau (ombre de 7 px) qui les distingue, pas la couleur.

## Revue adverse S303 — restes

- ~~« Pas encore visitées » accuse le carnet à tort~~ — fait en S315 (`videAussiSans`). Constat d'origine : (`texteDuCompte`, `src/App.tsx`) : avec « Ouvertes ce week-end » aussi coché, ou un carnet vide, une liste vide dit « Toutes celles qui correspondent sont dans votre carnet ». Même classe que A11 : ne le dire que si la liste serait non vide sans `exclure`.
- ~~« La plus proche » et le carnet~~ — fait en S315 (« La plus proche pas encore visitée »). Constat d'origine : : « pas encore visitées » coché et tout le rayon visité, le compte dit « tout est dans votre carnet » et, dessous, « La plus proche : X, à 280 km » (une non visitée). Vrai, mais se lit comme une contradiction ; à formuler (« la plus proche pas encore visitée »).
- **« Aucune brasserie dans le département … avec ces filtres » n'a plus d'e2e** : le test S31 (`idees.spec.ts`) y arrivait en décochant toutes les catégories, cas qui a désormais son propre message (S303). Le retrouver par un autre filtre qui vide un département, et vérifier qu'il n'accuse pas les filtres quand c'est le texte qui vide la liste.
- ~~Une annonce identique ne se ré-annonce pas~~ — fait en S317 (nouveau nœud à chaque annonce). Constat d'origine : (région live de `annonce`) : un second échec de l'affichette, ou deux fois le même geste, ne dit rien au lecteur d'écran. Vaut pour toutes les annonces.

## S322 — restes

- **Un signalement ouvert avant un déménagement ne se rattache plus** : `ficheDuSignalement` exige le nom et la commune du titre, posés à l'époque. Garder l'ancienne commune quelque part, ou chercher par le nom seul quand il est unique.

## S308 — restes (revues du 20/10 : adverse, persona Marie)

- ~~Trois dates sur une fiche riche~~ — fait en S312 (une phrase par site, chaque lecture avec sa date et sa page). Constat d'origine : : « Lu le 16 octobre » (contact), « Lus le 18 octobre » (horaires), « Vérifiée le 17 octobre » (fiche) ; 14 fiches complètes sur 32 ont trois dates différentes. Marie ne sait pas laquelle compte. Piste : une seule date, la plus ancienne, dans la provenance.
- ~~« Maintenant » dit deux fois~~ — fait en S312 (`natureEnTete` : « En bref » le dit avec l'heure ; le tableau, seulement pour l'autre nature).
- **Signaler sans compte GitHub** : la fiche demande à la brasserie d'envoyer son site par « Signaler une erreur », qui exige GitHub (rejoint la décision de Cédric sur une voie hors GitHub, S10).
- **L'affichette de comptoir** ferme chaque fiche avec un texte adressé à la brasserie, pas à la personne.
- ~~Bières « autre »~~ — fait en S316 (lexique des styles, glose une fois par type). Constat d'origine : (« L'A Cha Peu (ginger Ale) », « L'Ébariole (tourbée) ») sans explication ; huit gloses pour huit bières, lourd sur un petit écran.
- **L'aperçu des lots** (`src/apercu.ts`) rend la tête de fiche et la provenance (S312), pas « Y aller » : le renvoi « Ce que dit la source, plus haut » n'y a pas de cible.
- ~~**Les captures du README**~~ : refaites en S313.

## CI — navigateurs informatifs rouges (vu le 21/10)

- **`navigateurs (webkit)` et `navigateurs (firefox)` échouent sur les six derniers runs de `main`** (39595930666 à 39608652817). Informatifs (`docs/NAVIGATEURS.md`), ils ne bloquent pas le merge ; le log montre la spec d'accessibilité sur profil Firefox Android, sans que l'assertion fautive soit encore identifiée. À diagnostiquer avant qu'on s'habitue à les voir rouges.

## Restes de S357 (27/10, revue de Bernard et revue adverse)

- ~~**Carnet en partie caché par la couche OSM.**~~ Fait en S385 (01/12).
- **Le compte à 320 px avec « (de votre carnet, plus N cachées : … ») »** (revue de Bernard, S385) : cet état n'est pas dans les règles d'écran de S287. La couche OSM qui ne charge pas (hors ligne sans cache) ne dit rien du carnet ; seul le bloc « couche absente » le signale.
- **Couche OSM pas encore chargée, case décochée par l'URL ou les
  préférences.** `nbCarnetSansOsm` vaut 0 tant que la couche n'est pas là :
  « Votre carnet est vide » peut s'afficher un instant. Antérieur à S357,
  non reproduit.

## Reste de S379 (31/10)

- En mode navigation d'un lecteur d'écran sous Firefox (flèches, H), le focus ne passe pas par Tab : une ligne peut rester sous la barre. Non mesuré : à juger avec une vraie personne (#58).
- Sans `ResizeObserver`, ni la marge ni ce défilement ne s'installent.

## Restes de S432 à S434 (26/12)

- **Le coût de l'état de la ligne** (revue adverse S434) : `etatDeLaLigne` est recalculé chaque minute pour toute la liste, 87 à 125 ms sur 978 fiches sur un poste de bureau. À mesurer sur un téléphone, et à ne calculer que pour les lignes affichées si c'est sensible.
- **Les pages par département hors ligne** (revue adverse S432) : le lien du pied de page mène à l'erreur du navigateur si la page n'a jamais été vue.
- **Les mots relevés par la grille « Loi Évin » dans les notes de 40 fiches** (« gratuite », « happy hour », « apéro ») : des citations de sources, que les pages par département rendent lisibles par un moteur. À voir avec #391.
- **« Revenir à Brignais »** compte comme « aucun départ choisi » pour la recherche de commune (S433).

## Restes de S436 (26/12)

- **Un raccourci « Ouvertes maintenant » hors de « Plus de filtres »** (Hugo) : sur téléphone la case est sous le repli, à plus d'un écran ; à côté de « Boire sur place » et « Acheter » (S400), si le budget de hauteur du premier écran (S401) le permet.
- **La liste vide du filtre** (Hugo) : elle ne propose ni d'élargir le rayon ni la prochaine ouverture la plus proche ; « ces brasseries » ne désigne rien à l'écran.
- **L'aide du filtre compte la France entière**, points OpenStreetMap compris, alors que la personne regarde son rayon (Hugo) ; vrai aussi de l'aide du week-end.
- **L'aperçu de la carte au tic de la minute** (revue adverse) : filtre coché et aucune fiche ouverte, l'aperçu d'une brasserie qui ferme se referme, et la carte peut se recadrer en recherche « partout ».
- ~~« Ouvertes ce week-end » et une fiche fermée définitivement~~ : réglé par S487 (un seul juge, `jugeAuMoment` ; une fiche fermée a son groupe).
- **« Sous réserve » sur la ligne** (Hugo) : une remarque qui demande de téléphoner ou de réserver ne se lit que dans la fiche.

## Restes de S453 (26/12)

- Échap depuis le repli « D'où vient cette fiche » ouvert referme toute la fiche, pas seulement le repli (Inès).
- Rien ne dit à l'écran qu'Échap referme la fiche (Inès).
- Échap n'a été essayé ni sous Safari ni sous Firefox, ni avec un vrai lecteur d'écran.

## Restes de S467 (26/12)

- Faits en S600 : le marqueur, la ligne et l'aperçu disent « Fermée », sans « À confirmer » ; « Y aller » rappelle la fermeture.
- Texte à 130 % sur 320 px : la ligne « Fermée » fait défiler l'aperçu de la carte de l'intérieur (234 px pour 224), mesuré dans un Chromium émulé (Bernard).

## Restes de S488 (sans départ choisi)

- **Fiches d'Auvergne-Rhône-Alpes embarquées dans le premier écran** (S294) : la première visite ne les montre plus. À retirer ou à garder pour qui revient à Lyon ; les textes « Chargement des fiches des autres régions… » en dépendent. Mesure : `docs/PREMIER-ECRAN.md`, S488.
- **Ce que la recherche d'un lieu ne sait pas lire** (hors périmètre de S622) : les codes postaux, les quartiers et les régions ; « à Lyon » trouve dix brasseries sur treize et ne propose donc pas de partir de Lyon.
- **Un mot trop large sans départ** (Marie) : « Brasserie » rend 849 lignes par ordre alphabétique, sans inviter à choisir un départ.
- À 320 px, une recherche sans départ laisse le bloc « Par où commencer ? » au-dessus de la liste : seule la barre du compte se voit (Marie).
- **Le lendemain, un département parcouru est oublié** : l'écran redevient « Par où commencer ? » (Marie).
- « Brasserie 767 » (Lyon) : sa note dit « établissement fermé », sans statut fermé ; à relire avec sa source (Marie).
- Non sondé : lecteur d'écran réel, deux onglets sur l'écran d'accueil.

## Restes de S487 (#468, sélecteur de moment)

- **« Quand ? » hors de « Plus de filtres »** (Hugo) : il est en tête du repli, pas sur le premier écran ; à sortir avec la barre du bas (#342), dans le budget de hauteur du premier écran (S401).
- **Une fiche ouverte qui change de groupe est remontée par React** (revue adverse) : La Rochoise, « Samedi », fiche ouverte, puis « Boire sur place » ; ce que la fiche perd n'a pas été mesuré.
- **Fiche ouverte, « Maintenant »** (Inès) : l'instant jugé est figé tant qu'une fiche est ouverte (S436), la ligne suit l'horloge ; le titre « Ouvertes maintenant » peut alors dater de quelques minutes.
- **Changer de moment fiche ouverte, au clavier** (Inès, lu dans le code) : la fiche qui revient dans la liste peut faire défiler jusqu'à elle, loin du bouton radio.
- **Toucher un moment quand la première ligne affleure la barre** fait défiler de 133 px (mesuré à 412 × 1100) : le titre de groupe pousse la ligne, le crochet de S486 la ramène, et les puces « Quand ? » sortent de l'écran.
- **`lignes-compactes.spec.ts`, « Une ligne sans grille… »** lisait l'heure réelle : rouge du dimanche au mercredi ; horloge figée dans S487.
- **« Samedi » choisi le samedi à 23 h** range parmi les ouvertes des lieux déjà fermés : le jour entier se juge (CA1).
- **À minuit et demi**, « Ce soir » désigne le soir suivant ; le titre du groupe porte la date (Hugo).
- Les aides « Seules N brasseries sur M disent… » ont disparu avec les deux cases : les groupes le montrent pour la liste affichée.
- Non essayé : lecteur d'écran réel (annonce du retour à « Peu importe », liste reconstruite sous le curseur), Safari, Firefox.

## Restes de S486 (#472, lignes compactes)

- **Question à Cédric** (revue adverse) : coupée à une ligne, la raison d'un « À confirmer » perd souvent sa réserve, qui est à la fin de la note. Mesuré à 412 px : Coldie Brewery peint « Bar de quartier confirmé en 2018, vente » et perd « à emporter non citée. Source ancienne. » ; à 320 px et 200 % de texte il reste « Pourquoi : Aucun ». La raison entière est dans le nom lu, à l'ouverture et à l'impression. Trois voies : garder ; deux lignes ; une « raison courte » écrite fiche par fiche dans `data/`, par lots.
- « ses horaires en tableau (la note en cite) » (`src/core/fiche.ts`) : la fiche appelle maintenant cette note « Ce que dit la source » ; le mot « note » n'y désigne plus que « Ma note » (Inès).
- La fiche d'une brasserie du fichier « À confirmer » ne redit pas la raison : elle est sur la ligne, au-dessus du titre de la fiche (Inès).
- Après un filtre, une seule ligne vient à l'écran ; le filtre touché peut sortir par le haut (Hugo, accepté : arbitrage écrit dans `useListeApresFiltre`).
- Non essayé : le défilement sous Firefox et Safari, sur un vrai téléphone, et avec un lecteur d'écran qui active une case sans touche (TalkBack, VoiceOver) : la page défilerait.
- Un filtre qui vide la liste ne fait rien défiler ; le compte, collé en bas, le dit.

## Restes de S468 (26/12)

- **Données** : 25 fiches de catégorie 1 ou 4 (sur 195 avec horaires) n'ont que des blocs « vente » ; avec « Boire sur place », elles ne passent plus « Ouvertes ce week-end » ni « Ouvertes maintenant ». Relues le 27/12 (S554) : sept ont reçu leurs heures de bar. Restent : le brewpub de Toussaint (Noisy-le-Roi), à ajouter après le 7 janvier (mardi et mercredi 12 h-14 h ; jeudi à samedi 12 h-14 h et 17 h-23 h, sur `www.brasserietoussaint.com/restaurant/`), La Belle Joie (heures du bar échues au 08/04/2026, mercredi redit jusqu'en avril 2027) et Naùera (site en 503).
- Avec « Boire sur place » et aucun filtre d'ouverture, la ligne de La Rochoise dit encore « Vente ouverte maintenant, jusqu'à 19 h » : exact, mais Hugo y lit « ouvert » (`etatPourLaListe`, `src/core/horaires.ts`). À reprendre avec le sélecteur de moment (#468).
- Une brasserie écartée par le filtre ne s'explique que cherchée par son nom, ou en favori ; « accueil » n'est relié à « Boire sur place » nulle part à l'écran ; « sur 1491 » compte les catégories décochées (Hugo ; le dernier point date d'avant S468).

## Restes de S492 (#192, identifiant figé)

- L'`id` d'une fiche retirée par un lot antérieur n'est plus dans le fichier : une homonyme de la même commune, entrée plus tard, le recevrait, et avec lui l'adresse de sa page (revue adverse S492). Il faudrait un registre des `id` retirés ; un retrait reste rare et à Cédric.
- Le carnet et le lien `#fiche=` tiennent encore au nom ; les noms sortis de la couche OSM sont suivis (S553). Renommer une fiche par un lot reste à écrire, le jour où un cas se présente : `outils/noms-devenus.ts` devra lire aussi les noms de `data/`.

## Restes de S490 (26/12)

- **Données, à Cédric** : La Beer Fabrique (Lyon 1er) est en « Pas de vente » alors que sa note dit « aucune vente de bière citée » : `docs/DONNEES.md` définit cette catégorie par « une source dit que rien n'est vendu sur place ». La Sun Microbrasserie (Montauban) : « fermé au public » et « ouvert sur réservation » dans la même note. À relire par un lot.

## Restes de S601 (27/12)

- Une remarque d'horaires peut contredire la date annoncée : « fermé en janvier » (Brasserie de Rhuys), « seulement le premier samedi de chaque mois » (Blüeme), « pendant les vacances, tous les jours » (La Banne). La ligne dit « à vérifier dans la fiche » ou « sous réserve » ; les lire demanderait un champ du schéma (Hugo).

## Restes de S602 (27/12) : parties de l'adresse de leur fiche, d'après SIRENE

Entreprises actives, dont l'établissement à l'adresse de la fiche est fermé. Un siège peut bouger sans la brasserie : à confirmer sur une source publique avant de déménager la fiche.
- Vers une autre adresse : Hoodo (Tarare, 69 ; restauration), Brasserie Longue Vie (Saint-Félicien, 07), Brasserie de Cluny (Bergesserin, 71), Brasserie du Marrel (Saint-Julien-Molin-Molette, 42), Brasserie Solstice (Sassenage, 38 ; marchand de vin), Une Petite Mousse (Grenoble ; vente à distance), Brasserie L'Olifant (Ancenis-Saint-Géréon, 44), Brasserie du Pays Flamand (Merville, 59), L'Once Troy (Géraudot, 10), Brasserie Cheval (Chaudeney-sur-Moselle, 54), La Brasserie du Pépère (Condom, 32), Brasserie L'Excentrique (Verniolle et Varilhes, 09).
- Aucun établissement ouvert, entreprise pas encore cessée : Malt Emoi, Brasserie du Vercors (Biercors), Fabrik2Bulles, La Clé de Voûte, La Bistraille, Brasserie Lub', La Petite Landaise, Brasserie Baltringue. Sans doute fermées ; la règle du 20/10 attend que l'entreprise soit cessée. À relire dans quelques mois.

## Restes de S550 et S551 (27/12, sources relues)

- `outils/recontrole.ts` ne relit que `src` : quatre fiches de l'Ariège (Co-Hop, Kamris, Les Trois Clochers, L'Orge Folle) et une de Loire-Atlantique (AERoFAB) gardent des horaires dont la page ne répond plus. Le relevé doit lire aussi les sources des horaires et du contact.
- L'Orge Folle : l'office dit la boutique ouverte de 15 h à 19 h, la fiche 16 h à 19 h ; Kamris : son site se contredit sur les heures du bar. À relire avec les horaires.
- L'Escource : la page `tourismelandes.com` écrit les heures à la française ; une grille (jeudi 10 h-12 h, 14 h-19 h 30) devient possible, et la note sur « l'écriture anglaise » est à réécrire.
- Sans source qui réponde : Two Hats Brewing (à vérifier dans SIRENE), La Grange du Seigneur, La Dinardaise, La Val Heureuse, Fabrik2Bulles, Delbeke, Blüeme, Mozel'âne.

## Restes de S553 (27/12, noms suivis)

## Restes de S557 (27/12, points OpenStreetMap)

- 22 fiches sans adresse trouvée ont un point dans une autre commune (Ragnar, Barnei, Rull, La Travée…). Pour la Guernouillette, son site dit Saint-Brieuc et la fiche Plérin ; pour la brasserie des Marais, le point est à Renac et la fiche dit Bains-sur-Oust : déménagement, ou commune mal dite ; à lire une par une. Les autres écartées ont une rue qui ne correspond pas, deux points, un point « approximatif » ou un objet introuvable. Liste : sortie de `outils/positions-osm.ts`.
- Dix fiches à l'adresse vérifiée ont leur point à plus de 1 km (Rabourdin, Waale, La Riff…) : l'adresse l'emporte ; si la brasserie a déménagé, c'est OpenStreetMap qui date.
- Restes de S559 : première visite sur iPhone en anglais, dictionnaire coupé par le réseau : WebKit garde peut-être l'échec du module d'un rechargement à l'autre (`src/recharger.ts`) ; non vérifié. Le service worker installé, la copie gardée répond.
- Restes de S570 : `contact` n'a qu'un `verifieLe` et une `source` pour le téléphone, le site et Untappd ; en ajoutant un téléphone, on redate les deux autres sans les avoir relus. 26 sites donnent plusieurs numéros : à lire à la main.
- Restes de S571 : après le 12 janvier 2027, relire les horaires de Brasserie de la Vézère, Microbrasserie VOL 56, Les Brasseurs du Ried, Brasserie Kura et Dark Lab Brewing (fermées aux fêtes, non reprises) ; Brasserie du Pilat (calendrier daté de l'année).

## Restes de S510 (27/12)

- [ ] Deux arbres, un seul port : hors CI, `playwright.config.ts` réutilise un
      serveur déjà ouvert sur 4317. Un aperçu lancé d'un autre worktree ferait
      tester son `dist/`. Piste : un port par arbre (revue adverse S510, lu,
      non reproduit).
