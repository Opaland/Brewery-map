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
 * - « sauf », « férié » : une exception que la grille ne sait pas dire.
 * Pistes écartées : laisser Claude seul en juger (un oubli coûte un
 * « fermé » faux) ; refuser toute note longue (trop large).
 */
const PRUDENCE =
  /rendez-vous|\brdv\b|saison|estiva|hiver|\bete\b|printemps|automne|vacances|ferie|\bsauf\b|janvier|fevrier|\bmars\b|avril|\bmai\b|\bjuin\b|juillet|\baout\b|septembre|octobre|novembre|decembre/

const simple = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function notePrudente(note: string): boolean {
  return PRUDENCE.test(simple(note))
}

type FicheGrille = Pick<Brasserie, 'n' | 'cat' | 'note' | 'src' | 'horaires' | 'contact' | 'fermee'>

/** Les fiches à proposer : sans grille, ouvertes, dont la note cite des horaires sans prudence. */
export function fichesAGriller<F extends FicheGrille>(fiches: readonly F[]): F[] {
  return fiches.filter((b) => b.horaires === undefined && b.fermee === undefined && citeDesHoraires(b.note) && !notePrudente(b.note))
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
