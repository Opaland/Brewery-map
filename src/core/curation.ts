import { fermetureDatee } from './fermetures'
import { estUnObjetOsm, urlObjetOsm } from './position-osm'
import { normaliser } from './recherche'
import { z } from './zod'
import { CATEGORIES, ORDRE_CATEGORIES } from './categories'
import { distanceKm, kmFr, type Point } from './distance'
import { formaterCreneaux } from './horaires'
import { adresseDeRue } from './fiche'
import { departementDuCodePostal } from './code-postal'
import { identifiantDAdresse } from './adresse-de-page'
import { identifiantDeFiche } from './identifiant'
import {
  seSuivent,
  brasserieObjetSchema,
  brasserieSchema,
  brasseriesSchema,
  lienSchema,
  PLATEFORMES,
  validerBrasseries,
  type Brasserie,
} from './schema'

/**
 * La curation (S11) : des **propositions**, jamais des écritures. Un agent
 * lit les sources et propose ; Cédric accepte ou refuse chaque proposition
 * par son numéro ; seules les acceptées entrent dans `data/` (CLAUDE.md §0).
 *
 * Ce module ne lit ni n'écrit aucun fichier : il valide un lot, le rend
 * lisible, et calcule le fichier qui résulterait des numéros acceptés.
 */


/**
 * Un déménagement (S322) : une adresse de rue avec son code postal, dont le
 * département est `d` (revue adverse S322 : « Marlhes (69) » passait).
 */
function demenagementCoherent(c: { c?: string | undefined; d?: string | undefined; addr?: string | undefined }): boolean {
  if (c.c === undefined || c.d === undefined || c.addr === undefined) return false
  const cp = /\b(\d{5})\b/.exec(c.addr)?.[1]
  return cp !== undefined && departementDuCodePostal(cp) === c.d && adresseDeRue({ addr: c.addr, c: c.c })
}

/**
  * Les champs qu'une proposition peut changer. Exclus (revue code S11) :
 * - le nom `n` : c'est la clé des favoris et du carnet ;
 * - la commune `c` et le département `d` seuls : un déménagement (S322,
 *   Cédric le 20/10) les change ensemble, avec l'adresse et une position
 *   entière dans la nouvelle commune (à l'adresse, ou à son centre IGN) ;
 * - une coordonnée seule : la position (`lat`, `lon`, `coordPrecision`) se
 *   propose entière, jamais vers un point communal d'origine (S52, Cédric le
 *   17/10 : « la localisation ne correspond pas à l'adresse sur la carte ») ;
 * - `verifieLe` : c'est la date de la proposition qui s'écrit ; un champ à
 *   part affichait une date dans le diff et en écrivait une autre.
 */
const changementsSchema = brasserieObjetSchema
  .omit({ n: true, verifieLe: true })
  .partial()
  .refine((c) => Object.keys(c).length > 0, { error: 'une proposition change au moins un champ' })
  .refine(
    (c) => [c.lat, c.lon, c.coordPrecision].every((v) => v === undefined) || [c.lat, c.lon, c.coordPrecision].every((v) => v !== undefined),
    { error: 'une position se propose entière : lat, lon et coordPrecision' },
  )
    .refine((c) => c.coordPrecision !== 'commune', { error: 'une proposition ne ramène pas une fiche à une position communale' })
  .refine(
    (c) =>
      (c.c === undefined && c.d === undefined) ||
      (demenagementCoherent(c) && (c.coordPrecision === 'address' || c.coordPrecision === 'centre')),
    { error: 'un déménagement change ensemble la commune, le département, l’adresse de rue (code postal du département) et la position (address ou centre)' },
  )
  // Un point d'OpenStreetMap (S557, décision #36) : la position seule. Ni une
  // catégorie ni une note n'ont l'objet OSM pour preuve.
  .refine((c) => c.coordPrecision !== 'osm' || Object.keys(c).length === 3, { error: 'un point « osm » se propose seul : lat, lon et coordPrecision' })
  // L'`id` (S492) se donne seul : glissé dans une autre proposition, il
  // passerait sous les sources et l'extrait d'une autre affirmation.
  .refine((c) => c.id === undefined || Object.keys(c).length === 1, { error: 'un identifiant se propose seul' })
  // De même pour ceux d'OpenStreetMap et de Wikidata (S412) : l'objet en est la seule preuve.
  .refine((c) => (c.osm === undefined && c.wikidata === undefined) || (c.osm !== undefined && Object.keys(c).every((k) => k === 'osm' || k === 'wikidata')), {
    error: '« osm » se propose seul, ou avec le « wikidata » que l’objet porte',
  })

export const propositionSchema = z
  .object({
    /** La fiche visée, par son nom exact. */
    n: z.string().min(1),
    changements: changementsSchema,
    /** Date de lecture des sources ; devient `verifieLe` de la fiche. */
    verifieLe: z.iso.date(),
    sources: z.array(lienSchema).min(1),
    /** Le passage lu, recopié : ce qui permet à Cédric de juger sans rouvrir la page. */
    extrait: z.string().trim().min(1),
    /**
     * Ce que le vérificateur a écarté, et pourquoi (deux numéros sur la page,
     * sources contradictoires) : affiché à Cédric, qui peut choisir autrement
     * (revue métier S11).
     */
    choix: z.string().trim().min(1).optional(),
    /** Le numéro de l'issue « Signalement : » d'où vient la proposition, s'il y en a une. */
    signalement: z.number().int().positive().optional(),
  })
  .strict()

/**
 * Une fiche sans son `km` (S799, #622). Le fichier du 15/10 et les fiches
 * nouvelles des lots écrits avant le 30/12 en portent un ; leur empreinte est
 * fixée, on ne les réécrit donc pas : le champ s'ôte à la lecture.
 */
export function sansKm(fiche: unknown): unknown {
  if (typeof fiche !== 'object' || fiche === null || Array.isArray(fiche)) return fiche
  return Object.fromEntries(Object.entries(fiche).filter(([cle]) => cle !== 'km'))
}

/**
 * Une fiche nouvelle (S14, découverte) : entière, valide au schéma une fois
 * datée de `verifieLe`, avec ses sources et l'extrait lu. Elle n'entre dans
 * `data/` qu'acceptée, comme une proposition, et se numérote après elles.
 */
export const ajoutSchema = z
  .object({
    fiche: z.preprocess(sansKm, brasserieObjetSchema.omit({ verifieLe: true })),
    verifieLe: z.iso.date(),
    sources: z.array(lienSchema).min(1),
    extrait: z.string().trim().min(1),
    choix: z.string().trim().min(1).optional(),
  })
  .strict()
  .refine((a) => brasserieSchema.safeParse({ ...a.fiche, verifieLe: a.verifieLe }).success, {
    error: 'la fiche ajoutée ne passe pas le schéma d’une brasserie',
  })
  // L'`id` n'est pas une affirmation du vérificateur (S492) : il se calcule à l'entrée.
  .refine((a) => a.fiche.id === undefined, { error: 'une fiche nouvelle ne porte pas d’identifiant : il lui est donné à son entrée dans data/' })
  // Ils ont leur lot, que `controler` relit sur l'objet (S412, `outils/identifiants-osm.ts`).
  .refine((a) => a.fiche.osm === undefined && a.fiche.wikidata === undefined, { error: '« osm » et « wikidata » se donnent par leur propre lot, pas dans une fiche nouvelle' })
  // Le centre IGN cite sa requête de commune, comme pour une proposition (S269).
  .refine((a) => a.fiche.coordPrecision !== 'centre' || a.sources.some(estUneRequeteDeCommune), {
    error: 'une fiche nouvelle au centre IGN cite une requête de commune au géocodeur (type=municipality)',
  })
  // Même règle que pour une proposition (S261) : le contact cite une page lue, ce jour-là.
  .superRefine((a, ctx) => {
    for (const message of blocsMalPrisDesSources(blocsDates(a.fiche), a.sources, a.verifieLe)) {
      ctx.addIssue({ code: 'custom', message })
    }
  })

export type Ajout = z.infer<typeof ajoutSchema>

/**
 * Ce qui s'écrit dans la fiche comme preuve doit être la preuve lue (revue
 * code S11) : toute source écrite (`src`, `contact.source`,
 * `horaires[].source`) est une des `sources` de la proposition, et toute
 * date écrite est sa `verifieLe`. Sinon Cédric jugerait sur une page et la
 * fiche en citerait une autre.
 */
/** Le géocodeur de la Géoplateforme (IGN, Base Adresse Nationale). */
export const GEOCODEUR = 'https://data.geopf.fr/geocodage/search?'

/** Une requête du centre d'une commune au géocodeur de l'IGN (S268). */
export function estUneRequeteDeCommune(url: string): boolean {
  return url.startsWith(GEOCODEUR) && new URL(url).searchParams.get('type') === 'municipality'
}

function preuvesCoherentes(p: Proposition): string[] {
  const erreurs: string[] = []
  const lues = new Set(p.sources)
  const { src } = p.changements
    if (src !== undefined && src !== '' && !lues.has(src)) erreurs.push('src n’est pas une des sources lues')
  // Une position « à l'adresse » vient du géocodeur de l'IGN (S52) : sa
  // requête est une des sources, pour que la position se rejoue.
  if (p.changements.coordPrecision === 'address' && !p.sources.some((u) => u.startsWith(GEOCODEUR))) {
    erreurs.push('une position « address » cite le géocodeur parmi ses sources')
  }
  // Le centre IGN d'une commune (S268) : une requête de commune au géocodeur.
  if (p.changements.coordPrecision === 'centre' && !p.sources.some(estUneRequeteDeCommune)) {
    erreurs.push('une position « centre » cite une requête de commune au géocodeur (type=municipality)')
  }
  // Le point d'OpenStreetMap (S557) : l'objet, lu sur l'API, que `controler` relit.
  if (p.changements.coordPrecision === 'osm' && !(p.sources.length === 1 && p.sources.every(estUnObjetOsm))) {
    erreurs.push('une position « osm » a pour seule source son objet sur l’API d’OpenStreetMap (urlObjetOsm)')
  }
  const { osm } = p.changements
  if (osm !== undefined && p.sources.join() !== urlObjetOsm(osm)) erreurs.push('« osm » a pour seule source son objet sur l’API d’OpenStreetMap (urlObjetOsm)')
  erreurs.push(...blocsMalPrisDesSources(blocsDates(p.changements), p.sources, p.verifieLe))
  return erreurs
}

type BlocDate = { source: string; verifieLe: string }

const BLOCS_SEULS = ['contact', 'acces', 'cuisine', 'visite'] as const

function blocsDates(o: { [cle in (typeof BLOCS_SEULS)[number]]?: BlocDate | undefined } & { horaires?: readonly BlocDate[] | undefined }): { nom: string; b: BlocDate }[] {
  return [...BLOCS_SEULS.flatMap((nom) => (o[nom] === undefined ? [] : [{ nom, b: o[nom] }])), ...(o.horaires ?? []).map((b, i) => ({ nom: `horaires.${String(i)}`, b }))]
}

/**
 * La garde commune aux propositions et aux fiches nouvelles (S261, CLAUDE.md
 * §4) : chaque bloc daté (contact, horaires) cite une des sources lues, et
 * porte la date de la lecture.
 */
function blocsMalPrisDesSources(blocs: readonly { nom: string; b: BlocDate }[], sources: readonly string[], verifieLe: string): string[] {
  const lues = new Set(sources)
  const erreurs: string[] = []
  for (const { nom, b } of blocs) {
    if (!lues.has(b.source)) erreurs.push(`${nom}.source n’est pas une des sources lues`)
    if (b.verifieLe !== verifieLe) erreurs.push(`${nom}.verifieLe diffère de la date de la lecture`)
  }
  return erreurs
}

/**
 * Le retrait d'une fiche (S298, Cédric le 19/10 : « oui, retire les 29
 * fiches sans trace »). Jamais accepté par la règle du 18/10 : seulement sur
 * l'accord écrit de Cédric, rejoué par la garde de `data/`.
 */
export const retraitSchema = z
  .object({
    n: z.string().min(1),
    raison: z.string().trim().min(1),
    // Un retrait affirme « il n'y a pas de brasserie » : il dit où cela a
    // été cherché (revue adverse S298).
    sources: z.array(lienSchema).min(1),
    verifieLe: z.iso.date(),
    /**
     * Le nom de la fiche qu'elle devient (S811, #192) : une fiche du fichier
     * qui la réunit, ou une fiche nouvelle du même lot qui la renomme. Le
     * carnet et les liens suivent (`noms-de-data.ts`). Absent : personne ne
     * la remplace.
     */
    devient: z.string().min(1).optional(),
  })
  .strict()

export type Retrait = z.infer<typeof retraitSchema>

export const lotSchema = z
  .object({
    lot: z.string().min(1),
    propositions: z.array(propositionSchema),
    /**
     * Toutes les fiches revues par ce lot, avec ou sans proposition : le lot
     * suivant les passe (S13 — sans cela, les fiches revues sans résultat,
     * que `data/` ne garde pas, revenaient au lot suivant).
     */
    revues: z.array(z.string().min(1)).optional(),
    ajouts: z.array(ajoutSchema).optional(),
    retraits: z.array(retraitSchema).optional(),
  })
  .strict()
  .refine((l) => l.revues === undefined || l.propositions.every((p) => sansRelecture(p) || l.revues?.includes(p.n)), {
    error: 'chaque fiche proposée figure dans « revues »',
  })

export type Proposition = z.infer<typeof propositionSchema>
export type Lot = z.infer<typeof lotSchema>

/**
 * Une proposition qui ne fait que donner son `id` à une fiche (S492) :
 * personne n'a relu la fiche, elle ne compte donc pas parmi les « revues ».
 */
export function donneUnIdentifiant(p: { changements: { id?: string | undefined } }): boolean {
  return p.changements.id !== undefined
}

/** Ni un `id`, ni un objet OpenStreetMap (S412) ne disent que quelqu'un a relu la fiche. */
const sansRelecture = (p: { changements: { id?: string | undefined; osm?: string | undefined } }): boolean => donneUnIdentifiant(p) || p.changements.osm !== undefined

/** Les fiches qu'un lot a revues : son champ `revues`, ou à défaut ses propositions, hors celles qui ne donnent qu'un identifiant. */
export function revuesDuLot(lot: Pick<Lot, 'propositions' | 'revues'>): string[] {
  return lot.revues ?? lot.propositions.filter((p) => !sansRelecture(p)).map((p) => p.n)
}

/**
 * Les numéros d'un lot : ses propositions, puis ses fiches nouvelles, puis
 * ses retraits (S298). Une seule fonction pour l'outil, la règle et la garde
 * (CLAUDE.md §4).
 */
export function numerosDuLot(lot: Pick<Lot, 'propositions' | 'ajouts' | 'retraits'>): number {
  return lot.propositions.length + (lot.ajouts ?? []).length + (lot.retraits ?? []).length
}

/** Le nom de la fiche que vise le numéro `k` (à partir de 1), ou `undefined`. */
export function nomDuNumero(lot: Pick<Lot, 'propositions' | 'ajouts' | 'retraits'>, k: number): string | undefined {
  const p = lot.propositions.length
  const a = (lot.ajouts ?? []).length
  if (k <= p) return lot.propositions.at(k - 1)?.n
  if (k <= p + a) return (lot.ajouts ?? []).at(k - 1 - p)?.fiche.n
  return (lot.retraits ?? []).at(k - 1 - p - a)?.n
}

/** `aujourdhui` (AAAA-MM-JJ) : une vérification ne peut pas être datée du futur. */
export function lireLot(
  brut: unknown,
  aujourdhui: string,
): { ok: true; lot: Lot } | { ok: false; erreurs: string[] } {
  const r = lotSchema.safeParse(brut)
  if (!r.success) {
    return {
      ok: false,
      erreurs: r.error.issues.map((i) => `${i.path.map(String).join('.') || '(racine)'} : ${i.message}`),
    }
  }
  const erreurs = r.data.propositions.flatMap((p, i) => {
    const e = preuvesCoherentes(p)
    if (p.verifieLe > aujourdhui) e.push(`vérification datée du futur (${p.verifieLe})`)
    return e.map((m) => `proposition ${String(i + 1)} (${p.n}) : ${m}`)
  })
  return erreurs.length > 0 ? { ok: false, erreurs } : { ok: true, lot: r.data }
}

/**
 * Les champs qui portent leur propre date de lecture. Changés seuls, ils ne
 * datent pas la fiche : sa « Vérifiée le » couvre ce qui n'a pas de date à
  * soi — statut, confiance, note, source, adresse, bières (docs/DONNEES.md).
 * Une position seule non plus (S52) : la catégorie n'a pas été revue. Un
 * `id` non plus (S492) : personne n'a relu la fiche.
 * Revue métier S11 : un téléphone ajouté faisait lire « vérifiée le 16/10 »
 * sur une catégorie que personne n'avait revue.
 */
const DATES_PROPRES = new Set(['contact', 'horaires', 'acces', 'cuisine', 'visite', 'osm', 'wikidata', 'lat', 'lon', 'coordPrecision', 'id'])

/**
 * Le fichier qui résulterait des propositions acceptées (numérotées à partir
 * de 1, dans l'ordre du lot). Les autres lignes sont rendues telles quelles,
 * dans le même ordre. Le résultat passe par `validerBrasseries` : une
 * acceptation qui casserait une règle du schéma est refusée en entier.
 */
export function appliquerLot(
  brasseries: readonly Brasserie[],
  lot: Lot,
  acceptees: ReadonlySet<number>,
): { ok: true; brasseries: Brasserie[] } | { ok: false; erreurs: string[] } {
  const erreurs: string[] = []
  const ajouts = lot.ajouts ?? []
  const total = numerosDuLot(lot)
  for (const numero of acceptees) {
    if (!Number.isInteger(numero) || numero < 1 || numero > total) {
      erreurs.push(`proposition ${String(numero)} : n'existe pas dans le lot`)
    }
  }
  // Une fiche acceptée n'entre pas avec la précision des points
  // OpenStreetMap : elle s'afficherait « non vérifiée » (revue
  // d'architecture S295). Un ajout venu d'OSM se place d'abord au centre IGN
  // ou à son adresse.
  ajouts.forEach((a, i) => {
    const numero = lot.propositions.length + i + 1
    if (acceptees.has(numero) && a.fiche.coordPrecision === 'osm') {
      erreurs.push(`proposition ${String(numero)} (${a.fiche.n}) : « osm » est réservé à la couche OpenStreetMap ; la placer au centre IGN ou à son adresse`)
    }
  })
  const parNom = new Map<string, Proposition>()
  lot.propositions.forEach((p, i) => {
    if (!acceptees.has(i + 1)) return
    const visee = brasseries.find((b) => b.n === p.n)
    if (visee === undefined) {
      erreurs.push(`proposition ${String(i + 1)} : aucune fiche « ${p.n} »`)
    } else if (donneUnIdentifiant(p) && visee.id !== undefined) {
      // Figé (S492, Cédric le 26/12 : « jamais recalculé »).
      erreurs.push(`proposition ${String(i + 1)} : « ${p.n} » a déjà son identifiant (${visee.id}), qui ne change jamais`)
    } else if (parNom.has(p.n)) {
      erreurs.push(`proposition ${String(i + 1)} : « ${p.n} » est déjà visée par une autre acceptée`)
    } else {
      parNom.set(p.n, p)
    }
  })
  // S298 : un retrait vise une fiche du fichier, que rien d'autre n'accepte
  // dans le même lot.
  const retires = new Set<string>()
  // Retirer et rajouter le même nom réécrirait la ligne sous le nom de
  // « retrait » (revue adverse S298).
  const nomsAjoutes = new Set(ajouts.filter((_, i) => acceptees.has(lot.propositions.length + i + 1)).map((a) => a.fiche.n))
  ;(lot.retraits ?? []).forEach((r, i) => {
    const numero = lot.propositions.length + ajouts.length + i + 1
    if (!acceptees.has(numero)) return
    if (!brasseries.some((b) => b.n === r.n)) erreurs.push(`proposition ${String(numero)} : aucune fiche « ${r.n} » à retirer`)
    else if (parNom.has(r.n) || retires.has(r.n) || nomsAjoutes.has(r.n)) erreurs.push(`proposition ${String(numero)} : « ${r.n} » est déjà visée par une autre acceptée`)
    else retires.add(r.n)
  })
  // S811 : une fiche qui devient une autre. L'une sans l'autre ferait un
  // doublon, ou un carnet qui ne mène nulle part.
  const remplacees = new Map<string, string>()
  ;(lot.retraits ?? []).forEach((r, i) => {
    if (r.devient === undefined) return
    const numero = lot.propositions.length + ajouts.length + i + 1
    const deja = brasseries.some((b) => b.n === r.devient)
    if (!acceptees.has(numero)) {
      const k = lot.propositions.length + ajouts.findIndex((a) => a.fiche.n === r.devient) + 1
      if (!deja && nomsAjoutes.has(r.devient)) erreurs.push(`proposition ${String(k)} (${r.devient}) : remplace « ${r.n} » ; accepter aussi le retrait n° ${String(numero)}`)
    } else if (!nomsAjoutes.has(r.devient) && (!deja || retires.has(r.devient))) {
      erreurs.push(`proposition ${String(numero)} : « ${r.n} » deviendrait « ${r.devient} », qui n’est pas une fiche`)
    } else if (!deja && !remplacees.has(r.devient)) remplacees.set(r.devient, r.n)
  })
  // Un nom sans lettre ni chiffre ne donnerait que « 69-lyon » pour `id`
  // (revue adverse S492) : la fiche est refusée, nommée.
  ajouts.forEach((a, i) => {
    const numero = lot.propositions.length + i + 1
    if (acceptees.has(numero) && identifiantDAdresse(a.fiche.n) === '') {
      erreurs.push(`proposition ${String(numero)} (${a.fiche.n}) : ce nom ne donne aucun identifiant`)
    }
  })
  if (erreurs.length > 0) return { ok: false, erreurs }

  const modifiees = brasseries.filter((b) => !retires.has(b.n)).map((b) => {
    const p = parNom.get(b.n)
    if (p === undefined) return b
    const dateeFiche = Object.keys(p.changements).some((c) => !DATES_PROPRES.has(c))
    return { ...b, ...p.changements, ...(dateeFiche ? { verifieLe: p.verifieLe } : {}) }
  })
  // Les ajouts acceptés vont en fin de fichier : aucune ligne existante ne bouge.
  // Dès que le fichier porte des `id` (S492), une fiche qui entre reçoit le
  // sien ; avant le lot des identifiants, le rejeu de la garde n'en pose aucun.
  const avecIdentifiants = modifiees.length > 0 && modifiees.every((b) => b.id !== undefined)
  // Les `id` des fiches que ce lot retire restent pris : une homonyme qui
  // entre avec lui n'hérite pas de leur adresse (revue adverse S492).
  const pris = new Set([...brasseries, ...modifiees].flatMap((b) => (b.id === undefined ? [] : [b.id])))
  const nouvelles = ajouts
    .filter((_, i) => acceptees.has(lot.propositions.length + i + 1))
    .map((a) => {
      const fiche = { ...a.fiche, verifieLe: a.verifieLe }
      if (!avecIdentifiants) return fiche
      // Une fiche renommée garde le sien, et l'adresse de sa page (S811).
      const ancien = remplacees.get(fiche.n)
      const id = brasseries.find((b) => b.n === ancien)?.id ?? identifiantDeFiche(fiche, pris)
      pris.add(id)
      return { id, ...fiche }
    })
  const resultat = [...modifiees, ...nouvelles]
  const v = validerBrasseries(resultat)
  if (!v.ok) {
    // Une erreur sur une ligne ajoutée cite le numéro du lot, pas le rang
    // dans le fichier (« 169.n » ne disait rien à Cédric, revues S14).
    const numerosAjoutes = ajouts
      .map((a, i) => ({ a, numero: lot.propositions.length + i + 1 }))
      .filter(({ numero }) => acceptees.has(numero))
    const lisibles = v.erreurs.map((e) => {
      const m = /^(\d+)\.(.*)$/.exec(e)
      const rang = m === null ? -1 : Number(m[1]) - modifiees.length
      const ajout = numerosAjoutes[rang]
      return ajout === undefined || m === null ? e : `proposition ${String(ajout.numero)} (${ajout.a.fiche.n}) : ${m[2] ?? ''}`
    })
    return { ok: false, erreurs: lisibles }
  }
  // Validé : le résultat est un tableau de fiches. On rend nos objets, pas la
  // sortie de Zod, qui réordonnerait les clés : à l'écriture, rien ne change
  // hors des fiches acceptées, pas même l'ordre des champs.
  return { ok: true, brasseries: resultat as Brasserie[] }
}

/**
 * Une valeur aplatie en lignes « chemin : valeur », pour qu'un humain la
 * lise. Les tableaux aussi, élément par élément (revue code S11 : un bloc
 * d'horaires comparé en JSON était illisible, et sensible à l'ordre des
 * clés). Un tableau vide garde une ligne « [] ».
 */
const JOUR_D_HORAIRES = /^horaires\.\d+\.(lun|mar|mer|jeu|ven|sam|dim)$/

function aplatir(valeur: unknown, chemin: string, sortie: Map<string, string>): void {
  const sous = (cle: string) => (chemin === '' ? cle : `${chemin}.${cle}`)
  // Un jour d'horaires se lit comme sur la fiche, en une ligne (revue métier
  // S12 : « horaires.0.lun.1.1 : 00:00 » ne se décide pas).
  if (JOUR_D_HORAIRES.test(chemin)) {
    sortie.set(chemin, formaterCreneaux(valeur as Parameters<typeof formaterCreneaux>[0]))
    return
  }
  if (Array.isArray(valeur) && valeur.length > 0) {
    valeur.forEach((v: unknown, i) => {
      aplatir(v, sous(String(i)), sortie)
    })
    return
  }
  if (valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur)) {
    for (const [cle, v] of Object.entries(valeur)) aplatir(v, sous(cle), sortie)
    return
  }
  sortie.set(chemin, typeof valeur === 'string' ? valeur : JSON.stringify(valeur))
}

/** Une valeur pour un humain ; une catégorie porte son libellé (revue S12). */
function lisible(v: string | undefined, chemin: string): string {
  if (v === undefined || v === '') return '(vide)'
  if (chemin === 'cat' && v in CATEGORIES) return `${v} (${CATEGORIES[Number(v) as keyof typeof CATEGORIES]})`
  return v
}

/**
 * Le lot en Markdown, une section numérotée par proposition : chaque champ
 * qui change avec son avant et son après, les sources, l'extrait lu, la
 * date. C'est ce que Cédric lit pour répondre « j'accepte 1, 3, 4 ».
 */
export function diffLisible(
  brasseries: readonly Brasserie[],
  lot: Lot,
  seulement?: ReadonlySet<number>,
  apercu?: (numero: number) => string | undefined,
): string {
  // La fiche telle que la page la montrera, sous les champs (S300, issue
  // #57) : rendue par l'outil, qui seul peut appeler les composants.
  const sousApercu = (numero: number): string[] => {
    const texte = apercu?.(numero)
    return texte === undefined ? [] : ['', texte]
  }
  // Les numéros restent ceux du lot complet, même quand on n'en montre
  // qu'une partie : « j'accepte 1, 3 » vise ce que Cédric a lu (revue S12).
  const sections = lot.propositions.flatMap((p, i) => {
    if (seulement !== undefined && !seulement.has(i + 1)) return []
    const titre = `### ${String(i + 1)}. ${p.n}`
    const avantFiche = brasseries.find((b) => b.n === p.n)
    if (avantFiche === undefined) return `${titre}\n\n**Aucune fiche de ce nom dans les données.**`
    const avant = new Map<string, string>()
    const apres = new Map<string, string>()
    for (const cle of Object.keys(p.changements)) {
      aplatir((avantFiche as Record<string, unknown>)[cle], cle, avant)
      aplatir((p.changements as Record<string, unknown>)[cle], cle, apres)
    }
    const chemins = [...new Set([...avant.keys(), ...apres.keys()])].filter(
      (c) => avant.get(c) !== apres.get(c),
    )
    const lignes = chemins.map(
      (c) => `- ${c} : ${lisible(avant.get(c), c)} → ${lisible(apres.get(c), c)}`,
    )
    const { lat, lon } = p.changements
    if (lat !== undefined && lon !== undefined) {
      const ecart = distanceKm(avantFiche, { lat, lon })
      lignes.push(`- déplacement sur la carte : ${kmFr(ecart)} km`)
    }
    return [
      titre,
      '',
      ...(lignes.length > 0 ? lignes : ['- (aucun champ ne change)']),
      '',
      `Sources (vérifiée le ${p.verifieLe}) : ${p.sources.join(' ; ')}`,
      '',
      `Extrait lu : « ${p.extrait} »`,
      ...(p.choix === undefined ? [] : ['', `Choix du vérificateur : ${p.choix}`]),
      ...(p.signalement === undefined
        ? []
        : ['', `Signalement : https://github.com/Opaland/Brewery-map/issues/${String(p.signalement)}`]),
      ...sousApercu(i + 1),
    ].join('\n')
  })
  const base = lot.propositions.length
  const sectionsAjouts = (lot.ajouts ?? []).flatMap((a, i) => {
    const numero = base + i + 1
    if (seulement !== undefined && !seulement.has(numero)) return []
    const champs = new Map<string, string>()
    aplatir({ ...a.fiche, verifieLe: a.verifieLe }, '', champs)
    return [
      [
        `### ${String(numero)}. ${a.fiche.n} — fiche nouvelle`,
        '',
        ...[...champs].map(([c, v]) => `- ${c} : (vide) → ${lisible(v, c)}`),
        '',
        `Sources (vérifiée le ${a.verifieLe}) : ${a.sources.join(' ; ')}`,
        '',
        `Extrait lu : « ${a.extrait} »`,
        ...(a.choix === undefined ? [] : ['', `Choix du vérificateur : ${a.choix}`]),
        ...sousApercu(numero),
      ].join('\n'),
    ]
  })
  const baseRetraits = base + (lot.ajouts ?? []).length
  const sectionsRetraits = (lot.retraits ?? []).flatMap((r, i) => {
    const numero = baseRetraits + i + 1
    if (seulement !== undefined && !seulement.has(numero)) return []
    const fiche = brasseries.find((b) => b.n === r.n)
    return [
      [
        `### ${String(numero)}. RETRAIT : ${r.n}${fiche === undefined ? ' — aucune fiche de ce nom dans les données' : ` (${fiche.c})`}`,
        '',
        `- raison : ${r.raison}`,
        `- favoris, visites, notes et liens partagés : ${r.devient === undefined ? 'ne mènent plus à aucune fiche' : `suivent « ${r.devient} »`}`,
        '',
        `Recherches (le ${r.verifieLe}) : ${r.sources.length > 0 ? r.sources.join(' ; ') : '(aucune)'}`,
      ].join('\n'),
    ]
  })
  const nbRetraits = (lot.retraits ?? []).length
  const titre = `## Lot ${lot.lot} — ${String(lot.propositions.length)} proposition(s)${(lot.ajouts ?? []).length > 0 ? `, ${String((lot.ajouts ?? []).length)} fiche(s) nouvelle(s)` : ''}${nbRetraits > 0 ? `, ${String(nbRetraits)} retrait(s)` : ''}`
  return [titre, ...sections, ...sectionsAjouts, ...sectionsRetraits].join(
    '\n\n',
  )
}

/**
 * Les fiches « À confirmer » à revoir ensuite : jamais vérifiées d'abord, puis
 * la vérification la plus ancienne ; à égalité, la plus proche de l'origine.
 * Ordre du plan v2 (SPRINTS.md : « les 25 À confirmer les plus proches »).
 */
export function lotSuivant(
  brasseries: readonly Brasserie[],
  taille: number,
  origine: Point,
  dejaRevues: ReadonlySet<string> = new Set(),
  { toutes = false }: { toutes?: boolean } = {},
): string[] {
  // Mode normal : les « À confirmer » jamais revus ; une fiche revue est
  // passée, même datée (revue code S15).
  // Veille (`toutes`, S15) : les catégories 1 à 4, qui affirment quelque
  // chose et peuvent vieillir — les « À confirmer » restent au mode normal,
  // sans doublon. Une fiche revue sans résultat est passée ; une fiche datée
  // revient à son tour.
  const retenue = (b: Brasserie) =>
    toutes ? b.cat !== 0 && !(dejaRevues.has(b.n) && b.verifieLe === undefined) : b.cat === 0 && !dejaRevues.has(b.n)
  // Sans date, la veille prend la catégorie 1 d'abord (« acheter et consommer
  // sur place », le critère de Cédric), puis 4, 2 et 3, l'ordre d'affichage
  // (S368) : ordre de présentation tranché au jugement (CLAUDE.md §2) ;
  // écarté : la distance seule, qui revoyait toujours les mêmes fiches
  // proches (revue métier S15).
  const rangCategorie = (b: Brasserie) => (toutes ? ORDRE_CATEGORIES.indexOf(b.cat) : 0)
  return brasseries
    .filter(retenue)
    .map((b) => ({ n: b.n, verifie: b.verifieLe ?? '', rang: rangCategorie(b), d: distanceKm(origine, b) }))
    .sort((a, b) => a.verifie.localeCompare(b.verifie) || a.rang - b.rang || a.d - b.d)
    .slice(0, taille)
    .map((x) => x.n)
}

/**
 * Le texte du fichier de données, au format exact de `data/breweries.json`
 * (une espace d'indentation, pas de saut de ligne final) : une écriture ne
 * change que les lignes acceptées, et le diff Git reste lisible. Vérifié sur
 * le fichier réel par `tests/unit/curation.test.ts`.
 */
const FLOTTANTS = new Set(['lat', 'lon'])
const MARQUE = '\u0000flottant:'

export function formaterDonnees(brasseries: readonly Brasserie[]): string {
  // Le fichier a été écrit en Python : un flottant entier s'y lit « 6.0 »,
  // que JSON.stringify écrirait « 6 » (vu au premier essai du test). Ces champs gardent donc leur « .0 ».
  // L'ordre des champs est celui du schéma, comme à la relecture du fichier :
  // sinon deux accords appliqués en mémoire et les mêmes appliqués un par un
  // (fichier relu entre les deux) donnaient deux textes, et la garde refusait
  // le second à l'octet près (S266).
  const lu = brasseriesSchema.safeParse(brasseries)
  const texte = JSON.stringify(
    lu.success ? lu.data : brasseries,
    (cle, valeur: unknown) =>
      FLOTTANTS.has(cle) && typeof valeur === 'number' && Number.isInteger(valeur)
        ? `${MARQUE}${valeur.toFixed(1)}`
        : valeur,
    1,
  )
  return texte.replace(/"\\u0000flottant:([^"]+)"/g, '$1')
}

/**
 * La fiche visée par une issue « Signalement : <nom> (<commune>) », titre
 * que pose `lienSignalement` (S10). Nom **et** commune exacts ; à défaut le nom
 * exact, s'il n'est porté que par une fiche : elle a pu déménager depuis
 * (S804). Sinon `null` : un titre retouché se rattache à la main, il ne se
 * devine pas.
 */
export function ficheDuSignalement(titre: string, brasseries: readonly Brasserie[]): string | null {
  const m = /^Signalement : (.+) \(([^()]+)\)$/.exec(titre.trim())
  if (m === null) return null
  const [, nom, commune] = m
  const duNom = brasseries.filter((b) => b.n === nom)
  return (duNom.find((b) => b.c === commune) ?? (duNom.length === 1 ? duNom[0] : undefined))?.n ?? null
}

/**
 * Le numéro proposé figure-t-il sur la page lue ? Contrôle mécanique de
 * l'extrait (revue code S11 : seule une source sur cinq était rouverte à la
 * main). Entre les chiffres du numéro, un séparateur au plus (espace, point,
 * tiret, espace insécable) ; « +33 4 », « +33 (0)4 », « + 33 4 », « (+33)4 », « 00 33 4 »
 * valent « 04 » ; un chiffre collé avant
 * ou après fait échouer, pour ne pas lire un numéro dans un autre. Les
 * séparateurs ne sont pas retirés de toute la page : « 91 1932 Route » y
 * collait le numéro de rue au numéro (vu sur la page de Kachmar, 16/10).
 */
export function numeroSurLaPage(tel: string, page: string): boolean {
  const [premier = '', ...reste] = tel.replace(/\D/g, '').slice(1)
  // Uniquement des séparateurs : jamais une lettre, donc jamais un numéro
  // recomposé à travers du texte. Jusqu'à deux (« 04  72 », revue S12).
  const sep = '[\\s.\\-\\u2013\\u00a0]{0,2}'
  const corps = [premier, ...reste].join(sep)
  const international = `(?:\\(?\\+\\s?33\\)?|00${sep}33)${sep}(?:\\(0\\)${sep}|0)?`
  return new RegExp(`(?<![\\d+])(?:0|${international})${corps}(?!\\d)`).test(page.replace(/&nbsp;/g, ' '))
}

type ChampContact = 'tel' | 'site' | 'untappd'

/**
 * Ce que la page du contact montre de lui (S261).
 * - `tel` : par `numeroSurLaPage`.
 * - `site` : la page lue est sur ce site (même hôte ; sur une plateforme
 *   partagée, même adresse ou en dessous), ou la page cite une adresse de
 *   cet hôte exact — pas un hôte qui le contient, pas un paramètre.
 * - `untappd` : la page cite ce lien, ou une page sous lui (`…/beer`) ; ou
 *   la page lue est ce lien. La racine d'Untappd ne vaut rien.
 * `absents` : ce qui manque. `parLaPageMeme` : ce qui ne vaut que parce que
 * c'est la page lue, à dire comme tel (sinon « trouvé » laisserait croire
 * à une lecture).
 */
export function contactSurLaPage(
  contact: { tel?: string; site?: string; untappd?: string; source: string },
  page: string,
): { absents: ChampContact[]; parLaPageMeme: ChampContact[] } {
  const hote = (u: URL) => u.hostname.toLowerCase().replace(/^www\./, '')
  const chemin = (u: URL) => u.pathname.toLowerCase().replace(/\/+$/, '')
  const dessous = (a: URL, b: URL) => hote(a) === hote(b) && (chemin(a) === chemin(b) || chemin(a).startsWith(`${chemin(b)}/`))
  const source = new URL(contact.source)
  const cites = [...page.matchAll(/https?:\/\/[^\s"'<>()]+/gi)].flatMap((m) => {
    try {
      return [new URL(m[0].replace(/&amp;/g, '&'))]
    } catch {
      return []
    }
  })
  const absents: ChampContact[] = []
  const parLaPageMeme: ChampContact[] = []
  if (contact.tel !== undefined && !numeroSurLaPage(contact.tel, page)) absents.push('tel')
  if (contact.site !== undefined) {
    const site = new URL(contact.site)
    const surLeSite = PLATEFORMES.has(hote(site)) ? dessous(source, site) : hote(source) === hote(site)
    if (surLeSite) parLaPageMeme.push('site')
    else if (!cites.some((u) => (PLATEFORMES.has(hote(site)) ? dessous(u, site) : hote(u) === hote(site)))) absents.push('site')
  }
  if (contact.untappd !== undefined) {
    const lien = new URL(contact.untappd)
    if (chemin(lien) === '') absents.push('untappd')
    else if (dessous(source, lien) && chemin(source) === chemin(lien)) parLaPageMeme.push('untappd')
    else if (!cites.some((u) => dessous(u, lien))) absents.push('untappd')
  }
  return { absents, parLaPageMeme }
}

/** Les balises qui finissent la ligne que la page affiche ; les autres (`<b>`, `<sup>`, `<span>`…) la continuent. */
const FIN_DE_LIGNE =
  /<\/?(?:address|article|aside|blockquote|br|dd|div|dl|dt|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|option|p|pre|section|table|tbody|td|tfoot|th|thead|tr|ul)(?![\w-])[^>]*>/gi

/**
 * Le texte d'une page, une ligne par ligne affichée (S812). Un retour à la
 * ligne du code source n'est qu'une espace, comme dans un navigateur.
 */
function lignesDeLaPage(page: string): string {
  return page.replace(/\s+/g, ' ').replace(FIN_DE_LIGNE, '\n').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ')
}

const JOURS_DE_LA_SEMAINE = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'] as const

/** Une heure « 14:30 » telle qu'une page l'écrit : « 14h30 », « 14:30 », « 14 h 30 » ; « 14h » ou « 14h00 » pour l'heure pleine ; « minuit », « midi ». */
function heureSurLaPage(heure: string, texte: string): boolean {
  const [hh = '', mm = ''] = heure.split(':')
  const h = String(Number(hh))
  // « h » seul ou « heure(s) », jamais le début d'un mot (« 12 hectolitres ») ;
  // l'heure pleine n'est pas suivie d'autres minutes (« 14 h 30 » n'est pas 14:00).
  const separateur = '(?:heures?(?![a-zà-ÿ])|h(?![a-zà-ÿ])|:)'
  // « 19h 388 rue… » : un nombre qui n'a pas la forme de minutes (deux chiffres) ne
  // les donne pas (revue adverse S63).
  // « 22h00 06 32 70 93 17 » : un numéro de téléphone qui suit n'est pas des
  // minutes (S297, Estran) ; « 19h 00 30 » reste refusé (revue adverse S297).
  // « 14:00 19:00 » : une heure qui suit, en tableau, n'est pas des minutes (S346).
  const telephone = '\\s*0\\d(?:[\\s.]?\\d{2}){4}(?!\\d)'
  // « 18h », puis l'adresse à la ligne suivante, « 33, rue… » : les minutes
  // sont sur la ligne de leur heure (S812, Dauphiné).
  const espaces = '[^\\S\\n]*'
  const minutes =
    mm === '00' ? `(?:${espaces}00)?(?:(?!${espaces}[0-5]\\d(?!\\d))|(?=\\s+\\d{1,2}:\\d{2})|(?=${telephone}))` : `${espaces}${mm}(?!\\d)`
  const ecrite = new RegExp(`(?<!\\d)0?${h}\\s*${separateur}${minutes}`, 'i')
  // « midi », « minuit » en mots isolés : « Midi-Pyrénées » n'est pas midi.
  const enMots = (heure === '00:00' && /(?<!\p{L})minuit(?![\p{L}-])/iu.test(texte)) || (heure === '12:00' && /(?<!\p{L})midi(?![\p{L}-])/iu.test(texte))
  return enMots || ecrite.test(texte)
}

/**
 * Les heures à l'anglaise d'une page, réécrites sur 24 h (S804) : « 4pm »
 * devient « 16h00 », « 4-7pm » et « 9am to 12pm » leurs deux heures. Sans
 * « am » ni « pm », le début d'une plage prend la moitié du jour qui le met
 * avant la fin : « 4-7pm » commence à 16 h, « 11-2pm » à 11 h. La virgule
 * empêche un nombre qui suit (« 7pm 12 rue… ») de passer pour des minutes.
 */
function heuresAnglaises(texte: string): string {
  const heure = '(1[0-2]|0?[1-9])(?:[:.]([0-5]\\d))?'
  const moitie = '([ap])\\.?\\s?m(?![a-zà-ÿ])\\.?'
  const plage = new RegExp(`(?<!\\d[:.,/]?)(?:${heure}\\s{0,5}(?:${moitie})?\\s{0,5}(?:[-–—]|à|to)\\s{0,5})?${heure}\\s{0,5}${moitie}`, 'gi')
  const ecrire = (h: number, mm: string | undefined) => `${String(h)}h${mm ?? '00'},`
  return texte.replace(plage, (_, h1: string | undefined, m1: string | undefined, d1: string | undefined, h2: string, m2: string | undefined, d2: string) => {
    const surDouze = (h: string) => Number(h) % 12
    const soir = (d: string) => d.toLowerCase() === 'p'
    const fin = ecrire(surDouze(h2) + (soir(d2) ? 12 : 0), m2)
    if (h1 === undefined) return fin
    const memeMoitie = surDouze(h1) * 60 + Number(m1 ?? 0) < surDouze(h2) * 60 + Number(m2 ?? 0)
    const debutLeSoir = d1 === undefined ? soir(d2) === memeMoitie : soir(d1)
    return `${ecrire(surDouze(h1) + (debutLeSoir ? 12 : 0), m1)} - ${fin}`
  })
}

/**
 * Les heures d'un bloc d'horaires que sa page ne montre pas (S262), sous la
 * forme « ven 22:00 ». Contrôle de présence, pas de sens : il attrape une
 * heure inventée ou mal recopiée, pas un jour interverti. Un jour fermé ou
 * « heures non précisées » ne demande rien. `page` garde ses balises : elles
 * disent où finit une ligne.
 */
export function horairesSurLaPage(bloc: Readonly<Record<string, unknown>>, page: string, autres: readonly Readonly<Record<string, unknown>>[] = []): string[] {
  // « 17-22 h », « de 17 à 22h » : la première heure de la plage prend le
  // « h » de la seconde. Seulement à partir de 6 h : en dessous, c'est une
  // durée (« visite 2-3 h »), pas une heure d'ouverture (revue adverse S262).
  const texte = heuresAnglaises(lignesDeLaPage(page))
    .replace(/(?<!\d)(\d{1,2})(\s*(?:[-–]|à)\s*\d{1,2}\s*h(?![a-zà-ÿ]))/gi, (m, debut: string, reste: string) =>
      Number(debut) >= 6 ? `${debut}h${reste}` : m,
    )
  const absentes: string[] = []
  for (const jour of JOURS_DE_LA_SEMAINE) {
    const creneaux = bloc[jour]
    if (!Array.isArray(creneaux)) continue
    for (const heure of new Set((creneaux as [string, string][]).flat())) {
      if (!heureSurLaPage(heure, texte)) absentes.push(`${jour} ${heure}`)
    }
  }
  // La période d'un bloc de saison (S299) : ses deux mois, en mots ou en
  // « jj/mm », sont sur la page. Une période inventée décidait « ouvert » ou
  // « inconnu » sans contrôle (revue adverse S299).
  const periode = bloc.periode as { du: string; au: string } | undefined
  // « Fermé en janvier » ne dit pas « du 1er février au 31 décembre » : la
  // borne d'une saison se déduit de la fermeture contiguë, si la page dit
  // cette fermeture (S558).
  const fermetures = autres.filter((x) => x.nature === bloc.nature).flatMap((x) => fermetureDatee(x) ?? [])
  const lues = fermetures.filter((f) => moisSurLaPage(f.du, texte) && moisSurLaPage(f.au, texte))
  const duDit = (du: string) => moisSurLaPage(du, texte) || lues.some((f) => seSuivent(f.au, du))
  const auDit = (au: string) => moisSurLaPage(au, texte) || lues.some((f) => seSuivent(au, f.du))
  if (periode !== undefined && !(duDit(periode.du) && auDit(periode.au))) {
    absentes.push(`période ${periode.du} → ${periode.au}`)
  }
  // La date de fin d'une grille (S426, #429) se lit en entier sur la page :
  // « 31 décembre 2026 » ou « 31/12/2026 ». Le mois et l'année lus séparément
  // venaient d'une autre date (revue adverse S426) ; une date inventée ferait
  // taire « ouvert maintenant » à tort.
  const jusquau = bloc.jusquau as string | undefined
  if (jusquau !== undefined && !dateSurLaPage(jusquau, texte)) {
    absentes.push(`jusqu’au ${jusquau}`)
  }
  return absentes
}

/** Une date « AAAA-MM-JJ » se lit-elle en entier sur la page, en mots ou en « jj/mm/aaaa » ? */
function dateSurLaPage(iso: string, texte: string): boolean {
  const [aaaa = '', mm = '', jj = ''] = iso.split('-')
  const j = String(Number(jj))
  const nom = MOIS_EN_MOTS[Number(mm) - 1] ?? ''
  const jour = j === '1' ? '(?:1|1er)' : j
  const enMots = new RegExp(`(?<!\\d)0?${jour}\\s+${nom}\\s+${aaaa}(?!\\d)`).test(normaliser(texte))
  const enChiffres = new RegExp(`(?<!\\d)0?${j}\\s*[/.]\\s*0?${String(Number(mm))}\\s*[/.]\\s*${aaaa}(?!\\d)`).test(texte)
  return enMots || enChiffres
}

const MOIS_EN_MOTS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre']

/** Le mois d'une date « MM-JJ » se lit-il sur la page, en mots ou en « jj/mm » ? */
function moisSurLaPage(mmjj: string, texte: string): boolean {
  const [mm = '', jj = ''] = mmjj.split('-')
  const nom = MOIS_EN_MOTS[Number(mm) - 1] ?? ''
  const mots = texteComparable(texte)
  return new RegExp(`(?<![a-z])${nom}(?![a-z])`).test(mots) || new RegExp(`(?<!\\d)0?${String(Number(jj))}\\s*[/.]\\s*0?${String(Number(mm))}(?!\\d)`).test(texte)
}

// Les entités typographiques des CMS courants (WordPress écrit « l&rsquo;année ») :
// sans elles, un extrait juste était dit absent (Vestibule, S250).
const ENTITES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: '\u2019',
  lsquo: '\u2018',
  rdquo: '\u201d',
  ldquo: '\u201c',
  laquo: '«',
  raquo: '»',
  ndash: '\u2013',
  mdash: '\u2014',
  hellip: '…',
}

/**
 * Un lien ou une image Markdown : le texte en groupe 1, qui peut porter un
 * niveau de crochets. L'adresse se reconnaît à sa forme (schéma, `/`, `#`,
 * `?`, page en `.html` ou `.php`), avec ou sans titre : « [Triple](abbaye) »
 * reste du texte (S452).
 */
const LIEN_MARKDOWN =
  /!?\[((?:[^[\]]|\[[^[\]]*\])*)\]\((?=(?:https?:|mailto:|tel:|[#?]|[^()\s]*(?:\/|\.(?:html?|php|aspx?|jsp)\b)))(?:[^()\s]|\([^()\s]*\)|\()*(?:\s+(?:"[^"]*"|'[^']*'))?\)/gi

/**
 * web_fetch rend les liens en Markdown : seul le texte compte, jamais
 * l'adresse, qui prouverait sinon un style ou une catégorie (S430, #453).
 * Une image en lien se défait en deux passes ; une boucle, pas de récursion.
 */
function sansLiens(t: string): string {
  let avant: string
  let reste = t
  do {
    avant = reste
    reste = avant.replace(LIEN_MARKDOWN, '$1')
  } while (reste !== avant)
  return reste
}

/** Le texte lu d'une page : sans balises, entités décodées, sans accents ni casse, espaces réduits. */
export function texteComparable(t: string): string {
  return normaliser(
    sansLiens(t)
      .replace(/<[^>]*>/g, ' ')
      .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
      .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
      .replace(/&([a-z]+)acute;|&([a-z]+)grave;|&([a-z]+)circ;|&([a-z]+)uml;|&([a-z]+)cedil;/gi, (_m, ...g: (string | undefined)[]) => g.find((x) => x !== undefined) ?? '')
      .replace(/&([a-z]+);/gi, (m, n: string) => ENTITES[n.toLowerCase()] ?? m)
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u2013\u2014]/g, '-'),
  )
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * L'extrait d'une fiche nouvelle est-il sur la page de sa source (S247) ?
 * Sans ce contrôle, « controler » ne lisait que les propositions et disait
 * « sans écart » d'un lot d'ajouts qu'il n'avait pas ouvert.
 */
export function extraitSurLaPage(extrait: string, page: string): boolean {
  const e = texteComparable(extrait)
  return e !== '' && texteComparable(page).includes(e)
}

/** Ce que rend une API (géocodeur de l'IGN, SIRENE, Overpass) : aucun extrait ne s'y cite. */
const estDuJson = (page: string): boolean => /^\s*[[{]/.test(page)

/**
 * L'extrait d'une proposition est-il sur une des pages lues de ses sources
 * (S552) ? Avant, `controler` ne relisait que le statut de la page : un
 * extrait reformulé par l'outil de lecture passait « sans écart » (Brass.Art,
 * 27/12). Un extrait composé de citations (« a » ; « b ») vaut si chacune est
 * sur une page. Ne se jugent pas : une proposition qui ne donne qu'un `id`,
 * une source rendue en JSON (l'extrait la résume), et les grilles de Claude,
 * dont l'extrait est un passage de la note et les heures se relisent à part
 * (`horairesSurLaPage`).
 */
export function extraitSurUneDesPages(
  lot: string,
  p: { changements: { id?: string | undefined }; extrait: string },
  pages: Iterable<string>,
): boolean {
  if (donneUnIdentifiant(p) || lot.startsWith('ia-grilles-')) return true
  const lues = [...pages]
  if (lues.some(estDuJson)) return true
  const surUnePage = (e: string) => lues.some((page) => extraitSurLaPage(e, page))
  const citations = [...p.extrait.matchAll(/«([^»]+)»/g)].map((m) => m[1] ?? '')
  return surUnePage(p.extrait) || (citations.length > 0 && citations.every(surUnePage))
}

/**
 * L'écart que `controler` compte, ou `undefined`. Une page qui n'a pas
 * répondu est déjà un écart : l'extrait ne s'y ajoute pas.
 */
export function ecartDExtrait(...args: Parameters<typeof extraitSurUneDesPages>): string | undefined {
  const lues = [...args[2]].filter((page) => page !== '')
  return lues.length === 0 || extraitSurUneDesPages(args[0], args[1], lues) ? undefined : 'extrait : ABSENT des pages lues'
}

/**
 * Les fiches déjà revues, d'après les fichiers de `curation/` : le champ
 * `revues` de chaque lot (ou, à défaut, ses propositions) et
 * `curation/revues.json` ({ "<lot>": [noms…] }, clés « _… » ignorées) pour
 * les lots d'avant ce champ. **Échoue en nommant le fichier** sur un contenu
 * mal formé ou un nom absent des données : ignorer sans bruit faisait
 * revenir une fiche au lot suivant (revue code S13).
 */
export function revuesDesFichiers(
  fichiers: readonly { nom: string; contenu: unknown }[],
  noms: ReadonlySet<string>,
): { ok: true; revues: Set<string> } | { ok: false; erreurs: string[] } {
  const revues = new Set<string>()
  const erreurs: string[] = []
  const listeDeNoms = z.array(z.string().min(1))
  // Une fiche retirée (S298) reste citée par les lots d'avant : ce n'est pas
  // une erreur. Un nom inconnu qu'aucun lot ne retire en reste une.
  const retirees = new Set(
    fichiers.flatMap(({ contenu }) => {
      const l = lotSchema.safeParse(contenu)
      return l.success ? (l.data.retraits ?? []).map((r) => r.n) : []
    }),
  )
  const ajouter = (fichier: string, liste: readonly string[]) => {
    for (const n of liste) {
      if (noms.has(n)) revues.add(n)
      else if (retirees.has(n)) continue
      else erreurs.push(`${fichier} : « ${n} » n'est pas une fiche de data/`)
    }
  }
  for (const { nom, contenu } of fichiers) {
    if (nom === 'revues.json') {
      const r = z.record(z.string(), z.unknown()).safeParse(contenu)
      if (!r.success) {
        erreurs.push(`${nom} : objet { "<lot>": [noms…] } attendu`)
        continue
      }
      for (const [cle, valeur] of Object.entries(r.data)) {
        if (cle.startsWith('_')) continue
        const l = listeDeNoms.safeParse(valeur)
        if (l.success) ajouter(nom, l.data)
        else erreurs.push(`${nom} : « ${cle} » n'est pas une liste de noms`)
      }
      continue
    }
    // Un JSON sans champ `lot` n'est pas un lot (candidats et lectures des
    // lots départementaux, étiquettes OSM) : il n'a pas de fiches revues.
    // Depuis S246, ces fichiers arrêtaient la commande `lot` (vu en S295).
    if (Array.isArray(contenu) || (typeof contenu === 'object' && contenu !== null && !('lot' in contenu))) continue
    const l = lotSchema.safeParse(contenu)
    if (!l.success) {
      erreurs.push(`${nom} : lot invalide (${l.error.issues.map((i) => i.message).join(' ; ')})`)
      continue
    }
    ajouter(nom, revuesDuLot(l.data))
  }
  return erreurs.length > 0 ? { ok: false, erreurs } : { ok: true, revues }
}

/**
 * « 1,3,4 » ou « 1-12,15 » et rien d'autre : ni « 0x1 », ni « 1.0 », ni
 * espaces (revue code S11) ; une plage va du plus petit au plus grand (S14 :
 * un lot de découverte compte des dizaines de fiches), bornée au lot :
 * « 1-999999999 » saturait la mémoire (revue code S14). Sortie de
 * `outils/curation.ts` en S295 pour se tester sans lancer l'outil.
 */
export function lireNumeros(
  texte: string | undefined,
  total: number,
): { ok: true; numeros: number[] } | { ok: false; erreur: string } {
  const morceau = '\\d+(?:-\\d+)?'
  if (texte === undefined || !new RegExp(`^${morceau}(?:,${morceau})*$`).test(texte)) {
    return { ok: false, erreur: 'numéros acceptés attendus, ex. « 1,3,4 » ou « 1-12,15 »' }
  }
  const numeros: number[] = []
  for (const m of texte.split(',')) {
    const [debut = 0, fin = debut] = m.split('-').map(Number)
    if (fin < debut) return { ok: false, erreur: `plage à l'envers : « ${m} »` }
    if (fin > total) return { ok: false, erreur: `« ${m} » dépasse le lot, qui compte ${String(total)} numéros` }
    for (let k = debut; k <= fin; k++) numeros.push(k)
  }
  return { ok: true, numeros }
}
