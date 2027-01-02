import { defautsDeLExtrait } from './acces-du-site'
import { estGrilleDatee } from './fermetures'
import { MOTIF_IDENTIFIANT } from './identifiant'
import { estLienWeb } from './lien'
import { defautsDeVisite } from './visite-regles'
import { z } from './zod'

// Zod est configuré sans compilation à la volée dans `./zod` (S24, S38).

// `/* @__PURE__ */ (() => …)()` : l'application n'emploie que quelques valeurs
// de ce fichier, et la fiche se valide au build. Ainsi marqués, les schémas
// d'une fiche restent hors du premier écran (S805, `poids.spec.ts`).

/**
 * Le schéma d'une brasserie, calqué sur `data/breweries.json` tel qu'il est.
 *
 * ## D'où vient chaque règle
 *
 * La forme a été relevée sur le fichier fourni par Cédric le 15/10 (166
 * lignes, toutes conformes). Rien n'a été inventé : chaque contrainte
 * ci-dessous correspond à ce que ces lignes montrent toutes.
 *
 * - `note` est un **texte de justification**, pas une note chiffrée. Le cahier
 *   des charges parle d'une « note et origine de cette note » : l'écart est
 *   inscrit dans `BACKLOG.md`, à trancher en S3, pas ici.
 * - `conf` vaut `solide`, `moyenne` ou `faible`, et **vide en catégorie 0**.
 *   Toutes les lignes lues respectent cet accord ; il est donc gardé.
 * - `src` est vide **seulement en catégorie 0** (« Aucune source fiable
 *   lue ») : une catégorie de vente affirmée sans source est refusée.
 * - `km`, une distance depuis Brignais que rien ne lisait, a quitté les
 *   fiches (S799, Cédric le 30/12) : l'application calcule la sienne
 *   (`core/distance.ts`). Les lignes du 15/10 le portent encore dans git ;
 *   la garde de `data/` l'ôte avant de les relire (`sansKm`).
 *
 * Le schéma est `strict` : un champ non décrit fait échouer la validation,
 * pour qu'aucun champ ne traverse l'application sans que personne l'ait lu.
 */

export { CATEGORIES } from './categories'

export const categorieSchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
])

/**
 * Qualité des preuves, pas une probabilité. Valeurs du fichier ; critères à
 * écrire dans `docs/DONNEES.md` (S3). Vide = aucune preuve évaluée.
 */
export const confianceSchema = /* @__PURE__ */ (() => z.enum(['solide', 'moyenne', 'faible', '']))()

/**
 * `commune` : point qui n'est pas l'adresse : ni un centre de commune, ni
 * un écart connu (mesuré en S59 : jusqu'à 14 km du centre, docs/PRECISION.md).
 * Ne jamais les présenter comme l'emplacement de l'établissement.
 * `osm` : point placé par un contributeur d'OpenStreetMap (S14, fiches
 * découvertes), ni une adresse vérifiée, ni un centre de commune ; pour un
 * bâtiment (« way »), Nominatim en donne le centre.
 */
/**
 * Où est le point d'une fiche :
 * - `address` : à l'adresse, vérifiée au géocodeur de l'IGN (S52) ;
 * - `centre` : au centre de la commune selon l'IGN (S268, Cédric le 18/10) ;
 * - `commune` : le point d'origine du fichier, non vérifié (généré par une IA,
 *   Cédric le 18/10), ou celui d'une fiche nouvelle des lots départementaux ;
 * - `osm` : posé par un contributeur d'OpenStreetMap ; un point de la couche, ou
 *   celui d'une fiche dont l'adresse n'a pas été trouvée (S557, décision #36).
 */
export const precisionSchema = /* @__PURE__ */ (() => z.enum(['address', 'centre', 'commune', 'osm']))()

export const typeDeBiereSchema = z.enum([
  'blonde',
  'lager',
  'blanche',
  'ipa',
  'ambree',
  'brune',
  'stout',
  'sour',
  'sans-alcool',
  'autre',
])

/**
 * Les types du filtre (S609, #50) : ceux de `data/`, et trois styles que les
 * libellés nomment souvent (`typesCherches`, `styles-de-biere.ts`).
 */
export const typeChercheSchema = z.enum([...typeDeBiereSchema.exclude(['autre']).options, 'triple', 'pale-ale', 'saison', 'autre'])

/**
 * Une URL qui part dans un `href`. Seuls `http:` et `https:` passent.
 *
 * Une regex sans ancre accepte `javascript:alert(1)#https://x` — trouvé par
 * mutation sur Sentiers (CLAUDE.md §6bis). On lit donc le protocole sur l'URL
 * analysée, et le préfixe écrit en tête (`estLienWeb`, S425).
 */
export const lienSchema = /* @__PURE__ */ (() => z.string().refine(estLienWeb, { error: 'lien http(s) attendu' }))()

/** Un lien vers une page d'untappd.com (ou www.untappd.com), rien d'autre. */
const lienUntappdSchema = /* @__PURE__ */ (() => lienSchema.refine(
  (valeur) => /^(www\.)?untappd\.com$/.test(new URL(valeur).hostname),
  { error: 'lien untappd.com attendu' },
))()

/**
 * Comment joindre la brasserie (S4). Chaque contact porte sa source et sa
 * date : un numéro sans origine ne passe pas. Seul un numéro que la
 * brasserie publie elle-même pour ses clients y entre (plan v2).
 */
/**
 * Un numéro qu'on peut proposer d'appeler : français, en paires, hors 08
 * (numéros spéciaux, souvent surtaxés). Une seule règle pour `contact.tel`
 * et pour les numéros cités dans la note (S382, §4ter).
 */
export const TELEPHONE_APPELABLE = /^0[1-79]( \d{2}){4}$/

export const contactSchema = /* @__PURE__ */ (() => z
  .object({
    /**
     * Numéro français en paires : « 04 72 50 88 53 ». Les 08 (numéros
     * spéciaux, souvent surtaxés) sont refusés : pas un bouton « Appeler »
     * vers un numéro payant (revue code S4). Un numéro d'outre-mer
     * passe : `lienTelephone` lui donne son indicatif (+262, +590…, #47).
     */
    tel: z
      .string()
      .regex(TELEPHONE_APPELABLE, 'numéro attendu au format « 04 72 50 88 53 », hors 08')
      .optional(),
    site: lienSchema.optional(),
    untappd: lienUntappdSchema.optional(),
    /**
     * La page lue est celle d'un office de tourisme ou d'un organisme public
     * du tourisme (S745, #257, Cédric le 28/12). Posé après lecture de la
     * page, jamais déduit de son nom de domaine.
     */
    officeDeTourisme: z.literal(true).optional(),
    /** La page où ces informations ont été lues. */
    source: lienSchema,
    verifieLe: z.iso.date(),
  })
  .strict()
  // Un contact vide afficherait « coordonnées lues le … » sur rien.
  .refine((c) => c.tel !== undefined || c.site !== undefined || c.untappd !== undefined, {
    error: 'un contact donne au moins un téléphone, un site ou un lien Untappd',
  })
  // La marque dit d'où vient le numéro : sans numéro, elle ne dit rien.
  .refine((c) => c.officeDeTourisme === undefined || c.tel !== undefined, {
    error: '« officeDeTourisme » ne se pose que sur un contact avec un téléphone',
  }))()

const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/

/**
 * Un créneau [ouverture, fermeture], au format 24 h. Une fermeture plus tôt
 * que l'ouverture veut dire **le lendemain** : « 17h-1h » s'écrit
 * ["17:00", "01:00"], « 17h-0h » ["17:00", "00:00"] (Platypus, Brasserie des
 * Roches — revue code S6). Seul le créneau nul est refusé.
 */
const creneauSchema = /* @__PURE__ */ (() => z
  .tuple([z.string().regex(HEURE), z.string().regex(HEURE)])
  .refine(([debut, fin]) => debut !== fin, { error: 'créneau nul' }))()

/** Un créneau qui passe minuit ne peut être que le dernier de la journée. */
const passeMinuit = ([debut, fin]: readonly [string, string]) => fin <= debut

/**
 * Un jour : ses créneaux, dans l'ordre et sans chevauchement ; `[]` = fermé ;
 * « heures-non-precisees » = ouvert, la source ne dit pas à quelle heure ;
 * absent = la source ne dit rien de ce jour.
 */
const jourSchema = /* @__PURE__ */ (() => z
  .union([
    z.array(creneauSchema).refine(
      (cr) =>
        cr.every((c, i) => {
          const suivant = cr[i + 1]
          if (suivant === undefined) return true
          return !passeMinuit(c) && c[1] <= suivant[0]
        }),
      { error: 'créneaux dans le désordre ou qui se chevauchent' },
    ),
    z.literal('heures-non-precisees'),
  ])
  .optional())()

/** Les jours de chaque mois, 29 février compris (une année bissextile). */
const JOURS_DU_MOIS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

/** « MM-JJ » : une date de l'année, sans l'année (S299). */
const moisJourSchema = /* @__PURE__ */ (() => z
  .string()
  .regex(/^\d{2}-\d{2}$/)
  .refine(
    (v) => {
      const [m = 0, j = 0] = v.split('-').map(Number)
      return m >= 1 && m <= 12 && j >= 1 && j <= (JOURS_DU_MOIS[m - 1] ?? 0)
    },
    { error: 'date « MM-JJ » impossible' },
  ))()

/**
 * La période de l'année où un bloc vaut (S299, issue #51), bornes comprises.
 * Elle peut passer le 1er janvier : du « 10-01 » au « 03-31 ».
 */
export const periodeSchema = /* @__PURE__ */ (() => z.object({ du: moisJourSchema, au: moisJourSchema }).strict())()

/** Le rang dans l'année (1 à 366) d'une date « MM-JJ ». */
export function rangDuJour(mmjj: string): number {
  const [m = 1, j = 1] = mmjj.split('-').map(Number)
  return JOURS_DU_MOIS.slice(0, m - 1).reduce((a, b) => a + b, 0) + j
}

/** Le second jour suit-il le premier dans l'année ? Le 28 et le 29 février précèdent tous deux le 1er mars. */
export function seSuivent(veille: string, lendemain: string): boolean {
  const ecart = (rangDuJour(lendemain) - rangDuJour(veille) + 366) % 366
  return ecart === 1 || (veille === '02-28' && lendemain === '03-01')
}

/** La période couvre-t-elle ce jour « MM-JJ » ? */
export function dansLaPeriode(periode: { du: string; au: string }, mmjj: string): boolean {
  // Une saison écrite « jusqu'au 28 février » couvre aussi le 29 des années
  // bissextiles : sinon ce jour tombait entre deux saisons (revue adverse S299).
  if (mmjj === '02-29' && periode.au === '02-28') return true
  const [d, a, x] = [rangDuJour(periode.du), rangDuJour(periode.au), rangDuJour(mmjj)]
  return d <= a ? x >= d && x <= a : x >= d || x <= a
}

/**
 * Un bloc d'horaires (S6) — **seulement quand une source les donne**, jamais
 * déduits du texte `note`. `nature` dit ce qu'il couvre : l'accueil du
 * public (bar, dégustation) ou la vente seule ; une brasserie peut avoir les
 * deux (Caribrew : vente en semaine, brewpub jeudi-samedi). `remarque` porte
 * ce que les créneaux ne savent pas dire (« fermée d'octobre à mai », « sur
 * rendez-vous »), affichée au-dessus du tableau (revue métier S6).
 */
const blocHorairesSchema = /* @__PURE__ */ (() => z
  .object({
    nature: z.enum(['accueil', 'vente']),
    lun: jourSchema,
    mar: jourSchema,
    mer: jourSchema,
    jeu: jourSchema,
    ven: jourSchema,
    sam: jourSchema,
    dim: jourSchema,
    remarque: z.string().trim().min(1).optional(),
    /**
     * S768 (#552) : remarque relue, qui ne met aucune heure en doute. Posée au
     * build (`marquerRemarques`), jamais écrite dans `data/` (un test le tient).
     */
    remarqueSimple: z.literal(true).optional(),
    /** Absente : le bloc vaut toute l'année (S299). */
    periode: periodeSchema.optional(),
    /**
     * Dernier jour où la source dit que ces horaires valent (S426, #429 :
     * « du 2 janvier au 31 décembre 2026 »). Absent : la source ne le dit pas.
     * Passé ce jour, le bloc ne compte plus (`blocDuJour`).
     */
    jusquau: z.iso.date().optional(),
    source: lienSchema,
    verifieLe: z.iso.date(),
  })
  .strict())()

/**
 * Un seul bloc par nature, sauf des blocs de saison (S299) : chacun a sa
 * période, et elles ne se chevauchent pas. Un jour n'a donc jamais deux
 * horaires de même nature. Exception (S578) : une grille datée, `periode` et
 * `jusquau`, peut recouvrir une grille ordinaire, qu'elle remplace le temps
 * qu'elle vaut (`blocDuJour`) ; jamais une autre grille datée.
 */
function blocsCompatibles(blocs: readonly { nature: string; periode?: { du: string; au: string } | undefined; jusquau?: string | undefined }[]): boolean {
  for (const cle of new Set(blocs.map((b) => `${b.nature} ${String(estGrilleDatee(b))}`))) {
    const memes = blocs.filter((b) => `${b.nature} ${String(estGrilleDatee(b))}` === cle)
    if (memes.length === 1) continue
    const periodes = memes.map((b) => b.periode)
    if (periodes.some((p) => p === undefined)) return false
    const jours = new Map<number, number>()
    for (const p of periodes) {
      if (p === undefined) continue
      for (let x = 1; x <= 366; x++) {
        const mmjj = moisJourDuRang(x)
        if (dansLaPeriode(p, mmjj)) jours.set(x, (jours.get(x) ?? 0) + 1)
      }
    }
    if ([...jours.values()].some((n) => n > 1)) return false
  }
  return true
}

function moisJourDuRang(x: number): string {
  let reste = x
  for (let m = 0; m < 12; m++) {
    const n = JOURS_DU_MOIS[m] ?? 0
    if (reste <= n) return `${String(m + 1).padStart(2, '0')}-${String(reste).padStart(2, '0')}`
    reste -= n
  }
  return '12-31'
}

export const horairesSchema = /* @__PURE__ */ (() => z
  .array(blocHorairesSchema)
  .min(1)
  .refine(blocsCompatibles, {
    error: 'un seul bloc par nature (accueil, vente), sauf des blocs de saison aux périodes distinctes',
  }))()

/**
 * L'entrée et les toilettes, d'après acceslibre (S701) ou le site de la
 * brasserie (S805, #613) : « site officiel ou acceslibre », Cédric le 04/12.
 * Rien que ce que la source affirme ; sans `toilettes`, elle n'en dit rien.
 */
export const accesSchema = /* @__PURE__ */ (() => z
  .object({
    entree: z.enum(['plain-pied', 'marches']),
    marches: z.number().int().min(1).optional(),
    rampe: z.enum(['fixe', 'amovible']).optional(),
    toilettes: z.enum(['adaptees', 'classiques', 'aucune']).optional(),
    /** Les mots du site ; absent quand la source est acceslibre, et seulement alors. */
    extrait: z.string().trim().min(1).optional(),
    source: lienSchema,
    verifieLe: z.iso.date(),
  })
  .strict()
  .refine((a) => !estLienWeb(a.source) || (a.extrait === undefined) === (hote(a.source) === 'acceslibre.beta.gouv.fr'), {
    error: 'l’accès se cite sur acceslibre, ou sur le site de la brasserie avec un `extrait`',
  })
  .superRefine((a, ctx) => {
    for (const d of a.extrait === undefined ? [] : defautsDeLExtrait(a, a.extrait)) ctx.addIssue({ code: 'custom', message: `l’extrait ne porte pas l’accès affirmé : ${d}` })
  })
  .refine((a) => a.entree === 'marches' || (a.marches === undefined && a.rampe === undefined), {
    error: 'une entrée de plain-pied n’a ni marche ni rampe',
  }))()

/**
 * On y mange (S780, #61, Cédric le 29/12) : les mots du site de la brasserie,
 * sa page et le jour. Le bloc n'existe que si le site le dit ; absent, la
 * fiche n'en dit rien.
 */
export const cuisineSchema = /* @__PURE__ */ (() => z
  .object({
    /** Recopié de la page : `controler` l'y relit. */
    extrait: z.string().trim().min(1),
    source: lienSchema,
    verifieLe: z.iso.date(),
  })
  .strict())()

/**
 * La brasserie se visite-t-elle (S415, #384, Cédric le 04/12) : ce qu'une page
 * publique en dit, ses mots et le jour. Absent : pas encore renseigné, jamais « non ».
 * Une visite ne change pas la catégorie de vente (leçon du 06/11).
 */
export const visiteSchema = /* @__PURE__ */ (() => z
  .object({
    /** `oui` : la page ne parle pas de réservation. */
    possible: z.enum(['oui', 'sur-reservation', 'non']),
    extrait: z.string().trim().min(1),
    source: lienSchema,
    verifieLe: z.iso.date(),
  })
  .strict()
  .superRefine((v, ctx) => {
    for (const message of defautsDeVisite(v)) ctx.addIssue({ code: 'custom', message, path: ['extrait'] })
  }))()

/**
 * Les hôtes partagés par des milliers de pages : y être ne dit pas qu'on est
 * sur le site d'une brasserie (revue adverse S261).
 */
export const PLATEFORMES: ReadonlySet<string> = new Set(['facebook.com', 'instagram.com', 'untappd.com', 'linktr.ee', 'sites.google.com'])

/** Vide pour ce qui n'est pas une adresse : `lienSchema` le refuse déjà, avec son message (S809). */
export const hote = (url: string) => (estLienWeb(url) ? new URL(url).hostname.replace(/^www\./, '') : '')

/** Une page du site que la fiche donne pour celui de la brasserie (S780, S805). */
const surSonSite = (source: string, site: string | undefined) => site !== undefined && hote(source) === hote(site) && !PLATEFORMES.has(hote(source))

export const biereSchema = /* @__PURE__ */ (() => z
  .object({
    type: typeDeBiereSchema,
    /** Libellé affiché ; obligatoire pour `autre`, qui ne dit rien seul. */
    libelle: z.string().min(1).optional(),
    /** Page de la bière (site officiel) ou fiche d'annuaire. Absent = « pas de page à lier ». */
    url: lienSchema.optional(),
  })
  .strict()
  .refine((b) => b.type !== 'autre' || b.libelle !== undefined, {
    error: 'un type « autre » doit porter un libellé',
  }))()

/**
 * L'objet nu, sans les règles croisées : sert à décrire une partie d'une
 * fiche (une proposition de curation, S11), que Zod refuse de découper sur
 * un schéma raffiné. Les règles croisées s'appliquent ensuite à la fiche
 * entière, par `brasserieSchema`.
 */
/**
 * Un département de métropole : deux chiffres, ou 2A / 2B. Écrit une fois
 * (S359, CLAUDE.md §4) : la fiche, le lot départemental et la couche OSM le
 * reprennent.
 */
export const MOTIF_DEPARTEMENT = '\\d{2}|2[AB]'

/** Un objet d'OpenStreetMap et un élément de Wikidata, comme ces sites les écrivent (S412). */
const MOTIF_OSM = /^(node|way|relation)\/[1-9]\d*$/
export const MOTIF_WIKIDATA = /^Q[1-9]\d*$/

export const brasserieObjetSchema = /* @__PURE__ */ (() => z
  .object({
    /**
     * L'identifiant figé (S492, #192). Absent des lignes d'avant le lot
     * `s490-identifiants`, que la garde de `data/` rejoue depuis le fichier
     * du 15/10 : le schéma le laisse donc facultatif, et c'est le build qui
     * l'exige de chaque fiche publiée (`fichesSansIdentifiant`).
     */
    id: z.string().regex(MOTIF_IDENTIFIANT, 'identifiant attendu : « 69-brignais-ninkasi-brignais »').optional(),
    n: z.string().trim().min(1),
    c: z.string().trim().min(1),
    d: z.string().regex(new RegExp(`^(${MOTIF_DEPARTEMENT})$`), 'département attendu (ex. « 69 »)'),
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    cat: categorieSchema,
    conf: confianceSchema,
    /** Justification du statut ; en catégorie 0, c'est la raison affichée. */
    note: z.string().trim().min(1),
    addr: z.string().trim().min(1),
    src: z.union([lienSchema, z.literal('')]),
    coordPrecision: precisionSchema,
    beers: z.array(biereSchema),
    directoryUrl: lienSchema.optional(),
    /**
     * Date de la dernière vérification (AAAA-MM-JJ). Absente des 166 lignes
     * fournies le 15/10 (la fiche dit alors « non renseignée ») ; remplie
     * par la curation (S11 et suivants, dans `data/` depuis S266), jamais
     * devinée.
     */
    verifieLe: z.iso.date().optional(),
    contact: contactSchema.optional(),
    horaires: horairesSchema.optional(),
    acces: accesSchema.optional(),
    cuisine: cuisineSchema.optional(),
    visite: visiteSchema.optional(),
    /**
     * Fermée (décision #35, `docs/DECISIONS.md`) : la source qui le dit, et
     * quand on l'a lue. Une fiche fermée sort de la liste par défaut et
     * reste trouvable par son nom. Marquer une fiche fermée est une ligne de
     * `data/` : un lot, accepté par Cédric (CLAUDE.md §0).
     */
    fermee: z.object({ source: lienSchema, verifieLe: z.iso.date() }).strict().optional(),
    /**
     * La même brasserie sur OpenStreetMap (« node/123 ») et sur Wikidata
     * (S412, #381), quand le rapprochement est sûr :
     * `core/identifiants-externes.ts`. Absent n'est pas « elle n'y est pas ».
     */
    osm: z.string().regex(MOTIF_OSM, 'objet attendu : « node/123 »').optional(),
    wikidata: z.string().regex(MOTIF_WIKIDATA, 'élément attendu : « Q123 »').optional(),
  })
  .strict())()

export const brasserieSchema = /* @__PURE__ */ (() => brasserieObjetSchema
  .refine((b) => b.cat === 0 || b.src !== '', {
    error: 'une catégorie de vente affirmée (1 à 4) exige une source',
    path: ['src'],
  })
  .refine((b) => (b.cat === 0) === (b.conf === ''), {
    error: 'la confiance est vide en catégorie 0, et seulement en catégorie 0',
    path: ['conf'],
  })
  .refine((b) => b.cuisine === undefined || b.cat === 1 || b.cat === 4, {
    error: '« cuisine » ne se pose que là où l’on consomme sur place (catégories 1 et 4)',
    path: ['cuisine'],
  })
  .refine((b) => b.cuisine === undefined || surSonSite(b.cuisine.source, b.contact?.site), {
    error: 'la cuisine se cite sur le site de la brasserie (`contact.site`)',
    path: ['cuisine'],
  })
  .refine((b) => b.acces?.extrait === undefined || surSonSite(b.acces.source, b.contact?.site), {
    error: 'un accès cité hors d’acceslibre l’est sur le site de la brasserie (`contact.site`)',
    path: ['acces'],
  }))()

/**
 * Les noms sont uniques : l'application choisit une brasserie par son nom
 * (liste, carte, clé React). Vrai des 166 lignes au 15/10 ; la règle le
 * garde pour la suite (revue adverse du 15/10).
 */
export const brasseriesSchema = /* @__PURE__ */ (() => z.array(brasserieSchema).superRefine((lignes, ctx) => {
  const vus = new Map<string, number>()
  // Deux fiches n'ont jamais le même `id` (S492) : c'est l'adresse de leur page.
  const ids = new Map<string, number>()
  const objets = new Map<string, number>()
  lignes.forEach((b, i) => {
    const avant = vus.get(b.n)
    if (avant !== undefined) {
      ctx.addIssue({ code: 'custom', path: [i, 'n'], message: `nom déjà utilisé ligne ${String(avant)}` })
    } else {
      vus.set(b.n, i)
    }
    const memeObjet = b.osm === undefined ? undefined : objets.get(b.osm)
    if (memeObjet !== undefined) ctx.addIssue({ code: 'custom', path: [i, 'osm'], message: `objet OpenStreetMap déjà pris ligne ${String(memeObjet)}` })
    else if (b.osm !== undefined) objets.set(b.osm, i)
    if (b.id === undefined) return
    const memeId = ids.get(b.id)
    if (memeId !== undefined) {
      ctx.addIssue({ code: 'custom', path: [i, 'id'], message: `identifiant déjà utilisé ligne ${String(memeId)}` })
    } else {
      ids.set(b.id, i)
    }
  })
}))()

/**
 * Les fiches publiées sans `id` (S492) : le build s'arrête sur elles
 * (`build/valider-donnees.ts`), les pages statiques aussi. Vide une fois le
 * lot `s490-identifiants` appliqué, et le reste : une fiche nouvelle reçoit
 * le sien en entrant (`appliquerLot`).
 */
export function fichesSansIdentifiant(brasseries: readonly Pick<Brasserie, 'id' | 'n'>[]): string[] {
  return brasseries.filter((b) => b.id === undefined).map((b) => b.n)
}

export type Brasserie = z.infer<typeof brasserieSchema>
export type Categorie = z.infer<typeof categorieSchema>

/**
 * Valide un contenu de fichier et rend un message lisible par ligne fautive.
 * Partagé par le plugin de build et les tests : une seule règle (§4).
 */
export function validerBrasseries(
  donnees: unknown,
): { ok: true; brasseries: Brasserie[] } | { ok: false; erreurs: string[] } {
  const resultat = brasseriesSchema.safeParse(donnees)
  if (resultat.success) return { ok: true, brasseries: resultat.data }
  const erreurs = resultat.error.issues.map((issue) => {
    const chemin = issue.path.map(String).join('.')
    return `${chemin === '' ? '(racine)' : chemin} : ${issue.message}`
  })
  return { ok: false, erreurs }
}
