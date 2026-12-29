import type { Brasserie } from './schema'
import type { TypeCherche, TypeDeBiere } from './bieres'

/**
 * Les mots de style d'un texte sans accents ni majuscules. Mêmes familles que
 * `typeDuStyleUntappd` (S53) : le porter avec les brunes, le witbier avec les
 * blanches. Lus par la relecture des bières (S428, `bieres-ia.ts`) et par le
 * filtre par type (S609) : une seule table (§4ter).
 */
export const STYLES_NOMMES: readonly (readonly [RegExp, Exclude<TypeDeBiere, 'autre' | 'sans-alcool'>])[] = [
  [/\b(ipa|neipa|indian? pale ale)s?\b/, 'ipa'],
  [/\b(stout|stouts)\b/, 'stout'],
  [/\b(sour|sours|gose|berliner|lambic|kriek)\b/, 'sour'],
  [/\b(blanches?|witbier|weizen|weissbier|hefeweizen|wheat)\b/, 'blanche'],
  [/\b(ambrees?|amber|red ale|rousses?)\b/, 'ambree'],
  // « porter » est aussi le verbe : le style seulement après un article ou un
  // qualificatif (persona Karim, S428 : « une bière à porter en soirée »).
  [/\b(brunes?|brown ale|porters|(?:un|le|notre|du|ce|imperial|baltic|robust) porter)\b/, 'brune'],
  [/\b(lagers?|pils|pilsner|pilsners|helles)\b/, 'lager'],
  [/\b(blondes?|golden ale)\b/, 'blonde'],
]

/**
 * Les trois styles que seul le filtre connaît (S609, #50), les plus fréquents
 * des bières « autre ». Ils passent avant la couleur : une « blonde (pale
 * ale) » est une pale ale. Écartés parce qu'ils ne disent pas une triple :
 * « triple fermentation », « triple hops », « triple épices », « triple
 * grain », et le nom de bière « Triple Salto ».
 */
const STYLES_DU_FILTRE: readonly (readonly [RegExp, Exclude<TypeCherche, TypeDeBiere>])[] = [
  [/\b(triples?|tripels?|trippels?)\b(?! (?:fermentation|hop|epice|grain|salto|n?e?ipa|.*\bstout))/, 'triple'],
  [/\b(?<!indian? )(?:pale ales?|apa)\b/, 'pale-ale'],
  // « Bière de saison » dit le moment de l'année, pas le style ; « Briarde
  // saison » n'est pas « de saison » (S788, #607). « La belle saison » et « La
  // Saison des Amours » sont des noms (S793).
  [/\b(?<!\b(?:de|belle) )saisons?\b(?! des\b)/, 'saison'],
]

/** « Tête d'or » → « tete d'or ». */
const sansAccent = (texte: string) => texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/**
 * Les types sous lesquels une bière se cherche (S609, #50). Celui que la source
 * donne, et le style du filtre que son libellé nomme : une « blonde » nommée
 * « Triple » se trouve sous les deux (S793, #608, choix de Cédric du 29/12).
 * Une « autre » : ce style, sinon l'unique couleur nommée. Aucune, ou
 * plusieurs (« blonde-ambrée ») : elle reste « autre ». Ne sert qu'au filtre :
 * `data/` et la fiche gardent le type et le libellé de la source.
 */
export function typesCherches(biere: Brasserie['beers'][number]): readonly TypeCherche[] {
  // Dans un libellé, « porter » est un nom, jamais le verbe.
  const texte = sansAccent(biere.libelle ?? '')
    .replace(/\bporter\b/g, 'porters')
    .replace(/\bi\.p\.a\b/g, 'ipa')
  const duFiltre = STYLES_DU_FILTRE.find(([motif]) => motif.test(texte))?.[1]
  if (biere.type !== 'autre') return duFiltre === undefined ? [biere.type] : [biere.type, duFiltre]
  if (duFiltre !== undefined) return [duFiltre]
  const types = new Set(STYLES_NOMMES.filter(([motif]) => motif.test(texte)).map(([, type]) => type))
  return types.size === 1 ? [...types] : ['autre']
}

/**
 * Des mots pour la recherche seule (S763). Pas dans `STYLES_NOMMES` : il lit
 * aussi le texte des sources (`bieres-ia.ts`), où « red », « white » ou
 * « porter » ne disent pas toujours un style.
 */
const MOTS_TAPES: readonly (readonly [RegExp, TypeCherche])[] = [
  [/(?:sans|zero|0) alcools?|(?:non |des)alcoolisees?|(?:non|no|low|zero|0) ?alcohol(?:ic)?|alcohol free|0 ?%|0[.,]0 ?%?/, 'sans-alcool'],
  [/blonds?|golden (?:beer|ale)s?/, 'blonde'],
  [/white (?:beer|ale)s?/, 'blanche'],
  [/red (?:beer|ale)s?/, 'ambree'],
  [/brown|porter/, 'brune'],
  [/pilseners?/, 'lager'],
  [/(?:double|triple) ipas?/, 'ipa'],
]

/**
 * Le style tapé seul dans la recherche (S721, #549) : « des stouts », « bière
 * blanche », « a wheat beer » (S763). Tout le texte, pas un mot dedans : « la
 * blonde du coin » reste un nom qu'on cherche.
 */
export function typeTape(texte: string): TypeCherche | undefined {
  const reste = sansAccent(texte).trim().replace(/[-\s]+/g, ' ').replace(/^(?:(?:une?|des|de la|la|les?|an?|the) |l['’])?(?:bieres? )?/, '')
  // Entier d'abord : « pale ale » n'est pas « pale ».
  for (const mot of [reste, reste.replace(/ (?:beer|ale)s?$/, '')]) {
    for (const [motif, type] of [...STYLES_DU_FILTRE, ...STYLES_NOMMES, ...MOTS_TAPES]) {
      if (motif.exec(mot)?.[0] === mot) return type
    }
  }
  return undefined
}
