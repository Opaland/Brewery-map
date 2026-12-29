import { typeTape } from './styles-de-biere'
import { AVANT, estUnLieu, lieuTape, ouvreParUnePreposition, type LieuTape } from './tournures'

export interface StyleEtLieu {
  type: NonNullable<ReturnType<typeof typeTape>>
  lieu: LieuTape
}

/**
 * Ce qui suit un style et porte aussi le nom d'une commune : Bio est dans le
 * Lot, Cassis près de Marseille. « Ipa à Cassis » reste la ville. Liste fermée.
 */
const PAS_APRES_UN_STYLE = /^(?:bio|locales?|artisanales?|fortes?|l[ée]g[èe]res?|douces?|sucr[ée]es?|fruit[ée]es?|am[èe]res?|s[èe]ches?|rouges?|noires?|cassis|cerises?|framboises?|fraises?|citrons?|miel|caf[ée]|chocolat|pression|bouteilles?|canettes?|f[ûu]ts?|houblon|malts?|session|double|triple|no[ëe]l|pas\s+ch[èe]re?s?|bi[èe]res?|beers?|brasseries?|brewer(?:y|ies))$/iu
/** « Paris 11e », « Lyon 3ème » : la ville. */
const ARRONDISSEMENT = /^(paris|lyon|marseille)\s+\d{1,2}\s*(?:e|er|[èe]me)$/iu

/** « Blonde, Lyon », « ipa - Lyon », « blonde-Lyon » ; pas « Saint-Étienne ». */
const separer = (texte: string): string =>
  texte
    .trim()
    .replace(/\s*[,;/]\s*|\s+[-–]\s+/gu, ' ')
    .replace(/^(\p{L}+)-(?=\p{L})/u, (tout, mot: string) => (typeTape(mot) === undefined ? tout : `${mot} `))

/**
 * Un style au début ou à la fin du texte, et ce qui reste. Le style le plus
 * long gagne : « pale ale Lyon » n'est pas « pale ».
 */
export function styleEtReste(texte: string): { type: StyleEtLieu['type']; reste: string } | undefined {
  if (typeTape(texte) !== undefined) return undefined
  const propre = separer(texte)
  // À la fin, le texte entier : `AVANT` mangerait l'article de « La Rochelle blonde ».
  for (const [mots, auDebut] of [[propre.replace(AVANT, '').split(/\s+/u), true], [propre.split(/\s+/u), false]] as const) {
    for (let n = mots.length - 1; n > 0; n--) {
      const type = typeTape((auDebut ? mots.slice(0, n) : mots.slice(-n)).join(' '))
      if (type !== undefined) return { type, reste: (auDebut ? mots.slice(n) : mots.slice(0, -n)).join(' ') }
    }
  }
  return undefined
}

/**
 * « Blonde Lyon », « Lyon ipa », « une ipa à Lyon » (S764) : un style, et le
 * lieu dans le reste. Comme `lieuTape`, à ne lire que si la recherche ne
 * trouve rien ; rien n'est cherché à la place de la personne.
 */
export function styleEtLieu(texte: string): StyleEtLieu | undefined {
  const lu = styleEtReste(texte)
  if (lu === undefined) return undefined
  const { type } = lu
  const reste = lu.reste
    .replace(/^(?:de\s+|d['’]\s*)/iu, '')
    .replace(/^du\s+/iu, 'au ')
    .replace(/^des\s+/iu, 'aux ')
    .replace(ARRONDISSEMENT, '$1')
  if (PAS_APRES_UN_STYLE.test(reste) || typeTape(reste) !== undefined || !estUnLieu(reste)) return undefined
  const tournure = lieuTape(reste)
  if (tournure.formes.length > 0) return { type, lieu: tournure }
  // « À emporter », « en Bretagne » : une préposition, mais pas un lieu qu'on sait chercher.
  return ouvreParUnePreposition(reste) ? undefined : { type, lieu: { formes: [reste], departement: true, sur: false } }
}
