import { identifiantDAdresse } from './adresse-de-page'

/**
 * L'identifiant figé d'une fiche (S490, #192 ; Cédric le 26/12 : « Oui, `id`
 * figé », département-commune-nom, jamais recalculé). Il s'écrit une fois
 * dans `data/`, à l'entrée de la fiche, et ne suit plus ni son nom ni sa
 * commune : l'adresse de sa page, et demain le carnet, tiennent à lui.
 */

/** La forme d'un `id` : le département, puis des mots en minuscules, chiffres et tirets. */
export const MOTIF_IDENTIFIANT = /^(\d{2}|2[ab])(-[a-z0-9]+)+$/

/**
 * L'`id` d'une fiche qui entre : département, commune, nom. Un `id` déjà
 * pris (une homonyme dans la même commune, ou une fiche qui a déménagé puis
 * une autre du même nom à son ancienne place) reçoit le premier suffixe
 * libre, « -2 », « -3 »… : aucun `id` existant ne change jamais.
 */
export function identifiantDeFiche(f: { d: string; c: string; n: string }, pris: ReadonlySet<string>): string {
  const base = [f.d.toLowerCase(), identifiantDAdresse(f.c), identifiantDAdresse(f.n)].filter((m) => m !== '').join('-')
  if (!pris.has(base)) return base
  for (let k = 2; ; k++) {
    const candidat = `${base}-${String(k)}`
    if (!pris.has(candidat)) return candidat
  }
}
