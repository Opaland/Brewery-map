import { BRIGNAIS, type Point } from './distance'
import { langueCourante, t } from '../i18n'
import { nomExact, type CommuneFrance } from './communes'
import type { Brasserie } from './schema'

/**
 * D'où l'on compte les distances (S8). Demande de Cédric du 15/10 :
 * « pouvoir faire plus loin que Brignais ».
 *
 * - `brignais` : **aucun départ choisi** (S488, choix de Cédric du 26/12 :
 *   « « Par où commencer ? » seul »). Le nom vient du cahier des charges,
 *   où Brignais était le point par défaut ; il reste celui que le stockage
 *   garde, pour ne rien avoir à migrer. Son point ne sert à aucune distance
 *   (`pointDeDepart`) ;
 * - `position` : la position du navigateur, demandée sur action, jamais
 *   envoyée nulle part ;
 * - `commune` : depuis S21, toute commune de France
 *   (`public/communes-france.json`, son point Wikidata) ; avant, une commune
 *   des données, à la moyenne de ses brasseries. La clé est « nom|département ».
 */
export type Origine =
  | { type: 'brignais'; point: Point }
  /** `pres` : la commune la plus proche, calculée dans le téléphone (S21). */
  | { type: 'position'; point: Point; pres?: string }
  | { type: 'commune'; cle: string; nom: string; point: Point }

export const ORIGINE_DEFAUT: Origine = { type: 'brignais', point: BRIGNAIS }

/**
 * Brignais, proposé comme un départ qu'on choisit (S488) : le berceau du
 * projet reste à un geste, mais c'est alors une commune comme une autre.
 */
export const DEPART_BRIGNAIS: Origine = { type: 'commune', cle: 'Brignais|69', nom: 'Brignais', point: BRIGNAIS }

/** Aucun départ n'a été choisi (S488) : la seule lecture de cet état (§4). */
export function sansDepart(o: Origine): boolean {
  return o.type === 'brignais'
}

/** D'où compter les distances ; rien tant qu'aucun départ n'est choisi (S488). */
export function pointDeDepart(o: Origine): Point | undefined {
  return sansDepart(o) ? undefined : o.point
}

export interface CommuneConnue {
  /** Commune et département : deux communes homonymes ne se confondent pas. */
  cle: string
  nom: string
  point: Point
}

/** Les communes du fichier, une fois chacune, dans l'ordre alphabétique français. */
export function communesConnues(brasseries: readonly Brasserie[]): CommuneConnue[] {
  const groupes = new Map<string, { nom: string; points: Point[] }>()
  for (const b of brasseries) {
    const cle = `${b.c}|${b.d}`
    const groupe = groupes.get(cle) ?? { nom: b.c, points: [] }
    groupe.points.push({ lat: b.lat, lon: b.lon })
    groupes.set(cle, groupe)
  }
  return [...groupes.entries()]
    .map(([cle, { nom, points }]) => ({
      cle,
      nom,
      point: {
        lat: points.reduce((s, p) => s + p.lat, 0) / points.length,
        lon: points.reduce((s, p) => s + p.lon, 0) / points.length,
      },
    }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.cle.localeCompare(b.cle))
}

export function origineDeCommune(c: CommuneConnue): Origine {
  return { type: 'commune', cle: c.cle, nom: c.nom, point: c.point }
}

/** Une commune du fichier de France, prise comme départ. */
export function origineDeCommuneFrance([nom, dep, lat, lon]: CommuneFrance): Origine & { type: 'commune' } {
  return { type: 'commune', cle: `${nom}|${dep}`, nom, point: { lat, lon } }
}

export function libelleOrigine(o: Origine): string {
  switch (o.type) {
    case 'brignais':
      return 'Brignais'
    case 'position':
      return o.pres === undefined ? t('votre position') : t('votre position (près de {pres})', { pres: o.pres })
    case 'commune':
      // Le département départage les homonymes : « Château (71) » (S21).
      return `${o.nom} (${o.cle.split('|')[1] ?? ''})`
  }
}

/**
 * La commune des fiches qui porte exactement le nom tapé, s'il n'y en a
 * qu'une (S441, Chloé) : « Lille » → Lille (59). Casse et accents ignorés. Deux communes de même nom, ou aucune : rien — on ne
 * devine pas pour la personne laquelle elle veut (S295, S390).
 */
export function communeExacte(communes: readonly CommuneConnue[], texte: string): CommuneConnue | undefined {
  // La même règle que le choix d'une commune (`nomExact`, S390) : accents,
  // casse, tirets et apostrophes ne comptent pas ; « Paris 75 » passe.
  const memes = communes.filter((c) => nomExact([c.nom, c.cle.split('|')[1] ?? '', c.point.lat, c.point.lon], texte))
  return memes.length === 1 ? memes[0] : undefined
}

/**
 * « Partir de Lyon (69) », « d'Annecy », « du Mans », « des Sables »
 * (Marie, S622). Un nom en H garde « de » : rien dans la liste ne dit si
 * le h est aspiré.
 */
export function libellePartirDe(o: Origine): string {
  const commune = libelleOrigine(o)
  if (langueCourante() === 'fr') {
    if (/^[aeiouyàâäéèêëîïôöùûüœæ]/iu.test(commune)) return `Partir d’${commune}`
    if (commune.startsWith('Le ')) return `Partir du ${commune.slice(3)}`
    if (commune.startsWith('Les ')) return `Partir des ${commune.slice(4)}`
  }
  return t('Partir de {commune}', { commune })
}
