import { numerosDuLot, type Lot, type Retrait } from './curation'
import type { NomsDevenus } from './noms-devenus'

/**
 * S811 (#192) — Les noms sortis de `data/breweries.json`. S553 suit ceux de
 * la couche OpenStreetMap ; ici, un lot qui renomme une fiche ou la réunit à
 * une autre écrit l'ancien nom dans la même table. Sert aux outils et aux
 * tests : la page ne l'importe pas.
 */

/** Les retraits d'un lot parmi les numéros acceptés. */
export function retraitsAcceptes(lot: Lot, acceptees: ReadonlySet<number>): Retrait[] {
  const retraits = lot.retraits ?? []
  const base = numerosDuLot(lot) - retraits.length
  return retraits.filter((_, i) => acceptees.has(base + i + 1))
}

type Fiches = readonly { n: string; id?: string | undefined }[]

const parNom = (table: Iterable<[string, string]>) => Object.fromEntries([...table].sort(([a], [b]) => (a < b ? -1 : 1)))

/** La table après un lot : ce qui menait à une fiche retirée suit celle qu'elle devient, ou s'en va. */
export function suivreRetraits(table: NomsDevenus, retraits: readonly Retrait[], avant: Fiches, apres: Fiches): Record<string, string> {
  const id = (fiches: Fiches, n: string | undefined) => fiches.find((b) => b.n === n)?.id
  const suivie = new Map(Object.entries(table))
  for (const r of retraits) {
    const [ancien, cible] = [id(avant, r.n), id(apres, r.devient)]
    for (const [nom, vers] of suivie) {
      if (vers !== ancien) continue
      if (cible === undefined) suivie.delete(nom)
      else suivie.set(nom, cible)
    }
    if (cible !== undefined) suivie.set(r.n, cible)
  }
  // Un nom porté désigne celle qui le porte.
  for (const { n } of apres) suivie.delete(n)
  return parNom(suivie)
}

/**
 * S816 (#654) — les pages des fiches réunies à une autre : ancien `id` →
 * `id` de celle qui la réunit. Le nom seul ne dit pas l'`id` d'une fiche
 * partie (un homonyme a un suffixe) : il se note au moment du lot, dans
 * `curation/pages-reunies.json`. Une fiche renommée garde son `id` (S811).
 */
export function suivrePages(table: Record<string, string>, retraits: readonly Retrait[], avant: Fiches, apres: Fiches): Record<string, string> {
  const id = (fiches: Fiches, n: string | undefined) => fiches.find((b) => b.n === n)?.id
  const suivie = new Map(Object.entries(table))
  for (const r of retraits) {
    const [ancien, cible] = [id(avant, r.n), id(apres, r.devient)]
    if (ancien === undefined) continue
    for (const [de, vers] of suivie) {
      if (vers !== ancien) continue
      if (cible === undefined) suivie.delete(de)
      else suivie.set(de, cible)
    }
    if (cible !== undefined && cible !== ancien) suivie.set(ancien, cible)
  }
  // Un `id` porté a sa page : rien ne la redirige.
  for (const b of apres) if (b.id !== undefined) suivie.delete(b.id)
  return parNom(suivie)
}

/**
 * La table recalculée sur l'historique de la couche OpenStreetMap, sans
 * perdre un nom déjà suivi : la fiche a pu déménager loin du point, être
 * réunie à une autre, ou son nom venir de `data/`, que l'historique de la
 * couche ne connaît pas. Un nom de `data/` l'emporte : c'est la fiche que la
 * personne voyait. Un nom porté par deux points ne se devine toujours pas.
 *
 * Un rapprochement reconnu faux s'enlève donc à la main de la table.
 */
export function tenirLesNoms(x: {
  avant: NomsDevenus
  calculee: NomsDevenus
  disparues: readonly { nom: string; osm: string }[]
  connus: ReadonlySet<string>
  /** Les `id` des fiches et les objets des points d'aujourd'hui. */
  cibles: ReadonlySet<string>
  /** Les noms des fiches et des points d'aujourd'hui. */
  portes: ReadonlySet<string>
}): Record<string, string> {
  const points = new Map<string, Set<string>>()
  for (const { nom, osm } of x.disparues) points.set(nom, (points.get(nom) ?? new Set()).add(osm))
  const tenus = Object.entries(x.avant).filter(
    ([nom, cible]) =>
      x.cibles.has(cible) && !x.portes.has(nom) && (x.connus.has(nom) || (!(nom in x.calculee) && points.get(nom)?.size === 1)),
  )
  return parNom([...Object.entries(x.calculee), ...tenus])
}

/** La liste des noms connus, complétée ; aucun n'en sort jamais. */
export const completerNomsConnus = (connus: readonly string[], fiches: Fiches): string[] =>
  [...new Set([...connus, ...fiches.map((b) => b.n)])].sort()

/**
 * Les noms connus qui ne mènent plus nulle part sans que personne l'ait
 * décidé : ni portés, ni dans la table, ni retirés sans suite par un accord
 * (directement, ou après un renommage). `retraits` : dans l'ordre des accords.
 */
export function nomsPerdus(connus: readonly string[], portes: ReadonlySet<string>, table: NomsDevenus, retraits: readonly Retrait[]): string[] {
  const suite = new Map(retraits.map((r) => [r.n, r.devient]))
  const retireeSansSuite = (nom: string): boolean => {
    const vus = new Set<string>()
    for (let n: string | undefined = nom; n !== undefined; n = suite.get(n)) {
      if (vus.has(n) || !suite.has(n)) return false
      vus.add(n)
    }
    return true
  }
  return connus.filter((n) => !portes.has(n) && !Object.hasOwn(table, n) && !retireeSansSuite(n))
}
