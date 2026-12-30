import { fermetureDatee } from './fermetures'
import { CATEGORIES } from './categories'
import { ADRESSE_PUBLIQUE, cheminDeBrasserie, echapper, gabaritDePage, identifiantPublie, type PageEcrite } from './pages'
import { typeDeBiereSchema, type Brasserie } from './schema'

/**
 * S408 (#377) — Les données ouvertes : les fiches de `data/` en JSON, CSV et
 * GeoJSON, écrites au build (`build/donnees-ouvertes.ts`).
 *
 * Décision de Cédric du 04/12 : « ODbL partout […] avec l'attribution
 * OpenStreetMap ». Le reste est pris par sa délégation du 26/12
 * (docs/DECISIONS.md, docs/stories/S408.md) :
 * - ni téléphone, ni numéro cité dans une note : 184 des 469 numéros de
 *   `data/` sont des portables le 26/12 ; ils restent lisibles fiche par
 *   fiche, pas dans un fichier fait pour être copié en masse ;
 * - l'`id` figé de chaque fiche (S492, #192), qu'un réutilisateur peut garder ;
 * - la date est celle de la lecture la plus récente, pas celle du build :
 *   les mêmes données rendent le même fichier.
 */

export const DOSSIER_DES_DONNEES = 'donnees'

export const LICENCE = {
  nom: 'Open Database License (ODbL) 1.0',
  url: 'https://opendatacommons.org/licenses/odbl/1-0/',
  contenu: 'Database Contents License (DbCL) 1.0',
} as const

/**
 * Ce qu'un réutilisateur recopie : la citation de `data/LICENCE.md`, puis
 * OpenStreetMap (décision de Cédric du 04/12). Rien d'autre : une phrase
 * longue y glissait deux affirmations fausses (revue adverse S408).
 */
export const ATTRIBUTION = `Mousse de Poche (${ADRESSE_PUBLIQUE}) ; © contributeurs OpenStreetMap`

/**
 * La Licence Ouverte 2.0 sous laquelle acceslibre publie ses données (ses
 * conditions d'utilisation, lues le 29/12).
 */
export const LICENCE_D_ACCESLIBRE = {
  nom: 'Licence Ouverte 2.0',
  url: 'https://www.data.gouv.fr/pages/legal/licences/etalab-2.0',
} as const

/**
 * Demandée à qui reprend les champs `acces` lus sur acceslibre, et à eux seuls
 * (pas ceux lus sur le site d'une brasserie, S805) : la licence veut la source
 * nommée. Cédric l'a confirmée le 30/12 (#610) ;
 * `ATTRIBUTION`, sa décision du 04/12, ne change pas.
 */
export const MENTION_ACCES = 'accès : acceslibre (Licence Ouverte 2.0), lu aux dates indiquées'

/**
 * La version du format, pour les trois fichiers (S791, #610). Elle monte quand
 * une clé ou une colonne est renommée, retirée, déplacée ou change de sens ;
 * pas quand il s'en ajoute une, à la fin du CSV. Ce qu'elle a changé s'écrit
 * dans `VERSIONS`, que la page montre ; `tests/unit/donnees-ouvertes-format.test.ts`
 * fige le tout.
 */
export const VERSION_DU_SCHEMA = 2

const VERSIONS: readonly (readonly [number, string])[] = [
  [
    2,
    'du 29 décembre 2026. Aucun nom et aucune place ne changent ce jour-là : ce numéro enregistre ce que la version 1 avait laissé passer depuis le 27 décembre. Dans le CSV, « id » était devenue la première colonne, les colonnes « acces_… » puis « cuisine_… » étaient entrées avant « fermee_source », et « horaires_connus » ne comptait plus une fermeture datée seule. Dans le JSON et le GeoJSON, des clés s’étaient seulement ajoutées : « id », « acces », « cuisine »',
  ],
  [1, 'du 27 décembre 2026, la première publiée'],
]

/** Les champs entrés sans changer la version (S805) : un ajout se dit aussi. */
const AJOUTS: readonly string[] = [
  'le 30 décembre 2026, « extrait » dans « acces » (JSON et GeoJSON) : les mots du site de la brasserie, quand c’est lui la source. Le CSV ne change pas : là, « acces_source » dit si la page est sur acceslibre',
  'le 30 décembre 2026, « visite » (JSON et GeoJSON) et ses quatre colonnes « visite_… », à la fin du CSV : si la brasserie se visite, dans les mots d’une page publique',
  'le 30 décembre 2026, « osm » et « wikidata » : la même brasserie sur OpenStreetMap et sur Wikidata. Dans le CSV, ce sont les deux dernières colonnes',
]

/** Un numéro cité dans un texte libre est remplacé : il se lit sur la fiche, pas dans l'export. */
const SEP = '[\\s\\u00a0\\u202f.\\-/]'
/**
 * Plus large que `MOTIF_DU_NUMERO` (les liens « Appeler ») : tirets, barres,
 * espaces insécables, « +33 », « 0033 », « (0) ». Le séparateur reste le même
 * d'un bout à l'autre, comme là-bas (S425, B3 : « 05.12.2026 14h » n'est pas
 * un numéro). Un numéro écrit avec des séparateurs mêlés n'est pas reconnu :
 * `tests/unit/donnees-ouvertes.test.ts` le cherche dans les données par un
 * détecteur à part.
 */
const MOTIF_A_TAIRE = new RegExp(`(?:(?:\\+|00)33${SEP}?(?:\\(0\\)${SEP}?)?[1-9]|(?<!\\d)0[1-9])(${SEP}?)\\d{2}(?:\\1\\d{2}){3}(?!\\d)`, 'g')

export function sansNumero(texte: string): string {
  return texte.replace(MOTIF_A_TAIRE, '[numéro : voir la fiche]')
}

export interface FicheOuverte {
  /** Donné une fois, jamais recalculé (S492). */
  id: string
  nom: string
  commune: string
  departement: string
  adresse: string
  latitude: number
  longitude: number
  /** Ce que vaut le point : `docs/DONNEES.md`, « Précision des coordonnées ». */
  precision: Brasserie['coordPrecision']
  /** 0 : à confirmer ; 1 à 4 : voir `categorie_libelle`. */
  categorie: Brasserie['cat']
  categorie_libelle: string
  /** `null` en catégorie 0 : rien n'est établi. */
  confiance: 'solide' | 'moyenne' | 'faible' | null
  note: string
  source: string | null
  verifie_le: string | null
  site: string | null
  untappd: string | null
  /** La page où `site` et `untappd` ont été lus, et le jour ; vides sans l'un ni l'autre. */
  contact_source: string | null
  contact_verifie_le: string | null
  bieres: { type: string; libelle: string | null; url: string | null }[]
  horaires: (Omit<NonNullable<Brasserie['horaires']>[number], 'verifieLe'> & { verifie_le: string })[] | null
  acces: (Omit<NonNullable<Brasserie['acces']>, 'verifieLe'> & { verifie_le: string }) | null
  cuisine: { extrait: string; source: string; verifie_le: string } | null
  fermee: { source: string; verifie_le: string } | null
  page: string
  visite: { possible: NonNullable<Brasserie['visite']>['possible']; extrait: string; source: string; verifie_le: string } | null
  /** « node/123 » et « Q123 », quand le rapprochement est sûr (S412). */
  osm: string | null
  wikidata: string | null
}

function accesOuvert({ verifieLe, ...reste }: NonNullable<Brasserie['acces']>): FicheOuverte['acces'] {
  return { ...reste, ...(reste.extrait === undefined ? {} : { extrait: sansNumero(reste.extrait) }), verifie_le: verifieLe }
}

export function ficheOuverte(b: Brasserie): FicheOuverte {
  return {
    id: identifiantPublie(b),
    nom: b.n,
    commune: b.c,
    departement: b.d,
    adresse: b.addr,
    latitude: b.lat,
    longitude: b.lon,
    precision: b.coordPrecision,
    categorie: b.cat,
    categorie_libelle: CATEGORIES[b.cat],
    confiance: b.conf === '' ? null : b.conf,
    note: sansNumero(b.note),
    source: b.src === '' ? null : b.src,
    verifie_le: b.verifieLe ?? null,
    site: b.contact?.site ?? null,
    untappd: b.contact?.untappd ?? null,
    contact_source: b.contact?.site === undefined && b.contact?.untappd === undefined ? null : b.contact.source,
    contact_verifie_le: b.contact?.site === undefined && b.contact?.untappd === undefined ? null : b.contact.verifieLe,
    bieres: b.beers.map((x) => ({ type: x.type, libelle: x.libelle === undefined ? null : sansNumero(x.libelle), url: x.url ?? null })),
    horaires:
      b.horaires === undefined
        ? null
        : b.horaires.map(({ verifieLe, remarque, ...bloc }) => ({
            ...bloc,
            ...(remarque === undefined ? {} : { remarque: sansNumero(remarque) }),
            verifie_le: verifieLe,
          })),
    acces: b.acces === undefined ? null : accesOuvert(b.acces),
    cuisine: b.cuisine === undefined ? null : { extrait: sansNumero(b.cuisine.extrait), source: b.cuisine.source, verifie_le: b.cuisine.verifieLe },
    fermee: b.fermee === undefined ? null : { source: b.fermee.source, verifie_le: b.fermee.verifieLe },
    page: `${ADRESSE_PUBLIQUE}${cheminDeBrasserie(b)}`,
    visite: b.visite === undefined ? null : { possible: b.visite.possible, extrait: sansNumero(b.visite.extrait), source: b.visite.source, verifie_le: b.visite.verifieLe },
    osm: b.osm ?? null,
    wikidata: b.wikidata ?? null,
  }
}

/** La lecture la plus récente, toutes lectures confondues ; rien si aucune n'est datée. */
export function dateDesDonnees(fiches: readonly Brasserie[]): string | undefined {
  return fiches
    .flatMap((b) => [b.verifieLe, b.contact?.verifieLe, b.fermee?.verifieLe, b.acces?.verifieLe, b.cuisine?.verifieLe, b.visite?.verifieLe, ...(b.horaires ?? []).map((h) => h.verifieLe)])
    .filter((d): d is string => d !== undefined)
    .sort()
    .at(-1)
}

const entete = (fiches: readonly Brasserie[]) => ({
  titre: 'Mousse de Poche — les fiches de brasseries',
  version: VERSION_DU_SCHEMA,
  licence: LICENCE,
  attribution: ATTRIBUTION,
  date: dateDesDonnees(fiches) ?? null,
  documentation: `${ADRESSE_PUBLIQUE}${DOSSIER_DES_DONNEES}/`,
})

export function exportJson(fiches: readonly Brasserie[]): string {
  return `${JSON.stringify({ ...entete(fiches), fiches: fiches.map(ficheOuverte) }, null, 1)}\n`
}

export function exportGeoJson(fiches: readonly Brasserie[]): string {
  return `${JSON.stringify({
    type: 'FeatureCollection',
    ...entete(fiches),
    features: fiches.map((b) => {
      // Longitude d'abord (RFC 7946) ; les propriétés ne redisent pas la position.
      const { latitude, longitude, ...proprietes } = ficheOuverte(b)
      return { type: 'Feature', geometry: { type: 'Point', coordinates: [longitude, latitude] }, properties: proprietes }
    }),
  })}\n`
}

/**
 * Une cellule de CSV (RFC 4180). Un texte qui commencerait une formule dans
 * un tableur (`=`, `+`, `-`, `@`, tabulation, retour chariot : la liste de
 * l'OWASP, « CSV Injection ») reçoit une apostrophe devant ; un nombre reste
 * un nombre.
 */
export function celluleCsv(valeur: string | number | null): string {
  if (valeur === null) return ''
  if (typeof valeur === 'number') return String(valeur)
  const sur = /^[=+\-@\t\r]/.test(valeur) ? `'${valeur}` : valeur
  return /[",\r\n]/.test(sur) ? `"${sur.replace(/"/g, '""')}"` : sur
}

/**
 * Les colonnes du CSV : une ligne par fiche, à plat. Les horaires détaillés
 * sont dans le JSON. Une colonne nouvelle s'ajoute à la fin : un script qui lit
 * par position ne se décale pas (S791).
 */
const COLONNES: readonly { nom: string; de: (f: FicheOuverte) => string | number | null }[] = [
  { nom: 'id', de: (f) => f.id },
  { nom: 'nom', de: (f) => f.nom },
  { nom: 'commune', de: (f) => f.commune },
  { nom: 'departement', de: (f) => f.departement },
  { nom: 'adresse', de: (f) => f.adresse },
  { nom: 'latitude', de: (f) => f.latitude },
  { nom: 'longitude', de: (f) => f.longitude },
  { nom: 'precision', de: (f) => f.precision },
  { nom: 'categorie', de: (f) => f.categorie },
  { nom: 'categorie_libelle', de: (f) => f.categorie_libelle },
  { nom: 'confiance', de: (f) => f.confiance },
  { nom: 'note', de: (f) => f.note },
  { nom: 'source', de: (f) => f.source },
  { nom: 'verifie_le', de: (f) => f.verifie_le },
  { nom: 'site', de: (f) => f.site },
  { nom: 'untappd', de: (f) => f.untappd },
  { nom: 'contact_source', de: (f) => f.contact_source },
  { nom: 'contact_verifie_le', de: (f) => f.contact_verifie_le },
  { nom: 'bieres', de: (f) => [...new Set(f.bieres.map((x) => x.type))].join(';') },
  { nom: 'horaires_connus', de: (f) => (f.horaires?.some((bloc) => fermetureDatee(bloc) === undefined) === true ? 'oui' : 'non') },
  { nom: 'acces_entree', de: (f) => f.acces?.entree ?? null },
  { nom: 'acces_toilettes', de: (f) => f.acces?.toilettes ?? null },
  { nom: 'acces_source', de: (f) => f.acces?.source ?? null },
  { nom: 'acces_verifie_le', de: (f) => f.acces?.verifie_le ?? null },
  { nom: 'cuisine_extrait', de: (f) => f.cuisine?.extrait ?? null },
  { nom: 'cuisine_source', de: (f) => f.cuisine?.source ?? null },
  { nom: 'cuisine_verifie_le', de: (f) => f.cuisine?.verifie_le ?? null },
  { nom: 'fermee_source', de: (f) => f.fermee?.source ?? null },
  { nom: 'fermee_verifie_le', de: (f) => f.fermee?.verifie_le ?? null },
  { nom: 'page', de: (f) => f.page },
  { nom: 'visite_possible', de: (f) => f.visite?.possible ?? null },
  { nom: 'visite_extrait', de: (f) => f.visite?.extrait ?? null },
  { nom: 'visite_source', de: (f) => f.visite?.source ?? null },
  { nom: 'visite_verifie_le', de: (f) => f.visite?.verifie_le ?? null },
  { nom: 'osm', de: (f) => f.osm },
  { nom: 'wikidata', de: (f) => f.wikidata },
]

export const COLONNES_DU_CSV: readonly string[] = COLONNES.map((c) => c.nom)

/** UTF-8 avec sa marque d'ordre : sans elle, Excel lit les accents de travers. */
export function exportCsv(fiches: readonly Brasserie[]): string {
  const lignes = [COLONNES.map((c) => c.nom), ...fiches.map(ficheOuverte).map((f) => COLONNES.map((c) => celluleCsv(c.de(f))))]
  return `\uFEFF${lignes.map((l) => l.join(',')).join('\r\n')}\r\n`
}

/**
 * Le compagnon du CSV (S791, #610) : le fichier voyage souvent seul, et n'a
 * pas de place pour sa version, sa date et sa licence. Des lignes de
 * commentaire en tête casseraient les tableurs.
 */
export function compagnonDuCsv(fiches: readonly Brasserie[]): string {
  return `${JSON.stringify({ ...entete(fiches), fichier: 'fiches.csv', colonnes: COLONNES_DU_CSV }, null, 1)}\n`
}

const CHAMPS: readonly (readonly [string, string])[] = [
  ['version, date', 'en tête du JSON et du GeoJSON, et dans fiches-csv.json pour le CSV : la version du format (voir « Quand le format change » plus bas), et le jour de la lecture la plus récente, toutes fiches confondues. Ce n’est pas le jour de publication'],
  ['id', 'l’identifiant de la fiche, donné une fois : il reste le même si la brasserie change de nom ou de commune'],
  ['nom, commune, departement, adresse', 'comme sur la fiche. Le département est un code, à lire comme un texte : « 01 », « 2A »'],
  ['latitude, longitude, precision', 'le point de la carte, et ce qu’il vaut : « address », à l’adresse vérifiée ; « centre », au centre de la commune selon l’IGN, pas à l’adresse de la brasserie ; « osm », le point placé sur OpenStreetMap, non vérifié sur place ; « commune », approximatif, parfois à plusieurs kilomètres du lieu'],
  ['categorie, categorie_libelle', `0 : « ${CATEGORIES[0]} » ; 1 : « ${CATEGORIES[1]} » ; 2 : « ${CATEGORIES[2]} » ; 3 : « ${CATEGORIES[3]} » ; 4 : « ${CATEGORIES[4]} »`],
  ['confiance', 'la qualité de la preuve sur ce qu’on peut faire sur place : solide, moyenne, faible ; vide en catégorie 0. Elle ne dit rien des horaires'],
  ['note', 'ce que la source dit, en quelques phrases écrites pour la fiche'],
  ['source', 'la page retenue pour dire ce qu’on peut faire sur place ; vide quand aucune ne l’est'],
  ['verifie_le', 'le jour de la dernière lecture de la fiche ; vide quand il n’a pas été noté. L’un peut être rempli sans l’autre : une source lue sans date, ou une lecture datée qui n’a retenu aucune source'],
  ['site, untappd, contact_source, contact_verifie_le', 'les liens de la brasserie, puis la page où ils ont été lus et le jour'],
  ['bieres', `les bières citées par une source. JSON : type, libelle, url ; CSV : les types, séparés par « ; ». Types : ${typeDeBiereSchema.options.join(', ')}`],
  ['horaires', 'JSON et GeoJSON seulement ; CSV : « horaires_connus », « oui » dès qu’une grille est connue, pour l’année ou une saison ; « non » quand rien n’est connu, ou seulement des fermetures datées. Voir « Lire les horaires » plus bas'],
  ['acces', 'l’entrée (« plain-pied » ou « marches »), et quand la source le dit le nombre de marches, une rampe (« fixe » ou « amovible »), les toilettes (« adaptees », « classiques », « aucune »), sous les clés entree, marches, rampe et toilettes ; puis la page et le jour de la lecture. Quand la page est sur le site de la brasserie, extrait recopie ses mots (JSON et GeoJSON) ; sans extrait, la page est sur acceslibre. Vide : aucune source lue. Un détail absent n’est pas un « non ». CSV : « acces_entree », « acces_toilettes », « acces_source », « acces_verifie_le ». Rien n’a été vérifié sur place'],
  ['cuisine', 'on y mange, dans les mots du site de la brasserie (extrait) ; puis la page et le jour de la lecture. Vide : son site n’a pas été lu là-dessus, ou n’en dit rien ; ce n’est pas un « non ». CSV : « cuisine_extrait », « cuisine_source », « cuisine_verifie_le »'],
  ['fermee', 'la source et la date d’une fermeture ; vide pour une brasserie en activité. CSV : « fermee_source », « fermee_verifie_le »'],
  ['page', 'la page de la brasserie, à l’adresse de son identifiant'],
  ['visite', 'si la brasserie se visite (possible : « oui », quand la page ne parle pas de réservation ; « sur-reservation » ; « non »), les mots de la page (extrait), puis la page et le jour de la lecture. Vide : pas encore renseigné, « note » peut en parler ; ce n’est pas un « non ». Une visite ne dit rien de la vente : lisez « categorie ». CSV : « visite_possible », « visite_extrait », « visite_source », « visite_verifie_le »'],
  ['osm, wikidata', 'la même brasserie sur OpenStreetMap (« node/123 », à lire après https://www.openstreetmap.org/) et sur Wikidata (« Q123 »), quand le rapprochement est sûr : numéro noté par nos lectures, même nom au même endroit, ou même site, au même endroit ou dans la même commune. Vide : pas de rapprochement sûr, ce n’est pas « elle n’y est pas »'],
]

export function pageDesDonnees(fiches: readonly Brasserie[]): string {
  const date = dateDesDonnees(fiches)
  const corps = `<h1>Les données ouvertes</h1>
<p>Les ${String(fiches.length)} fiches de brasseries de Mousse de Poche, à télécharger et à réutiliser${date === undefined ? '' : `, lues jusqu’au ${echapper(date.split('-').reverse().join('/'))}`}.</p>
<ul>
<li><a href="fiches.json" download>fiches.json</a> : tout, horaires compris</li>
<li><a href="fiches.csv" download>fiches.csv</a> : une ligne par brasserie, pour un tableur. UTF-8, séparateur virgule, point décimal : dans un tableur réglé en français, passez par l’import de texte plutôt que par un double-clic</li>
<li><a href="fiches-csv.json" download>fiches-csv.json</a> : ce que le CSV seul ne dit pas, sa version, sa date, sa licence et ses colonnes. Gardez-le avec lui</li>
<li><a href="fiches.geojson" download>fiches.geojson</a> : pour une carte</li>
</ul>
<p>Pour un assistant : <a href="../llms.txt">llms.txt</a> liste ces fichiers.</p>
<h2>Licence</h2>
<p>Ces fichiers sont sous <a href="${LICENCE.url}" rel="noopener noreferrer">Open Database License (ODbL) 1.0</a>, et le contenu de chaque fiche sous Database Contents License (DbCL) 1.0 : vous pouvez les copier, les modifier et les redistribuer, à trois conditions. Citer « ${echapper(ATTRIBUTION)} » ; garder sous ODbL une base dérivée rendue publique ; ne pas la verrouiller.</p>
<p>OpenStreetMap est cité parce qu’une partie des brasseries a été repérée grâce à lui. Une information reprise d’une source garde les droits de cette source. Les champs <code>acces</code> dont la source est une page d’acceslibre viennent de lui, qui publie ses données sous <a href="${LICENCE_D_ACCESLIBRE.url}" rel="noopener noreferrer">${LICENCE_D_ACCESLIBRE.nom}</a> : si vous reprenez ces champs, ajoutez « ${echapper(MENTION_ACCES)} ». Ceux dont la source est le site d’une brasserie n’en viennent pas : citez cette page. Les points OpenStreetMap que l’application ajoute à sa liste, non vérifiés, ne sont pas dans ces fichiers : ils se prennent à leur source.</p>
<h2>Ce que les fichiers ne disent pas</h2>
<ul>
<li>Aucun numéro de téléphone : il se lit sur la fiche de chaque brasserie. Dans une note, un numéro cité est remplacé par « [numéro : voir la fiche] ».</li>
<li>Ce qui n’est pas établi reste « À confirmer » (catégorie 0). Toutes les fiches n’ont pas de source : le champ est alors vide.</li>
<li>Les notes sont écrites pour la fiche : « ci-dessous » ou « la fiche » y renvoient à l’application.</li>
<li>Les horaires ne sont pas garantis : chaque bloc donne la page lue et le jour de la lecture.</li>
</ul>
<h2>Les champs</h2>
<dl>
${CHAMPS.map(([nom, sens]) => `<dt><code>${echapper(nom)}</code></dt><dd>${echapper(sens)}</dd>`).join('\n')}
</dl>
<h2>Lire les horaires</h2>
<p>Une fiche peut porter plusieurs blocs. Chacun dit sa <code>nature</code> : « accueil » (on y boit sur place) ou « vente » (on y achète) ; sa <code>source</code> et son <code>verifie_le</code> ; parfois une <code>periode</code> de l’année (<code>du</code> et <code>au</code>, en mois-jour, ces deux jours compris), une date <code>jusquau</code>, dernier jour où il vaut, et une <code>remarque</code>. Un bloc qui a à la fois <code>periode</code> et <code>jusquau</code> (une fermeture de fêtes) passe devant le bloc ordinaire de même nature, le temps qu’il vaut.</p>
<p>Une <code>periode</code> n’a pas d’année : elle revient chaque année, sauf si <code>jusquau</code> l’arrête. Elle peut passer le 1er janvier : <code>du</code> « 12-24 », <code>au</code> « 01-03 » va du 24 décembre au 3 janvier. Quand <code>du</code> est après <code>au</code>, c’est ce cas.</p>
<p>Pour chaque jour (<code>lun</code>, <code>mar</code>, <code>mer</code>, <code>jeu</code>, <code>ven</code>, <code>sam</code>, <code>dim</code>) : une liste de créneaux, par exemple <code>[["10:00", "19:00"]]</code> ; une liste vide, fermé ce jour-là ; le texte <code>"heures-non-precisees"</code>, ouvert sans que la source dise quand ; un jour absent, la source n’en dit rien. Un créneau dont la fin précède le début passe minuit : <code>["18:00", "00:30"]</code>.</p>
<h2>Quand le format change</h2>
<p>Version actuelle : ${String(VERSION_DU_SCHEMA)}, la même pour les trois fichiers. Lisez une colonne par son nom plutôt que par sa place, et ignorez ce que vous ne connaissez pas.</p>
<ul>
<li>Un champ nouveau ne change pas la version. Dans le CSV, sa colonne est ajoutée à la fin.</li>
<li>Un champ renommé, retiré, déplacé ou qui change de sens fait monter la version, et se lit ici.</li>
</ul>
<ul>
${VERSIONS.map(([n, quoi]) => `<li>Version ${String(n)}, ${echapper(quoi)}.</li>`).join('\n')}
</ul>
<p>Ajouté depuis, sans changer la version :</p>
<ul>
${AJOUTS.map((quoi) => `<li>${echapper(quoi)}.</li>`).join('\n')}
</ul>
<p>Une erreur dans une fiche ? Le champ <code>page</code> mène à sa page, qui dit comment la signaler.</p>`
  return gabaritDePage({
    chemin: `${DOSSIER_DES_DONNEES}/`,
    racine: '../',
    titre: 'Données ouvertes : les brasseries de Mousse de Poche en JSON, CSV et GeoJSON',
    description: `Les ${String(fiches.length)} fiches de brasseries artisanales de Mousse de Poche, sous licence ODbL : JSON, CSV et GeoJSON. Une fiche qui a une source la cite.`,
    corps,
  })
}

/** Les trois fichiers, le compagnon du CSV et leur page, d'après les fiches : une fonction pure, que les tests lisent sans build. */
export function fichiersDesDonnees(fiches: readonly Brasserie[]): PageEcrite[] {
  return [
    { chemin: `${DOSSIER_DES_DONNEES}/fiches.json`, contenu: exportJson(fiches) },
    { chemin: `${DOSSIER_DES_DONNEES}/fiches.csv`, contenu: exportCsv(fiches) },
    { chemin: `${DOSSIER_DES_DONNEES}/fiches-csv.json`, contenu: compagnonDuCsv(fiches) },
    { chemin: `${DOSSIER_DES_DONNEES}/fiches.geojson`, contenu: exportGeoJson(fiches) },
    { chemin: `${DOSSIER_DES_DONNEES}/index.html`, contenu: pageDesDonnees(fiches) },
  ]
}
