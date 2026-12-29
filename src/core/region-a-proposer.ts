import { compterParDepartement, type Filtres } from './recherche'
import type { Brasserie } from './schema'
import { styleEtReste, type StyleEtLieu } from './style-et-lieu'
import { regionTapee } from './tournures'

export interface RegionProposee {
  /** Les départements à proposer, dans l'ordre de leur numéro. */
  codes: string[]
  /** Un style est tapé avec la région : celui posé avant tombe au geste. */
  styleTape: boolean
  /** Le style tapé, seulement si le geste en montre (S764, CA5). */
  style?: StyleEtLieu['type']
}

/**
 * « Bretagne », « ipa en Bretagne » (S773, #578) : il n'y a pas de filtre par
 * région, ses départements qui ont des brasseries se proposent. Avec un
 * style, ceux où il s'en trouve, filtres en cours compris ; si aucun n'en a,
 * tous, sans l'annoncer.
 */
export function regionAProposer(texte: string, brasseries: readonly Brasserie[], filtres: Filtres): RegionProposee | undefined {
  const lu = styleEtReste(texte)
  const region = regionTapee(lu?.reste ?? texte)
  if (region === undefined) return undefined
  const dans = (compte: ReadonlyMap<string, number>) => region.filter((d) => compte.has(d))
  const avecStyle = lu === undefined ? [] : dans(compterParDepartement(brasseries, { ...filtres, type: lu.type }))
  if (lu !== undefined && avecStyle.length > 0) return { codes: avecStyle, styleTape: true, style: lu.type }
  const codes = dans(compterParDepartement(brasseries))
  return codes.length === 0 ? undefined : { codes, styleTape: lu !== undefined }
}
