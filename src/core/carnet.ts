import { t } from '../i18n'
import { distanceKm, type Point } from './distance'
import type { Note, Visite } from './preferences'
import type { Brasserie } from './schema'

/** Une ligne de l'écran « Mon carnet » (S495, #342). */
export interface EntreeDuCarnet {
  fiche: Brasserie
  favori: boolean
  /** Le jour de la visite (AAAA-MM-JJ). */
  visite?: string
  note?: string
  /** Depuis le départ choisi ; absente quand aucun ne l'est (S502). */
  km?: number
}

/**
 * Ce que la personne a gardé, brasserie par brasserie : favoris, visites et
 * notes réunis, chaque nom une fois. Les noms qui ne sont plus dans les
 * données sont laissés de côté : l'écran les dit à part (orphelins, A16).
 * Ordre (S502) : la plus proche du départ choisi en premier ; sans départ,
 * par nom, sans tenir compte de la casse ni des accents. Le calcul se fait
 * ici, dans le navigateur : la position n'en sort pas (§0).
 */
export function entreesDuCarnet(
  favoris: readonly string[],
  visites: readonly Visite[],
  notes: readonly Note[],
  fiches: readonly Brasserie[],
  depart?: Point,
): EntreeDuCarnet[] {
  const parNom = new Map(fiches.map((b) => [b.n, b]))
  const visiteDe = new Map(visites.map((v) => [v.nom, v.date]))
  const noteDe = new Map(notes.map((n) => [n.nom, n.texte]))
  const noms = new Set([...favoris, ...visiteDe.keys(), ...noteDe.keys()])
  const tri = new Intl.Collator('fr', { sensitivity: 'base' })
  return [...noms]
    .flatMap((nom) => {
      const fiche = parNom.get(nom)
      if (fiche === undefined) return []
      const visite = visiteDe.get(nom)
      const note = noteDe.get(nom)
      return [
        {
          fiche,
          favori: favoris.includes(nom),
          ...(visite === undefined ? {} : { visite }),
          ...(note === undefined ? {} : { note }),
          ...(depart === undefined ? {} : { km: distanceKm(depart, fiche) }),
        },
      ]
    })
    .sort((a, b) => (a.km ?? 0) - (b.km ?? 0) || tri.compare(a.fiche.n, b.fiche.n))
}

/**
 * Le carnet en une ligne (S502) : ce qu'il réunit, et dans quel ordre.
 * `depart` : le départ choisi, en mots ; absent, aucune distance n'est dite.
 */
export function resumeDuCarnet(entrees: readonly EntreeDuCarnet[], depart?: string): string {
  const n = entrees.length
  const favorites = entrees.filter((e) => e.favori).length
  const visitees = entrees.filter((e) => e.visite !== undefined).length
  const notees = entrees.filter((e) => e.note !== undefined).length
  const parties = [n > 1 ? t('{n} brasseries', { n }) : t('{n} brasserie', { n })]
  if (favorites > 0) parties.push(favorites > 1 ? t('{n} favorites', { n: favorites }) : t('{n} favorite', { n: favorites }))
  if (visitees > 0) parties.push(visitees > 1 ? t('{n} visitées', { n: visitees }) : t('{n} visitée', { n: visitees }))
  if (notees > 0) parties.push(t('{n} avec une note', { n: notees }))
  if (depart === undefined) {
    if (n > 1) parties.push(t('par ordre alphabétique'))
  } else {
    parties.push(n > 1 ? t('la plus proche d’abord, depuis {origine}', { origine: depart }) : t('distance depuis {origine}', { origine: depart }))
  }
  return parties.join(' · ')
}
