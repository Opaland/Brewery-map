# Décisions — ce qui était bloqué, et qui l'a tranché

Cédric, le 16/10 : « pour les issues bloquées, regarde si des personas ou
toi-même ne peut pas décider ». Ce qui suit est tranché ici, avec la persona
qui a pesé et la raison. Ce qui reste à Cédric y est dit, et pourquoi.

**La limite.** La règle du §0 de CLAUDE.md tient : aucune ligne de `data/`
ne change sans son accord écrit, ligne par ligne. Pour les lots de curation,
les personas **recommandent** une décision ligne par ligne. La phrase qui les
accepte reste à Cédric : `curation/RECOMMANDATIONS.md`.

## Tranché

| Issue | Sujet | Décision | Persona, raison |
|---|---|---|---|
| #35 | Brasserie fermée | **Un statut « fermée » s'ajoute au schéma**, facultatif, avec sa source et sa date. Une fiche fermée sort de la liste par défaut ; elle reste trouvable par son nom, marquée « Fermée selon … ». Le schéma change en S27 ; marquer une fiche fermée reste une ligne de `data/`, donc un lot. | Bernard (S17) : faire 30 km vers une porte close est le pire résultat. La retirer effacerait l'information « elle a fermé », que la veille doit pouvoir dire. |
| #36 | Changer la commune ou la position d'une fiche | **Par lot, comme tout champ**, avec la source de la nouvelle position : l'adresse lue sur le site de la brasserie, géocodée par la Base Adresse Nationale quand elle est joignable, sinon le point OSM de l'objet nommé. | Hugo : la position est ce qui l'amène à la porte. Aucune raison d'une procédure à part. |
| #37 | Un annuaire ou un office de tourisme comme source | **Office de tourisme et site institutionnel : oui**, avec la confiance « moyenne » au plus et la date de la page. **Annuaire commercial** (agrégateurs, pages jaunes) : **non**, il recopie sans dater. | Bernard veut un numéro à appeler ; Cédric veut une source qu'on peut citer. Un office date ses fiches (« mise à jour le 09/04/2024 », lu en S17), un annuaire non. |
| #39 | La confiance, dans la liste, et quoi en faire | **Sur la ligne d'une fiche de confiance faible** : « Vérifiez avant d'y aller ». **Dans la fiche** : la même phrase d'action avant la définition. Fait en S27. | Marie (revue UI/UX) : la définition seule ne dit pas quoi faire. La Scotch Whisky Association dit la même chose sur sa carte (veille concurrentielle). |
| #40 | Les 16 fiches sans aucune page à leur nom | **Elles restent « À confirmer »**, avec leur raison. La veille les reprend quand une page apparaît. Aucune n'est retirée : un retrait est une ligne de `data/`. | Cédric : « aucune donnée inventée » vaut aussi dans l'autre sens. Ne pas trouver une page ne prouve pas qu'elle n'existe pas. |
| #41 | « La carte ne suit pas » : suivre la position en continu ? | **Non, pas de suivi continu.** Le bouton « Autour de moi » relocalise à la demande, et la carte se recentre à chaque départ. | Hugo à vélo veut savoir où aller, pas une navigation : « Y aller » ouvre son appli de guidage. Un suivi continu viderait la batterie sur une sortie, pour rien de plus. Léa : rien n'est gardé de la position. |
| #59 | « Vérifié le … » à côté de chaque information | **Pas maintenant.** La fiche a déjà « Vérifiée le » pour la fiche entière. Une date par champ demande des données que le fichier n'a pas. | — |

## Reste à Cédric, et pourquoi

| Issue | Sujet | Pourquoi ce n'est pas tranché ici | Recommandation |
|---|---|---|---|
| #27 à #32 | Les lots de curation | Chaque ligne de `data/` demande son accord écrit (§0). | Voir `curation/RECOMMANDATIONS.md` : une phrase par lot suffit. |
| #33 | Armer la veille mensuelle | Un coût récurrent sur son compte, d'environ 130 à 150 k par mois (`docs/VEILLE.md`). | L'armer : la couche OSM de S25 rend la découverte de nouvelles brasseries plus utile chaque mois. Il suffit d'écrire « arme la veille ». |
| #34 | Licence de `data/breweries.json` | C'est son fichier : le droit de le licencier est le sien. | ODbL 1.0, comme la couche OSM qu'il côtoie : une seule règle pour qui réutilise les deux. |
| #38 | Un canal de signalement hors GitHub | Il faut une adresse de courriel à lui, qu'aucun agent ne peut inventer. | Une adresse dédiée (par exemple un alias), affichée à côté de « Signaler une erreur ». |

**Ce que coûte l'attente** (relecture S295, persona Cédric : ces trois
décisions sont ouvertes depuis le 16/10) :
- **#33, la veille** : sans elle, aucune brasserie nouvelle n'est
  découverte, et une fiche fermée n'est vue que par un signalement. Elle
  conditionne « compléter les fiches ».
- **#34, la licence** : sans licence, personne ne peut réutiliser
  `data/` légalement, et la page ne peut pas dire à quelles conditions.
- **#38, l'adresse** : sans elle, une brasserie sans compte GitHub ne peut
  pas corriger sa fiche (relecture S295, persona « une brasserie » :
  bloquant), ni en demander le retrait.

## Venues de la relecture d'ensemble (S295, 18/10)

Le détail et les preuves sont dans `docs/REVUE-ENSEMBLE.md`.

| Id | La question | Recommandation |
|---|---|---|
| CE2 | Qu'est-ce qu'une fiche « complète » ? `curation/A-CHERCHER.md` mesure sept champs : source, ce qu'on peut y faire, site, adresse vérifiée, téléphone, horaires, bières. Une brasserie sans accueil n'aura jamais d'horaires d'accueil. | Une fiche est complète quand chaque champ est renseigné et sourcé, ou marqué « sans objet » ou « cherché, introuvable » avec sa date. Le schéma devra apprendre ces deux états. |
| CE8 | Le périmètre : brasserie industrielle, chaîne de brasseries-restaurants, bar qui sert la bière d'un voisin ? | Garder ce qui brasse et vend sur place ; retirer le bar ; garder les chaînes, chaque restaurant étant un lieu de vente. |
| MA3 | Les « À confirmer » se mêlent aux fiches sûres. Faut-il les montrer après, ou une case pour les masquer ? | Une case « Masquer les à confirmer », décochée par défaut : rien n'est caché sans geste. |
| MA8 | « Fiches vérifiées » compte aussi les « À confirmer ». | « Fiches du fichier », ou « fiches lues par Cédric ». |
| BR3 | Les Roches Précieuses sont dites « radiées (probablement fermées) », sans statut « fermée ». | Un lot « fermées » : chaque ligne avec sa source (registre, site). |
| BR10 | Une brasserie peut-elle demander le retrait de sa fiche ? | Oui, par le canal de #38 ; le dire dans l'aide du signalement. |
| RF5, RF6, RF7, RF9 | La fiche face à la concurrence : « sur rendez-vous », une grille « sur place » (acheter, boire, visiter, manger, boutique), la période de validité des horaires, « où trouver ses bières ailleurs ». | Chacune ajoute un champ au schéma, sourcé comme les autres. Commencer par « sur rendez-vous » (18 notes le disent déjà). |
| KA4 | Une date et une source par bière (déjà demandé : règle S11). | La date de la page lue, comme pour le contact. |
| AR1 | La garde rejoue tous les accords depuis le 15/10 avec le schéma d'aujourd'hui. Un changement de schéma la casse. | Des « bases d'étape » : un accord de type « base », signé par vous, fixe un nouveau point de départ (story S296). |

## Règle de Cédric pour trancher les lots (18/10)

Cédric, le 18/10, en réponse aux questions du mode plan (« pose-moi les
questions, je suis perdu ») :

| Question | Sa réponse |
|---|---|
| Ce qui compte le plus maintenant | « Trancher les lots » |
| Comment décider | « Par règle générale » : il ne regarde que les cas douteux |
| La règle | « Site officiel + contrôlé » : accepter ce qui vient du site de la brasserie elle-même et que `controler` a relu sans écart (sites, téléphones fixes, horaires, bières, catégories) ; ce qui repose sur un office de tourisme, un annuaire ou une confiance « faible » lui est montré à part |
| Les nouvelles brasseries des lots départementaux | « Toutes, avec leur catégorie » : les « À confirmer » s'affichent avec leur raison |
| D'où viennent les positions des 166 fiches du 15/10 | « Générées par une IA » |
| Que montrer pour une fiche sans adresse vérifiée | « Centre de commune IGN » ; une adresse vérifiée place la fiche à l'adresse |
| Sa règle vaut-elle accord écrit pour `data/` | « Oui, avec liste en PR » : chaque PR qui touche `data/` liste toutes les lignes ajoutées ou modifiées ; il peut en refuser une après coup |
| Le rythme | « Bilan à chaque PR » : 5 lignes après chaque PR mergée |

**Ce que cela change au §0 de CLAUDE.md.** L'accord écrit ligne par ligne
peut être donné par cette règle. Chaque accord de `curation/accords/` qui
l'applique cite la règle dans sa `parole`, et la PR liste ses lignes. La
garde de `data/` (S230) reste inchangée : elle rejoue les accords, à
l'octet près. Ce qui n'entre pas dans la règle reste à Cédric, ligne par
ligne.

## Existence d'une brasserie : la méthode de Cédric (19/10)

Cédric, le 19/10, mot pour mot :

> « Il existe aujourd'hui un annuaire que tu dois rechercher sur Internet où
> tu as l'ensemble des brasseries artisanales en France. […] Dans l'ordre, tu
> cherches d'abord dans l'annuaire, ensuite, tu regardes dans Untapped,
> ensuite, tu regardes sur Google quand tu tapes l'adresse s'il est noté
> ouvert ou définitivement fermé. Ensuite, tu regardes s'il existe un site
> web. À partir du moment où il existe dans l'annuaire, tu le trouves dans
> Untapped, il est dans Google non fermé, et en plus, il y a un site web,
> même si le site web répond 503 ou autre chose, tu peux considérer que
> c'est bon. Si jamais il n'y a pas de site web, mais que les trois autres,
> Google, Untapped et l'annuaire, alors tu peux dire que c'est bon quand
> même. Et enfin, si jamais tu ne trouves que dans l'annuaire, mais rien
> dans Google, ni dans Untapped, alors tu peux dire que c'est pas bon.
> Untapped est quand même plutôt précis, donc c'est un peu une source de
> vérité comme l'annuaire initial. »

| Cas | Décision |
|---|---|
| Annuaire + Untappd + ouverte (Google) + site, même injoignable | existe |
| Annuaire + Untappd + ouverte (Google), sans site | existe |
| Annuaire seul, rien sur Google ni Untappd | n'existe pas |

**Ce que la méthode rencontre dans les faits (19/10).**

- **L'annuaire est trouvé** : Projet Amertume (Emmanuel Gillard),
  « Liste des brasseries françaises en activité ». Il compte 2 591
  brasseries au 27/08/2026 et tient aussi une liste des fermées.
  - Sa page de crédits interdit tout usage de ses données sans l'accord
    écrit et préalable de l'auteur : « Toute utilisation de tout ou partie
    des données provenant de ce site, par quelques procédés que ce soit,
    est strictement interdite sans l'accord exclusif écrit et préalable de
    l'auteur. »
  - Il n'est donc pas utilisé, et rien n'en est copié, tant que Cédric n'a
    pas cet accord.
- **Google (« ouvert » ou « définitivement fermé »)** ne se lit pas de
  façon fiable depuis la session. Le registre public des entreprises le
  remplace : l'API recherche-entreprises.api.gouv.fr, en données
  ouvertes, donne l'état « active » ou « cessée ».
- **Untappd** se lit page par page, comme source de vérité.

## Réponses de Cédric du 20/10

Ses mots, recopiés, à côté de chaque question posée le même jour.

| Question | Réponse | Ce qui en suit |
|---|---|---|
| « Les portables de Manev'Ale et de Chanaz : je les garde ? » | « oui » | Le portable de ces deux fiches est gardé **quand leur proposition sera acceptée** : les lots S314 et le reste de S309 et S311 attendent encore ses numéros. |
| « Les brasseries fermées d'après SIRENE : une simple note, ou le statut « fermée » ? » | « oui fermé » | Statut `fermee` (décision #35), source SIRENE. Seulement les cas nets : entreprise cessée, aucun établissement ouvert, même commune (S321). |
| « Les trois déménagements : La Gaudine vers Marlhes, les Croqueurs de Lune vers Serrières-en-Chautagne, Biercors vers Villard-de-Lans. » | « OK » | Commune, département, adresse et position changent par lot (S322, décision #36) ; le reste de leurs propositions attend ses numéros. |
| « Le libellé « Confiance faible / moyenne / élevée » : je le remplace par des phrases ? » | « oui » | La fiche dit la confiance en une phrase (S320). Son choix du 15/10 (« élevée ») et la demande du cahier des charges cèdent à cette réponse ; le champ `conf` du fichier ne change pas. |

## Règle de Cédric du 21/10 : créer et modifier sans demander

Ses mots, recopiés (trois messages du 21/10, pendant le tri de ce qui
l'attendait) : « pour les modifs ou création de fiche » ; « si tu trouve
les infos sur google par exemple ne me demande pas la persommission de la
fiche » ; « pour les bières l'info est sur untapp ».

| Ce qui entre dans la règle | Ce qui reste à Cédric |
|---|---|
| Créer une fiche, ou en modifier une, quand l'information est lue sur une source publique (site de la brasserie, Google, office de tourisme, registre des entreprises) et que `controler` la retrouve sur la page | Retirer une fiche (non demandé) |
| Les bières : lues sur Untappd | Une brasserie connue d'un annuaire seul : elle n'existe pas (méthode du 19/10) |

Depuis l'extension du même jour (ci-dessous), la règle couvre aussi le
déménagement d'une fiche dans une autre commune, le statut « fermée » et le
numéro de portable, lus sur une source publique. Jusque-là, ces trois cas
restaient à Cédric (18/10, 20/10).

**Comment elle s'applique.** Comme celle du 18/10 : chaque accord de
`curation/accords/` qui l'applique cite ces mots dans sa `parole` ; la PR
liste les lignes ajoutées ou modifiées ; Cédric peut en refuser une après
coup. La garde de `data/` (S230) rejoue les accords, à l'octet près. Une
PR de données se merge verte, sans attendre sa revue, puisqu'il ne veut
plus qu'on lui demande la permission pour une fiche.

**Première application (21/10)** : les 22 brasseries nouvelles des lots
`dep-45`, `dep-41`, `dep-18`, `dep-36`, `dep-28` et `s327-a-relancer`.

**Étendue le 21/10.** À six questions (Animus à Grigny-sur-Rhône, La
Valentinoise fermée, Paille à Lournand, Vellavia à Saint-Germain-Laprade,
le portable de Cluny, Plouc fermée), Cédric répond : « tout oui, et ta règle
couvre aussi ça ». Depuis, **la règle couvre aussi les déménagements, les
statuts « fermée » et les numéros de portable** lus sur une source
publique. Reste à lui : le **retrait** d'une fiche (non demandé), et une
brasserie connue d'un annuaire seul (elle n'existe pas, méthode du 19/10).

## Les points moins urgents, le 21/10

Cédric : « fait les points moins urgent ».

| Point | Ce qui est fait |
|---|---|
| #34, licence de `data/` | ODbL 1.0 (`data/LICENCE.md`), la recommandation écrite depuis le 16/10 ; README et pied de page (S339, PR #180). Il reste libre d'en changer. |
| #33, veille mensuelle | « oui pour la veille mensuelle » : armée (`docs/VEILLE.md`). |
| #38, adresse de signalement | « pour l'adresse je ne sais pas » : les signalements restent sur GitHub. Piste : une adresse Gmail dédiée, créée par lui ; #38 reste ouverte. |
| Dependabot | Les trois mises à jour d'actions mergées vertes (checkout v7, download-artifact v8, upload-pages-artifact v5). |


## Réponses de Cédric du 22/10

Quatre questions posées à la reprise du 22/10. Il a répondu en choisissant
une option ; son choix est recopié tel qu'il l'a coché.

| Question | Son choix | Ce qui en suit |
|---|---|---|
| A26 : le carnet n'a pas d'écran à lui, le seul accès est un filtre inverse. | « Case « Mon carnet » » | Une case dans les filtres ne garde que les brasseries visitées ou avec ma note (S350). |
| Dependabot pour les dépendances npm ? | « Mensuel, groupé, sans majeures » | `.github/dependabot.yml` : une PR par mois, mineures et correctifs groupés, majeures à la main (S351). Une version majeure n’est **jamais** proposée : il faut la chercher soi-même (`npm outdated`). Les alertes et les mises à jour de sécurité de Dependabot sont **désactivées** sur le dépôt (constaté le 22/10 : `automated-security-fixes` répond `enabled: false`) : la seule garde des failles reste `npm audit` (bloquant pour ce que la page embarque, sans bloquer pour l’arbre entier dans la porte et dans la sonde lancée à la main, S283 ; sa planification de nuit est retirée depuis le 25/10 ; l'audit repart chaque semaine depuis le 31/10, voir plus bas). Les activer est un réglage du dépôt, à Cédric. |
| #38, un canal hors GitHub pour signaler une erreur ? | « Toujours indécis » | L'issue reste ouverte. Elle n'est plus rappelée à chaque reprise. |
| Projet Amertume : écrire à son auteur ? | « Je préparerai un brouillon » | Brouillon Gmail du 22/10, adressé à projet.amertume@free.fr (l'adresse publiée sur la page d'accueil du site), **non envoyé** : Cédric le relit et l'envoie. Rien de ses données n'est utilisé avant une réponse écrite. |

Vérifié le même jour : la PR #159, les lots S314, S323, S326, S327 et S328,
et la licence (#34) étaient déjà réglés le 20 et le 21/10. Les propositions
s311 n° 5, 6, 7, 9, 10 et s314 n° 4, 6, 7, 9, 11 restent non appliquées
exprès : ce sont des notes devenues périmées, sur des fiches déjà marquées
fermées ou déménagées.

## Demande de Cédric du 28/10 : consommer sur place seulement

> « Ajouter également la consommation sur place »
>
> « Et uniquement la consommation sur place. C'est à dire que tu peux
> consommer les bières de la brasserie mais pas en acheter pour emporter »

Une cinquième catégorie, code 4 : « Consommer sur place seulement »
(S368). Elle se donne quand une source dit qu'on boit sur place **et**
qu'on ne vend pas à emporter ; sans ce second point, la fiche reste en 1
ou passe en confiance faible. Les fiches existantes ne changent que par
une nouvelle lecture de leur source.

Réponse de Cédric du 29/10, aux deux questions de la PR #243 : « Oui c'est
bon enchaîne ». Le libellé « Consommer sur place seulement » est gardé. Un
bar de brasserie dont la source dit qu'on y boit, sans parler de vente à
emporter, se classe en 1 avec une confiance faible (la première option
proposée) ; le 4 reste réservé à une source qui dit qu'on ne vend pas à
emporter. (Remplacé le 26/12 pour les « À confirmer » : catégorie 4 par règle,
voir « les choix restants ».)

## Réponses de Cédric du 31/10

Neuf questions posées à la reprise du 31/10. Il a répondu en choisissant une
option ; son choix est recopié tel qu'il l'a coché.

| Question | Son choix | Ce qui en suit |
|---|---|---|
| #247 : un point OpenStreetMap porte le nom d'une personne | « Écarter et chercher » | Le point est écarté de la couche, et les autres cas sont cherchés (S372) |
| #209 : protéger `main` | « Checks obligatoires » | `porte` et `visuel` requis, sans revue obligatoire : son autonomie du 15/10 reste (S371) |
| #214 : sept fiches « solide » sur un office de tourisme | « Redescendre à moyenne » | Un lot (S373) |
| #216 : première campagne d'essais des agents | « Oui, lancer » | Après le contrôle de `git status` (S375) ; son verdict du 30/12 : validés, celui de Marie avec une réserve |
| #226 : l'audit de l'arbre npm entier | « Hebdomadaire » | Le job `audit` seul, le lundi (S371) |
| S364 : le signalement privé des failles | « Ouvrir » | Ouvert, `SECURITY.md` corrigé (S371) |
| S343 : un téléphone publié seulement par un office de tourisme | « Fixes seulement » | Un fixe lu et daté sur l'office est repris ; un portable doit venir de la brasserie (S374) |
| Popihn (Vaumort, 89) : Untappd et registre, sans site | « Garder » | Elle reste en « À confirmer », `data/` ne change pas |
| Lavigney (70) : une enseigne qui est le nom de famille d'un entrepreneur individuel | « Laisser dehors » | Pas de fiche ; la règle tient sans exception |

## Demande de Cédric du 06/11 : une routine quotidienne

Mot pour mot : « J'aurais bien aujourd'hui que tu te fasses une routine sans moi qui fait que chaque jour tu fais une nouvelle région par toi-même et que une fois que tu as fait région bah tu utilises des personnes à pour vérifier que mission est bien faite? C'est pas fait. Tu le mets dans la backlog et le lendemain. Avant de commencer ma vision. Tu corriges avant l'édition et tu te mets comme ça un crayon qui tourne tous les matins à 8h ».

| Ce qu'il demande | Ce qui en suit |
|---|---|
| Une région par jour, sans lui | Tâche planifiée « Région du jour », chaque matin à 7 h 47 (heure de Paris) : la région suivante d'E36, par la règle du 21/10, en une PR |
| Vérifier avec les personas | L'agent `cedric` sur chaque lot avant l'application, puis une autre persona sur la carte |
| Ce qui n'est pas fait va au BACKLOG | Section « Routine quotidienne — restes » de `BACKLOG.md`, datée |
| Le lendemain, corriger avant de commencer | La routine traite d'abord cette section, puis la région |

## Demande de Cédric du 09/11 : un département par jour, et un fichier d'apprentissage

Mot pour mot : « Il faudrait faire une routine chaque jour : tu indexes un nouveau département ; tu vérifies ensuite via des personas que tout est bien implémenté ; tu crées des issues en fonction, que tu corriges, et tu lances le CI ; si tout est vert, le lendemain tu passes au département suivant, sinon tu reboucles ; tu ne passes jamais au département suivant sauf si tu as 10 échecs, mais là tu crées une issue ; pense à faire un fichier learning pour apprendre de tes erreurs, que tu liras en premier pour éviter de faire les erreurs. Améliore ce prompt avant de le lancer et sois autonome. » Le même jour : « tâche à créer : diffuser APK sur les stores (à faire que lorsque tout le projet sera terminé) ».

| Ce qu'il demande | Ce qui en suit |
|---|---|
| Un département par jour | La routine du 06/11 (une région) devient « Département du jour », 7 h 47 ; son déroulé et son état sont dans `docs/ROUTINE.md` |
| Vérifier avec les personas, une issue par défaut, corriger, CI | Chaque défaut est une case de l'issue du département, ou une issue à lui ; corrigé le jour même |
| Vert : le suivant ; sinon on reboucle | Le département reste en cours tant que la CI n'est pas verte et qu'une case reste ouverte |
| Dix échecs : une issue, puis le suivant | Au dixième essai raté, une issue « Département bloqué », et la file avance |
| Un fichier d'apprentissage lu en premier | `docs/APPRENTISSAGES.md`, complété chaque jour |
| Les stores | Issue #273, à ne commencer qu'au go de Cédric, une fois le projet terminé |


## Demandes de Cédric du 10/11 et du 11/11 : s'inspirer de Netatmo, et Claude dans le logiciel

Le 10/11, mot pour mot : « Pour demain, lis le projet que je te transmets. Lis bien le mode de fonctionnement, la façon dont il travaille, la gestion de sa CI, la gestion de ses data, etc. Vois s'il y a des choses dont tu pourrais t'inspirer pour améliorer le sujet, et faire en fait un super site qui va parler des brasseries. Regarde si on ne peut pas mettre du Claude dedans, ou des applis, ou ce que tu veux. S'il y a peut-être des variables d'environnement à installer, j'en sais rien. Je te laisse en autonomie sur le sujet, et me dire si c'est des choses qu'il faut renseigner ou pas. » Le 11/11 : « à faire en parallèle de la routine : regarde pour implémenter Claude API dans le logiciel ».

| Ce qu'il demande | Ce qui en suit |
|---|---|
| Lire Netatmo et dire ce qui servirait | `docs/ETUDE-NETATMO.md` (PR #280) : idées classées, une seule chose à renseigner (la clé), trois questions |
| Claude dans le logiciel | E38 (`docs/EPICS.md`), S380 : le mot du mois rédigé par Claude dans un workflow à la main, chaque nombre et chaque nom vérifiés, proposé en PR ; jamais d'appel depuis la page |
| Ce qu'il faut renseigner | Le secret `ANTHROPIC_API_KEY` (et un plafond de dépense), et l'autorisation pour GitHub Actions d'ouvrir des PR ; sans eux, rien ne casse |

## Demande de Cédric du 23/11 : un backlog autonome, un jour sur deux

Mot pour mot : « met en place un backlog autonome complete tout les 2 jours (comme Sentier) ». Le même jour : « Reprends les routines ».

| Ce qu'il demande | Ce qui en suit |
|---|---|
| Un backlog autonome, comme Sentiers | Tâche planifiée « Backlog autonome (1 jour sur 2) », à 13 h 23 (heure de Paris), dans la même session que la routine du matin ; son déroulé et son état sont dans `docs/BACKLOG-AUTONOME.md` |
| Un item à la fois | Un seul item strictement codable par déclenchement (ni décision de Cédric, ni séance humaine), story d'abord, revue adverse et persona, PR mergée verte, déploiement vérifié |
| Rien à faire | Le dire en une phrase, sans committer ; pas d'audit ni de veille relancés de soi-même |

## Réponse de Cédric du 02/12 : passer la vérification de l'âge

Mot pour mot : « oui, apprends-lui à passer la vérification de l'âge ». La question venait du bilan de la routine du 02/12 : le site de la Brasserie du Léman montrait à `controler` une page « ES-TU MAJEUR•E ? » au lieu de ses horaires.

| Ce qu'il décide | Ce qui en suit |
|---|---|
| `controler` répond « +18 » à une vérification de l'âge | S386 : quand une page est un formulaire de vérification de l'âge, `controler` le soumet comme le ferait une personne majeure (bouton « +18 »), garde le cookie rendu, puis relit la page. L'en-tête de navigateur ne change pas. |
| Ce qui n'en suit pas | Rien d'autre ne se contourne : un 403, un 429, une connexion exigée, un captcha restent « à relancer » (règle « un site qui refuse la lecture n'est pas contourné ») |

## Demande de Cédric du 02/12 : vérifier l'usage de la clé Anthropic

Mot pour mot : « Maintenant qu'on a une clé entropique, est-ce que tu peux bien vérifier qu'elle est implémentée au bon endroit et qu'elle est utilisée là où il faut ? Est-ce qu'aujourd'hui ? On a des trous qui manquent ? Si oui, alors crée les issues et lance dans la routine de demain le développement de ces issues ». Le même jour, la clé était en place : premier mot du mois rédigé (PR #320).

| Ce qu'il demande | Ce qui en suit |
|---|---|
| Vérifier où la clé est utilisée | Audit du 02/12 : une seule étape du workflow la reçoit ; le SDK est en `devDependencies` ; `dist/` ne contient ni la clé, ni le SDK, ni `api.anthropic.com` |
| Une issue par trou | #321 (garde de la page), #322 (PR refusée), #323 (lien de la clé), #324 (S381), #325 (fédération d'identité, à lui) |
| Les développer dès demain | Le backlog autonome du 03/12 traite #321, #322 et #323 en premier, ensemble (`docs/BACKLOG-AUTONOME.md`, « Priorité demandée par Cédric le 02/12 ») |

Suite le même jour, mot pour mot : « Ma question était beaucoup plus large que ça. […] est-ce qu'il y a des endroits dans l'application, d'un point de vue utilisateur final, est-ce qu'il peut faire des appels à Claude […] Regarde sur le web aussi […] Les trous que l'on peut compléter et là où ça de la valeur ». Réponse : `docs/ETUDE-IA.md`, avec quatre questions à Cédric (#326 à #329).


## Demande de Cédric du 02/12 : la refonte graphique et l'audit UX

Mot pour mot : « il faudra également que tu mettes en place une refonte complète et graphique de l'application. L'objectif étant aujourd'hui que tu fasses passer un lead designer et également un UX entier sur l'application, que tu regardes également le design système utilisé, l'accessibilité des choses, la faisabilité, est-ce qu'aujourd'hui les informations se situent au bon endroit, les pages help au bon endroit, est-ce qu'aujourd'hui le workflow de travail il est facile à faire, et en fonction de ton audit tu crées les différents issues pour la routine. »

| Ce qui est demandé | Ce qui est fait |
|---|---|
| Un lead designer et un UX sur l'application | Deux relectures de l'application réelle, le 02/12 : `docs/AUDIT-DESIGN-UX-2026-12-02.md`, captures dans `docs/captures/audit-2026-12/` |
| Les issues pour la routine | #333 à #348, étiquette `refonte` : sept défauts réparables (R1 à R7), neuf chantiers de refonte (D1 à D9) |
| Les développer dans la routine | `docs/BACKLOG-AUTONOME.md`, « Refonte du 02/12 », après #322 |

Le choix du logo (#340) lui restait : tranché le 29/12, « A, la chope ».

## Demande de Cédric du 03/12 : enchaîner les issues aujourd'hui

Mot pour mot : « continue d'etre autonome » ; « et de lancer la routine » ; puis : « Aujourd'hui je voudrai que tu enchaines les issues sans t'arreter en autnomie […] DEMAIN tu reprends le foncitonnelement normal du projet ».

Le 03/12 seulement, le backlog autonome prend les items l'un après l'autre, dans l'ordre de `docs/BACKLOG-AUTONOME.md`, chacun avec sa story, ses tests vus rouges, sa revue, sa PR mergée verte et sa sonde. Dès le 04/12, retour au rythme normal : un département le matin, un item un jour sur deux.

## Demande de Cédric du 03/12 : une code review à la fin de chaque routine

Mot pour mot : « dans la routine il faut ajouter une étape de code review corrction de tout les retours high et medium création d'une issue avec le RAF et les low la CR se déclenche à la fin de chaque routine ».

| Ce qui est demandé | Où c'est écrit |
|---|---|
| Une code review à la fin de chaque routine | `docs/ROUTINE.md` (étape 9) et `docs/BACKLOG-AUTONOME.md` (étape 7), et les prompts des deux tâches planifiées |
| Corriger tous les retours high et medium | Le jour même, dans une PR à part |
| Une issue avec le reste à faire et les low | « Code review du <date> : reste à faire », étiquette `code-review` |

## Réponses de Cédric du 04/12 : ce que Claude fait dans le projet

Mot pour mot : « Alors vas-y, on va démarrer. Passe en mode plan pour les questions 326 à 329. Et aujourd'hui, propose-moi la PR à relire. » Puis ses choix, dans le questionnaire du plan :

| Question (`docs/ETUDE-IA.md` §6) | Son choix | Suite |
|---|---|---|
| #326 (A1) : traduire les notes en anglais | « Non, garder le français » | #326 fermée ; les notes restent en français avec « (in French) » |
| #327 (A2) : grilles d'horaires tirées des notes | « Par ta règle du 21/10 » | S402 : workflow à la main, chaque heure relue par `controler`, persona Hugo, PR listant chaque fiche |
| #328 (B1) : « À confirmer » et bières dans Actions | « Oui, à la main, chaque mois » | S403 : workflow à la main, plafond par lancement et par mois, lots de propositions |
| #329 (C) : un serveur pour appeler Claude depuis la page | « Non pour l'instant » | #329 fermée ; aucun serveur, la page ne parle jamais à Claude |

« La PR à relire » : le mot du mois de décembre, relancé le 04/12 pour que ses chiffres soient ceux du jour ; c'est Cédric qui le merge ou non.

## Demande de Cédric du 04/12 : ce qui manque au-delà du besoin initial

Mot pour mot : « Si aujourd'hui tu regardes ce que font nos principaux concurrents, alors c'est une application open source, donc c'est pas vraiment des concurrents, hein. Par rapport à la direction prise par l'application, par rapport à là où on veut aller, etc., qui va au-delà du besoin initial, qui je pense aujourd'hui est complètement résolu. Qu'est-ce qu'aujourd'hui il manquerait? Est-ce que tu peux faire une recherche sur le web et créer l'ensemble des issues manquantes et les planifier dans des sprints futurs dans les routines? »

| Ce qui est demandé | Ce qui est fait |
|---|---|
| Une recherche sur le web | `docs/VEILLE-CONCURRENCE.md`, « Veille du 04/12 » |
| Les issues manquantes | #373 à #391, étiquette `veille` ; un commentaire sur #61 |
| Les planifier dans les routines | epic E39 (S404 à S421) dans `docs/EPICS.md` ; ordre du backlog autonome dans `docs/BACKLOG-AUTONOME.md`, « Veille du 04/12 » |

Ce qui reste à lui : ses décisions sont venues le même jour (section suivante) ; l'avis d'un juriste sur la Loi Évin (#391) est remis à plus tard.

## Réponses de Cédric du 04/12 : la veille

Ses mots : « ok pour la 372 et on passe ne mode plan pour la 377 à 391 ». Les questions lui ont été posées en mode plan, une par issue ; ses choix :

| Issue | Sprint | Sa décision |
|---|---|---|
| #377 (V5) données ouvertes | S408 | ODbL partout : l'export (JSON, CSV, GeoJSON) est publié sous ODbL, avec l'attribution OpenStreetMap |
| #378 (V6) tournures refusées dans les textes de l'IA | S409 | la liste large |
| #379 (V7) prévention | S410 | une phrase seule, près de « Y aller » et de la tournée (lue comme : sans lien) |
| #380 (V8) pages statiques et JSON-LD | S411 | oui, après #192 |
| #381 (V9) identifiants `osm` et `wikidata` | S412 | oui, par sa règle du 21/10, quand le rapprochement est sûr |
| #382 (V10) note OpenStreetMap | S413 | sur les points de la couche OSM seulement ; la note à la position du point, jamais à celle de la personne |
| #383 (V11) accès en fauteuil | S414 | oui, par sa règle du 21/10 (site officiel ou acceslibre), et une persona « mobilité réduite » |
| #384 (V12) visites | S415 | oui, par sa règle du 21/10 |
| #385 (V13) DATAtourisme | S416 | vaut un office de tourisme : mêmes règles que les offices, y compris ce qui reste ouvert pour leurs numéros (#257) |
| #386 (V14) événements | S417 | oui, par sa règle du 21/10 ; un événement passé n'est plus affiché |
| #387 (V15) Agence Bio | S418 | oui, ses conditions d'utilisation lues d'abord ; le SIRET d'une société seulement, jamais celui d'un entrepreneur individuel ; après #192 |
| #388 (V16) arrêts de transport | S419 | oui, jusqu'à 500 m à vol d'oiseau ; licence et fraîcheur de la source vérifiées d'abord |
| #389 (V17) circuits | S420 | oui, après l'export GPX (S407) ; réglé le 30/12 par la note de deux fiches |
| #390 (V18) périmètre | S421 | la bière seulement : écartée, issue fermée |
| #391 (V19) Loi Évin, avis d'un juriste | — | plus tard |

Deux lectures restent à confirmer par lui : « phrase seule » (#379) comprise comme une phrase sans lien ; « points OSM seulement » (#382) comprise comme le bouton sur les points de la couche OSM, pas sur les fiches. L'ordre qui en découle : `docs/BACKLOG-AUTONOME.md`, « Veille du 04/12 ».

## Réponse de Cédric du 12/12 : la revue globale

Ses mots, en réponse aux questions de la revue globale du 12/12 (`docs/REVUE-GLOBALE-2026-12-12.md`) : « Coirgge iui », lu comme « Corrige, oui ».

| Point | Sa décision, telle que lue | Sprint |
|---|---|---|
| #413, fiche fermée | une fiche fermée n'affiche plus son état d'ouverture, ni « Appeler », ni le tableau des horaires (« Y aller » reste : la question ne le nommait pas) | S424 |
| #414, mot du mois | les fiches fermées ne comptent plus dans les faits du mois | S424 |
| #415, restes | les défauts latents du code et des jumeaux sont corrigés ; une relance partielle d'un workflow de l'IA est bloquée | S425 |

Deux points ne se décident pas par ce « oui » :
- la clé `ANTHROPIC_API_KEY` dans un environnement GitHub limité à `main` est un réglage du dépôt, que lui seul peut faire ;
- imposer la règle « accueil pour les catégories 1 et 4, vente pour 1 et 2 » à toutes les fiches ferait refuser 19 fiches de `data/` : la question lui est reposée, avec la liste.

## Demande de Cédric du 26/12 : le changelog

Mot pour mot : « Pour le changelog , on va avoir une partie nouveauté feature, nouveauté enabler nouveau bug nouveauté technical enabler et séparer la partie moteur et la partie applicative ».

Appliqué par S450 : `CHANGELOG.md`, tenu à jour à chaque sprint et à chaque routine (`tests/unit/changelog.test.ts`).

## Choix de Cédric du 26/12 : la direction artistique

Deux voies lui étaient proposées (`docs/DA-V3-PROPOSITION.md`) : A, « L'étiquette » (#475, faire évoluer « cuivre et houblon »), et B, « la borne et la bouteille » (une rupture). Une maquette avant/après de la voie A lui a été montrée, avec la question : « Je lance la refonte du premier écran selon la maquette "L'étiquette" ? ». Sa réponse, mot pour mot : « Enchaîne ».

Lu comme le choix de la voie A. Ce que la maquette montrait et qui n'est pas encore fait reste à livrer par stories : le sélecteur de moment (#468), la barre du bas (#342), les lignes compactes (#472).

| Appliqué | Par |
|---|---|
| la palette, les filets, la sélection à l'encre, l'en-tête uni, l'anneau « À confirmer » | S454 |

**La puce de filtre cochée.** La planche avant/après lui montrait deux variantes : A, fond plein à l'encre ; B, fond clair et bord à l'encre. Sa réponse du 26/12, mot pour mot : « Variante B bord encre ». C'est ce que S454 avait livré (le fond plein faisait tomber les pastilles de catégorie sous 3:1) : rien à changer. La planche montrait aussi la case décochée en tireté ; S454 ne l'a pas repris, et sa réponse ne le demande pas.

Un point n'est pas tranché par ce « Enchaîne » et lui est reposé : dans la liste, la raison d'un « À confirmer » reste-t-elle sur la ligne (§0 : « avec sa raison ») ou seulement dans la fiche ?

## Réponses de Cédric du 26/12 : les choix restants

Posées en mode plan le 26/12, chacune avec ses options ; sa réponse est le libellé qu'il a choisi, mot pour mot.

| Sujet | Question | Sa réponse | Suite |
|---|---|---|---|
| #467 | Avec « Boire sur place », juger le week-end et « maintenant » sur l'accueil seul ? | « Accueil seul » | une story ; revient sur S70 |
| #472 | Que montre une ligne de la liste, à la place de la citation entière ? | « Raison courte seule » : la citation dans la fiche, la raison d'un « À confirmer » sur la ligne, en une ligne ; la liste remonte à l'écran après un filtre | une story |
| #418 | Fiche fermée : l'aperçu de la carte et « Y aller » ? | « « Fermée » + bouton secondaire » | une story |
| #468 | Un sélecteur de moment à la place de la case week-end ? | « Oui, « ce soir » dès 18 h » : Maintenant · Ce soir · Samedi · Dimanche ; liste groupée (ouvertes à ce moment, horaires inconnus, à confirmer), la distance dans chaque groupe | une story |
| #192 | Un `id` figé dans chaque fiche de `data/` ? | « Oui, `id` figé » (département-commune-nom, jamais recalculé) | une story ; PR listant les lignes |
| Catégorie 4 | Un « À confirmer » dont la source déjà notée établit qu'on y boit sur place passe-t-il en « Consommer sur place seulement » ? | « Oui, par règle » : relu un par un, listé ligne par ligne dans la PR, appliqué sans attendre sa relecture | un lot |
| Départ par défaut | Que voit-on sans départ choisi ? | « « Par où commencer ? » seul » : aucune liste tant qu'un départ n'est pas choisi | une story |
| Méthode | Alléger l'état de reprise et la règle des stories ? | « Les deux » : l'état de reprise de `CLAUDE.md` réduit à l'état courant ; pas de story pour une relance de département qui ne livre que des données | une PR |

La question laissée ouverte par son « Enchaîne » (la raison d'un « À confirmer » sur la ligne) est tranchée par sa réponse à #472 : elle y reste.

Lui restent, de la revue stratégique : lancer `grilles-horaires.yml`, déclarer le plan du site dans Search Console, choisir une adresse de contact (#38).

## Délégation du 26/12 au soir : décider sans demander, jusqu'au 27/12 à 18 h

Message de Cédric du 26/12 au soir, mot pour mot : « enchaine sans t'arreter jusqu'à demain (27/12) à 18h si tu as besoin de faire des audits refacto ajouter des tests en enlever des tests merger des PRs changer le design lancer des audits si tu as des décisons à prendre alors fait le sans me demnader ».

Lu ainsi : jusqu'au 27/12 à 18 h, les décisions de produit, de texte et de design qui lui étaient posées se prennent sans l'attendre, chacune écrite ici avec ce qui a été écarté, pour qu'il puisse la défaire. Ce que ce message ne change pas : aucune ligne de `data/` hors de ses règles du 18/10 et du 21/10, le retrait d'une fiche, rien d'inventé, la position qui ne quitte pas le navigateur (`AGENTS.md` §0), ni ce qui demande son compte ou son argent (Search Console, adresse de contact, lancement d'un workflow qui appelle Claude).

| Sujet | Décision prise | Écarté | Par |
|---|---|---|---|
| #511 | « Pas de vente » et confiance « moyenne » : « La source n'indique pas de vente sur place, avec des réserves ou des manques. » | changer la phrase des autres catégories ; taire la phrase | S490 |
| S488 | sans départ choisi : le pied de page et un repli « Mon carnet, une sauvegarde » restent sous « Par où commencer ? » ; sans départ, une recherche se range par nom ; « Effacer ce départ » | l'écran nu, où un carnet gardé paraissait perdu ; un tri par département | S488 |
| #379 | le texte : « Pensez au retour : prévoyez qui conduit, ou prenez les transports. » ; pas sur une fiche fermée | un lien vers Alcool Info Service ; une version qui cite le vélo | S410 |
| #377 | l'export ne porte aucun téléphone (un numéro cité dans une note y devient « [numéro : voir la fiche] ») ; pas d'identifiant promis stable avant #192 (publié depuis S492, `id`) ; la couche OSM n'y est pas ; date = lecture la plus récente | tout exporter, portables compris ; dater du build | S408 |
| #274 | 90 fiches sans adresse trouvée prennent leur point OpenStreetMap (décision #36) ; « Y aller » mène à ce point, même si une adresse est écrite, puisque l'IGN ne l'a pas trouvée | garder le centre de la commune ; prendre aussi les points d'une autre commune ; envoyer l'adresse écrite au service de guidage | S557 |
| #342 | Sur téléphone, trois écrans par une barre du bas (Liste · Carte · Mon carnet) ; les trois cases qui filtrent sur les favoris et le carnet restent dans « Plus de filtres » ; « Voir la fiche » depuis le carnet montre cette fiche seule, sans toucher aux filtres | des onglets ARIA ; les cases dans le carnet ; garder l'écran d'une visite à l'autre ; mettre le nom dans la recherche et lever les filtres, puis les rendre | S495 |
| #524 | « carnet » nomme l'écran (favoris, visites, notes) ; la case dit « Seulement les brasseries visitées ou avec ma note » | réserver « carnet » aux visites et renommer l'écran ; ne changer que la case | S561 |
| #523 | le carnet range par distance au départ choisi, par nom sans départ ; aucun réglage d'ordre | un choix d'ordre (visite récente, nom, distance) | S562 |
| #364, #471 | un pictogramme blanc dans chaque marqueur ; un groupe en carré arrondi | l'anneau creux pour « À confirmer » (lu comme le point de départ) ; une lettre par catégorie | S564 |
| #346 | sur ordinateur, trois zones dès 60 em (54 em depuis S741) ; la liste défile avec la page, filtres et carte restent collés | trois boîtes défilant chacune (retour arrière, impression et ancres cassés) ; une seconde requête d'écran | S565 |
| #345 | l'aide s'ouvre par un bouton « Aide » de l'en-tête, dans un panneau ; la phrase sur la position reste avant « Autour de moi », le détail n'est écrit que dans l'aide | la garder en pied de page ; une page à part, à charger hors ligne | S640 |
| #341 | un départ choisi tient sur une ligne, « Changer » déplie le reste : « Autour de moi » demande alors deux touchers | garder « Autour de moi » seul sur la ligne (deux boutons ne tiennent pas à côté d'un nom de commune à 360 px) | S642 |
| #375 | la couverture compte les brasseries en activité ; des nombres, pas de pourcentages par département ; les fiches datées et la dernière lecture | une « date moyenne de vérification » ; la lecture la plus ancienne (74 fiches sans date) | S406 |
| #376 | le GPX porte les étapes affichées (quatre au plus) ; les jours regardés : les sept à venir ; « ouverte » = accueil ou vente, à un moment de la journée | tous les favoris dans le fichier ; trente jours ; ne garder que les jours où les créneaux s'enchaînent | S407 |
| #412, #439 | l'invitation à la brasserie sur toute fiche en activité « À confirmer », hors du repli ; l'issue recopie les bières et **pas le téléphone** (elle dit seulement si la fiche en affiche un) | recopier le numéro dans une issue publique ; sortir « Signaler une erreur » du repli pour toutes les fiches (laissé à #343) | S500 |
| #298 (1), #450 (2) | « fermé les jours fériés », dans la remarque d'une grille, ferme vraiment ces jours-là ; seules des formes écrites d'avance sont lues | un champ `ferieFerme` dans le schéma ; lire la note | S501 |
| #292, #257 | « À confirmer » dit « Ce qu'on peut y faire reste à confirmer : la source ne suffit pas à l'établir » ; un numéro lu ailleurs que sur le site de la brasserie dit où ; « Signaler une erreur » invite à corriger aussi la page lue | nier toute preuve alors que la note en cite une ; une liste d'offices de tourisme, toujours incomplète | S560 |
| #483 | le fichier des communes reste lu quand la liste est vide, filtres compris ; la phrase est corrigée | ne plus le lire quand un filtre vide la liste : une ville au nom porté par une brasserie n'aurait plus de proposition, pour un fichier que le service worker garde déjà | S502 |
| Horaires | une brasserie où l'on ne fait qu'acheter : ses « horaires d'ouverture » valent pour la vente, avec une remarque quand la page ne le dit pas | ne pas poser de grille, comme pour un lieu qui fait bar et boutique : « Quand ? » resterait muet sur elle | S571 |
| CI | `ci.yml` ne lance plus qu'un run par PR (`push` sur `main` seulement) ; l'exigence avant merge ne change pas | garder deux runs identiques ; retirer WebKit et Firefox des PR | S555 |
| #276 | « plus de contraste » : l'en-tête, le cuivre et les filets s'assombrissent dans ce mode seulement ; en couleurs forcées, pastilles et marqueurs gardent leur couleur | laisser le système tout repeindre : la catégorie se perdait sur la carte | S505 |
| #374 | « Trajet » : un menu, aucun choix par défaut, non gardé d'une fiche à l'autre ; Waze seulement en voiture | quatre boutons ; retenir le dernier choix | S405 |
| #501 (2, 3) | choisir un départ (commune, « Autour de moi ») lève le département ; le bouton dit « Quitter le département … » ; dans un département, une phrase remplace la réglette de distance | garder le département (S27), avec une phrase de plus ; un second bouton | S507 |
| #298 (2) | une adresse écrite dont le point n'est pas à l'adresse : la fiche prévient que l'itinéraire part vers un lieu non placé sur la carte ; la tournée nomme ces étapes avant son lien ; les liens ne changent pas | envoyer au centre de la commune ; vérifier chaque lieu-dit | S508 |
| #491 | la couleur du thème du navigateur prend celle de l'en-tête | garder la marche de couleur ; attendre un vrai téléphone | S508 |
| #292, #288 (1), S467 | une fiche fermée dit « Fermée » à la place de la catégorie, sans la raison de l'« À confirmer » ; « Acheter seulement » garde son nom, avec une phrase sur la fiche | renommer la catégorie 2 ; garder « À confirmer » sur une fiche fermée | S600 |
| #286 | un jour que la source ne cite pas reste « non précisé », jamais « fermé » ; la prochaine ouverture connue se dit quand même | lire « du jeudi au dimanche » comme « fermé les autres jours » ; un mot « sur demande » par jour | S601 |
| Une faute de frappe (S605, #465) | Le nom le plus proche se propose, il ne s'applique pas | Une recherche tolérante partout (« ours » trouverait « tours ») | S605 |
| La police des pages publiques (S607, #470) | Fraunces pour les titres seulement (37 ko, déjà ceux de l'application) | Inter aussi (48 ko de plus) | S607 |
| Chercher une ville (S608, #294) | Dans la commune, le texte commence un mot ; dans un nom, un morceau suffit | Un seuil de lettres, un tri par pertinence | S608 |
| Les styles de bière (S609, #50) | Triple, Pale ale et Saison dans le filtre, lus dans le libellé de la source ; porter avec les brunes, rousse avec les ambrées | Un lot de cent bières à requalifier ; un type par style rare | S609 |
| #494 | l'image de partage montre la carte et ses pictogrammes, en aplat | la liste ; garder le dégradé | S611 |
| Placer une fiche à son adresse | l'IGN doit rendre le même numéro, la même voie et le même code postal, et l'adresse se relire sur une page publique | un seuil sur le score du géocodeur ; accepter la rue sans le numéro | S509 |
| Fermetures | une grille datée (`periode` et `jusquau`) passe devant la grille ordinaire ; une annonce sans année est prise pour cet hiver quand ses jours de semaine ou sa date de mise en ligne le confirment, ou à défaut quand rien ne la contredit | découper les heures ordinaires autour des fêtes (elles manqueraient l'hiver suivant) ; un champ « exceptions » de plus dans le schéma | S578 |
| Liens OSM | treize sites repris par des casinos ou des boutiques sont retirés de la couche OSM, les points restent | garder le lien avec un avertissement ; retirer le point | S574 |
| CI | un seul run par envoi sur une PR ; Safari et Firefox, informatifs, sur `main` et à la main seulement | garder deux runs par PR ; retirer `pull_request` plutôt que `push` (plus de CI pour un fork) ; retirer ces deux navigateurs | S621 |
| Un bar ouvert une partie de l'année | « Boire sur place », et la note dit la saison, comme les fiches déjà classées ainsi | rester à « Acheter seulement » hors saison | S615 |
| #448 | le Vendredi saint est « sous réserve, selon la commune » dans tout le 57, le 67 et le 68 | n'en rien dire ; dresser la liste des communes, absente du dépôt | S616 |
| Une ville dans une phrase ou mal écrite (S622) | l'écran propose de partir de là, en un geste ; une faute au plus, à partir de cinq lettres ; trois communes au plus | chercher à la place de la personne ; deux fautes, qui rapprochent des lieux sans rapport | S622 |
| Deux aides écrites en même temps (S610, S640) | celle de S640, plus complète, est gardée | la mienne ; un mélange des deux | S616 |
| #49 | les nouveautés du mois sont une page par mois, ouverte depuis « Quoi de neuf ? » | une icône et un écran dans l'application ; lister aussi les téléphones, horaires et bières ajoutés | S617 |
| #537 | un point OpenStreetMap du même nom qu'une fiche reste retiré, même loin | le garder au-delà de 20 km : l'ancienne adresse des brasseries déménagées (Sagesse, Hoodo…) reviendrait sur la carte | S617 |
| #465, P5 | « Ouvert », « Boire sur place », « Acheter » sortent du repli | trier d'office les lieux ouverts en tête (la distance ne dirait plus l'ordre) ; un curseur de distance replié | S618 |
| #383, accès en fauteuil | la fiche décrit (« Entrée de plain-pied », « 3 marches à l'entrée »), nomme acceslibre et dit qu'on ne sait pas qui l'a relevé ; sans source, « à confirmer » | écrire « accessible » ; reprendre la largeur de porte et les places « à proximité », identiques presque partout ; un filtre, qui cacherait les trois quarts des fiches faute de donnée ; écarter deux lieux où l'on ne sait pas si la fiche décrit la brasserie (Grillen, Hoppy Road) : ils le sont | S701 |

## Quota quotidien du backlog autonome (27/12)

Mot pour mot : « Tu peux reprendre aujourd'hui les routines quotidiennes de
développement des choux. Par contre on va changer quelque chose aujourd'hui
par jour. Tu ne feras qu'une seule issue L. 2 M et 4S et 8XS. Dans un premier
temps il faudra classer les issue par taille. Choisis toi-même pour
aujourd'hui tu définis la taille d'une issue. »

Appliqué ainsi : chaque jour, au plus 1 L, 2 M, 4 S et 8 XS ; les tailles sont
définies dans `docs/BACKLOG-AUTONOME.md`.

## La release quotidienne et la maintenance mensuelle (28/12)

Cédric, le 28/12, mot pour mot :

> « On va construire une release avec la quotidienne
> Dans la release
> Tag de version
> X.0.0 majeur
> X.X.0 mineur et/ou petite majeur
> X.X.X mineur
> Tu choisira le numéro en fonction des tâches
> Mise a jour doc
> Mise a jour issue (description+ etat)
> Nettoyage worktree et branche inactive
> Tag de version sera dispo sur l'application
> Au cliic mini changelog 3 points
> Tu choisi les points
> ---
> Autre tâche maintenance de l'application 1x / mois
> Maintenance CI 05
> Maintenance code 15
> Maintenance test 25
> Refacto code 29 »

La marche à suivre : `docs/RELEASE.md` et `docs/MAINTENANCE.md`.

## Une PR par routine (28/12)

Cédric, le 28/12 : « Il faut faire 1 PR par routine ». Une routine ouvre une
seule PR, qui porte tous ses lots, sa release et les corrections de sa code
review ; la code review passe donc avant le merge (elle passait après, avec
ses corrections dans une PR à part, demande du 03/12).

## Les PR Dependabot (28/12)

Cédric, le 28/12 : « si y a des PR Dependabot alors merge les
automatiquement ». Une PR de Dependabot verte (`porte` et `visuel`) se merge
sans go : par `dependabot-merge.yml` (S732), ou par la session quand le
workflow ne le peut pas (mise à jour d'une action, PR en retard). Rouge, elle se corrige
d'abord.

## Huit décisions, en mode plan (28/12)

Cédric a demandé « passe en mode plan pour les questions », puis a choisi,
parmi les réponses proposées (les libellés sont ceux qu'il a cochés), et
approuvé le plan qui les met en œuvre.

| Question | Sa réponse |
|---|---|
| #551, bar fermé et boutique ouverte : que dit « En bref » ? | « Les deux » |
| #552, « sous réserve » presque partout | « Mesurer d'abord » |
| #447, le point OSM de 3 Mâts, en liquidation | « Retirer le point » |
| #344, un seul champ « Où ? Quoi ? » | « Oui, le faire » |
| #552, des boutiques sous « Ouvertes » | « Titre « accueil ou vente » » |
| #552, les jours fériés | « Une phrase en tête » |
| #257, un numéro lu sur un office | « Dans la source » |
| #563, la veille redonne les mêmes lignes | « Les nouvelles seules » |

## Les issues en attente, une par une (29/12)

Des cartes de décision dans le projet ; les libellés sont ceux qu'il a choisis.

| Question | Sa réponse | Suite |
|---|---|---|
| #552, garder « sous réserve » seulement quand une remarque met vraiment les heures en doute ? | « Oui, trier les remarques » | S768 |
| #558, retirer le point de La Rainette, à Chazelles ? | « Retirer le point » | S769 |
| #308 et #400, accepter une brasserie trouvée sur sa page, sans registre ni OpenStreetMap ? | « Oui, avec leur page comme source » : l'outil accepte ces candidates, puis Paname, Microbrasserie & compagnie et les Belles Filles sont relues | S770, puis les lots 75-r3 et 90-r2 |
| #466, ouvrir l'accueil en français pour tous, avec un bouton « English » bien visible ? | « Oui, français d'abord » | S777 |
| #340, le logo parmi trois pistes (chope, houblon, épingle) ? | « A, la chope » | S778 |
| #525, « Quand ? » sur l'écran de la carte, au téléphone ? | « Oui, sur la carte » | S779 |
| #61, dire qu'une brasserie fait à manger ? | « Oui, dans la fiche seule » : « Cuisine sur place » quand son site le dit, avec sa source ; rien sinon, et pas de filtre | S780, puis des lots |
| #525, dater un favori dans « Mon carnet » ? | « Non, laisser sans date » | rien à faire |
| #525, faire ressortir sur la carte les brasseries ouvertes au moment choisi ? | « Oui, les autres pâlissent » | S782 |
| #474, garder les textes de 13,6, 15 et 16 px ? | « Oui, les garder et fermer » | issue fermée |
| #587, élargir la distance quand la commune choisie n'a aucune brasserie autour ? | « Oui, élargir toute seule » | S783 |
| #525, garder la carte resserrée sur la brasserie que l'on vient de regarder ? | « Oui, la garder là » | rien à changer |
| #614, prévenir du 24 décembre au 3 janvier que beaucoup ferment sans l'annoncer ? | « Oui, une phrase en tête » | S786 |
| #614, écrire sous le tableau la date où les horaires ont été lus ? | « Non, la laisser en bas » | rien à changer |
| #608, trouver sous « Triple » une blonde nommée « Triple » ? | « Oui, sous les deux » | S793 |
| #612, choisir soi-même les étapes de la tournée ? | « Oui, les cocher » : parmi ses favoris, les quatre plus proches cochés d'avance | S794 |
| #612, envoyer la tournée au groupe comme un texte ? | « Oui, par ordre alphabétique » : adresses et liens, « Pensez au retour » compris | S795 |
| #615, « Partager » envoie quoi ? | « Oui, la page de la brasserie » ; un point OpenStreetMap, sans page, garde le lien de sa fiche | S796 |
| #615, une ligne en anglais sur ces pages ? | « Oui, une ligne avec un lien », sur chaque page de brasserie et de département | S797 |
| #622, la raison d'un « À confirmer » sur deux lignes ? | « Oui, deux lignes » | S798 |
| #622, garder les couleurs des marqueurs sur une autoroute ? | « Oui, les garder » : le bord blanc aide ; à revoir si un essai réel montre une gêne | rien à coder |
| #622, La Séquère et Mash Pit, à la même adresse ? | « Ajouter Mash Pit, garder La Séquère » : La Séquère reste « À confirmer » et sa fiche dit l'autre brasserie | `curation/mash-pit-seignosse.json`, contrôlé et appliqué le 30/12 |
| #622, retirer de toutes les fiches `km`, la distance depuis Brignais que rien ne lit ? | « Oui, le retirer » | S799 |
| #622, La Beer Fabrique (Lyon) et La Sun (Montauban), de « Pas de vente » à « À confirmer » ? | « Oui, les deux » | `curation/s622-pas-de-vente.json`, appliqué |
| #439, montrer « Vous êtes cette brasserie ? » sur quelles fiches ? | « Sur toutes, en activité » | S808 |
| La Beer Fabrique (Lyon), « Fermée » d'après son site ? | « Oui, « Fermée » » | `curation/beer-fabrique-fermee.json`, appliqué |
| #610, demander à qui reprend nos données d'accès de citer acceslibre ? | « Oui, garder la mention » | en ligne depuis S791 |
| #389, signaler la boucle vélo 227 « Bières et houblonnières » ? | « Oui, dans la note des deux fiches » : ni fichier de circuits ni rubrique (S420 abandonné) | `curation/s389-boucle-velo-227.json`, appliqué |
| #216, valider les trois premiers essais d'agents, du 31/10 ? | « Oui, les valider » : deux réussis, celui de Marie réussi avec une réserve (trois renvois sans leur dossier) | `docs/ESSAIS-AGENTS.md` |
| #325, remplacer la clé Claude par un accès temporaire ? | « Plus tard, garder la clé » : ne pas reposer la question | l'issue reste ouverte |
| #382, « Signaler sur OpenStreetMap » seulement sur les brasseries venues d'OpenStreetMap ? | « Oui, seulement sur celles-là » | S413, à son rang du backlog autonome |
| Reste de S347 (#188), retirer de `curation/campagne/`, public, les enseignes d'entrepreneurs individuels recopiées de SIRENE, parfois un nom de personne ? | « Non, garder tel quel » | rien à changer (S789) |

## Personas et issues (29/12)

Cédric, le 29/12 : « Lance une étude en // de tes taches pour compléter les
issues (ajout/modficaiton) fait une revue des personna aussi si il en manque
complète la liste ». Fait par S784 : cinq fiches de plus, chacune avec son agent.
