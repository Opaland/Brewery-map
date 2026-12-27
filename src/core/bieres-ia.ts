/**
 * S428 (#328), partie 2 de S403 — Les bières des fiches qui n'en ont aucune,
 * proposées par Claude après lecture du site de la brasserie.
 *
 * Sans effet de bord : ce module choisit les fiches à relire et dit ce qui
 * interdit une liste de bières proposée. L'appel à Claude est dans
 * `outils/relecture-ia-redaction.ts` (`proposerBieres`) ; la seconde lecture
 * de chaque page, hors de l'appel, dans `controler` (`outils/curation.ts`),
 * qui appelle `defautsBieresSurLaPage` pour les lots de bières.
 */
import { z } from './zod'
import { extraitSurLaPage, lireLot, lotSchema, texteComparable, type Proposition } from './curation'
import { EXTRAIT_MAX, EXTRAIT_MIN, hotesPartages, liensDeLaFiche, pageLue, sourceRecevable, hoteDe, hotesDeLaFiche, ordreDeRelecture, refusRetenus } from './relecture-ia'
import { biereSchema, type Brasserie } from './schema'
import type { TypeDeBiere } from './bieres'

/**
 * Fiches relues par lancement. Même seuil de présentation que S403 (§2) : huit
 * fiches tiennent sous le plafond d'un lancement (1 $, `outils/claude.ts`).
 */
export const PAR_LANCEMENT = 8

/**
 * Bières proposées au plus par fiche. Seuil de présentation (§2) : la fiche en
 * montre quelques-unes, et chacune demande son extrait. Pistes écartées : la
 * gamme entière (une page de vingt bières se relit mal), une seule (la fiche
 * resterait pauvre).
 */
export const BIERES_PAR_FICHE = 6

/**
 * Bières au moins par fiche : chacune a la page lue pour adresse, que la fiche
 * ne dit « page des bières de la brasserie » qu'à partir de deux (`lienDeBiere`).
 */
export const BIERES_MIN = 2

/** Longueur d'un nom de bière : au-delà, c'est une phrase, pas un nom. */
export const NOM_MAX = 60

export type FicheSansBieres = Pick<Brasserie, 'n' | 'c' | 'src' | 'contact' | 'fermee' | 'verifieLe' | 'beers'>

/**
 * Les fiches à relire : ouvertes, sans bière, avec un lien web ; jamais
 * vérifiées d'abord, puis les plus anciennement vérifiées ; au plus `max`.
 */
export function fichesSansBieres<F extends FicheSansBieres>(fiches: readonly F[], max = PAR_LANCEMENT, refus: ReadonlyMap<string, string> = new Map()): F[] {
  return fiches
    .filter((b) => b.beers.length === 0 && b.fermee === undefined && liensDeLaFiche(b).length > 0)
    .sort(ordreDeRelecture(refus))
    .slice(0, max)
}

/*
 * Les mots de style, lus sur le texte normalisé (sans accents ni casse). Mêmes
 * familles que `typeDuStyleUntappd` (S53) : le porter avec les brunes, le
 * witbier avec les blanches. « Sans alcool » l'emporte : une « blonde sans
 * alcool » est une sans-alcool.
 */
const SANS_ALCOOL = /\b(sans alcool|alcohol free|non alcoolisee?s?)\b/
const STYLES: readonly (readonly [RegExp, Exclude<TypeDeBiere, 'autre' | 'sans-alcool'>])[] = [
  [/\b(ipa|neipa|india pale ale)s?\b/, 'ipa'],
  [/\b(stout|stouts)\b/, 'stout'],
  [/\b(sour|sours|gose|berliner|lambic|kriek)\b/, 'sour'],
  [/\b(blanches?|witbier|weizen|weissbier|hefeweizen|wheat)\b/, 'blanche'],
  [/\b(ambrees?|amber|red ale|rousses?)\b/, 'ambree'],
  // « porter » est aussi le verbe : le style seulement après un article ou un
  // qualificatif (persona Karim, S428 : « une bière à porter en soirée »).
  [/\b(brunes?|brown ale|porters|(?:un|le|notre|du|ce|imperial|baltic|robust) porter)\b/, 'brune'],
  [/\b(lagers?|pils|pilsner|pilsners|helles)\b/, 'lager'],
  [/\b(blondes?|golden ale)\b/, 'blonde'],
]

const COULEUR_DECRITE = /\b(mousse|robe|col|couleur|reflets?|teinte|ecume)( \w+)? (blanches?|blondes?|brunes?|ambrees?|rousses?)\b/g

/**
 * Le type que le passage nomme : « sans-alcool » s'il le dit, sinon le seul
 * style nommé, « autre » s'il n'en nomme aucun ; `null` s'il en nomme
 * plusieurs (« IPA ambrée » : on ne sait pas lequel croire).
 */
export function typeDuPassage(passage: string): TypeDeBiere | null {
  // Une couleur de la mousse ou de la robe n'est pas un style : « robe
  // cuivrée, mousse blanche » n'est pas une blanche (persona Karim, S428).
  const t = texteComparable(passage).replace(COULEUR_DECRITE, ' ')
  if (SANS_ALCOOL.test(t)) return 'sans-alcool'
  const types = new Set(STYLES.filter(([motif]) => motif.test(t)).map(([, type]) => type))
  if (types.size > 1) return null
  return [...types][0] ?? 'autre'
}

/** Une bière telle que Claude la rend, une fois lue par le code. */
export interface LectureDeBiere {
  nom: unknown
  type: unknown
  extrait: unknown
}

/** Ce que Claude rend pour une fiche. */
export interface LectureDesBieres {
  source: unknown
  bieres: unknown
}

const reduit = (t: string) => t.replace(/\s+/g, ' ').trim()
const chaine = (v: unknown) => (typeof v === 'string' ? reduit(v) : '')

/** Ce qui interdit une bière lue sur la page `page` (absente : non lue). */
function defautsDUneBiere(x: LectureDeBiere, page: string | undefined): string[] {
  const nom = chaine(x.nom)
  const extrait = chaine(x.extrait)
  const defauts: string[] = []
  // Un nom sans lettre ni chiffre se compare comme vide : il ne se retirerait
  // pas de l'extrait (code review du 21/12).
  if (texteComparable(nom) === '') return [`${nom} : nom vide`]
  if (nom.length > NOM_MAX) defauts.push(`nom de plus de ${String(NOM_MAX)} caractères`)
  if (extrait.length < EXTRAIT_MIN) defauts.push(`extrait de moins de ${String(EXTRAIT_MIN)} caractères`)
  if (extrait.length > EXTRAIT_MAX) defauts.push(`extrait de plus de ${String(EXTRAIT_MAX)} caractères`)
  if (page !== undefined && extrait !== '' && !extraitSurLaPage(extrait, page)) defauts.push('extrait absent de la page lue')
  if (!texteComparable(extrait).includes(texteComparable(nom))) defauts.push('nom absent de son extrait')
  // Le style se lit hors du nom : « La Blanche Neige, bière au gingembre »
  // ne dit pas une blanche (revue adverse S428).
  // Le nom peut revenir dans l'extrait : il se retire à chaque fois (code
  // review du 21/12 ; `replace` ne retirait que le premier).
  const lu = typeDuPassage(texteComparable(extrait).replaceAll(texteComparable(nom), ' '))
  if (lu === null) defauts.push('extrait qui nomme plusieurs styles')
  else if (x.type !== lu) defauts.push(`type « ${String(x.type)} » quand l’extrait dit « ${lu} »`)
  return defauts.map((d) => `${nom} : ${d}`)
}

/**
 * Ce qui interdit la liste de bières proposée pour la fiche `b`, face aux pages
 * lues dans la même réponse ; vide si elle est recevable. Le code ne croit
 * aucune phrase : il retrouve chaque extrait, le nom dedans, et le style.
 */
export function defautsDesBieres(
  l: LectureDesBieres,
  b: Pick<Brasserie, 'src' | 'contact'>,
  pages: ReadonlyMap<string, string>,
  partages: ReadonlySet<string> = new Set(),
): string[] {
  const defauts: string[] = []
  const source = typeof l.source === 'string' ? l.source : ''
  const hote = hoteDe(source)
  if (hote === null) return ['source qui n’est pas une adresse web']
  if (!hotesDeLaFiche(b).includes(hote)) defauts.push(`source hors des sites de la fiche (${hote})`)
  // Plus strict que la catégorie (S403) : même un lien exact de la fiche sur
  // un site partagé (office de tourisme, recherche Untappd) n'est pas « la page
  // des bières de la brasserie », que la fiche afficherait (persona Karim, S428).
  else if (partages.has(hote) || !sourceRecevable(source, b, partages)) defauts.push(`page d'un site partagé par plusieurs fiches (${hote}) : seul le site de la brasserie compte`)
  const page = pageLue(pages, source)
  if (page === undefined) defauts.push('aucune page lue à cette adresse dans la réponse')
  const bieres = Array.isArray(l.bieres) ? (l.bieres as LectureDeBiere[]) : []
  if (bieres.length === 0) defauts.push('aucune bière')
  // Une bière seule aurait la page de la gamme pour sa page à elle : la fiche
  // la dirait « page de la bière » (`lienDeBiere`, S295 ; revue adverse S428).
  else if (bieres.length < BIERES_MIN) defauts.push(`moins de ${String(BIERES_MIN)} bières lues sur la page`)
  if (bieres.length > BIERES_PAR_FICHE) defauts.push(`plus de ${String(BIERES_PAR_FICHE)} bières`)
  const vus = new Set<string>()
  for (const x of bieres) {
    const cle = texteComparable(chaine(x.nom))
    if (cle !== '' && vus.has(cle)) defauts.push(`${chaine(x.nom)} : nom en double`)
    vus.add(cle)
    defauts.push(...defautsDUneBiere(x, page))
  }
  return defauts
}

/** La bière telle qu'elle entre dans la fiche : son type, son nom, la page lue. */
export function biereDeLaLecture(x: LectureDeBiere, source: string): z.infer<typeof biereSchema> {
  return { type: x.type as TypeDeBiere, libelle: chaine(x.nom), url: source }
}

/** Un lot de bières se reconnaît à son nom : par Claude (`nomDuLotDeBieres`), ou d'un sprint (« s572-bieres », S572). */
export const estLotDeBieres = (lot: string) => /^(ia-bieres-\d{4}-\d{2}-\d{2}|s\d+-bieres)$/.test(lot)

/** Le nom du lot de curation tiré du fichier du jour `date`. */
export const nomDuLotDeBieres = (date: string) => `ia-bieres-${date}`

/**
 * La seconde lecture, par `controler`, d'une proposition d'un lot de bières
 * sur la page qu'il a lui-même chargée : l'extrait y est, et le nom de chaque
 * bière aussi. Vide si rien n'est à redire, ou si la proposition n'est pas
 * d'un lot de bières.
 */
export function defautsBieresSurLaPage(lot: string, p: Pick<Proposition, 'changements' | 'extrait'>, page: string): string[] {
  const { beers } = p.changements
  if (!estLotDeBieres(lot) || beers === undefined) return []
  const defauts: string[] = []
  if (!extraitSurLaPage(p.extrait, page)) defauts.push('extrait ABSENT de la page')
  for (const x of beers) if (x.libelle === undefined || !extraitSurLaPage(x.libelle, page)) defauts.push(`bière « ${x.libelle ?? x.type} » ABSENTE de la page`)
  return defauts
}

const lectureDeBiereSchema = z
  .object({ nom: z.string().min(1), type: z.string().min(1), extrait: z.string().min(1) })
  .strict()

/**
 * Le fichier qu'écrit `outils/bieres-ia.ts` sous `curation/ia/` : un lot de
 * curation ordinaire, les lectures de chaque bière (que le lot ne garde que
 * pour la première), ce qui a été refusé et ce que l'appel a coûté.
 */
export const fichierDeBieresSchema = z
  .object({
    date: z.iso.date(),
    modele: z.string().min(1),
    usage: z
      .object({
        requetes: z.number().int().nonnegative(),
        jetonsEntree: z.number().int().nonnegative(),
        jetonsSortie: z.number().int().nonnegative(),
        jetonsCacheLus: z.number().int().nonnegative(),
        coutUsd: z.number().nonnegative(),
      })
      .strict(),
    lot: lotSchema,
    lectures: z.array(z.object({ n: z.string().min(1), bieres: z.array(lectureDeBiereSchema).min(BIERES_MIN) }).strict()),
    refus: z.array(z.object({ n: z.string().min(1), raison: z.string().min(1) }).strict()),
  })
  .strict()

export type FichierDeBieres = z.infer<typeof fichierDeBieresSchema>

/**
 * Ce qui rend un fichier de bières invalide face aux fiches `fiches` ; vide
 * s'il est valide. Chaque proposition est rejugée sur ce qui se relit sans la
 * page : la fiche est ouverte et sans bière, seul `beers` change, chaque bière
 * a sa lecture (nom, type, extrait) qui passe `defautsDesBieres` hors page, et
 * la page de la fiche pour adresse. La page, elle, se relit par `controler`.
 */
export function erreursDuFichierDeBieres(brut: unknown, fiches: readonly FicheSansBieres[]): string[] {
  const partages = hotesPartages(fiches)
  const r = fichierDeBieresSchema.safeParse(brut)
  if (!r.success) return [`schéma : ${r.error.issues.map((i) => `${i.path.map(String).join('.')} ${i.message}`).join(' ; ')}`]
  const f = r.data
  const erreurs: string[] = []
  if (f.lot.lot !== nomDuLotDeBieres(f.date)) erreurs.push(`le lot s'appelle « ${f.lot.lot} », pas « ${nomDuLotDeBieres(f.date)} »`)
  if ((f.lot.ajouts ?? []).length > 0 || (f.lot.retraits ?? []).length > 0) erreurs.push('un lot de bières ne crée ni ne retire de fiche')
  if (f.lot.revues !== undefined) erreurs.push('un lot de bières ne déclare aucune fiche revue')
  if (f.lot.propositions.length === 0 && refusRetenus(f.refus).length === 0) erreurs.push('aucune proposition : rien à relire')
  const lu = lireLot(f.lot, f.date)
  if (!lu.ok) erreurs.push(...lu.erreurs)
  const parNom = new Map(fiches.map((b) => [b.n, b]))
  const lectures = new Map(f.lectures.map((l) => [l.n, l.bieres]))
  if (lectures.size !== f.lectures.length) erreurs.push('une fiche a deux lectures')
  const vus = new Set<string>()
  for (const [i, p] of f.lot.propositions.entries()) {
    const ici = `proposition ${String(i + 1)} (${p.n})`
    if (vus.has(p.n)) erreurs.push(`${ici} : fiche proposée deux fois`)
    vus.add(p.n)
    const b = parNom.get(p.n)
    if (b === undefined || b.beers.length > 0 || b.fermee !== undefined) {
      erreurs.push(`${ici} : fiche inconnue, fermée, ou qui a déjà des bières`)
      continue
    }
    const { beers, ...autres } = p.changements
    if (Object.keys(autres).length > 0) erreurs.push(`${ici} : un lot de bières ne change que les bières`)
    const source = p.sources[0] ?? ''
    if (p.sources.length !== 1) erreurs.push(`${ici} : une seule source, la page des bières`)
    const lecture = lectures.get(p.n) ?? []
    for (const d of defautsDesBieres({ source, bieres: lecture }, b, new Map(), partages)) {
      if (d !== 'aucune page lue à cette adresse dans la réponse') erreurs.push(`${ici} : ${d}`)
    }
    const attendues = lecture.map((x) => biereDeLaLecture(x, source))
    if (JSON.stringify(beers) !== JSON.stringify(attendues)) erreurs.push(`${ici} : les bières ne sont pas celles des lectures, page lue pour adresse`)
    if (reduit(p.extrait) !== reduit(lecture[0]?.extrait ?? '')) erreurs.push(`${ici} : l'extrait n'est pas celui de la première bière`)
    if (p.verifieLe !== f.date) erreurs.push(`${ici} : datée d'un autre jour que le fichier`)
  }
  for (const n of lectures.keys()) if (!vus.has(n)) erreurs.push(`lecture de ${n} sans proposition`)
  for (const x of f.refus) {
    if (vus.has(x.n)) erreurs.push(`refus de ${x.n} : la fiche est aussi proposée`)
    vus.add(x.n)
  }
  return erreurs
}
