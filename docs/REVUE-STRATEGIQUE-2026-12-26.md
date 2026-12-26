# Revue stratégique du 26/12/2026 : faut-il un virage ?

Demande de Cédric du 26/12, mot pour mot : « Regarde, aujourd'hui si
l'application doit prendre un virage, également. Regarde également si
l'application doit complètement tout changer, s'il manque des choses
aujourd'hui qui te paraissent évidentes. […] prends les personas que tu as
besoin, invente des nouveaux […] fais ce que tu penses être le mieux. »

Cinq regards, le même jour, sur l'application construite (`dist/`, Pixel 7) :
un stratège produit (dépôt, veille, dix recherches web), **Chloé** (persona
nouvelle : première visite, à Lille), Marie, Hugo et la brasserie. Aucun
n'est un test avec une vraie personne : ce sont des relectures outillées,
chaque défaut retenu est mesuré ou montré dans le code.

## Le verdict

**Ni tout changer, ni continuer tel quel : un virage d'effort.** Le produit
est sain. Ce qui manque n'est pas une fonction de plus, c'est d'**être
trouvé** et d'**être juste là où la promesse se joue**.

À ne pas changer :
- la source citée, et « À confirmer » plutôt qu'inventer ;
- aucune requête qui emporte la position ;
- pas de compte, pas de serveur, la bière seulement ;
- « les agents proposent, Cédric décide » sur `data/`.

## Ce que les mesures disent

| Mesure du 26/12 | Valeur |
|---|---|
| Fiches de `data/` | 978, dans 94 départements |
| « À confirmer » (catégorie 0) | 356 |
| Avec horaires | 340 (210 disent le samedi) |
| Avec bières | 200 |
| Avec un contact | 722 |
| Avec horaires, bières et contact | 85 |
| Pages qu'un moteur de recherche peut lire | 1 (`index.html`) |
| Étoiles, forks, issues venues d'ailleurs | 0 (API GitHub) |

1. **L'application est introuvable.** Une seule page, des fiches derrière un
   fragment `#fiche=` qu'aucun moteur n'indexe, pas de plan du site. Qui
   cherche « brasserie artisanale Quimper » ne peut pas tomber dessus.
2. **Le premier écran est resté lyonnais.** La carte couvre la France, la
   première visite s'ouvre sur « 45 brasseries à moins de 30 km de
   Brignais ». Chloé, géolocalisation refusée, tape « Lille » dans le seul
   champ visible : première réponse à 532 km. Elle part avant 30 secondes.
3. **« Où aller maintenant ? » n'a pas de réponse directe.** Aucun moyen de
   ne voir que ce qui est ouvert maintenant (Hugo : à Nantes à 18 h, la
   première ouverte est cinquième) ; « Ouvertes ce week-end » est sous le
   pli ; une fiche sans horaires ne dit rien sur sa ligne.
4. **Un nom de région ou de département rend une réponse fausse.** « Nord » :
   une brasserie des Côtes-d'Armor au lieu de 64 ; « Bretagne » : 2 au lieu
   de 122 (#294).
5. **Une brasserie ne peut pas corriger sa fiche simplement.** Compte GitHub
   obligatoire, aucune adresse de contact dans le dépôt (#38), signalement
   en texte libre (#439), lien enterré, aucune invitation sur une fiche
   « À confirmer » (#412).
6. **Aucune diffusion n'a eu lieu.** Le post (`docs/LINKEDIN.md`), les seize
   gestes sur un vrai téléphone (`docs/LIVRAISON.md`) et la lettre aux
   brasseries attendent.
7. **Les données vieillissent.** 606 fiches vérifiées en octobre, 74 sans
   date ; la veille mensuelle n'est pas armée.

## Ce qui est fait le jour même

| Sprint | Quoi | Regard |
|---|---|---|
| S411 | Une page statique par brasserie et par département, données structurées, plan du site (#380) | le stratège, la brasserie |

*(La suite de la journée s'ajoute ici, sprint par sprint.)*

## Ce qu'il faudrait arrêter, ou ralentir

Avis du stratège, à trancher par Cédric :
- **élargir les champs avant le premier lecteur** (arrêts de transport, bio,
  circuits, événements, accès en fauteuil : #383 à #389) : chaque champ
  ajouté est un champ vide de plus sur 978 fiches ;
- **les relances quotidiennes à rendement nul** : les `-r3` et `-r4` rendent
  « aucune fiche » un jour sur deux ; un rythme mensuel, fondu dans la
  veille, suffirait ;
- **le mot du mois** : un workflow, une clé, une grille, et rien d'affiché
  en décembre ;
- **toute garde nouvelle sans raté observé** (AGENTS.md le dit déjà).

## Ce qui attend Cédric, par ordre de rendement

1. **Déclarer le site dans la Search Console** et y donner `sitemap.xml` :
   c'est le seul moyen de savoir si quelqu'un vient, sans script dans la
   page.
2. **Une adresse de contact** (#38) : sans elle, pas de `mailto:`, donc pas
   de canal pour une brasserie sans compte GitHub.
3. **Lancer les workflows déjà livrés** : grilles d'horaires (S402, 17
   fiches prêtes), catégories et bières (S403). Ils ne tournent qu'à sa
   main, sur sa clé.
4. **Publier** : le post, dix brasseries contactées, l'essai sur un vrai
   téléphone.
5. **Dire pour qui est le projet** : un outil public, une vitrine de
   méthode agentique, ou un jeu de données ouvert de référence. Les trois
   se défendent ; ils ne demandent pas le même effort.

## Chloé, la persona ajoutée

34 ans, Lille. Reçoit le lien sans explication, sur son téléphone. Critère :
**en moins de 30 secondes et sans rien lire de long, voir une brasserie près
de chez elle où aller ce week-end.** Sa fiche est dans `docs/PERSONAS.md`,
son agent dans `.claude/agents/chloe.md`.
