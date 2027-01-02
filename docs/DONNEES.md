# Les données — ce que chaque champ veut dire

Source : `data/breweries.json`, fourni par Cédric le 15/10/2026 (166 lignes).
Schéma : `src/core/schema.ts` ; le build échoue sur une ligne invalide.
**Aucune ligne ne change sans l'accord écrit de Cédric** (CLAUDE.md §0).

## Catégorie de vente (`cat`)

| Code | Libellé | Sens |
|---|---|---|
| 1 | Acheter et consommer sur place | une source cite la vente **et** la consommation sur place |
| 2 | Acheter seulement | une source cite la vente, sans bar ni dégustation ouverte |
| 4 | Consommer sur place seulement | une source cite la consommation sur place, et aucune ne cite la vente à emporter (demande de Cédric du 28/10, S368 ; sa règle du 26/12 : le silence de la source sur la vente suffit) |
| 3 | Pas de vente | une source dit que rien n'est vendu sur place |
| 0 | À confirmer | rien n'est établi ; la raison est dans `note` |

Une catégorie 1 à 4 exige une source (`src` non vide) : le schéma le vérifie.

## Confiance (`conf`)

Qualité de la preuve, **pas une probabilité**. Le fichier dit `solide`,
`moyenne`, `faible` ; depuis S320 (Cédric, 20/10), la fiche ne nomme plus
le niveau et le dit en une phrase (`phraseConfiance`, `src/core/fiche.ts`).

| Valeur | Sens | Phrase de la fiche |
|---|---|---|
| `solide` | la source décrit précisément ce qu'on peut faire sur place | « La source décrit précisément ce qu’on peut faire sur place. » |
| `moyenne` | la source cite la vente ou l'accueil, avec des réserves ou des manques | « La source cite la vente ou l’accueil, avec des réserves ou des manques. » ; pour « Pas de vente » : « La source n’indique pas de vente sur place, avec des réserves ou des manques. » (S490) |
| `faible` | catégorie déduite, probable, ou tirée d'une source ancienne ou indirecte | « Ce qu’on peut y faire est probable, pas établi par la source : appelez ou lisez-la avant d’y aller. » (sans « appelez » si aucun numéro n'est connu) |
| *(vide)* | catégorie 0 uniquement : aucune preuve retenue | « Ce qu’on peut y faire reste à confirmer : la source ne suffit pas à l’établir. » (sans source : « aucune source ne l’établit. ») |

**Les horaires d'une saison (S299).** Un bloc d'horaires peut porter une
`periode` `{ "du": "MM-JJ", "au": "MM-JJ" }`, bornes comprises. Elle peut
passer le 1er janvier (`"10-01"` → `"03-31"`). Sans `periode`, le bloc vaut
toute l'année.

- Deux blocs de même nature ne sont admis que s'ils ont chacun une période,
  et que leurs périodes ne se chevauchent pas : un bloc d'été et un bloc
  d'hiver.
- Hors de toute période publiée, la fiche ne dit ni « ouvert » ni
  « fermé » : la source ne publie pas d'horaires pour ce moment de l'année.

**Des horaires qui valent jusqu'à une date (S426, #429).** Un bloc peut
porter `jusquau`, « AAAA-MM-JJ » : le dernier jour où la source dit que ces
horaires valent (« du 2 janvier au 31 décembre 2026 »). Son mois et son année
se relisent sur la page de la source (`horairesSurLaPage`). Le lendemain, le
bloc ne compte plus : la fiche ne dit plus « ouvert », « fermé » ni
« Prochaine ouverture » ; « En bref » dit que la source ne donnait ses
horaires que jusqu'à cette date, et le tableau qu'ils ne valent peut-être
plus. Dans les sept derniers jours, sans autre grille pour la suite, « En
bref » et le tableau disent, avant les heures, que ces horaires s'arrêtent
(S702, S774). Sans `jusquau`, le tableau dit que la source ne précise pas
jusqu'à quand ils valent.

**Une remarque, et « sous réserve » (S768, #552).** Une `remarque` met les
heures « sous réserve », sauf si elle a été relue comme n'en mettant aucune en
doute (« Horaires du brewpub. », « Et sur rendez-vous. ») : son texte exact est
alors dans `build/remarques-simples.json`, sous l'`id` de la fiche, et le build
marque le bloc. La règle de la relecture est dans `docs/stories/S768.md`.

**L'entrée, d'après une source (S701, #383).** `acces` dit « plain-pied » ou
« marches », et seulement si la source l'affirme : le nombre de marches, une
rampe, les toilettes (adaptées, classiques, aucune). La source est acceslibre
(Licence Ouverte 2.0), relu mot à mot par `controler`, qui refuse
aussi une fiche dont la page cite un obstacle non repris ; ou, depuis S805
(#613), une page du site de `contact.site`, avec son `extrait`, que la fiche
affiche. L'extrait doit porter tout ce que le bloc affirme
(`src/core/acces-du-site.ts`), et ne pas dire « accessible », qui promet sans
décrire. `controler` y relit l'extrait seul : lire la page entière avant de
proposer, un obstacle dit ailleurs n'est pas cherché.
`outils/recontrole.ts` relit ces pages et liste les écarts. Rien n'est
vérifié sur place, et l'écran le dit ; il n'écrit jamais « accessible ». Ne sont
pas repris : la largeur de la porte et les places « à proximité », identiques
sur la plupart des lignes d'acceslibre.

**« Cuisine sur place » (S780, #61).** `cuisine` recopie les mots du site de la
brasserie, avec leur page et le jour, et seulement s'il dit que des plats se
préparent sur place. La page est sur le site de `contact.site`, jamais un
annuaire. Une planche de charcuterie, un camion de passage ou « apportez votre
pique-nique » n'en sont pas. Sans ces mots, la fiche n'en dit rien, et une
absence n'est pas un « non ». `controler` relit les mots sur la page.

**« Visite de la brasserie » (S415, #384).** `visite` dit si la brasserie se
visite : `possible` vaut `oui`, `sur-reservation` ou `non`, avec les mots de la
page (`extrait`), son adresse et le jour. `oui` veut dire que la page ne parle
pas de réservation, pas qu'on s'en passe ; la fiche conseille de demander.
L'extrait doit porter la valeur (`src/core/visite-regles.ts`) : `non` seulement
si la négation porte sur la visite, et une tournure douteuse est refusée.
`controler` le relit, et juge la phrase entière de la page. Toute page de la règle du 21/10 convient, office de tourisme compris.
**Une visite ne change jamais la catégorie** : sans vente ni bar, la fiche
reste en 0. Absent, le champ n'est pas encore renseigné : ce n'est pas un
« non », la note peut en parler, et le filtre « Seulement les brasseries qui se
visitent » le dit. Une visite réservée aux groupes ne se pose pas, sauf si la
page nomme aussi les particuliers : la fiche dirait « se visite » à qui vient à
deux. Ses heures
restent dans l'extrait, jamais dans une grille d'accueil.

**La même brasserie sur OpenStreetMap et Wikidata (S412, #381).** `osm`
(« node/123 ») et `wikidata` (« Q123 ») sont facultatifs, et posés seulement
quand le rapprochement est sûr : la règle est dans `docs/stories/S412.md`, son
code dans `src/core/identifiants-externes.ts`. Leur absence n'est pas « elle
n'y est pas ». Ils ne datent pas la fiche : personne ne l'a relue. Ils se
donnent par leur propre lot, `npx tsx outils/identifiants-osm.ts <lot>`, à
relancer après une campagne ; `controler` relit chaque objet. La page ne les
charge qu'à l'ouverture d'une fiche.

**La confiance porte sur la catégorie, jamais sur les horaires.** La fiche
le dit sous des horaires (« Les horaires ne sont pas garantis… »). La première définition (15/10) disait « avec
des horaires » pour `solide` ; la revue métier de S3 a trouvé cinq lignes
`solide` qui le démentent (L'Ours qui brasse « heures non précisées », Pleine
Lune « horaires non publiés », Les Bières du Temps, Chambaran, Archimalt).
Elle a été corrigée le jour même.

La définition est tirée de la lecture des textes `note` ; elle n'a pas été
donnée par l'auteur du fichier.

## Justification (`note`)

Un texte, **pas une note chiffrée**. Affiché en entier sous le titre « Ce que
dit la source » (décision de Cédric, 15/10), ou « Pourquoi » en catégorie 0.
Aucune note chiffrée n'est affichée tant qu'aucune n'a d'origine identifiable.

## Précision des coordonnées (`coordPrecision`)

| Valeur | Affiché | Lignes au 15/10 | Lignes au 18/10 (après S271) |
|---|---|---:|---:|
| `commune` | approximative : ce point n’est pas l’adresse de la brasserie, et peut en être à plusieurs kilomètres. C'est le point d'origine du fichier, généré par une IA (Cédric, 18/10), et non un centre de commune (S59, `docs/PRECISION.md`) | 166 | 13 (sans centre IGN trouvé) |
| `centre` | au centre de la commune selon l’IGN : ce n’est pas l’adresse de la brasserie (S268, décision de Cédric du 18/10) | 0 | 227 |
| `address` | à l'adresse vérifiée : géocodée par la Géoplateforme de l'IGN, dont la requête est une des sources (S52) | 0 | 118 |
| `osm` | point placé sur OpenStreetMap, non vérifié sur place | 0 | 0 (couche à part) ; 90 fiches depuis S557 (27/12) |

Une fiche dont l'IGN n'a pas trouvé l'adresse prend le point OpenStreetMap de
la même brasserie, s'il n'y en a qu'un et qu'il est dans sa commune (S557,
décision #36). « Y aller » mène alors au point, pas à l'adresse écrite.

La carte s'arrête au zoom 14 pour ne pas faire croire à une adresse exacte.

## Types de bière lus sur Untappd

Le style affiché par Untappd décide du type, jamais le nom de la bière
(`typeDuStyleUntappd`, `src/core/bieres.ts`, revue adverse S53). Un style
sans règle tombe en « autre », et son libellé recopie le style.

Le filtre va plus loin (S609, #50) : une bière « autre » dont le libellé nomme
un style se cherche sous ce style (`typesCherches`,
`src/core/styles-de-biere.ts`), dont trois que `data/` n'a pas : triple, pale
ale, saison. Une bière déjà typée dont le libellé nomme l'un de ces trois se
cherche sous les deux (S793, #608). Le type écrit dans
`data/` et le libellé de la fiche restent ceux de la source.

## Identifiant (`id`, figé)

Réponse de Cédric du 26/12 (#192, S492) : « Oui, `id` figé ». Chaque fiche
porte un `id` : son département, sa commune et son nom en minuscules sans
accent (« 69-brignais-ninkasi-brignais »). Il s'écrit **une fois** : les 978
fiches l'ont reçu par le lot `curation/s490-identifiants.json`, et une fiche
nouvelle reçoit le sien en entrant dans `data/` (`appliquerLot` ; un `id`
déjà pris reçoit « -2 »). Ensuite rien ne le recalcule : une proposition qui
voudrait le changer est refusée, et il ne suit ni un déménagement ni, demain,
un changement de nom. L'adresse de la page d'une brasserie
(`brasseries/<id>/`) tient à lui.

Le schéma le laisse facultatif, pour que la garde rejoue le fichier du 15/10,
qui n'en avait pas ; c'est le build qui l'exige de chaque fiche
(`fichesSansIdentifiant`). La page de l'application ne le reçoit pas encore
(`build/decouper-donnees.ts`) : le carnet tient toujours au nom (S491).

## Date de vérification (`verifieLe`, facultative)

Absente des 166 lignes fournies le 15/10 ; depuis S266, remplie sur 20
fiches par les accords de Cédric. Absente, la fiche dit « non renseignée ».
Remplie par la curation, jamais devinée.

**Ce qu'elle couvre** (décidé en S11, revue métier) : ce qui n'a pas de date
à soi — la catégorie, la confiance, la note, la source, l'adresse, les
bières. Le `contact` et chaque bloc d'`horaires` portent leur propre
`verifieLe` : une proposition qui ne change qu'eux ne change pas celle de la
fiche (`appliquerLot`, `src/core/curation.ts`).

## Distance (`km`)

Distance depuis Brignais, **retirée des fiches** (S799, Cédric le 30/12 : « Oui, le retirer ») :
l'application calcule la sienne (décision du 15/10). Le fichier du 15/10 et
les lots d'avant la portent encore ; elle s'ôte à leur lecture (`sansKm`).

## Fermeture datée (S558)

« Fermé en janvier », « d'octobre à fin juin » : un bloc d'`horaires` de saison
(`periode`) dont les **sept jours** sont `[]`. La liste et la fiche disent sa
fin. Une fermeture sans dates (« l'hiver ») reste dans la note. Une fiche qui
n'a que ce bloc compte toujours comme sans horaires.

## Contact (`contact`, facultatif — S4)

```json
"contact": {
  "tel": "04 72 50 88 53",
  "site": "https://…",
  "untappd": "https://untappd.com/…",
  "officeDeTourisme": true,
  "source": "https://… (la page où tout cela a été lu)",
  "verifieLe": "2026-10-15"
}
```

- `source` et `verifieLe` sont **obligatoires** : un numéro sans origine ne
  passe pas le schéma.
- `tel` : numéro français écrit en paires ; la fiche en fait un bouton
  « Appeler » (`tel:+33…`). Seul un numéro que la brasserie publie pour ses
  clients y entre ; quand une page en affiche plusieurs, on retient celui du
  lieu d'accueil et on le dit.
- `officeDeTourisme` (S745, #257) : facultatif, `true` seulement, avec un
  `tel`. La page `source` est celle d'un office de tourisme ou d'un organisme
  public du tourisme (comité, agence) ; la fiche et sa page le disent après le
  nom du site. Posé après lecture de la page ou de ses mentions légales,
  jamais déduit du nom de domaine.
- `untappd` : une page d'untappd.com, rien d'autre. On lie, on ne recopie ni
  notes ni avis.
- Absent : la fiche le dit une fois, en tête, avec le reste de ce qui
  manque (« Pas encore connus : son adresse, son téléphone… », S308).

## Les événements (`data/evenements.json`, S417)

Portes ouvertes et fêtes de la bière, montrées sous « Ce mois-ci ». Schéma :
`src/core/evenements.ts` ; le build échoue sur une ligne invalide.

| Champ | Sens |
|---|---|
| `id` | `AAAA-MM-nom`, unique ; nomme aussi le fichier `.ics` |
| `titre`, `lieu` | les mots de la source |
| `du`, `au` | premier et dernier jour, compris ; `au` absent : un seul jour |
| `fiche` | facultatif : l'`id` de la brasserie qui l'organise (connue, non fermée) |
| `source`, `verifieLe` | la page lue, et le jour |

**Règle d'entrée** (règle du 21/10, décision du 04/12) : un événement à venir,
ouvert au public, lu sur la page de l'organisateur ou de la brasserie (un
annuaire ou la presse ne suffisent pas) ; les mots exacts de la date et du lieu
vont dans `curation/<lot>-evenements.json` (`extraits`). Aucun nom de personne.
Un site qui refuse la lecture n'est pas contourné. La garde de `data/` refuse
un événement qui n'est pas, champ pour champ, dans un de ces lots. Un événement
passé n'est plus affiché ; sa ligne peut être retirée.
