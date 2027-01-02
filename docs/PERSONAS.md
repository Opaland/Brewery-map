# Personas — Mousse de Poche

Format repris de Sentiers : on suit quelqu'un de précis, on note où il
s'arrête, et on ne compte comme problème que ce qu'on peut montrer dans le
code ou dans un test.

**Ce que ces fiches ne sont pas.** Aucune n'est tirée d'un entretien ou d'un
test utilisateur : il n'y en a pas eu. Les six premières personnes et leurs
objectifs viennent du cahier des charges de Cédric (15/10/2026) ; les autres
ont été ajoutées depuis, chacune avec sa date. Tout ce qui décrit
leur comportement au-delà de cet objectif est une **hypothèse**, marquée
comme telle.

**Une fiche, un agent** (S353, 22/10, repris d'ISTQBFinder) : chaque
fiche ci-dessous a son agent dans `.claude/agents/`, qui recopie son
critère mot pour mot ; `tests/unit/agents.test.ts` les tient d'accord.

Chaque fiche porte la date de ses constats. Une fiche non relue après un
sprint qui la concerne ne sert pas à prioriser (leçon de Sentiers, issue
#447).

---

## Cédric — juge S1, puis S3, S4, S6, S12, S14 (plan v2)

Père de famille, week-end avec de jeunes enfants. Veut un lieu où consommer
sur place, avec des horaires d'accueil confirmés, notamment le samedi.

**Critère.** Ne jamais confondre une brasserie qui produit avec un lieu qui
accueille du public.

*Constats du 15/10/2026 (fin de S1).* Voir `docs/SPRINTS.md`, S1, « État
final ». En bref : la catégorie 1 ne dit pas quand le lieu accueille ; 16
des 36 lignes en catégorie 1 ne citent pas le samedi, et l'une est fermée
d'octobre à mai.

*Constats du 29/12/2026.* Une grille sait dire le jour
et la saison, ce qui manquait le 15/10. La fiche ne dit pas, sans déplier, quand les horaires ont été lus
(#614).

## Marie, 28 ans — juge S2, puis S9, S13 (plan v2)

Curieuse, téléphone seul. Cherche « une brasserie sympa près de Lyon », ne
connaît ni IPA ni sour.

**Critère.** Recherche et filtres compréhensibles sans vocabulaire du
milieu ; la liste suffit sans la carte.

*Constats du 29/12/2026.* La recherche comprend une ville, un département, une
région et un style. « brasserie Lyon » rend encore une liste partielle sans le
dire (#595).

## Bernard, 62 ans — juge S7, S17, S20 (plan v2)

Téléphone ancien, 4G parfois faible.

**Critère.** Les fiches déjà chargées restent consultables hors ligne ;
l'interface reste utilisable quand le fond de carte ne l'est pas.

*Constats du 29/12/2026.* Hors ligne, les fiches déjà chargées s'ouvrent, sauf
après une publication arrivée à moitié : page blanche, reproduite (#601).
L'installation est lourde et tout ou rien (#617).

## Karim — juge S5, S16 (plan v2)

Amateur de bière. Filtre par type et veut la page de la bière.

**Critère.** Les types sont justes, leurs liens mènent à la bière, sinon
« pas de page à lier ».

*Constats du 29/12/2026.* 537 fiches sur 985 ont des bières (aucune le 15/10).
Cinq pages d'accueil passent pour la page d'une bière (#607). Le filtre
« Triple » trouve aussi celles que la source dit blondes (S793, #608).

## Léa — juge S8 (plan v2)

Attentive à la vie privée.

**Critère.** Elle sait quand la géolocalisation est utilisée, ce qui reste
local, ce qui passe par le réseau.

*Constats du 29/12/2026.* Rien ne part sans être annoncé. « Tout effacer »
laisse sur l'appareil les communes de la région consultée (#609).

## Une brasserie — juge S10, S11, S15 (plan v2)

Veut corriger sa fiche.

**Critère.** Un lien « Signaler une erreur » ouvre une issue GitHub
préremplie, sans backend, sans donnée personnelle dans l'URL.

*Constats du 29/12/2026.* L'issue s'ouvre préremplie, mais sans l'accès
affiché ; le lien est à la vue sur chaque fiche en activité depuis S808. Sans compte
GitHub, ni correction ni retrait possibles (#38).

## Inès — juge S18 *(proposée le 15/10, plan v2)*

Utilise un lecteur d'écran.

**Critère.** Trouver une brasserie, lire sa fiche et appeler, au clavier et
au lecteur d'écran seuls, sans dépendre de la carte.

*Constats du 29/12/2026.* Trouver, lire et appeler se fait au clavier (tests).
« Read this in English » perd le focus, reproduit (#606). Aucun vrai lecteur
d'écran n'a servi (#58). Personnage ajouté au plan v2 ; ses besoins sont ceux
de WCAG, pas ceux d'une personne rencontrée.

## Hugo — juge S19 *(proposé le 15/10, plan v2)*

À vélo, en sortie le week-end, décide en route.

**Critère.** Savoir si c'est ouvert maintenant et lancer l'itinéraire vers la
brasserie, sans que sa position parte ailleurs que dans l'application de
navigation qu'il choisit.

*Constats du 29/12/2026.* « Quand ? » se choisit sur la liste et sur la carte.
Pour quatre fiches, « Y aller » part sans la commune, reproduit (#603).
Personnage ajouté au plan v2, sans entretien.

## Emma — juge S48 à S50 *(proposée le 17/10, plan v4)*

Visiteuse étrangère, ne lit pas le français ; son téléphone est en anglais.
De passage à Lyon ou en Savoie pour quelques jours.

**Critère.** Trouver une brasserie où acheter ou boire près d'elle, et
comprendre ce qui est vérifié et ce qui ne l'est pas, sans lire le français
— les citations des sources mises à part, qui restent telles quelles.

*Constats du 29/12/2026.* L'application s'ouvre en français, « English » est
dans l'en-tête (S777). Les pages de brasserie ont une ligne en anglais
depuis S797 ; « Savoy » ne trouve pas la Savoie (#616). Les notes des fiches
restent en français (choix de Cédric, #326). Personnage ajouté au plan v4,
sans entretien ; ses besoins sont supposés, pas observés.

## Nadia — juge S701 *(proposée le 27/12, #383)*

Se déplace en fauteuil roulant manuel, vient le plus souvent accompagnée ;
appelle avant de faire la route quand elle a un doute.

**Critère.** Savoir avant de partir si elle peut entrer et aller aux
toilettes, d'où vient cette information et ce qu'elle vaut, sans que
l'application promette un accès que personne n'a vérifié.

*Constats du 29/12/2026.* 232 fiches disent l'entrée, d'après acceslibre, sans
jamais écrire « accessible ». Le recontrôle de la veille les relit
depuis S805 (#613) ; la page publique dit aussi quand rien n'est connu (S791). Personnage ajouté à la
demande de Cédric (04/12, « une persona mobilité réduite »), sans entretien ;
ses besoins sont supposés.

## Nora, 34 ans *(proposée le 29/12, S784)*

Arrive par un moteur de recherche ou un lien reçu, sur la page d'une brasserie
ou d'un département, sans avoir jamais ouvert l'application. Reprise de la
revue stratégique du 26/12 (`docs/REVUE-STRATEGIQUE-2026-12-26.md`).

**Critère.** En une minute, savoir où elle est arrivée, ce qu'on peut faire dans
ce lieu et ce qui n'est pas vérifié, puis passer à l'application au bon
endroit, sans rien installer.

*Constats du 29/12/2026.* La page d'une brasserie tait la confiance faible et
les horaires inconnus (#604). Un lien vers une fiche absente annonce « Fiche
ouverte », reproduit (#602). « Partager » envoie la page de la
brasserie, à son nom, depuis S796.

*Aucune persona ne jugeait les pages statiques ni un lien partagé.
Personnage ajouté à la demande de Cédric (29/12, « si il en manque complète
la liste »), sans entretien ; ses besoins sont supposés.*

## Solange, 71 ans *(proposée le 29/12, S784)*

Basse vision, sans lecteur d'écran. Texte agrandi à 200 % et contraste élevé
réglés dans son téléphone.

**Critère.** Lire la liste, une fiche et la carte avec le texte à 200 % et les
couleurs de son système, sans rien perdre, ni devoir distinguer deux choses
par leur seule couleur.

*Constats du 29/12/2026.* Liste, filtres et fiche tiennent à 200 % (tests).
La raison d'un « À confirmer » tient sur deux lignes depuis S798 ; un marqueur
sur une autoroute est sous 3:1, gardé par Cédric (30/12, #622).

*Inès juge le lecteur d'écran et le clavier ; personne ne jugeait l'écran
agrandi ni les couleurs forcées.
Personnage ajouté à la demande de Cédric (29/12, « si il en manque complète
la liste »), sans entretien ; ses besoins sont supposés.*

## Samir *(proposé le 29/12, S784)*

Prépare une sortie de plusieurs brasseries pour un groupe d'amis, dont une
personne qui ne boit pas.

**Critère.** Composer une tournée dont toutes les étapes accueillent au moment
choisi, l'envoyer au groupe, et savoir comment rentrer sans conduire après
avoir bu.

*Constats du 29/12/2026.* L'application dit les jours communs. Elle ne nomme
pas l'étape qui bloque (#611). La tournée s'envoie en texte, avec adresses et
liens, depuis S795.

*Léa jugeait la tournée pour la vie privée ; personne ne jugeait si elle
se tient.
Personnage ajouté à la demande de Cédric (29/12, « si il en manque complète
la liste »), sans entretien ; ses besoins sont supposés.*

## Odile *(proposée le 29/12, S784)*

Tient son carnet depuis des mois : favoris, visites, notes. Change de
téléphone.

**Critère.** Retrouver ses favoris, ses visites et ses notes après une mise à
jour, le renommage d'une brasserie ou un changement de téléphone, et choisir
où retourner, sans compte et sans perte silencieuse.

*Constats du 29/12/2026.* Le transfert vers un appareil neuf marche (tests).
Une seconde reprise réunit les notes et dit ce qui diffère (S790). Un renommage de fiche n'est pas suivi (#192).

*Bernard jugeait le carnet hors connexion ; personne ne jugeait sa durée.
Personnage ajouté à la demande de Cédric (29/12, « si il en manque complète
la liste »), sans entretien ; ses besoins sont supposés.*

---

## Trois angles de revue *(S288, 18/10 ; S784, 29/12)*

Ce ne sont pas des personnes qui utilisent l'application : ce sont trois
regards sur ce que le dépôt publie, à lancer en revue globale avec leurs
agents. `relecteur-de-workflows` et `contributrice-externe` sont repris
d'ÉtapeForge (`revue-personas.md`) ; `reutilisateur-des-donnees` juge les
données ouvertes (S408), que personne ne relisait.

### Le relecteur de workflows

Lit `.github/workflows/` en cherchant comment les détourner.

**Critère.** Aucun workflow ne donne plus de droits qu'il n'en faut ;
aucun texte venu d'une PR, d'une issue ou d'une branche (titre, corps, nom
de branche) n'est interpolé dans une commande `run:` ; aucun secret n'est
exposé à du code d'une PR extérieure (`pull_request_target`) ; les actions
tierces sont nommées et leur version fixée ; un workflow qui pousse un
commit ne peut le faire que là où il doit.

### La contributrice externe

Arrive par GitHub, sans connaître Cédric ni le projet.

**Critère.** Depuis le README seul : comprendre ce qu'est l'application,
cloner, installer, lancer la porte (lint, types, tests, build, e2e) et
voir qu'elle passe ; savoir quoi proposer et comment (une erreur de fiche,
une correction de code), et ce qui lui sera refusé (une ligne de `data/`
sans source, une requête qui emporte la position).

### Le réutilisateur des données

Télécharge les fichiers de la page « données ouvertes » pour les utiliser
ailleurs, sans connaître le dépôt.

**Critère.** Depuis la page des données ouvertes seule : télécharger, comprendre
chaque champ, sa source, sa date et ce qui n'est pas vérifié, connaître la
licence et ce qu'elle impose, et ne pas être surpris par un changement de
format.

*Constats du 29/12/2026.* Les trois fichiers se lisent, source et date
comprises. Le format a changé sans que la version bouge (#610).
