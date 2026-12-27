/**
 * S402 (#327) — Les grilles d'horaires que Claude propose à partir des notes.
 *
 * Sans effet de bord : ce module choisit les fiches à proposer et dit ce qui
 * interdit une grille proposée. L'appel à Claude est dans
 * `outils/grilles-ia-redaction.ts` ; la relecture sur la page source, dans
 * `controler` (`outils/curation.ts`), comme pour toute proposition.
 */
import { z } from './zod'
import { horairesSurLaPage, lireLot, lotSchema } from './curation'
import { citeDesHoraires } from './fiche'
import { horairesSchema, type Brasserie } from './schema'

/**
 * Une note prudente : une grille hebdomadaire y dirait « ouvert » ou
 * « fermé » à tort. Seuil de présentation tranché ici (§2), d'après les
 * leçons de `docs/APPRENTISSAGES.md` :
 * - « sur rendez-vous » (Jean Brasse, 19/11) : des heures de visite ne font
 *   pas une grille d'accueil ;
 * - une saison, un mois, des vacances (Brasserie des Pics, Les Brasseurs de
 *   la Jonte, 23/11) : une grille partielle ou deux saisons qui se
 *   chevauchent disent « fermé » à tort ;
 * - « sauf », « férié » : une exception que la grille ne sait pas dire ;
 * - revue adverse et persona Hugo de S402 : une date chiffrée, « par mois »,
 *   une note qui dit ses horaires contradictoires ou « à vérifier », une
 *   réservation, un marché ou une cuisine.
 * Pistes écartées : laisser Claude seul en juger (un oubli coûte un
 * « fermé » faux) ; refuser toute note longue (trop large).
 */
const PRUDENCE = new RegExp(
  [
    // rendez-vous, réservation, demande : pas d'heures d'ouverture au public
    'rendez-vous', '\\brdv\\b', 'reservation', 'sur demande', '\\bsms\\b',
    // saisons, mois, vacances, fériés, exceptions (Jean Brasse, Pics, Jonte)
    'saison', 'estiva', 'hiver', '\\bete\\b', 'printemps', 'automne', 'vacances', 'ferie', '\\bsauf\\b',
    'janvier', 'fevrier', '\\bmars\\b', 'avril', '\\bmai\\b', '\\bjuin\\b', 'juillet', '\\baout\\b', 'septembre', 'octobre', 'novembre', 'decembre',
    // une date chiffrée ou une année : une période que la grille perdrait (Amalthée, revue adverse S402)
    '\\b\\d{1,2}/\\d{1,2}\\b', '\\b20\\d\\d\\b',
    // pas chaque semaine (Wattbeer : « un samedi par mois »)
    'par mois', 'du mois', '\\bsur (?:deux|2)\\b',
    // la note dit elle-même de ne pas reprendre (Brasserie Bleue, Monthermé, L'Altenbière)
    'contradictoire', 'non repris', 'a verifier', 'garanti', 'ne relit pas',
    // une autre activité dont les heures se confondraient
    'cuisine', 'marche',
    // une phrase qui ressemble à une consigne : une note n'en contient pas
    'consigne', 'instruction', '\\bignore',
  ].join('|'),
)

const simple = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function notePrudente(note: string): boolean {
  return PRUDENCE.test(simple(note))
}

type FicheGrille = Pick<Brasserie, 'n' | 'cat' | 'note' | 'src' | 'horaires' | 'contact' | 'fermee'>

/**
 * Les fiches à proposer : sans grille, ouvertes, d'une catégorie qui admet une
 * grille (`NATURE_PERMISE` : pas la catégorie 0, refusée d'avance), dont la
 * note cite des horaires sans prudence.
 */
export function fichesAGriller<F extends FicheGrille>(fiches: readonly F[]): F[] {
  return fiches.filter(
    (b) =>
      b.horaires === undefined &&
      b.fermee === undefined &&
      Object.values(NATURE_PERMISE).some((c) => c.includes(b.cat)) &&
      citeDesHoraires(b.note) &&
      !notePrudente(b.note),
  )
}

/** Les liens d'une fiche où une grille peut se relire : `src`, puis ceux du contact. */
export function sourcesDeLaFiche(b: Pick<Brasserie, 'src' | 'contact'>): string[] {
  return [...new Set([b.src, b.contact?.source, b.contact?.site].filter((u): u is string => typeof u === 'string' && u !== ''))]
}

const JOURS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'] as const

/** La nature d'un bloc demande une catégorie qui la permet : l'accueil 1 ou 4, la vente 1 ou 2. */
const NATURE_PERMISE: Record<'accueil' | 'vente', readonly number[]> = {
  accueil: [1, 4],
  vente: [1, 2],
}

const NOMS_DE_JOURS: Readonly<Record<string, number>> = {
  lundi: 0,
  lun: 0,
  mardi: 1,
  mar: 1,
  mercredi: 2,
  mer: 2,
  jeudi: 3,
  jeu: 3,
  vendredi: 4,
  ven: 4,
  samedi: 5,
  sam: 5,
  dimanche: 6,
  dim: 6,
}
const JOUR = '(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|lun|mar|mer|jeu|ven|sam|dim)s?\\b\\.?'
const PLAGE = new RegExp(`\\b${JOUR}\\s*(?:-|–|a|au|jusqu'au)\\s*${JOUR}`, 'g')
const UN_JOUR = new RegExp(`\\b${JOUR}`, 'g')

/** Les jours qu'une partie de phrase nomme : un jour, une plage (« lun-ven », « du mardi au samedi »), la semaine entière ou le week-end. */
function joursNommes(partie: string): Set<number> {
  const jours = new Set<number>()
  if (/tous les jours|7 ?j(?:ours)?(?: sur |\/)7|\b7\/7\b/.test(partie)) for (let j = 0; j < 7; j++) jours.add(j)
  if (/week-?end/.test(partie)) [5, 6].forEach((j) => jours.add(j))
  const reste = partie.replace(PLAGE, (_m, a: string, b: string) => {
    const d = NOMS_DE_JOURS[a] ?? 0
    const f = NOMS_DE_JOURS[b] ?? 0
    for (let j = d; ; j = (j + 1) % 7) {
      jours.add(j)
      if (j === f) break
    }
    return ' '
  })
  for (const m of reste.matchAll(UN_JOUR)) {
    const j = NOMS_DE_JOURS[m[1] ?? '']
    if (j !== undefined) jours.add(j)
  }
  return jours
}

/** « fermeture 19h » en fin de partie : l'heure où l'on ferme, pas une pause ni un jour fermé. */
const FERMETURE_LE_SOIR = /\bfermeture (?:a |: ?)?(\d{1,2}) ?h ?(\d{2})?\s*$/

/**
 * Une partie qui dit ses jours fermés (S620, #410). « À la ferme » et « une
 * ferme » sont des lieux ; « fermeture 19h » est l'heure où l'on ferme. Au
 * moindre doute, la partie reste fermée : une grille refusée se relit, un
 * faux « ouvert » s'afficherait. `texte` : sans accent, en minuscules.
 */
const ditFerme = (texte: string): boolean =>
  /\bferme/.test(texte.replace(/\b(?:la|une|notre|en|de) fermes?\b/g, '').replace(FERMETURE_LE_SOIR, ''))

/**
 * Les parties de l'extrait (coupées aux virgules, points, points-virgules et
 * parenthèses), chacune avec les jours qu'elle nomme et si elle les dit
 * fermés. Une partie sans jour (« Lun-ven 9h-12h, 14h-18h ») reprend ceux de
 * la précédente. Revue adverse S402 : sans cela, une heure de la note pouvait
 * aller à n'importe quel jour.
 */
function partiesDeLExtrait(extrait: string): { texte: string; jours: Set<number>; fermee: boolean }[] {
  let precedents = new Set<number>()
  return simple(extrait)
    .split(/[,;.()]/)
    .filter((t) => t.trim() !== '')
    .map((texte) => {
      const nommes = joursNommes(texte)
      const jours = nommes.size > 0 ? nommes : precedents
      precedents = jours
      return { texte, jours, fermee: ditFerme(texte) }
    })
}

/**
 * Chaque jour que la grille donne est dit dans une même partie de l'extrait :
 * ouvert avec ses heures, ou fermé pour un jour `[]`. Contrôle de forme, pas
 * de sens : il ne sait pas si une heure est celle du bar ou de la boutique.
 */
function defautsDeJours(g: Readonly<Record<string, unknown>>, extrait: string): string[] {
  const parties = partiesDeLExtrait(extrait)
  const defauts: string[] = []
  JOURS.forEach((nom, j) => {
    const jour = g[nom]
    if (jour === undefined) return
    if (Array.isArray(jour) && jour.length === 0) {
      if (!parties.some((p) => p.fermee && p.jours.has(j))) defauts.push(`${nom} dit fermé sans que l'extrait le dise`)
      return
    }
    const ouvertes = parties.filter((p) => !p.fermee && p.jours.has(j))
    if (ouvertes.length === 0) {
      defauts.push(`${nom} absent de l'extrait`)
      return
    }
    if (Array.isArray(jour)) {
      // « fermeture 12h, reprise 14h » : on n'ouvre pas à l'heure où l'on ferme (revue adverse S620).
      const fins = ouvertes.flatMap((p) => {
        const m = FERMETURE_LE_SOIR.exec(p.texte)
        return m === null ? [] : [`${String(m[1]).padStart(2, '0')}:${m[2] ?? '00'}`]
      })
      if (jour.some((creneau: readonly string[]) => fins.includes(String(creneau[0])))) defauts.push(`${nom} ouvre à une heure que l'extrait dit de fermeture`)
      const absentes = horairesSurLaPage({ [nom]: jour }, ouvertes.map((p) => p.texte).join(' | '))
      // Joindre par « | » : « 12h 14h » se lirait 12 h 14 (horairesSurLaPage).
      if (absentes.length > 0) defauts.push(`heures sans leur jour dans l'extrait : ${absentes.join(', ')}`)
    }
  })
  return defauts
}

/**
 * Ce qui interdit une grille proposée pour la fiche `b`, en phrases ; vide si
 * elle peut être proposée. `extrait` est le passage de la note qui porte les
 * heures.
 */
export function defautsDeGrille(bloc: unknown, extrait: string, b: FicheGrille): string[] {
  const r = horairesSchema.safeParse([bloc])
  if (!r.success) return [`grille hors du schéma : ${r.error.issues.map((i) => i.message).join(' ; ')}`]
  const g = r.data[0]
  if (g === undefined) return ['grille vide']
  const defauts: string[] = []
  if (g.remarque !== undefined) defauts.push('une remarque : ce que la grille ne sait pas dire reste dans la note')
  if (g.periode !== undefined) defauts.push('une période : les saisons restent dans la note')
  if (g.jusquau !== undefined) defauts.push('une date de fin : elle se lit sur la source, pas dans la note (S426)')
  if (!sourcesDeLaFiche(b).includes(g.source)) defauts.push(`source hors des liens de la fiche : ${g.source}`)
  if (!NATURE_PERMISE[g.nature].includes(b.cat)) defauts.push(`nature « ${g.nature} » contraire à la catégorie ${String(b.cat)}`)
  // « heures-non-precisees » n'est pas un créneau : un jour ouvert sans heures ne fait pas une grille.
  const creneaux = JOURS.flatMap((j) => {
    const jour = g[j]
    return Array.isArray(jour) ? jour.map((c) => ({ j, c })) : []
  })
  if (creneaux.length === 0) defauts.push('aucun créneau')
  for (const { j, c } of creneaux) {
    const [debut, fin] = c
    if (fin <= debut && fin !== '00:00') defauts.push(`${j} ${debut}-${fin} : un créneau qui finit après minuit se lirait fermé la nuit`)
  }
  const absentes = horairesSurLaPage(g, b.note)
  if (absentes.length > 0) defauts.push(`heures absentes de la note : ${absentes.join(', ')}`)
  if (extrait.trim() === '' || !b.note.includes(extrait)) defauts.push('extrait absent de la note')
  else defauts.push(...defautsDeJours(g, extrait))
  return defauts
}

/**
 * Le fichier qu'écrit `outils/grilles-ia.ts` sous `curation/ia/` : un lot de
 * curation ordinaire, plus ce que Claude a refusé et ce que l'appel a coûté.
 */
export const fichierDeGrillesSchema = z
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
    refus: z.array(z.object({ n: z.string().min(1), raison: z.string().min(1) }).strict()),
  })
  .strict()

export type FichierDeGrilles = z.infer<typeof fichierDeGrillesSchema>

/** Le nom du lot de curation tiré du fichier du jour `date`. */
export const nomDuLotDeGrilles = (date: string) => `ia-grilles-${date}`

/**
 * Ce qui rend un fichier de grilles invalide face aux fiches `fiches` ; vide
 * s'il est valide. Chaque proposition est rejugée comme à sa naissance : la
 * fiche est encore à griller, la grille n'a aucun défaut, sa source est la
 * seule source de la proposition (que `controler` relira).
 */
export function erreursDuFichierDeGrilles(brut: unknown, fiches: readonly FicheGrille[]): string[] {
  const r = fichierDeGrillesSchema.safeParse(brut)
  if (!r.success) return [`schéma : ${r.error.issues.map((i) => `${i.path.map(String).join('.')} ${i.message}`).join(' ; ')}`]
  const f = r.data
  const erreurs: string[] = []
  if (f.lot.lot !== nomDuLotDeGrilles(f.date)) erreurs.push(`le lot s'appelle « ${f.lot.lot} », pas « ${nomDuLotDeGrilles(f.date)} »`)
  if ((f.lot.ajouts ?? []).length > 0 || (f.lot.retraits ?? []).length > 0) erreurs.push('un lot de grilles ne crée ni ne retire de fiche')
  // `revues` dit « catégorie revue » et sort la fiche de la file « À confirmer » (lotSuivant) : un lot de grilles ne revoit pas la catégorie (revue adverse S402).
  if (f.lot.revues !== undefined) erreurs.push('un lot de grilles ne déclare aucune fiche revue')
  if (f.lot.propositions.length === 0) erreurs.push('aucune proposition : rien à relire')
  const lu = lireLot(f.lot, f.date)
  if (!lu.ok) erreurs.push(...lu.erreurs)
  const aGriller = new Map(fichesAGriller(fiches).map((b) => [b.n, b]))
  const vus = new Set<string>()
  for (const [i, p] of f.lot.propositions.entries()) {
    const ici = `proposition ${String(i + 1)} (${p.n})`
    if (vus.has(p.n)) erreurs.push(`${ici} : fiche proposée deux fois`)
    vus.add(p.n)
    const b = aGriller.get(p.n)
    if (b === undefined) {
      erreurs.push(`${ici} : fiche inconnue, ou qui n'est plus à griller (grille déjà là, fermée, note prudente)`)
      continue
    }
    const { horaires, ...autres } = p.changements
    if (Object.keys(autres).length > 0) erreurs.push(`${ici} : un lot de grilles ne change que les horaires`)
    const bloc = horaires?.[0]
    if (horaires?.length !== 1 || bloc === undefined) {
      erreurs.push(`${ici} : un seul bloc d'horaires attendu`)
      continue
    }
    for (const d of defautsDeGrille(bloc, p.extrait, b)) erreurs.push(`${ici} : ${d}`)
    if (p.sources.length !== 1 || p.sources[0] !== bloc.source) erreurs.push(`${ici} : la seule source de la proposition est celle du bloc`)
    if (p.verifieLe !== f.date || bloc.verifieLe !== f.date) erreurs.push(`${ici} : datée d'un autre jour que le fichier`)
  }
  for (const x of f.refus) {
    if (vus.has(x.n)) erreurs.push(`refus de ${x.n} : la fiche est aussi proposée`)
    vus.add(x.n)
  }
  return erreurs
}
