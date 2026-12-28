import { typeTape } from './styles-de-biere'
import { AVANT, estUnLieu, lieuTape, type LieuTape } from './tournures'

export interface StyleEtLieu {
  type: NonNullable<ReturnType<typeof typeTape>>
  lieu: LieuTape
}

/**
 * Ce qui suit un style sans être un lieu : « Bio » est une commune du Lot,
 * « Forte » non plus n'est pas ce qu'on cherche. Liste fermée.
 */
const PAS_APRES_UN_STYLE = /^(?:bio|locales?|artisanales?|fortes?|l[ée]g[èe]res?|douces?|sucr[ée]es?|fruit[ée]es?|am[èe]res?|s[èe]ches?|pression|bouteilles?|canettes?|f[ûu]ts?|houblon|malts?|session|double|triple|no[ëe]l|pas\s+ch[èe]re?s?|bi[èe]res?|beers?|brasseries?|brewer(?:y|ies))$/iu

/**
 * « Blonde Lyon », « Lyon ipa », « une ipa à Lyon » (S764) : un style au
 * début ou à la fin du texte, et le lieu dans le reste. Le style le plus long
 * gagne : « pale ale Lyon » n'est pas « pale ». Comme `lieuTape`, à ne lire
 * que si la recherche ne trouve rien ; rien n'est cherché à la place de la
 * personne.
 */
export function styleEtLieu(texte: string): StyleEtLieu | undefined {
  if (typeTape(texte) !== undefined) return undefined
  const mots = texte.trim().replace(AVANT, '').split(/\s+/u)
  for (const auDebut of [true, false]) {
    for (let n = mots.length - 1; n > 0; n--) {
      const type = typeTape((auDebut ? mots.slice(0, n) : mots.slice(-n)).join(' '))
      if (type === undefined) continue
      const reste = (auDebut ? mots.slice(n) : mots.slice(0, -n)).join(' ').replace(/^(?:de\s+|d['’]\s*)/iu, '')
      if (PAS_APRES_UN_STYLE.test(reste) || typeTape(reste) !== undefined || !estUnLieu(reste)) return undefined
      const tournure = lieuTape(reste)
      if (tournure.formes.length > 0) return { type, lieu: tournure }
      // « Autour de moi », « à emporter » : une tournure, mais pas un lieu.
      return debuteParUneTournure(reste) ? undefined : { type, lieu: { formes: [reste], departement: true, sur: false } }
    }
  }
  return undefined
}

/** « Près de X » avec un vrai nom serait un lieu ; si `reste` n'en est pas un, sa préposition le dit. */
const debuteParUneTournure = (reste: string): boolean => /^(?:autour|pr[eè]s|proche|[àa]|vers|dans|en|chez|in|near|around)(?:\s|$)/iu.test(reste)
