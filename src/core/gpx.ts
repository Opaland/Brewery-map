import { t } from '../i18n'
import { adresseComplete, deLaCommune } from './fiche'
import type { Brasserie } from './schema'

/**
 * S407 (#376) — La tournée en GPX, pour une application de vélo ou de
 * randonnée. Le fichier se fabrique dans le navigateur et ne porte que les
 * étapes : ni le départ, ni la position, ni une heure (AGENTS.md §0). L'ordre
 * est celui de l'écran.
 */

export const NOM_DU_FICHIER_GPX = 'mousse-de-poche-tournee.gpx'

/** Les cinq caractères que XML réserve ; l'apostrophe typographique n'en est pas. */
const xml = (texte: string) => texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * Ce que le point vaut : une application de randonnée mène au point, pas à
 * l'adresse écrite. Mêmes cas que `phrasePosition` (fiche), dits pour un
 * fichier lu hors de l'application.
 */
function avertissement(b: Pick<Brasserie, 'coordPrecision' | 'c'>): string {
  if (b.coordPrecision === 'centre') return t('Attention : ce point est le centre {deCommune}, pas la brasserie.', { deCommune: deLaCommune(b.c) })
  if (b.coordPrecision === 'commune') return t('Attention : ce point est approximatif, parfois à plusieurs kilomètres de la brasserie.')
  if (b.coordPrecision === 'osm') return t('Point placé sur OpenStreetMap, non vérifié sur place.')
  return ''
}

/** Le nombre d'étapes dont le point n'est pas l'adresse : l'écran le dit avant le téléchargement. */
export function etapesHorsAdresse(etapes: readonly Pick<Brasserie, 'coordPrecision'>[]): number {
  return etapes.filter((b) => b.coordPrecision === 'centre' || b.coordPrecision === 'commune').length
}

function description(b: Brasserie): string {
  const lieu = b.addr === '' ? `${b.c} (${b.d})` : adresseComplete(b)
  const suite = avertissement(b)
  return suite === '' ? lieu : `${lieu}${/[.!?]$/.test(lieu) ? '' : '.'} ${suite}`
}

const point = (balise: 'wpt' | 'rtept', b: Brasserie, retrait: string, avecDescription: boolean) =>
  `${retrait}<${balise} lat="${String(b.lat)}" lon="${String(b.lon)}">\n${retrait}  <name>${xml(b.n)}</name>${avecDescription ? `\n${retrait}  <desc>${xml(description(b))}</desc>` : ''}\n${retrait}</${balise}>`

export function gpxDeLaTournee(etapes: readonly Brasserie[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Mousse de Poche" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${xml(t('Ma tournée, Mousse de Poche'))}</name>
    <desc>${xml(t('Les étapes seules, dans l’ordre. Vérifiez avant de partir que chacune vous accueille.'))}</desc>
  </metadata>
${etapes.map((b) => point('wpt', b, '  ', true)).join('\n')}
  <rte>
    <name>${xml(t('Ma tournée'))}</name>
${etapes.map((b) => point('rtept', b, '    ', false)).join('\n')}
  </rte>
</gpx>
`
}
