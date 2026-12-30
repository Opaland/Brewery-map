import objets from '../data/breweries.json?osm'
import type { Brasserie } from './core/schema'
import { t } from './i18n'
import { LienExterne } from './LienExterne'

/**
 * La même brasserie sur OpenStreetMap (S412, #381), pour la corriger là-bas :
 * les fiches de `data/` seulement ; un point de la couche OpenStreetMap a son
 * propre lien. Chargé quand une fiche s'ouvre : les numéros d'objets
 * pèseraient sur le premier écran.
 */
export default function VoirOsm({ brasserie }: { brasserie: Brasserie }) {
  const osm = (objets as Readonly<Record<string, string>>)[brasserie.n]
  if (osm === undefined) return null
  return (
    <p className="fiche-aide" data-testid="voir-osm">
      <LienExterne href={`https://www.openstreetmap.org/${osm}`}>
        {t('Voir et corriger sur OpenStreetMap')}
        <span className="lecteur-seul"> {brasserie.n}</span>
      </LienExterne>{' '}
      {t('Il faut un compte OpenStreetMap, gratuit. Une correction là-bas n’arrive pas ici : signalez-la aussi ci-dessus.')}
    </p>
  )
}
