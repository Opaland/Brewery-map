# Les sources relues

Écrit par `npx tsx outils/recontrole.ts --ecrire` (S550) : chaque source déjà notée dans `data/` est relue une fois, sans agent ni recherche.
Ce rapport ne change aucune fiche : il dit lesquelles relire en premier (skill `lot-de-curation`).
Une source « refusée » ou « en panne » un jour peut répondre le lendemain. « Ne nomme plus la brasserie » cherche un mot propre du nom dans le texte de la page : il se trompe quand le nom n’est écrit qu’en image ou par script, et laisse passer un nom fait de mots courants.

Relu le 01/01/2027 : 938 sources relues pour 940 fiches ; 907 fiches dont la source se lit et nomme la brasserie (dont 5 non jugées : nom sans mot propre, ou fichier PDF).

## Introuvable (404, 410) : 3

| Fiche | Commune | Source | Réponse | Vérifiée le |
|---|---|---|---|---|
| Two Hats Brewing | Peyrieu (01) | https://en.montagnes-du-jura.fr/sit/two-hats-brewing-biere-artisanale-biologique | 404 |  |
| Brasserie du Criou | Verchaix (74) | https://hautesavoiemontblanc-tourisme.com/offres/brasserie-du-criou-verchaix-fr-5866594/ | 404 | 27/12/2026 |
| La Val Heureuse | Le Val-d'Ajol (88) | https://www.vogesenmassiv.de/sit/degbfc088327004123-brasserie-la-val-heureuse/ | 404 | 03/11/2026 |

## Injoignable (le site ne répond pas) : 5

| Fiche | Commune | Source | Réponse | Vérifiée le |
|---|---|---|---|---|
| Naùera | Saint-Laurent-Médoc (33) | https://nauera.com/visite-magasin-food-trucks/ | aucune | 06/11/2026 |
| Hop Farmer | Grimaucourt-près-Sampigny (55) | https://brasserie-hopfarmer.fr | aucune | 27/12/2026 |
| Brasserie Delbeke | Lorgies (62) | https://www.brasseriedelbeke.fr | aucune | 28/10/2026 |
| Mozel'âne | Thizy-les-Bourgs (69) | https://www.mozelane.fr/ | aucune |  |
| Micro-brasserie K&G | Mieussy (74) | https://www.kg-brasserie.com/ | aucune | 21/10/2026 |

## Lue, mais ne nomme plus la brasserie : 9

| Fiche | Commune | Source | Réponse | Vérifiée le |
|---|---|---|---|---|
| Les Anges Déchus | Villenauxe-la-Grande (10) | https://www.aube-champagne.com/en/portfolio-post/the-7-craft-breweries-of-the-aube/ | 200 | 31/10/2026 |
| Brasserie de Launay | Lamballe-Armor (22) | https://www.tourismebretagne.com/preparer-mon-sejour/agenda/stesf-visite-de-la-brasserie-de-launay-lamballe-armor-fr-5963935/ | 200 | 17/10/2026 |
| La NÒVÉ | Bergerac (24) | https://www.brasserielanove.fr/ | 200 | 06/11/2026 |
| Brasserie de la Bizhhh | Le Rheu (35) | https://tablejourney.com/france/rennes/breweries/ | 200 | 17/10/2026 |
| Bières et Tentations | Juvigny (51) | https://bieresettentations.com/ | 200 | 27/12/2026 |
| Brasserie Artisanale de Rodemack | Rodemack (57) | https://www.cirkwi.com/fr/point-interet/1626909-brasserie-artisanale-de-rodemack | 200 | 24/12/2026 |
| Brasserie artisanale Yook Beer | Vatimont (57) | https://www.cirkwi.com/fr/point-interet/1507856-brasserie-artisanale-yook-beer | 200 | 24/12/2026 |
| Brasserie Castelain | Bénifontaine (62) | https://www.francevelotourisme.com/loisirs/musees-et-sites-touristiques/le-spot-musee-de-la-brasserie-castelain | 200 | 28/10/2026 |
| HopDuck Brewery | Campsas (82) | https://www.tourisme-occitanie.com/fr/fiche/degustation/brasserie-hopduk-campsas_TFOSITRA2_DEG_6599807/ | 200 | 27/11/2026 |

## En panne (5xx) : 8

| Fiche | Commune | Source | Réponse | Vérifiée le |
|---|---|---|---|---|
| Bulle's Not Dead (La Germoise) | Germaine (02) | https://ot-vermandois.com/la-germoise | 503 | 27/12/2026 |
| La JJAP – Les 2 Terres | Caen (14) | https://www.les2terres.fr/ | 503 | 18/10/2026 |
| Brasserie de la Quiotte | Étalans (25) | https://www.lagroslam.beer/qui-sommes-nous-brasserie-quiotte.html | 503 | 22/10/2026 |
| Brasserie de l'Ours Barbu | Voiron (38) | https://www.brasseriedeloursbarbu.fr/en | 503 | 20/10/2026 |
| Brasserie Les Dameuses | Claix (38) | https://www.ville-claix.fr/annuaire/14812/7286-les-dameuses-fabrique-de-bieres.htm | 503 |  |
| Damraz | Herbignac (44) | https://www.damraz.fr | 503 | 19/10/2026 |
| Brasserie du Pays Toy | Sassis (65) | https://www.brasserie-paystoy.com | 503 | 23/11/2026 |
| La Mousse du Guiers | Saint-Genix-les-Villages (73) | https://brasserie-du-guiers.jimdoweb.com/ | 503 | 19/10/2026 |

## Refusée à l’outil (401, 403, 429, vérification de l’âge) : 7

| Fiche | Commune | Source | Réponse | Vérifiée le |
|---|---|---|---|---|
| Brasserie La Dourbie | Fontaine (38) | https://www.presences-grenoble.fr/actualites-commerce-grenoble/brasserie-la-dourbie-specialiste-des-bieres-d-exception.htm | 403 | 17/10/2026 |
| Brasserie du Casino de Montrond | Montrond-les-Bains (42) | https://www.joa.fr/casinos/montrond/restauration-bars/biere-artisanale-joa | 403 |  |
| Les Roches Précieuses | Chazelles-sur-Lyon (42) | https://www.verif.com/societe/LES-ROCHES-PRECIEUSES-790427207/ | 403 |  |
| Fée d'Orge | Bréhal (50) | https://feedorge.com/ | 200 | 17/10/2026 |
| Brasserie Nepo | Neuville-sur-Saône (69) | https://lyondecideurs.com/2024/10/videos/la-brasserie-nepo-des-bieres-locales-aux-saveurs-nouvelles/ | 403 |  |
| Agora Brasseurs | Carpentras (84) | https://agora-biere.com | 403 | 27/10/2026 |
| Brasserie de la Juine | Ballancourt-sur-Essonne (91) | http://www.brasseriedelajuine.fr | 403 | 27/12/2026 |

## Autre réponse : 1

| Fiche | Commune | Source | Réponse | Vérifiée le |
|---|---|---|---|---|
| Filitosa A Biera Corsa | Sollacaro (2A) | https://bieracorsa.filitosa.fr/ | 202 | 27/10/2026 |

# Les pages des horaires et du contact

Celles qui ne sont pas déjà la source de leur fiche (S804) : 368 pages pour 337 fiches ; 359 lignes sur 371 se lisent et nomment la brasserie.

## Introuvable (404, 410) : 3

| Fiche | Commune | Ce que la page porte | Page | Réponse | Lue le |
|---|---|---|---|---|---|
| Brasserie Co-Hop | Pailhès (09) | horaires | https://www.ariegepyrenees.com/?p=74730 | 404 | 12/11/2026 |
| SOS Bière | Auzat (09) | horaires | https://www.ariegepyrenees.com/?p=74730 | 404 | 12/11/2026 |
| Microbrasserie Guth | Saint-Maurice (67) | contact | http://www.brasserie-distillerie-guth-ggc.com | 404 | 03/11/2026 |

## Injoignable (le site ne répond pas) : 4

| Fiche | Commune | Ce que la page porte | Page | Réponse | Lue le |
|---|---|---|---|---|---|
| Naùera | Saint-Laurent-Médoc (33) | contact | https://nauera.com | aucune | 06/11/2026 |
| Brasserie La Dourbie | Fontaine (38) | contact | https://la-dourbie.fr/ | aucune | 17/10/2026 |
| La Châouette | Saizerais (54) | contact | https://www.chaouette.fr/contact | aucune | 31/10/2026 |
| Brasserie Blüeme | Alteckendorf (67) | horaires | https://brasserie.blueme.fr/ | aucune | 03/11/2026 |

## En panne (5xx) : 5

| Fiche | Commune | Ce que la page porte | Page | Réponse | Lue le |
|---|---|---|---|---|---|
| Brasserie de la Quiotte | Étalans (25) | contact | https://www.lagroslam.beer/contact.html | 503 | 22/10/2026 |
| Brasserie de l'Ours Barbu | Voiron (38) | contact | https://www.brasseriedeloursbarbu.fr/en/contactus | 503 | 20/10/2026 |
| Microbrasserie Guth | Saint-Maurice (67) | horaires | https://www.brasserie-distillerie-guth-ggc.com/contact | 503 | 27/12/2026 |
| La Mousse du Guiers | Saint-Genix-les-Villages (73) | horaires | https://brasserie-du-guiers.jimdoweb.com/contact/ | 503 | 19/10/2026 |
| Brasserie 2 L'Équipage | Bonnelles (78) | contact | https://brasserie2lequipage.fr | 503 | 30/10/2026 |

# L’entrée et les toilettes

232 fiches ont un relevé ; 232 se relisent sans écart ; 0 ont un écart ; 0 dont la page n’a pas été lue (refus, panne, réseau), dont rien n’est à conclure.
