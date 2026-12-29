import departements from '@etalab/decoupage-administratif/data/departements.json'
import regions from '@etalab/decoupage-administratif/data/regions.json'
import { APOSTROPHES, normaliser } from './recherche'

/**
 * Les départements d'une région tapée (S773, #578). Chargé avec la liste du
 * champ ou les propositions : le premier écran n'en a pas besoin. Mêmes
 * données que `regions.ts`, qui sert les pages écrites au build.
 */

/**
 * Les régions d'avant le 1er janvier 2016, qu'on dit toujours (Code officiel
 * géographique de 2015). Celles qui n'ont pas changé n'y sont pas. Un test
 * vérifie que, réunies, elles redonnent celles d'aujourd'hui.
 */
export const AVANT_2016: Readonly<Record<string, string>> = {
  alsace: '67 68',
  aquitaine: '24 33 40 47 64',
  auvergne: '03 15 43 63',
  'basse normandie': '14 50 61',
  bourgogne: '21 58 71 89',
  'champagne ardenne': '08 10 51 52',
  'franche comte': '25 39 70 90',
  'haute normandie': '27 76',
  'languedoc roussillon': '11 30 34 48 66',
  limousin: '19 23 87',
  lorraine: '54 55 57 88',
  'midi pyrenees': '09 12 31 32 46 65 81 82',
  'nord pas de calais': '59 62',
  picardie: '02 60 80',
  'poitou charentes': '16 17 79 86',
  'rhone alpes': '01 07 26 38 42 69 73 74',
}

/**
 * Les sigles d'usage et les noms anglais. Liste fermée. Écartés, faute de
 * limites sûres : « French Riviera », « Loire Valley », « Champagne » (S788).
 */
const AUTREMENT: Readonly<Record<string, string>> = {
  paca: 'provence alpes cote d azur',
  idf: 'ile de france',
  brittany: 'bretagne',
  normandy: 'normandie',
  corsica: 'corse',
  burgundy: 'bourgogne',
  picardy: 'picardie',
  'lower normandy': 'basse normandie',
  'upper normandy': 'haute normandie',
  occitania: 'occitanie',
}

/** « Savoy » : la Savoie et la Haute-Savoie, une région en anglais, deux départements ici (S788, #616). */
const PAYS_ANGLAIS: Readonly<Record<string, readonly string[]>> = { savoy: ['73', '74'] }

const mots = (texte: string): string => normaliser(texte.replace(APOSTROPHES, ' '))

const CODES: ReadonlyMap<string, readonly string[]> = new Map([
  ...Object.entries(PAYS_ANGLAIS),
  ...Object.entries(AVANT_2016).map(([nom, codes]) => [nom, codes.split(' ')] as const),
  ...(regions as readonly { code: string; nom: string }[])
    .map((r) => [mots(r.nom), (departements as readonly { code: string; region: string }[]).filter((d) => d.region === r.code).map((d) => d.code)] as const)
    // « Martinique » : la région est son seul département, que l'on sait déjà chercher.
    .filter(([, codes]) => codes.length > 1),
])

/** « En Bretagne », « dans le Grand Est », « de la région Occitanie ». */
const DEVANT = /^(?:(?:en|dans|in|de|du|des)\s+|d['’]\s*)?(?:(?:le|la|les|the)\s+|l['’]\s*)?(?:r[ée]gion\s+)?/iu

/** Les départements de la région que ce texte nomme en entier ; rien sinon. */
export function codesDeRegion(texte: string): readonly string[] | undefined {
  const nom = mots(texte.trim().replace(DEVANT, ''))
  return CODES.get(Object.hasOwn(AUTREMENT, nom) ? (AUTREMENT[nom] ?? nom) : nom)
}
