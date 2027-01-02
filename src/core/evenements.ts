import { MOTIF_IDENTIFIANT } from './identifiant'
import { lienSchema } from './schema'
import { z } from './zod'

/**
 * Les événements (S417, #386) : portes ouvertes et fêtes de la bière, lus sur
 * la page de la brasserie ou de l'organisateur (règle d'entrée :
 * `docs/DONNEES.md`). La validation vit au build (`build/valider-donnees.ts`),
 * la preuve dans `curation/` (`verifierEvenements`, lancée par la garde).
 */
const evenementSchema = /* @__PURE__ */ (() => z
  .object({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'identifiant en minuscules, chiffres et tirets'),
    /** Les mots de la source. */
    titre: z.string().trim().min(1),
    du: z.iso.date(),
    /** Dernier jour, compris. Absent : un seul jour. */
    au: z.iso.date().optional(),
    lieu: z.string().trim().min(1),
    /** Ce que la source réserve : à qui, quel jour. Ses mots. */
    precision: z.string().trim().min(1).optional(),
    /** L'`id` de la fiche, quand l'événement est celui d'une brasserie. */
    fiche: z.string().regex(MOTIF_IDENTIFIANT).optional(),
    source: lienSchema,
    verifieLe: z.iso.date(),
  })
  .strict()
  .refine((e) => e.au === undefined || e.au >= e.du, { error: 'la fin précède le début', path: ['au'] }))()

export type Evenement = z.infer<typeof evenementSchema>
/** Ce que la page reçoit : le build joint le nom de la fiche. */
export type EvenementAffiche = Evenement & { nomDeFiche?: string }

interface FicheLiee {
  id?: string | undefined
  n: string
  fermee?: unknown
}

export function validerEvenements(
  donnees: unknown,
  fiches: readonly FicheLiee[],
): { ok: true; evenements: EvenementAffiche[] } | { ok: false; erreurs: string[] } {
  const lu = z.array(evenementSchema).safeParse(donnees)
  if (!lu.success) {
    return { ok: false, erreurs: lu.error.issues.map((i) => `${i.path.map(String).join('.') || '(racine)'} : ${i.message}`) }
  }
  const erreurs: string[] = []
  const vus = new Set<string>()
  const parId = new Map(fiches.map((f) => [f.id, f]))
  const evenements = lu.data.map((e): EvenementAffiche => {
    if (vus.has(e.id)) erreurs.push(`${e.id} : identifiant en double`)
    vus.add(e.id)
    if (e.fiche === undefined) return e
    const fiche = parId.get(e.fiche)
    if (fiche === undefined) erreurs.push(`${e.id} : aucune fiche « ${e.fiche} »`)
    else if (fiche.fermee !== undefined) erreurs.push(`${e.id} : la fiche « ${e.fiche} » est fermée`)
    return fiche === undefined ? e : { ...e, nomDeFiche: fiche.n }
  })
  return erreurs.length > 0 ? { ok: false, erreurs } : { ok: true, evenements }
}

const CHAMPS = ['id', 'titre', 'du', 'au', 'lieu', 'precision', 'fiche', 'source', 'verifieLe'] as const
const empreinteDe = (e: Readonly<Record<string, unknown>>) => JSON.stringify(CHAMPS.map((c) => e[c] ?? null))

const lotSchema = /* @__PURE__ */ (() => z.object({
  evenements: z.array(z.looseObject({ extraits: z.array(z.string().trim().min(1)).min(1) })),
}))()

/**
 * La garde : chaque événement de `data/evenements.json` se retrouve, champ
 * pour champ, dans un lot `curation/*-evenements.json` qui cite les mots lus.
 * Retirer un événement reste libre ; en changer un demande une nouvelle lecture.
 */
export function verifierEvenements(donnees: readonly Evenement[], lots: readonly unknown[]): string[] {
  const lus = new Set(
    lots.flatMap((brut) => {
      const lot = lotSchema.safeParse(brut)
      return lot.success ? lot.data.evenements.map(empreinteDe) : []
    }),
  )
  return donnees
    .filter((e) => !lus.has(empreinteDe(e)))
    .map((e) => `${e.id} : absent des lots curation/*-evenements.json (ou changé depuis la lecture, ou sans extrait)`)
}

/**
 * Les événements du mois du jour « AAAA-MM-JJ » qui ne sont pas passés, dans
 * l'ordre des dates. Le dernier jour compte ; un événement à cheval sur deux
 * mois paraît dans les deux.
 */
export function evenementsDuMois<E extends Evenement>(evenements: readonly E[], jour: string): E[] {
  const mois = jour.slice(0, 7)
  return evenements
    .filter((e) => (e.au ?? e.du) >= jour && e.du.slice(0, 7) <= mois)
    .sort((a, b) => a.du.localeCompare(b.du) || a.titre.localeCompare(b.titre, 'fr'))
}
