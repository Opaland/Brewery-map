import { z } from './zod'
import { ORDRE_CATEGORIES } from './categories'
import { ORIGINE_DEFAUT, origineDeCommune, type CommuneConnue, type Origine } from './origine'
import type { TypeCherche } from './bieres'
import { categorieSchema, typeChercheSchema, type Categorie } from './schema'

/**
 * Ce que l'application garde sur l'appareil (S9) : réglages de recherche et
 * favoris. Rien ne part sur le réseau — c'est le seul endroit où ces choix
 * existent, et les effacer est un bouton.
 */

/**
 * Réglette de distance. 30 km à l'ouverture : choix de présentation tranché
 * au jugement (CLAUDE.md §2) — il ne change aucun calcul. Écartés : 100 km
 * (les 166 lignes d'un coup, la plus lointaine à 99,8 km) et 10 km (trop peu
 * pour « près de Lyon » depuis Brignais).
 */
export const RAYON = { min: 5, max: 100, pas: 5, initial: 30 } as const

/**
 * La distance du curseur qui atteint une brasserie à `distanceKm` (S394,
 * #337) : arrondie au pas, vers le haut. Au-delà du maximum, rien : le
 * bouton « Élargir » ne rendrait aucune brasserie.
 */
export function rayonPourInclure(distanceKm: number): number | undefined {
  const r = Math.max(RAYON.min, Math.ceil(distanceKm / RAYON.pas) * RAYON.pas)
  return r > RAYON.max ? undefined : r
}

/**
 * Le départ gardé. **Jamais la position** (Léa, S8) : depuis S21, le *choix*
 * « autour de moi » se garde (`autour`, sans rien d'autre), parce qu'il
 * fallait le redemander à chaque ouverture (retour de Cédric du 16/10) ; la
 * position est redemandée au navigateur, sans fenêtre si elle est déjà
 * permise. Une commune de France se garde avec son nom et son point, une
 * donnée publique (`public/communes-france.json`) ; une commune gardée par
 * une version d'avant S21 (clé seule) se retrouve dans les données.
 */
const departSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('brignais') }).strict(),
  z.object({ type: z.literal('autour') }).strict(),
  z
    .object({
      type: z.literal('commune'),
      cle: z.string().min(1),
      nom: z.string().min(1).optional(),
      lat: z.number().min(-90).max(90).optional(),
      lon: z.number().min(-180).max(180).optional(),
    })
    .strict(),
])
export type DepartGarde = z.infer<typeof departSchema>

const sansDoublon = (liste: readonly unknown[]) => new Set(liste).size === liste.length

const CHAMPS = {
  rayonKm: z
    .number()
    .int()
    .min(RAYON.min)
    .max(RAYON.max)
    .refine((r) => r % RAYON.pas === 0),
  categories: z.array(categorieSchema).refine(sansDoublon),
  type: typeChercheSchema.optional(),
  depart: departSchema,
  /** Par nom : les noms sont uniques (`brasseriesSchema`). */
  favoris: z.array(z.string().min(1)).refine(sansDoublon),
  /** Les étapes cochées de la tournée (S794) ; absentes, les plus proches. */
  etapes: z.array(z.string().min(1)).refine(sansDoublon).optional(),
  favorisSeulement: z.boolean(),
  /** Les brasseries repérées sur OpenStreetMap, montrées ou non (S25). */
  avecOsm: z.boolean(),
  /** « Seulement les pas encore visitées » (S35). */
  pasVisitees: z.boolean(),
  /** « Seulement les brasseries visitées ou avec ma note » (S350, A26). */
  carnetSeulement: z.boolean(),
  /** Le thème au choix (S45) : celui du système, ou forcé. */
  theme: z.enum(['auto', 'clair', 'sombre']),
}

/**
 * Une visite du carnet (S35) : le nom et le jour, rien d'autre — ni heure,
 * ni lieu. `.strict()` : une visite qui porterait autre chose est écartée.
 */
const visiteSchema = z.object({ nom: z.string().min(1), date: z.iso.date() }).strict()
export type Visite = z.infer<typeof visiteSchema>

/**
 * Une note personnelle (S36) : pour soi, sur l'appareil. 500 caractères au
 * plus — de quoi « la blanche était excellente, fermé le lundi en vrai » ;
 * borne de présentation et de stockage (§2), pas un calcul.
 */
export const NOTE_MAX = 500
const noteSchema = z.object({ nom: z.string().min(1), texte: z.string() }).strict()
export type Note = z.infer<typeof noteSchema>

/**
 * La forme gardée que cette version écrit (S238). 2 depuis S368 : la
 * catégorie 4 existe, et une forme 1 ne pouvait pas la cocher.
 */
export const VERSION_PREFERENCES = 2

/**
 * Les catégories gardées par une version d'avant S368. Toutes les
 * anciennes cochées voulait dire « aucun filtre » : la nouvelle s'y ajoute.
 * Une seule décochée, et rien n'est deviné : la 4 reste décochée, visible
 * dans les filtres.
 */
function categoriesDAvantS368(categories: Categorie[]): Categorie[] {
  const anciennes: readonly Categorie[] = [0, 1, 2, 3]
  return anciennes.every((c) => categories.includes(c)) && !categories.includes(4) ? [...categories, 4] : categories
}

/**
 * Gardé par une version plus récente de l'application (S238) : on le lit
 * pour ce qu'on comprend, mais on ne le réécrit jamais — un onglet resté sur
 * l'ancienne version effaçait sinon ce que la nouvelle savait garder.
 */
export function gardeParUneVersionFuture(brut: unknown): boolean {
  if (typeof brut !== 'object' || brut === null) return false
  const v = (brut as Record<string, unknown>).version
  return typeof v === 'number' && v > VERSION_PREFERENCES
}

export interface Preferences {
  version: typeof VERSION_PREFERENCES
  rayonKm: number
  categories: Categorie[]
  type?: TypeCherche
  depart: DepartGarde
  favoris: string[]
  etapes?: string[]
  favorisSeulement: boolean
  avecOsm: boolean
  visites: Visite[]
  pasVisitees: boolean
  carnetSeulement: boolean
  notes: Note[]
  theme: Theme
}

/** Tiré du schéma : une valeur ajoutée à l'un l'est à l'autre (S285). */
export type Theme = z.infer<typeof CHAMPS.theme>

export const PREFERENCES_DEFAUT: Preferences = {
  version: VERSION_PREFERENCES,
  rayonKm: RAYON.initial,
  categories: [...ORDRE_CATEGORIES],
  depart: { type: 'brignais' },
  favoris: [],
  favorisSeulement: false,
  avecOsm: true,
  visites: [],
  pasVisitees: false,
  carnetSeulement: false,
  notes: [],
  theme: 'auto',
}

const lire = <S extends z.ZodType>(schema: S, valeur: unknown, defaut: z.infer<S>): z.infer<S> => {
  const r = schema.safeParse(valeur)
  return r.success ? r.data : defaut
}

/**
 * Relit ce qui a été gardé, **champ par champ** : un champ illisible (type
 * de bière retiré des données, valeur écrite par une autre version, stockage
 * abîmé) reprend sa valeur par défaut, et lui seul. Revue code S9 : relu
 * tout ou rien, un seul champ périmé coûtait tous les favoris. Rien n'est
 * deviné : un champ vaut ce qui était gardé, ou son défaut. Les favoris en
 * double sont dédoublonnés plutôt que perdus.
 */
export function lirePreferences(brut: unknown): Preferences {
  if (typeof brut !== 'object' || brut === null) return PREFERENCES_DEFAUT
  const g = brut as Record<string, unknown>
  const d = PREFERENCES_DEFAUT
  const favoris = Array.isArray(g.favoris)
    ? [...new Set(g.favoris.filter((f): f is string => typeof f === 'string' && f !== ''))]
    : d.favoris
  const type = lire(CHAMPS.type, g.type, undefined)
  const etapes = lire(CHAMPS.etapes, g.etapes, undefined)
  return {
    version: VERSION_PREFERENCES,
    rayonKm: lire(CHAMPS.rayonKm, g.rayonKm, d.rayonKm),
    categories:
      typeof g.version === 'number' && g.version >= 2
        ? lire(CHAMPS.categories, g.categories, d.categories)
        : categoriesDAvantS368(lire(CHAMPS.categories, g.categories, d.categories)),
    ...(type === undefined ? {} : { type }),
    depart: lire(CHAMPS.depart, g.depart, d.depart),
    favoris,
    ...(etapes === undefined ? {} : { etapes }),
    favorisSeulement: lire(CHAMPS.favorisSeulement, g.favorisSeulement, d.favorisSeulement),
    avecOsm: lire(CHAMPS.avecOsm, g.avecOsm, d.avecOsm),
    visites: lireVisites(g.visites),
    pasVisitees: lire(CHAMPS.pasVisitees, g.pasVisitees, d.pasVisitees),
    carnetSeulement: lire(CHAMPS.carnetSeulement, g.carnetSeulement, d.carnetSeulement),
    notes: lireNotes(g.notes),
    theme: lire(CHAMPS.theme, g.theme, d.theme),
  }
}

/**
 * Le carnet (S350) : les brasseries visitées ou avec ma note, chacune une fois.
 * Une seule définition, pour le filtre et pour les orphelins (CLAUDE.md §4).
 */
export function nomsDuCarnet(visites: readonly Visite[], notes: readonly Note[]): Set<string> {
  return new Set([...visites.map((v) => v.nom), ...notes.map((n) => n.nom)])
}

/** Note par note : une illisible ou vide tombe seule ; une trop longue est coupée. */
function lireNotes(brut: unknown): Note[] {
  if (!Array.isArray(brut)) return []
  const vues = new Set<string>()
  const notes: Note[] = []
  for (const n of brut) {
    const r = noteSchema.safeParse(n)
    if (!r.success || r.data.texte === '' || vues.has(r.data.nom)) continue
    vues.add(r.data.nom)
    notes.push({ nom: r.data.nom, texte: couperNote(r.data.texte) })
  }
  return notes
}

/**
 * Coupe à `NOTE_MAX` unités, sans laisser une moitié d'emoji (revue
 * adverse S36 : `slice` laissait un « \ud83d » seul).
 */
function couperNote(texte: string): string {
  if (texte.length <= NOTE_MAX) return texte
  const coupe = texte.slice(0, NOTE_MAX)
  return /[\ud800-\udbff]$/.test(coupe) ? coupe.slice(0, -1) : coupe
}

/**
 * Écrire, remplacer ou retirer la note d'une brasserie. Seul un champ vidé
 * la retire : une espace tapée sur tout le texte sélectionné l'effaçait
 * (revue adverse S36).
 */
export function ecrireNote(notes: readonly Note[], nom: string, texte: string): Note[] {
  const autres = notes.filter((n) => n.nom !== nom)
  if (texte === '') return autres
  const nouvelle = { nom, texte: couperNote(texte) }
  const i = notes.findIndex((n) => n.nom === nom)
  return i === -1 ? [...notes, nouvelle] : notes.map((n) => (n.nom === nom ? nouvelle : n))
}

/** Visite par visite : une illisible tombe seule ; un nom en double garde la première. */
function lireVisites(brut: unknown): Visite[] {
  if (!Array.isArray(brut)) return []
  const vues = new Set<string>()
  const visites: Visite[] = []
  for (const v of brut) {
    const r = visiteSchema.safeParse(v)
    if (!r.success || vues.has(r.data.nom)) continue
    vues.add(r.data.nom)
    visites.push(r.data)
  }
  return visites
}

/** Marquer ou démarquer une visite, à la date donnée (celle du jour). */
export function basculerVisite(visites: readonly Visite[], nom: string, date: string): Visite[] {
  return visites.some((v) => v.nom === nom) ? visites.filter((v) => v.nom !== nom) : [...visites, { nom, date }]
}

/** Le jour local, AAAA-MM-JJ : la date d'une visite, sans heure. */
export function dateDuJour(d: Date): string {
  const deux = (n: number) => String(n).padStart(2, '0')
  return `${String(d.getFullYear())}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`
}

/** La forme gardée : une position y devient le seul choix `autour`, sans coordonnées. */
export function versStockage(
  p: Omit<Preferences, 'depart'> & { depart: Origine | DepartGarde },
): Preferences {
  const d = p.depart
  let depart: DepartGarde
  if (d.type === 'position' || d.type === 'autour') depart = { type: 'autour' }
  else if (d.type === 'commune' && 'point' in d)
    depart = { type: 'commune', cle: d.cle, nom: d.nom, lat: d.point.lat, lon: d.point.lon }
  else if (d.type === 'commune') depart = d
  else depart = { type: 'brignais' }
  return { ...p, depart }
}

/** Le départ gardé, retrouvé dans les communes des données ; disparue → Brignais. */
export function origineDesPreferences(
  depart: DepartGarde,
  communes: readonly CommuneConnue[],
): Origine {
  if (depart.type !== 'commune') return ORIGINE_DEFAUT
  if (depart.nom !== undefined && depart.lat !== undefined && depart.lon !== undefined) {
    return { type: 'commune', cle: depart.cle, nom: depart.nom, point: { lat: depart.lat, lon: depart.lon } }
  }
  const c = communes.find((x) => x.cle === depart.cle)
  return c === undefined ? ORIGINE_DEFAUT : origineDeCommune(c)
}

export function basculerFavori(favoris: readonly string[], nom: string): string[] {
  return favoris.includes(nom) ? favoris.filter((f) => f !== nom) : [...favoris, nom]
}

/**
 * Ce qu'un onglet écrit (S333, A15) : la garde telle qu'elle est, plus les
 * seuls champs que cet onglet a changés depuis `base` (ce qu'il savait). Le
 * dernier onglet qui écrivait remettait sinon les réglages de l'autre. Rien
 * de gardé (effacé ailleurs, ou premier geste) : ce que veut cet onglet.
 */
export function fusionnerReglages(base: Preferences, voulu: Preferences, garde: Preferences | undefined): Preferences {
  if (garde === undefined) return voulu
  const cles = new Set([...Object.keys(base), ...Object.keys(voulu)]) as Set<keyof Preferences>
  const changees = new Set([...cles].filter((k) => JSON.stringify(base[k]) !== JSON.stringify(voulu[k])))
  // Un champ changé et absent de `voulu` (le type de bière retiré) quitte la garde.
  const gardees = Object.entries(garde).filter(([k]) => !changees.has(k as keyof Preferences))
  const voulues = Object.entries(voulu).filter(([k]) => changees.has(k as keyof Preferences))
  const fusion = Object.fromEntries([...gardees, ...voulues]) as unknown as Preferences
  // S425 (B5) : le carnet se fusionne élément par élément. Un favori ajouté
  // dans l'autre onglet survit à celui qu'on ajoute ici.
  return {
    ...fusion,
    favoris: fusionnerListe(base.favoris, voulu.favoris, garde.favoris, (f) => f),
    visites: fusionnerListe(base.visites, voulu.visites, garde.visites, (v) => v.nom),
    notes: fusionnerListe(base.notes, voulu.notes, garde.notes, (n) => n.nom),
  }
}

/**
 * La garde, plus ce que cet onglet a changé depuis `base`, élément par
 * élément (S425, B5) : un élément retiré ici quitte la garde ; un élément
 * ajouté ou changé ici la remplace à sa place, ou s'ajoute à la fin.
 */
function fusionnerListe<T>(base: readonly T[], voulu: readonly T[], garde: readonly T[], cle: (x: T) => string): T[] {
  const avant = new Map(base.map((x) => [cle(x), JSON.stringify(x)]))
  const ici = new Map(voulu.map((x) => [cle(x), x]))
  const retires = new Set([...avant.keys()].filter((k) => !ici.has(k)))
  const changes = new Map([...ici].filter(([k, x]) => avant.get(k) !== JSON.stringify(x)))
  const gardes = garde.filter((x) => !retires.has(cle(x))).map((x) => changes.get(cle(x)) ?? x)
  const dejaLa = new Set(gardes.map(cle))
  return [...gardes, ...[...changes].filter(([k]) => !dejaLa.has(k)).map(([, x]) => x)]
}
