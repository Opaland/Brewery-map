# Ce qui change

Demande de Cédric du 26/12 : quatre rubriques, et l'application à part du moteur.

- **Application** : ce qu'on voit sur la page (écrans, textes, fiches).
- **Moteur** : ce qui produit, contrôle et calcule les données (outils, calculs, tests, CI).

| Rubrique | Ce qu'on y met |
|---|---|
| Nouveauté feature | une possibilité ou un contenu nouveau |
| Nouveauté enabler | ce qui prépare ou alimente une feature, sans la montrer encore |
| Nouveauté bug | un défaut corrigé |
| Nouveauté technical enabler | un changement technique : outil, test, CI, architecture |

Une rubrique vide ne s'écrit pas. L'historique d'avant le 26/12 est dans `docs/SPRINTS.md`.

## 2026-12-27

### Application

#### Nouveauté feature

- S649 : dans « Ma tournée », l'image et le fichier GPX sont côte à côte ; ce qu'ils contiennent est dans un repli, la réserve sur le départ reste à la vue.
- S648 : une adresse inconnue du site rend une page en français qui ramène à l'application, au lieu de celle de GitHub, en anglais.
- S646 : une visite retirée par erreur se remet, à son jour ; le jour se lit sous les actions.
- S646 : les actions d'une fiche tiennent sur deux rangées au lieu de quatre, dès 360 px de large ; le bouton du téléphone montre le numéro seul, « Favori » et « Visitée » tiennent en un mot.
- S645 : le sommaire des pages par département se range par région, un repli chacune : deux écrans de téléphone au lieu de six.
- S644 : le panneau de l'aide s'ouvre tout de suite, même si son contenu tarde ; l'onglet porte le nom de la fiche ouverte depuis « Mon carnet ».
- S643 : sur ordinateur, l'accueil dit combien de brasseries sont connues et ce qu'on peut y faire, à côté de « Par où commencer ? ».
- S642 : un départ choisi tient sur une ligne, « Changer » déplie le reste ; à 360 px, la première brasserie se lit en entier dès l'ouverture.
- S640 : « Aide » dans l'en-tête, six entrées, ouverte aussi depuis les filtres, une fiche et le point de départ ; la confidentialité ne s'explique plus qu'à cet endroit.
- Trois brasseries de plus dans les Vosges : La Brass’Potes (Laveline-devant-Bruyères), La Bonlohi (Gérardmer), Pays des Lacs (Celles-sur-Plaine).
- S507 : dans un département, choisir un départ en fait sortir ; un bouton dit « Quitter le département … ».
- S488 : à la première visite, l'écran demande « Par où commencer ? » (autour de moi, une commune, un département, un nom) au lieu de compter les distances depuis Brignais ; sans départ choisi, la liste d'une recherche se range par nom, sans distance.

#### Nouveauté bug

- S647 : au clavier, ouvrir un groupe de la carte garde le focus sur la carte ; il repartait en haut de la page.
- S624 : un jour que la source dit ouvert, sans donner d'heures, n'est plus annoncé « pas précisé » : la fiche le dit ouvert, puis donne la prochaine heure connue.
- Vosges : la Brasserie du Pays des Lacs était placée à environ 400 m de la Scierie de Lajus ; la note de La Bonlohi ne cite plus une date qui passe.

### Moteur

#### Nouveauté bug

- S626 : l'alerte « Déploiement de main EN ÉCHEC » au démarrage ne tombe plus quand `main` a été réparée depuis, ni sur un run annulé.
- S625 : quatre tests qui échouaient sous Safari, sans défaut de l'application, sont corrigés ou sautés avec leur raison.

#### Nouveauté technical enabler

- S641 : la sonde de la page publiée tourne aussi dans la porte, contre le build local ; elle suit la barre du bas.
- S623 : dans le choix d'une commune, l'aide ne dit plus « Entrée cherche dans toute la France » quand une commune est déjà active ; un avertissement de GitHub sur un run vert reste au journal.
- S621 : un seul run de CI par envoi sur une PR, au lieu de deux ; Safari et Firefox, informatifs, seulement sur `main` ; au démarrage, un run en file n'est plus dit « en échec ».
- S620 : un lancement de l'IA garde une seule date et refuse, avant tout appel, un second lancement le même jour ; la vérification de l'âge est lue comme par un navigateur, redirection vers « www. » comprise ; « vente à la ferme » n'est plus lu « fermé ».
- S510 : dans un worktree, la porte avant commit juge ce worktree ; elle jugeait le dossier d'origine.
- S489 : l'état de reprise de `CLAUDE.md` ne garde que l'état courant ; pas de story pour une relance de département qui ne livre que des données.
- S488 : les tests de bout en bout partent d'un départ explicite, posé par la fixture commune.

## 2026-12-26

### Application

#### Nouveauté feature

- S505 : qui demande plus de contraste à son appareil lit chaque texte à 7:1 ; en couleurs forcées, les catégories gardent leur couleur.
- S405 : « Y aller » à pied, à vélo, en transports ou en voiture.
- S500 : une fiche « À confirmer » invite la brasserie à dire ce qu'on peut faire chez elle ; le signalement recopie les bières de la fiche.
- S407 : la tournée se télécharge en GPX pour une application de vélo ou de randonnée, et dit les jours où toutes ses étapes sont annoncées ouvertes.
- S406 : une page « Ce que la carte sait, département par département » : combien de brasseries, et pour combien les horaires, le téléphone et les bières sont connus.
- S408 : les données ouvertes. Les fiches se téléchargent en JSON, CSV et GeoJSON sur la page « Données ouvertes », sous licence ODbL, sans aucun numéro de téléphone.
- S410 : près de « Y aller » et de la tournée, une phrase : « Pensez au retour : prévoyez qui conduit, ou prenez les transports. »
- Trois brasseries de plus dans le Haut-Rhin : Réservoir (Oltingue), Vallon (Bollwiller), Nagala (Bourbach-le-Bas).
- Les bières de quatre brasseries : Autour de la Bière, Monts d'Or, Archimalt, Beauseigne.
- S411 et S432 : une page par brasserie et par département, lisible sans JavaScript.
- S434 : la ligne de la liste dit jusqu'à quand c'est ouvert, ou quand ça rouvre.
- S436 : la case « Ouvertes maintenant ».
- S454 : une nouvelle peinture, « L'étiquette » : un filtre coché se voit à son bord à l'encre, un filet remplace les ombres, l'en-tête est d'un cuivre uni, « À confirmer » est un anneau creux.
- S567 : l'image d'un lien partagé et les captures du README montrent l'application d'aujourd'hui.
- S566 : le bord d'un avertissement se voit en thème clair (3:1 au moins, 2:1 avant).
- S565 : sur ordinateur, les filtres, la liste et la carte sont côte à côte : cinq brasseries et la carte entière à l'ouverture, au lieu d'une ; un filtre se règle en regardant la liste.
- S564 : sur la carte, chaque marqueur porte un pictogramme (chope, verre, sac, tiret, « ? ») en plus de sa couleur, et un groupe est un carré arrondi.
- S563 : un double toucher sur « Effacer favoris… » n'efface plus rien ; un message ne suit plus d'un écran à l'autre ; la carte nomme ses filtres ; les trois boutons de l'aperçu tiennent sur une ligne à 320 px ; le titre de l'onglet nomme l'écran.
- S562 : « Mon carnet » dit l'état du moment quand les horaires sont connus et, avec un départ choisi, la distance, la plus proche en premier, avec un résumé en tête et les réserves de la liste (« Vérifiez avant d'y aller ») ; « Voir la fiche » tient à côté du nom.
- S561 : « carnet » n'a plus qu'un sens, l'écran qui réunit favoris, visites et notes ; la case s'appelle « Seulement les brasseries visitées ou avec ma note », et l'effacement, la sauvegarde et la confidentialité disent « visites ».
- S495 : sur téléphone, une barre en bas de l'écran mène à la liste, à la carte et à « Mon carnet » en un geste ; le carnet a son écran (favoris, visites, notes en entier, tournée, sauvegarde, effacement), et « Plus de filtres » ne contient plus que des filtres.
- S487 : « Quand ? » remplace « Ouvertes maintenant » et « Ouvertes ce week-end » : Maintenant, Ce soir (dès 18 h), Samedi ou Dimanche. La liste se range alors en groupes (ouvertes à ce moment, horaires inconnus, à confirmer), chaque ligne dit ses heures de ce moment, et seules les brasseries dites fermées sont écartées.
- S486 : les lignes de la liste sont plus courtes (108 à 153 px sur un téléphone, 153 à 279 avant) : « Ce que dit la source » se lit dans la fiche ; une brasserie « À confirmer » garde sa raison sur une ligne, et une brasserie sans grille dont la source cite des heures dit « Horaires à lire dans la fiche ». Toucher un filtre amène la première brasserie à l'écran.
- S485 : les pages d'un département et d'une brasserie montrent la pastille de couleur de la catégorie, celle de l'application.
- S484 : la page d'un département d'au moins six communes commence par « Aller à une commune », un sommaire lisible sans JavaScript.
- S483 : « Partager » d'une fiche copie le lien quand le menu de partage du téléphone refuse, au lieu de ne rien faire.
- S482 : « Partager la liste en texte » dans « Mes favoris » : noms, communes, adresses et liens, pour une messagerie.
- S481 : dans un département, une recherche qui ne trouve rien le dit, au lieu de renvoyer aux filtres.
- S480 : en anglais, la raison d'un point OpenStreetMap n'est plus suivie de « (in French) » : l'application la traduit. L'affichette de comptoir reste entièrement en français.
- S466 : le bouton d'une page de département ouvre l'application sur ce département, au lieu du départ par défaut ; l'accueil déclare son adresse canonique.
- S468 : avec « Boire sur place », « Ouvertes ce week-end » et « Ouvertes maintenant » ne gardent que les brasseries dont l'accueil ouvre ; une boutique ouverte ne suffit plus.
- S467 : une brasserie fermée le dit dans l'aperçu de la carte, et « Y aller » n'y est plus le bouton le plus visible.
- S465 : les cinq replis ont la même ligne de titre, lisible à 200 % de texte ; la note d'une fiche a le bord des autres champs.
- S463 : trois allures de bouton au lieu de neuf : plein au cuivre pour le geste principal, bord à l'encre pour les autres, souligné pour un lien ; « Appeler » n'a plus le vert d'une catégorie.
- S462 : un département tapé dans la recherche (« Ardèche », « 56 ») se propose en un geste.
- S461 : sur la carte du téléphone, l'aperçu d'un point dit s'il est ouvert maintenant et mène à « Y aller ».
- S441 : le nom exact d'une commune tapé dans la recherche propose « Partir de Lille (59) », en un geste ; la barre dit « Brignais (départ par défaut) ».

#### Nouveauté bug

- S508 : « Y aller » et la tournée préviennent quand l'adresse n'est pas située sur la carte ; la barre du navigateur a la couleur de l'en-tête.
- S506 : un build refusé donne la raison, et non « dist/assets introuvable » (développement).
- S504 : sur iPhone, « Recharger la page » fait revenir la carte ou les brasseries d'OpenStreetMap coupées par le réseau.
- S503 : sur iPhone, refermer une fiche ne ramène plus en haut de la page ; sous Safari sur ordinateur, les filtres ne sont plus coupés entre deux colonnes.
- S502 : la description de la lecture du fichier des communes dit vrai (aucun changement à l'écran).
- S501 : une brasserie dont la source dit « fermé les jours fériés » s'affiche fermée ces jours-là.
- S490 : une fiche « Pas de vente » ne dit plus « La source cite la vente ou l'accueil » : elle dit « La source n'indique pas de vente sur place, avec des réserves ou des manques. »
- S453 : Échap referme la fiche ; le repli « D'où vient cette fiche » retrouve son triangle ; l'écran dit « cet appareil », plus « ce téléphone ».
- S442 : les pages par département et par brasserie ont le même en-tête, le même pied et la même feuille ; le bouton de l'affichette n'est plus en Arial.
- S437 : une ville tapée dans la recherche se propose comme point de départ.
- S433 : taper « Nantes » trouve Nantes, et non une commune voisine de même début.
- S435 : le bouton « retour » referme la fiche au lieu de quitter l’application.
- S431 : la fiche ne dit plus « La source ne dit pas quand elle rouvre » quand un jour ouvert est publié sans heures.

### Moteur

#### Nouveauté bug

- S464 : le test visuel ne rougit plus pour un niveau de couleur sur 255 dans le lissage d'un coin arrondi (#495) ; il voit toujours une couleur de texte changée.
- S452 : l'adresse d'un lien ne prouve plus rien non plus pour une image en lien, un lien avec titre ou une adresse relative.
- S430 : le contrôle retrouve sur la page un extrait qui garde des liens ; l'adresse d'un lien ne prouve plus rien.

#### Nouveauté enabler

- S492 : chaque fiche porte un identifiant figé (#192) ; la page d'une brasserie y tient son adresse, `brasseries/<id>/`, qui ne suivra ni un changement de nom ni un déménagement.
- S451 : une fiche refusée par Claude ne revient pas avant les autres, pour ne pas la payer deux fois.

#### Nouveauté technical enabler

- S450 : ce changelog, et un test qui refuse un sprint qui n'y est pas.
