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

## 2027-01-02

### Application

#### Nouveauté feature

- S817 : six brasseries de plus en Gironde ; la carte passe à 1000 fiches.
- S417 (#386) : les fêtes de la bière et les portes ouvertes du mois, avec « Ajouter à mon agenda ».
- S819 (#666) : « Ma tournée » dit quelles étapes ont un arrêt de transport.

#### Nouveauté bug

- S818 (#670) : Untappd nommé comme un annuaire ; « pas de page à lier ».
- S819 (#666) : noms d’arrêt plus lisibles.
- S821 (#250) : les tuiles de la fiche ne bougent plus sous WebKit.
- Azimut : les bières de la gamme publiée par la brasserie (#670, #672).

### Moteur

#### Nouveauté enabler

- S820 (#382) : un outil lit les notes OpenStreetMap ; non branché sur la veille.

#### Nouveauté technical enabler

- Les annotations refusées par la nouvelle version du lint sont retirées (#669).
- La routine rappelle de refaire les arrêts de transport (#666).

## 2027-01-01

### Application

#### Nouveauté feature

- S419 : l’arrêt de transport à 500 m ou moins d’une brasserie, sur sa fiche (#388).
- S815 : la Brasserie Michard, à Limoges, à l’usine et en ville.

#### Nouveauté bug

- S816 : Motte Cordonnier replacée ; le compte « se visite » dit sa portée ; les tuiles de la fiche ne bougent plus.

### Moteur

#### Nouveauté technical enabler

- S816 : les pages des fiches réunies mènent à la nouvelle ; les extraits visite et cuisine sont relus chaque mois.

## 2026-12-31

### Application

#### Nouveauté bug

- S814 : les fermetures de fin d’année de L’Écume des Falaises et d’AERoFAB sont dites (#654).

#### Nouveauté feature

- S813 : une brasserie de plus en Dordogne (Grung, à Grun-Bordas).

### Moteur

#### Nouveauté bug

- S814 : visites douteuses refusées, condition après un `<br>` prise en compte, fermeture seule qui ne passe plus pour des horaires, phrase niée coupée par un retour à la ligne, `sameAs` avec OpenStreetMap et Wikidata (#654).

## 2026-12-30

### Application

#### Nouveauté feature

- Version 1.7.2, avec ses trois points.
- Version 1.7.1, avec ses trois points.
- Version 1.7.0, avec ses trois points.
- S412 : un lien vers la même brasserie sur OpenStreetMap, au bas de 433 fiches ; `osm` et `wikidata` dans les données ouvertes (#381).
- Version 1.6.0, avec ses trois points.
- S415 : la fiche dit si la brasserie se visite, et un filtre ne garde que celles-là ; 22 fiches renseignées (#384).
- Version 1.5.0, avec ses trois points.
- S413 : « Laisser une note sur OpenStreetMap », sans compte, sur les brasseries venues d'OpenStreetMap (#382).
- Version 1.4.0, avec ses trois points : tout ce qui est entré depuis la 1.3.0.
- S808 : « Vous êtes cette brasserie ? » sur toutes les fiches en activité, avec le lien pour corriger ; le signalement recopie aussi le site affiché (#439).
- S807 : une brasserie de plus en Creuse (La 23, à Vallière).
- S803 : hors connexion, une page jamais ouverte le dit et ramène à l'application, et le fond de carte gardé se rafraîchit (#617).
- S805 : un lien en haut de la fiche mène à l'entrée et aux toilettes, et le site de la brasserie peut être cité (#613).
- Les horaires de Saint-Clair (Montagnat) et de L'Écume du Guiers (Domessin) s'affichent jour par jour (#410).
- Les fiches de Meteor (Hochfelden) et de La Houblonnière (Wingersheim) signalent la boucle vélo 227 « Bières et houblonnières » (#389).
- La Beer Fabrique (Lyon) est dite fermée, d'après son site.
- La Beer Fabrique (Lyon) et La Sun (Montauban) passent de « Pas de vente » à « À confirmer » (#622).
- Une brasserie de plus dans les Landes : Mash Pit Brewpub, à Seignosse (#622).

#### Nouveauté bug

- S812 : 19 fiches relues et corrigées, dont une fermée ; la tap house Paname de Saint-Denis se lit sur la fiche Demory Paris (#620, #44, #257, #630).
- S801 : l'écran prévient quand l'appareil n'a pas pu garder un favori, une visite ou une note ; ouvrir une sauvegarde dit ce qui peut revenir (#629).
- S802 : « brasseries Lyon » montre toutes les brasseries de la ville ; un type de bière retiré se dit là où on le voit ; « Tout effacer » lève aussi le département et « Quand ? » (#595).
- S803 : « Prête hors connexion » n'est dit que quand c'est vrai, et une nouvelle version qui attend se propose à chaque ouverture (#617).
- S806 : la page ne saute plus quand on retire un favori ; hors ligne, la légende de la carte reste lisible ; les pages web disent les mêmes réserves que la fiche ; une grille d'horaires finie se voit avant ses heures (#630, #595).
- S809 : « brasseries Aix » propose de partir des mêmes villes que la liste ; « brasserie » et « brasseries » donnent le même résultat ; dans un département, une recherche qui répond ailleurs le dit ; téléphone couché, la légende de la carte se lit ; hors connexion, la recherche de commune reste après une mise à jour incomplète (#642).

### Moteur

#### Nouveauté technical enabler

- S811 : un lot qui renomme ou réunit une fiche fait suivre le carnet et les liens ; un test refuse un nom perdu (#192).
- S810 : les propositions de recherche sortent d'`App.tsx`, dans deux fichiers (#588).
- S804 : dans les outils de campagne, une lecture perdue ou un lot déjà appliqué arrête `rendre` ; les pages des horaires et du contact se relisent aussi (#618, #620).
- S805 : la veille relit les relevés de l'entrée et des toilettes (#613).
- S799 : le champ `km`, une distance que rien ne lisait, quitte les fiches (#622).
- S809 : premier relevé des pages d'horaires et de contact (17 lignes à relire) ; les essais instables sous WebKit et Firefox attendent ce qu'ils mesurent (#642).

## 2026-12-29

### Application

#### Nouveauté feature

- S798 : la raison d'un « À confirmer » se lit sur deux lignes dans la liste (#622).
- S797 : une ligne en anglais sur les pages des brasseries et des départements (#615).
- S796 : « Partager » envoie la page de la brasserie, au lieu du lien de sa fiche dans l'application (#615).
- S795 : la tournée s'envoie au groupe en texte, avec adresses et liens (#612).
- S794 : les étapes de la tournée se cochent parmi les favoris (#612).
- S793 : les filtres « Triple », « Pale ale » et « Saison » trouvent aussi les bières que leur source range par couleur (#608).
- S792 : version 1.3.0, avec ses trois points ; quatre brasseries de plus, à Paris, Belfort et Lepuix (#308, #400).
- S791 : les pages de brasserie disent ce qui n'est pas sûr ou pas connu, et permettent de signaler une erreur (#604).
- S786 : du 24 décembre au 3 janvier, une phrase au-dessus des ouvertes conseille d’appeler avant (#614).
- S788 : une tournée sans jour commun dit le meilleur jour et les étapes qui y manquent (#611).
- S783 : une commune choisie sans brasserie à portée élargit la distance jusqu’à la plus proche, et l’écran le dit (#587).
- S782 : un moment choisi, les brasseries annoncées ouvertes gardent leur couleur sur la carte, les autres pâlissent (#525).
- S779 : sur l'écran de la carte du téléphone, « Quand ? » se choisit sans revenir à la liste, et l'aperçu d'une brasserie dit ses heures à ce moment-là (#525).
- S778 : un logo « chope » en cuivre et crème, à la place de la tuile verte (#340).
- S777 : l'application s'ouvre en français pour tous ; « English », dans l'en-tête, la passe en anglais (#466).
- S768 : « sous réserve » seulement quand la remarque met les heures en doute (#552).
- S769 : le point de La Rainette (Chazelles), où l'on ne brasse plus, retiré de la carte (#558).
- S766 : une brasserie de plus en Corrèze (Petit Monde, Bassignac-le-Bas).
- S765 : un seul champ « Où ? Quoi ? » propose les villes, les départements et les brasseries (#344).
- S773 : une région tapée (« Bretagne », « ipa en Alsace ») propose ses départements, un code postal le sien (#578).
- S781 : version 1.1.0, avec ses trois points.
- S785 : version 1.2.0, avec ses trois points.
- S774 : la fin proche des horaires se lit aussi au-dessus de leur tableau (#552).

#### Nouveauté bug

- S790 : reprendre une sauvegarde du carnet ne perd plus de note sans le dire, et l'écran prévient quand l'appareil n'a pas pu la garder (#605).
- S787 : hors ligne, une publication arrivée à moitié ne donne plus de page blanche (#601) ; « Tout effacer » retire aussi les communes et les pages de la région consultée (#609) ; un lien vers une fiche absente le dit, et une fiche que des filtres gardés cachaient s'ouvre avec la raison (#602).
- S788 : « Y aller » et le GPX donnent toujours la commune (#603) ; « Read this in English », dans la fiche, garde le focus et dit son échec (#606) ; une page d'accueil n'est plus dite page de la bière, et « La Briarde saison » est une saison (#607) ; « savoy » propose la Savoie et la Haute-Savoie (#616).
- S789 : sur un petit téléphone (320 × 568), la légende de la carte ne passe plus sous le compte (#595).
- Une fiche ouverte depuis « Mon carnet » arrive sans animation : le retour au carnet, sur ordinateur, pouvait finir à côté de son titre (#525).
- S775 : en couleurs forcées, le raccourci actif, son contour au clavier et l'écran montré se distinguent (#367).
- S773 : « st etienne 42 » ou « Lyon 69003 » montrent les brasseries de la commune, au lieu d'une liste vide (#578).
- S772 : « st etienne » se cherche comme « saint etienne » (#586) ; un type de bière sans résultat dans le département tapé, ou choisi à l'accueil, est retiré, et l'écran le dit (#577) ; le bloc du départ suit la couche OpenStreetMap (#585) ; la liste des favoris cachés finit en anglais (#584).

### Moteur

#### Nouveauté enabler

- S791 : données ouvertes en version 2, au format figé par un test, avec un fichier qui accompagne le CSV (#610).
- S780 : une fiche peut dire « Cuisine sur place », dans les mots du site de la brasserie, avec sa page et le jour (#61). Aucune ne le dit encore : les fiches entrent par lots.
- S770 : l'outil des départements accepte une brasserie trouvée sur sa page, sans registre ni point OSM (#308, #400).

#### Nouveauté bug

- S767 : le décompte d'un lot départemental s'accorde avec ses nombres (#582).

#### Nouveauté technical enabler

- S789 : les tests rouges sous WebKit et Firefox corrigés à leur cause (#595) ; un port par arbre de travail, des plafonds sur les captures reçues, un lot de centres validé avant toute requête, plus de `curl` dans les outils (#619).
- S785 : le test du département lié n'attend plus un chargement complet que WebKit ne signale pas (#595).
- S784 : quatre personas de plus (Nora, Solange, Samir, Odile) et un angle, le réutilisateur des données, chacun avec son agent ; 22 issues ouvertes et 21 mises à jour par leur étude.
- S776 : les filtres gardés, leur remise à zéro, le thème, le rectangle des outils et leur nom ne s'écrivent plus deux fois sans garde (#588).
- S775 : le test de `DESIGN.md` compare la valeur de chaque jeton (#367).
- S771 : la phrase du compte sort d'`App.tsx` ; le menu des départements compte avec les critères de la liste.

## 2026-12-28

### Application

#### Nouveauté feature

- S792 : version 1.3.0, avec ses trois points ; quatre brasseries de plus, à Paris, Belfort et Lepuix (#308, #400).
- S791 : les pages de brasserie disent ce qui n'est pas sûr ou pas connu, et permettent de signaler une erreur (#604).
- S764 : « blonde Lyon » ou « ipa Ardèche » : le type et le lieu en un geste.
- S740 : trois brasseries de plus en Charente-Maritime.
- S742 : bar fermé et boutique, la fiche dit les deux.
- S743, S744 : le titre des ouvertes dit « accueil ou vente » ; les jours fériés sont annoncés.
- S745 : un numéro lu sur un office de tourisme le dit (27 fiches).
- S747 : le point de 3 Mâts (Strasbourg), en liquidation, retiré de la carte.
- S741 : les trois zones dès 900 px de large sur ordinateur.
- S739 : version 1.0.3, avec ses trois points.
- S730 : version 1.0.1, avec ses trois points.
- S724 : version 1.0.0 ; le pied de page la dit, avec ses trois points au clic.

#### Nouveauté bug

- S763 : « sans alcool », « 0 % », « porter », « wheat beer » ou « an ipa », tapés dans la recherche, proposent le filtre par type, comme « ipa » le faisait déjà.
- S762 : à la première visite sous Safari, le bandeau « nouvelle version » ne s'affiche plus à tort.
- S735 : le carnet n’est demandé qu’une fois au site à l’ouverture.
- S737 : couleurs forcées, petit écran et phrases des filtres.
- S734 : défiler aussitôt après un changement d'écran n'est plus défait.
- S733 : au retour du carnet, la liste revient à la ligne près.
- S750 : une nouvelle version s’annonce aussi sur l’application restée ouverte ou installée, et dans l’onglet voisin de celui qui l’a activée.
- S727 : sans point de départ, la touche Entrée propose la ville même quand une brasserie en porte le nom ; « Aix » ne présélectionne plus la Corrèze.
- S726 : la liste renvoie à la fiche devant des horaires muets ; « Mon carnet » rappelle une position approximative ; « avance », le double toucher et les avis sur les favoris ne gênent plus.
- S725 : sur ordinateur, la liste des communes tient dans une fenêtre basse, les filtres et la carte descendent jusqu'en bas, « Y aller » ne propose plus l'application d'Android.

#### Nouveauté enabler

- S728 : les pages par département donnent aux moteurs l’adresse en champs, le téléphone, le site et les horaires établis ; le nom d’une brasserie s’y touche sur 44 px.

#### Nouveauté technical enabler

- S752 : `llms.txt` indique les données ouvertes aux assistants.
- S751 : le manifeste dit son identité et montre trois captures à l’installation.

### Moteur

#### Nouveauté technical enabler

- S746 : la veille des brasseries mal étiquetées ne montre que les nouvelles.
- S736 : les fichiers publiés portent une attestation de provenance.
- S738 : mot du mois reformaté et doublons de la veille.
- Les PR Dependabot vertes se mergent seules, puis la page se publie (S732).
- S760 : version 1.0.2 ; les bibliothèques npm à jour (MapLibre 6.23, SDK Anthropic 1.25, Playwright 1.66, Vite 8.4).
- S761 : `parse5` et `semver` à jour ; `npm audit` ne signale plus rien.
- S752 : skills `publier`, `release`, `verifier-pwa` et agent `verificateur-de-pwa`.
- S731 : la CI pose l'étiquette de version sur `main`, après la sonde, et publie ses notes dans la page « Releases ».
- S729 : la veille liste les brasseries peut-être mal étiquetées dans OpenStreetMap ; un mot du mois périmé ne passe plus la CI de sa PR.
- S723 : relance de la Charente, sans nouvelle fiche.

## 2026-12-27

### Application

#### Nouveauté feature

- S792 : version 1.3.0, avec ses trois points ; quatre brasseries de plus, à Paris, Belfort et Lepuix (#308, #400).
- S791 : les pages de brasserie disent ce qui n'est pas sûr ou pas connu, et permettent de signaler une erreur (#604).
- S722 : « Votre vie privée » nomme la dernière version publiée ; la page publie les empreintes de ses fichiers.
- S721 : un style de bière tapé seul propose de filtrer par ce type ; le carnet suit « Quand ? » ; un signalement recopie la note et la source des horaires.
- S671 : sur ordinateur, l'annonce d'un favori ne couvre plus la fin du carnet ; dans un département, le choix du départ tient sur une ligne ; pendant une recherche, la distance maximale, sans effet, n'est plus affichée. En anglais, « sous réserve » se dit « subject to change ».
- S670 : un favori ou une visite se voit à sa tuile, au bord épaissi ; « Ma note » dit combien de caractères il reste quand elle approche de sa fin.
- S578 : une fermeture de fêtes annoncée par la brasserie passe devant ses heures ordinaires, puis s'efface : 25 fiches ne disent plus « ouvert » à tort pendant les fêtes. L'Agrivoise a ses premières heures ; celles des 3 Loups sont corrigées.
- S702 : « En bref » dit la date de fin des horaires quand elle tombe dans la semaine.
- S701 : 232 fiches disent si l'entrée est de plain-pied ou a des marches, et parfois ce que sont les toilettes, d'après acceslibre, avec le lien et la réserve.
- S622 : « une brasserie près de Lyon », « Quimpr » ou « brasseries Ardèche » ne laissent plus une liste vide : l'écran propose de partir de Lyon, de Quimper, ou d'ouvrir l'Ardèche.
- S700 : la page d'un département mène aux autres de sa région.
- S618 : « Ouvert », « Boire sur place » et « Acheter » sont à un toucher, au-dessus de la liste.
- S649 : dans « Ma tournée », l'image et le fichier GPX sont côte à côte ; ce qu'ils contiennent est dans un repli, la réserve sur le départ reste à la vue.
- S648 : une adresse inconnue du site rend une page en français qui ramène à l'application, au lieu de celle de GitHub, en anglais.
- S646 : une visite retirée par erreur se remet, à son jour ; le jour se lit sous les actions.
- S646 : les actions d'une fiche tiennent sur deux rangées au lieu de quatre, dès 360 px de large ; le bouton du téléphone montre le numéro seul, « Favori » et « Visitée » tiennent en un mot.
- S645 : le sommaire des pages par département se range par région, un repli chacune : deux écrans de téléphone au lieu de six.
- S644 : le panneau de l'aide s'ouvre tout de suite, même si son contenu tarde ; l'onglet porte le nom de la fiche ouverte depuis « Mon carnet ».
- S643 : sur ordinateur, l'accueil dit combien de brasseries sont connues et ce qu'on peut y faire, à côté de « Par où commencer ? ».
- S642 : un départ choisi tient sur une ligne, « Changer » déplie le reste ; à 360 px, la première brasserie se lit en entier dès l'ouverture.
- S640 : « Aide » dans l'en-tête, six entrées, ouverte aussi depuis les filtres, une fiche et le point de départ ; la confidentialité ne s'explique plus qu'à cet endroit.
- S617 : une page dit, mois par mois et par région, les brasseries arrivées, fermées ou déménagées ; « Quoi de neuf ? » y mène.
- S616 : le Vendredi saint se dit « sous réserve » en Moselle et en Alsace, où il est férié selon la commune ; « seulement le premier samedi du mois » n'ouvre plus les autres samedis ; l'aide lente à charger ne prend plus le clavier à qui tape.
- S615 : cinq brasseries étaient mal classées : on boit sur place chez Burdigala, Amalthée, La Mer à Boire et Captain James, et Irvoy vend à la brasserie.
- S613 : Brasserie Sagesse suit son déménagement à Dives-sur-Mer.
- S612 : douze brasseries de plus ont leurs horaires, lus sur leur site.
- S509 : trente-trois brasseries passent du centre de leur commune à leur adresse, dont Ninkasi Brignais.
- S610 : une première version de l'aide, remplacée par celle de S640 avant d'être publiée.
- S611 : l'aperçu d'un lien partagé et les images du README montrent l'application d'aujourd'hui.
- S609 : le filtre « Type de bière » connaît les triples, les pale ales et les saisons, et retrouve les porters et les rousses que la source nomme.
- S607 : les pages publiques des brasseries et des départements ont la lettre de l'application dans leurs titres.
- S605 : après une faute de frappe, l'écran propose le nom le plus proche (« ninkazi » → « Chercher « ninkasi » »).
- S601 : quand la source ne dit rien du jour, la liste et la fiche donnent la prochaine ouverture connue ; « En bref » parle de la vente quand elle seule est ouverte.
- S600 : « Acheter seulement » précise qu'une visite ou une dégustation peut exister.
- S577 : la Brasserie de la Vézère et VOL 56 disent leurs heures ordinaires, celles des fêtes et leur fermeture jusqu’en janvier ; Kamris a les heures de son magasin et de son bar, et son téléphone.
- S575 : 33 fiches de plus mènent au site de la brasserie, et en reprennent 17 téléphones, les horaires de 10 d’entre elles et les bières de 25 ; huit quittent « À confirmer ». Trois brasseries ont déménagé et leur fiche avec : Hoodo à Tarare, Longue Vie à Saint-Félicien, Two Dudes à Crêches-sur-Saône ; la commune de Cabule est corrigée (Albon).
- S573 : 27 brasseries quittent « À confirmer », d'après une phrase de leur propre site : on y achète (15), on y boit (6), ou les deux (6). Cinq gagnent leurs horaires, et St Rieul dit sa fermeture jusqu'au 3 janvier. Kanaha Beer (Biscarrosse) est fermée définitivement après un incendie.
- S572 : 305 brasseries de plus ont leurs bières, lues sur leur propre site ; 508 fiches sur 981 en ont, contre 203.
- S571 : 40 brasseries de plus ont leurs horaires, lus sur leur propre site.
- S570 : 112 brasseries de plus ont leur téléphone, lu sur leur propre site.
- S558 : une fermeture datée se dit (« fermeture jusqu'au 31 janvier ») dans la liste et la fiche : Rhuys, Papas Brasseurs, Cheval, Pays Welche, L'Atelier Gabriel, Auros, Kerpiton, Pietra ; Auros et Pietra ont leur première grille, et Papyllon son samedi.
- S557 : 90 brasseries quittent le centre de leur village pour le point qu'OpenStreetMap leur donne ; « Y aller » y mène. Elles en étaient à 1,3 km en médiane.
- S554 : les heures du bar, et plus seulement de la vente, pour sept brasseries : Tête de Chou (Épernay), Vauclair, L'Etincelle, Brasserie de Bretagne (Le Bek), Cheval, The Baboon et Les Brasseurs de la Jonte. Elles paraissent enfin dans « Ouvertes maintenant » avec « Boire sur place ». La boutique de Toussaint retrouve son samedi.
- S493 : onze brasseries quittent « À confirmer » : neuf où l'on boit sur place (Déferle, Entre 2 Mondes, Brass.Art, Aurignac Ale, La Singulière, Toria, La Vacqueroise, Baudille, Les Brasseurs de l'Adour) et deux où l'on boit et achète (Uncle, Jumie).
- S560 : une fiche « À confirmer » ne dit plus que rien n'est établi quand sa note cite un bar ; un numéro lu sur un autre site que celui de la brasserie dit lequel ; « Signaler une erreur » invite à corriger aussi la page lue.
- Trois brasseries de plus dans les Vosges : La Brass’Potes (Laveline-devant-Bruyères), La Bonlohi (Gérardmer), Pays des Lacs (Celles-sur-Plaine).
- S507 : dans un département, choisir un départ en fait sortir ; un bouton dit « Quitter le département … ».
- S488 : à la première visite, l'écran demande « Par où commencer ? » (autour de moi, une commune, un département, un nom) au lieu de compter les distances depuis Brignais ; sans départ choisi, la liste d'une recherche se range par nom, sans distance.

#### Nouveauté bug

- S720 : « sous réserve » partout ; les pages de département ont « Appeler » et disent ne pas compter les points d'OpenStreetMap ; « bar » ne se propose plus comme ville ; le carnet dit où s'ouvre la fiche d'une brasserie fermée.
- S629 : une tablette tournée pendant que la page s'ouvre ne garde plus l'écran du téléphone.
- S628 : sur iPhone, le point de départ choisi et « Changer » tiennent sur une ligne, et le titre des cadres de réglages reste dans son cadre au lieu d'être posé sur le bord ; dans l'aide, un mot long d'un titre se coupe au lieu de dépasser, texte agrandi à 200 %.
- S648 : une adresse inconnue ne montre plus une page blanche à qui a déjà ouvert l'application.
- S647 : au clavier, ouvrir un groupe de la carte garde le focus sur la carte ; il repartait en haut de la page.
- S624 : un jour que la source dit ouvert, sans donner d'heures, n'est plus annoncé « pas précisé » : la fiche le dit ouvert, puis donne la prochaine heure connue.
- S608 : chercher « Nice », « Rennes » ou « Alès » ne ramène plus les brasseries de Denicé, de Varennes ou de Malestroit.
- S602 : onze brasseries cessées d'après le registre SIRENE sont dites fermées.
- S600 : une brasserie fermée ne se dit plus « À confirmer », ni dans la liste, ni sur la carte ; sa fiche le rappelle avant l'itinéraire.
- S574 : treize liens de la carte menaient à un casino en ligne, à un domaine à vendre ou à une boutique de bottes (noms de domaine abandonnés par la brasserie, puis repris) ; ils sont retirés, les points restent.
- S553 : un favori, une visite, une note ou un lien partagé posés sur un point OpenStreetMap devenu une fiche suivent la fiche (« Météor » est devenu « Brasserie Meteor ») ; 205 noms suivis.
- S556 : « Beer Company » (Nice) revient sur la carte : elle avait été prise pour une autre brasserie, à 7 km.
- S551 : onze fiches dont la source ne répondait plus en citent une qui répond : Co-Hop, Kamris, La Boussole, Les Trois Clochers, L'Orge Folle, Baya, L'Escource, Brasserie du Pilat, AERoFAB, Domaine du Manchot, La Stour.
- Vosges : la Brasserie du Pays des Lacs était placée à environ 400 m de la Scierie de Lajus ; la note de La Bonlohi ne cite plus une date qui passe.

### Moteur

#### Nouveauté bug

- S619 : une porte qui n'a pas fini à temps refuse le commit ; elle le laissait passer sans verdict.
- S626 : l'alerte « Déploiement de main EN ÉCHEC » au démarrage ne tombe plus quand `main` a été réparée depuis, ni sur un run annulé.
- S625 : quatre tests qui échouaient sous Safari, sans défaut de l'application, sont corrigés ou sautés avec leur raison.
- S552 : `controler` relit l'extrait d'une proposition sur les pages de ses sources ; il ne le faisait que pour les fiches nouvelles, et un extrait reformulé passait « sans écart ».
- S627 : les tests de l'écran à trois zones ne rougissent plus Firefox, sans défaut de l'application.

#### Nouveauté technical enabler

- S570 : `outils/contacts-du-site.ts` lit les téléphones sans agent ; `controler` lit douze sites à la fois (119 lignes en 20 secondes, plus de deux minutes avant).
- S559 : les textes anglais (22 Ko compressés) ne se téléchargent plus que pour un navigateur en anglais ; le premier écran passe de 208 à 186 Ko, budget abaissé à 205 000 octets. Un fichier de l'application déjà gardé par l'appareil s'ouvre sans attendre le réseau.
- S641 : la sonde de la page publiée tourne aussi dans la porte, contre le build local ; elle suit la barre du bas.
- S614 : les tests d'écran refusent un serveur déjà lancé qui sert un autre `dist/`.
- S623 : dans le choix d'une commune, l'aide ne dit plus « Entrée cherche dans toute la France » quand une commune est déjà active ; un avertissement de GitHub sur un run vert reste au journal.
- S555, S621 : un seul run de CI par envoi sur une PR, au lieu de deux ; Safari et Firefox, informatifs, seulement sur `main` ; au démarrage, un run en file n'est plus dit « en échec ».
- S620 : un lancement de l'IA garde une seule date et refuse, avant tout appel, un second lancement le même jour ; la vérification de l'âge est lue comme par un navigateur, redirection vers « www. » comprise ; « vente à la ferme » n'est plus lu « fermé ».
- S510 : dans un worktree, la porte avant commit juge ce worktree ; elle jugeait le dossier d'origine.
- S489 : l'état de reprise de `CLAUDE.md` ne garde que l'état courant ; pas de story pour une relance de département qui ne livre que des données.
- S488 : les tests de bout en bout partent d'un départ explicite, posé par la fixture commune.
- S550 : les sources déjà notées se relisent sans agent (`outils/recontrole.ts`) ; premier rapport, `curation/RECONTROLE.md` : sur 935 fiches, 16 sources introuvables, 3 sites muets, 8 pages qui ne nomment plus la brasserie.

## 2026-12-26

### Application

#### Nouveauté feature

- S792 : version 1.3.0, avec ses trois points ; quatre brasseries de plus, à Paris, Belfort et Lepuix (#308, #400).
- S791 : les pages de brasserie disent ce qui n'est pas sûr ou pas connu, et permettent de signaler une erreur (#604).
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
