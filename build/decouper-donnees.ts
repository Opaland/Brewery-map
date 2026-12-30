import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { identifiantDepart } from '../src/core/adresse-de-page.ts'
import { partDesFiches, type Part } from '../src/core/decoupage.ts'

/**
 * Découpe `data/breweries.json` au build (S294, AR8) : `breweries.json?premier-ecran`
 * et `breweries.json?suite` rendent chacun une part du fichier, en module.
 *
 * Placé **après** `validerDonnees` dans `vite.config.ts` : celui-ci lit le
 * texte brut de chaque import du fichier, paramètre compris, et fait échouer
 * le build sur une ligne invalide (§6quater). Le découpage ne voit donc que
 * des données déjà validées.
 */
const MOTIF = /[\\/]data[\\/]breweries\.json\?(premier-ecran|suite|osm)$/

/**
 * La fiche telle qu'elle part dans la page : sans son `id` (S492), sauf s'il
 * ne se retrouve pas depuis le département, la commune et le nom (une
 * brasserie qui a déménagé). « Partager » en a besoin (S796).
 */
export function sansIdentifiant<T extends { id?: string; d: string; c: string; n: string }>(fiche: T): Omit<T, 'id'> {
  if (fiche.id !== undefined && fiche.id !== identifiantDepart(fiche)) return fiche
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- le reste est ce qu'on rend
  const { id, ...reste } = fiche
  return reste
}

/**
 * Sans ses identifiants OpenStreetMap et Wikidata (S412) : ils pèseraient sur
 * le premier écran. `?osm` les rend à part, au lien de la fiche.
 */
export function sansObjets<T extends { osm?: string; wikidata?: string }>(fiche: T): Omit<T, 'osm' | 'wikidata'> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- le reste est ce qu'on rend
  const { osm, wikidata, ...reste } = fiche
  return reste
}

/** Par nom de fiche, son objet OpenStreetMap : la page ne connaît pas les `id`. */
export const objetsParNom = (fiches: readonly { n: string; osm?: string }[]): Record<string, string> => Object.fromEntries(fiches.flatMap((f) => (f.osm === undefined ? [] : [[f.n, f.osm]])))

/** Par `id` de fiche, le texte exact des remarques relues comme sans effet sur les heures (S768, #552). */
export type RemarquesSimples = Readonly<Record<string, readonly string[]>>

/**
 * Pose `remarqueSimple` sur les blocs dont la remarque a été relue. Le texte
 * est comparé mot pour mot, fiche par fiche : une remarque réécrite, ou celle
 * d'une fiche nouvelle, redevient « sous réserve » tant que personne ne l'a relue.
 */
export function marquerRemarques<T extends { id?: string | undefined; horaires?: { remarque?: string | undefined }[] | undefined }>(
  fiches: readonly T[],
  relues: RemarquesSimples,
): T[] {
  return fiches.map((f) => {
    const simples = f.id === undefined ? undefined : relues[f.id]
    if (simples === undefined || f.horaires === undefined) return f
    return { ...f, horaires: f.horaires.map((b) => (b.remarque !== undefined && simples.includes(b.remarque) ? { ...b, remarqueSimple: true as const } : b)) }
  })
}

const REMARQUES_SIMPLES = new URL('./remarques-simples.json', import.meta.url)

export function decouperDonnees(): Plugin {
  return {
    name: 'mousse-decouper-donnees',
    enforce: 'pre',
    transform(code, id) {
      const part = MOTIF.exec(id)?.[1] as Part | 'osm' | undefined
      if (part === undefined) return null
      const lues = JSON.parse(code) as { d: string; c: string; n: string; id?: string; osm?: string; wikidata?: string; horaires?: { remarque?: string }[] }[]
      // L'`id` (S492) ne part pas dans la page : 989 identifiants pèseraient sur
      // le premier écran, et presque tous se retrouvent (S796).
      // Les remarques se marquent avant : la relecture est rangée par `id` (S768).
      const relues = JSON.parse(readFileSync(REMARQUES_SIMPLES, 'utf8')) as RemarquesSimples
      const fiches = marquerRemarques(lues, relues).map(sansIdentifiant).map(sansObjets)
      // Un module JavaScript, déclaré comme tel : avec un paramètre dans
      // l'adresse, Vite 8 ne traite plus le fichier comme du JSON, et le
      // texte rendu était lu comme un module vide (vu au test, S294).
      // `JSON.parse` d'une chaîne : plus rapide à lire qu'un littéral objet.
      const texte = JSON.stringify(JSON.stringify(part === 'osm' ? objetsParNom(lues) : partDesFiches(fiches, part)))
      return { code: `export default JSON.parse(${texte})`, map: null, moduleType: 'js' }
    },
  }
}
