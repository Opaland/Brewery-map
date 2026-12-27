import { APOSTROPHES, cible, motsCherches, normaliser, trouve } from './recherche'

/**
 * « Chercher « ninkasi » » (S605, #465) : après une faute de frappe, le texte le
 * plus proche qui mène à une brasserie. Proposé, jamais appliqué.
 */
interface Nommee {
  readonly n: string
  readonly c: string
}

/** Fautes tolérées selon la longueur du mot : seuils de présentation (§2, S605). */
const fautesTolerees = (mot: string): number => (mot.length >= 8 ? 2 : mot.length >= 5 ? 1 : 0)

/** Lettres à changer, ajouter, ôter ou inverser (deux voisines) pour passer d'un mot à l'autre. */
export function distanceDeFrappe(a: string, b: string): number {
  let avant: number[] = []
  let hier = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const jour = [i]
    for (let j = 1; j <= b.length; j++) {
      const meme = a[i - 1] === b[j - 1] ? 0 : 1
      let d = Math.min((hier[j] ?? 0) + 1, (jour[j - 1] ?? 0) + 1, (hier[j - 1] ?? 0) + meme)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, (avant[j - 2] ?? 0) + 1)
      jour.push(d)
    }
    avant = hier
    hier = jour
  }
  return hier[b.length] ?? 0
}

const motsDe = (texte: string) => normaliser(texte.replace(APOSTROPHES, '')).split(' ')

/**
 * Le texte à proposer, ou rien. Chaque mot introuvable est remplacé par le mot
 * le plus proche des noms et des communes ; à égalité, le plus fréquent.
 * `undefined` si un mot n'en a aucun, ou si le texte corrigé ne mène à rien.
 */
export function texteProche(brasseries: readonly Nommee[], texte: string): string | undefined {
  const mots = motsCherches(texte)
  if (mots.length === 0) return undefined
  const frequences = new Map<string, number>()
  for (const b of brasseries) for (const m of new Set([...motsDe(b.n), ...motsDe(b.c)])) frequences.set(m, (frequences.get(m) ?? 0) + 1)
  const connus = [...frequences.keys()]
  let change = false
  const corriges: string[] = []
  for (const mot of mots) {
    if (connus.some((c) => c.includes(mot))) {
      corriges.push(mot)
      continue
    }
    const max = fautesTolerees(mot)
    let meilleur: { mot: string; d: number; n: number } | undefined
    for (const c of max === 0 ? [] : connus) {
      if (Math.abs(c.length - mot.length) > max) continue
      const d = distanceDeFrappe(mot, c)
      const n = frequences.get(c) ?? 0
      if (d <= max && (meilleur === undefined || d < meilleur.d || (d === meilleur.d && n > meilleur.n))) meilleur = { mot: c, d, n }
    }
    if (meilleur === undefined) return undefined
    corriges.push(meilleur.mot)
    change = true
  }
  if (!change) return undefined
  // La règle même de la recherche (« st » y vaut « saint »), pas une copie.
  const trouvees = brasseries.filter((b) => {
    const ou = cible(b)
    return corriges.every((m) => trouve(ou, m))
  })
  const [seule] = trouvees
  if (seule === undefined) return undefined
  // Une seule brasserie, et les mots sont dans son nom : son nom, tel qu'il s'écrit.
  const nom = motsDe(seule.n).join(' ')
  return trouvees.length === 1 && corriges.every((m) => nom.includes(m)) ? seule.n : corriges.join(' ')
}
