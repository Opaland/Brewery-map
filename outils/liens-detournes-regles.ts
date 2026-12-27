/**
 * S574 — les règles du relevé des liens détournés, sans réseau
 * (`outils/liens-detournes.ts` les applique). Le relevé désigne, un humain
 * décide : « Suivre les indications Le Lac – Le Casino » (Gérardmer) est une
 * vraie page de brasserie.
 */
import { texteLisible } from './recontrole-regles'

/** Tous les liens écrits dans une valeur de `data/` ou de la couche OSM, où qu'ils soient. */
export function liensDe(valeur: unknown): string[] {
  if (typeof valeur === 'string') return valeur.match(/https?:\/\/[^\s"»)]+/g) ?? []
  if (Array.isArray(valeur)) return valeur.flatMap(liensDe)
  if (typeof valeur === 'object' && valeur !== null) return Object.values(valeur).flatMap(liensDe)
  return []
}

const JEUX = /\b(casinos?|kasino|slots?|togel|toto macau|judi|poker|paris sportifs?|betting|pokies|jackpot)\b/giu
const ESCORTE = /\b(escortes?|escort girls?|accompagnements? (?:exclusifs?|discrets?)|partenaire lyonnaise)\b/iu
const A_VENDRE = /domain (?:name )?(?:is )?for sale|buy this domain|parked domain|domaine? (?:est )?[àa] vendre|achetez ce domaine/iu

/**
 * Pourquoi relire cette page, ou `undefined`. Un seul mot de jeu suffit dans
 * le titre ; dans le texte il en faut trois : une page de brasserie peut
 * nommer le casino de sa ville. Seuil de présentation (§2) : il allonge ou
 * raccourcit une liste qu'un humain relit.
 */
export function raisonDeRelire(html: string): string | undefined {
  const titre = /<title[^>]*>([\s\S]*?)<\/title>/iu.exec(html)?.[1] ?? ''
  const texte = texteLisible(html)
  if (A_VENDRE.test(texte) || A_VENDRE.test(titre)) return 'domaine à vendre'
  if (ESCORTE.test(texte) || ESCORTE.test(titre)) return 'site d’escorte'
  if (titre.match(JEUX) !== null || (texte.match(JEUX) ?? []).length >= 3) return 'jeux d’argent'
  return undefined
}
