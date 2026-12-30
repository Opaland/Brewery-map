/** S415 (#384) — la visite, relue sur la page par `controler`. Sans réseau. */
import { extraitSurLaPage, texteComparable } from '../src/core/curation'
import { lireVisite, type Possible } from '../src/core/visite-regles'

/**
 * Les phrases de la page. Un retour à la ligne du source HTML n'en finit pas
 * une (« Aucune⏎visite sur rendez-vous ») ; dans un texte sans balises, si.
 */
function phrasesDeLaPage(page: string): string[] {
  const html = /<\w+[^>]*>/.test(page)
  return (html ? page.replace(/\s+/g, ' ') : page)
    .replace(/<\/?(?:p|div|li|ul|ol|h\d|br|td|th|tr|section|article|header|footer|nav|button|option|label|title)\b[^>]*>/gi, '\n')
    .split(/[.!?;]+(?=\s|<|$)|\n/)
    .map(texteComparable)
    .filter((p) => p !== '')
}

/** L'écart de l'extrait : absent, ou coupé d'une phrase qui dit autre chose (« Aucune visite sur rendez-vous »). */
export function ecartDeVisite({ possible, extrait }: { possible: Possible; extrait: string }, page: string): string | undefined {
  if (!extraitSurLaPage(extrait, page)) return 'ABSENTE'
  const phrases = phrasesDeLaPage(page)
  const texte = phrases.join(' ')
  const cite = texteComparable(extrait)
  for (let i = texte.indexOf(cite); i !== -1; i = texte.indexOf(cite, i + 1)) {
    // Toutes les phrases que l'extrait touche, entières.
    let debut = 0
    const touchees = phrases.filter((p) => {
      const de = debut
      debut += p.length + 1
      return de < i + cite.length && de + p.length > i
    })
    if (lireVisite(touchees.join('. ')) !== possible) return 'CONTREDITE par sa phrase'
  }
  return undefined
}
