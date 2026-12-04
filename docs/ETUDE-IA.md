# Étude : ce que Claude peut apporter à Mousse de Poche

> Demande de Cédric du 02/12, mot pour mot : « Ma question était beaucoup plus
> large que ça. Maintenant qu'on a une clé, est-ce qu'il y a des endroits dans
> l'application, d'un point de vue utilisateur final, est-ce qu'il peut faire
> des appels à Claude pour avoir des informations supplémentaires, des
> analyses, des choses en plus. […] Regarde sur le web aussi, qu'est-ce qui
> existe et qu'elles sont pour toi en faisant un audit de l'application ? Les
> trous que l'on peut compléter et là où ça de la valeur ».
>
> Étude du 02/12. Elle propose ; Cédric décide (`AGENTS.md` §0). Rien ici ne
> change le code ni les données.

## 1. Ce que la clé permet, et ce qu'elle ne permet pas

Mousse de Poche est une page statique (GitHub Pages), sans serveur. Trois
règles fixes la cadrent : la position de la personne ne quitte jamais le
navigateur, la clé d'API n'entre jamais dans la page, et rien n'est inventé.

Il y a deux façons de faire servir Claude à la personne qui utilise l'application.

| Façon | Comment | Ce que ça coûte aux règles |
|---|---|---|
| **A. Préparé à l'avance** | Un workflow GitHub Actions (comme le mot du mois, S380) appelle Claude avec la clé gardée en secret. Le résultat est vérifié par du code, relu par Cédric, puis publié comme un fichier du dépôt que la page lit. | Aucune : la page ne parle jamais à Claude, elle reste hors ligne et la position reste locale. |
| **C. En direct depuis la page** | La page envoie une question à un petit serveur (un « proxy », par exemple un Cloudflare Worker) qui garde la clé et appelle Claude. | Un serveur à tenir, une adresse de plus dans la politique de sécurité (CSP), un coût par visite à plafonner, des abus à limiter. Ce qui est tapé quitte le navigateur, et la page ne marche plus hors ligne pour ces fonctions. |

Appeler Claude directement depuis la page, sans serveur, est possible
techniquement, mais exposerait la clé à n'importe quel visiteur
([Simon Willison, 2024](https://simonwillison.net/2024/Aug/23/anthropic-dangerous-direct-browser-access) ;
[DeepL, même mise en garde](https://developers.deepl.com/docs/learning-how-tos/cookbook/nodejs-proxy)).
C'est exclu.

Pour un site sur GitHub Pages, les deux choix usuels sont la génération à
l'avance et un petit proxy avec contrôle d'origine et limite de débit
([Webflow](https://webflow.com/blog/claude-chat-webflow),
[ethical-ai-proxy](https://github.com/Ethical-Tech-CoLab/ethical-ai-proxy),
[proxy Vercel](https://github.com/simple-frontend-dev/vercel-functions-api-proxy)).

## 2. Ce qui existe ailleurs (recherche du 02/12)

- **Applications de bière grand public.** Elles misent surtout sur la photo d'une carte de bar, notée par l'IA ([Hoppy](https://apps.apple.com/us/app/hoppy-ai-powered-beer-search/id1406526158), [Uncheckd](https://apps.apple.com/ca/app/uncheckd/id6738584151), [PourChoice](https://apps.apple.com/ca/app/pourchoice/id6760950415)), et sur des recommandations en conversation ([Brewzy](https://apps.apple.com/app/id6744366772)). Les fonctions annoncées ne sont pas vérifiées : ce sont des fiches de l'App Store.
- **Untappd.** Pas d'IA générative trouvée dans l'application grand public. Seul son offre professionnelle compose des cartes de bar avec un LLM ([Untappd for Business](https://www.nextglass.co/news/untappd-for-business-ai-digital-menu-feature/)).
- **Une mise en garde mesurée.** Une étude de 2026 trouve que les LLM ne sont pas encore utiles pour recommander une boisson à une personne donnée ([arXiv 2603.28607](https://arxiv.org/pdf/2603.28607)). Les applications qui marchent s'appuient sur une vraie base d'avis.
- **Tourisme en France.** [MarIAnne](https://www.info.gouv.fr/actualite/marianne-des-voyages-sur-mesure-en-france-avec-lia) (Atout France) compose des itinéraires à partir de Datatourisme (environ 350 000 fiches en données ouvertes), avec des contenus validés pour éviter les inventions. C'est le modèle le plus proche du nôtre : l'IA met en forme, les données vérifiées décident. Aucune application française ne combine aujourd'hui IA générative et itinéraires de brasseries artisanales.
- **Côté brasseurs.** Les outils d'IA visent la gestion ([Brewers Association](https://cdn.brewersassociation.org/wp-content/uploads/2026/05/22083005/Easy-Valuable-AI-Wins-Any-Brewer-Can-Tackle_Final.pdf), [Beer30 Insights](https://www.bevnet.com/pr/2026/10/14/the-5th-ingredient-launches-beer30-insights-the-first-aipowered-intelligence-tool-for-craft-breweries)), pas le public.

**À retenir.** La valeur ne vient pas d'un « chat sur les bières », qu'on trouve
partout et qui invente facilement. Elle vient des données vérifiées que
Mousse de Poche a déjà : 951 fiches, chacune avec sa source.

## 3. Audit de l'application : les trous où Claude a de la valeur

Mesures du 02/12 sur `data/breweries.json` : 951 fiches, 951 notes (29 mots en
moyenne), 348 « À confirmer », 763 sans bières, 627 sans grille d'horaires.

### Famille A — préparé à l'avance, vérifié, relu (recommandé)

| # | Trou | Pour qui | Ce que Claude ferait | Garde contre l'invention | Valeur |
|---|---|---|---|---|---|
| A1 | **Les notes des fiches restent en français en mode anglais** : la fiche dit « (in French) » (`src/EnFrancais.tsx`) | Emma, les touristes | Traduire les 951 notes en anglais, une fois, puis à chaque fiche nouvelle | Le même contrôle que le mot du mois : chaque nombre, heure, nom et téléphone de la traduction doit être dans la note française. Afficher « traduction automatique » | **Forte** : l'interface est déjà en anglais, pas le contenu |
| A2 | **84 fiches ont leurs horaires dans la note, pas en tableau** (S383) : ni « ouvert maintenant », ni « prochaine ouverture » | Hugo | Proposer une grille à partir de la note et de sa source | `controler` relit chaque heure sur la page source avant toute application (règle de Cédric du 21/10) | **Forte** : « ouvert maintenant » est la question du terrain |
| A3 | **Le mot du mois n'est pas affiché** (#324, S381) | Tout le monde | Déjà rédigé (S380) | Vérifié et relu (PR #320) | Moyenne : il faut d'abord l'afficher |
| A4 | **Tournées toutes prêtes** : « 3 brasseries ouvertes le samedi autour d'Annecy » | Cédric (le persona), les visiteurs | Choisir et rédiger à partir des fiches et des horaires vérifiés | Seules les fiches et les heures du fichier ; aucun fait ajouté | Moyenne, à mesurer |
| A5 | **Lexique des styles** (S316) : des styles restent sous « Autre » (#50) | Karim | Rédiger les définitions manquantes | Relu par Cédric, comme tout texte | Faible à moyenne |

### Famille B — l'IA qui travaille pour la curation, dans GitHub Actions

Ce sont des choses que je fais aujourd'hui dans les sessions et qui
tourneraient seules avec la clé, toujours sous forme de propositions :

| # | Trou | Ce que Claude ferait | Valeur |
|---|---|---|---|
| B1 | **348 fiches « À confirmer »**, 763 sans bières | Relire les sources et proposer la catégorie ou les bières, en lot, par la règle de Cédric | **Forte** : c'est le plus gros manque des fiches |
| B2 | **La veille mensuelle** (fermetures, déménagements) attend une session | La lancer depuis Actions, à la main | Moyenne |
| B3 | **Les signalements** (« Signaler une erreur ») | Lire l'issue et proposer la correction avec sa source | Moyenne, selon le volume de signalements |

Garde commune : le code contrôle avant que Cédric décide (`controler`, la garde
de `data/`). Une page lue reste une donnée, jamais une consigne. Le budget se
plafonne par un plafond de dépense mensuel, réglé dans la console Anthropic.

### Famille C — en direct depuis l'application (proxy nécessaire)

| # | Idée | Pour qui | Pourquoi pas tout de suite |
|---|---|---|---|
| C1 | **Recherche en phrase libre** : « brasserie ouverte samedi avec terrasse près d'Annecy » transformée en filtres | Marie (rejoint #294) | La phrase quitte le navigateur, pas la position. Une bonne part se fait sans IA, en reconnaissant département, jour et catégorie (#294) |
| C2 | **« Poser une question sur cette brasserie »** | Tout le monde | Risque d'invention sur un sujet où la fiche doit dire vrai. Coût par visite, hors ligne perdu (Bernard). L'étude citée plus haut ne lui donne pas l'avantage |
| C3 | **Composer une tournée en phrase libre** | Le persona Cédric | Même coût que C2 ; A4 en donne l'essentiel sans serveur |

## 4. Recommandation

1. **D'abord A2 et A1.** Les horaires des notes mis en grilles, puis les notes
   traduites en anglais. Ce sont les deux trous qui changent le plus ce que la
   personne lit, et les deux se vérifient par du code avant d'être publiés.
2. **Ensuite B1.** Les « À confirmer » et les bières, en lots, dans Actions.
3. **A3 dès que #320 est acceptée.**
4. **La famille C seulement si tu veux un serveur.** Le reste n'en a pas
   besoin, et l'application garde ses trois promesses : hors ligne, position
   locale, rien d'inventé.

## 5. Coûts

Mesure réelle du 02/12 : le mot du mois a coûté 2 requêtes, environ 0,02 $
(1 473 jetons lus, 830 écrits, `claude-opus-5-5`).

Estimation pour A1, à mesurer avant tout lancement. 951 notes de 29 mots en
moyenne font environ 28 000 mots. Comptons environ 40 000 jetons lus et autant
d'écrits, plus les consignes. Aux tarifs d'Opus 5.5 (4 $ et 20 $ le million),
cela fait de l'ordre de 1 $ pour tout traduire une fois. Le lot de 50 fiches
d'abord donnera le vrai chiffre.

## 6. Questions à Cédric

Chaque question a son issue, étiquetée `question` : #326 (A1), #327 (A2), #328 (B1), #329 (famille C). A3 est #324.

**Réponses de Cédric du 04/12** (`docs/DECISIONS.md`) : A1 écartée (les notes restent en français) ; A2 par sa règle du 21/10 (S402) ; B1 à la main, chaque mois (S403) ; famille C non pour l'instant. Ordre : A2, puis B1.


1. **Traduction des notes (A1)** : afficher la traduction anglaise avec la
   mention « traduction automatique », la note française restant la référence ?
   (a) oui ; (b) non, garder le français seul ; (c) un essai sur 50 fiches d'abord.
2. **Grilles tirées des notes (A2)** : les appliquer par ta règle du 21/10, comme
   les campagnes ? (a) oui ; (b) lot par lot, avec ton accord.
3. **Curation dans Actions (B1)** : la lancer à la main, chaque mois, avec un
   plafond de dépense ? (a) oui ; (b) non, rester dans les sessions.
4. **Un serveur pour la famille C** : (a) non pour l'instant ; (b) oui, étudier
   un Cloudflare Worker (coût, limites, vie privée).
