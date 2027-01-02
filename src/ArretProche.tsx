import fichier from './donnees-transport/arrets.json'
import { arretDeLaFiche, type ArretsParFiche, metresAffiches } from './core/arrets'
import { libelleVerification } from './core/fiche'
import type { Brasserie } from './core/schema'
import { t } from './i18n'
import { LienExterne } from './LienExterne'

const SOURCE = 'https://www.data.gouv.fr/datasets/arrets-de-transport-en-france'

/**
 * L'arrêt de transport le plus proche (S419, #388, persona Samir), pour venir
 * et rentrer sans conduire. Sans arrêt retenu, rien : l'export n'a pas tous les
 * réseaux. Chargé quand une fiche s'ouvre, servi avec l'application.
 */
export default function ArretProche({ brasserie }: { brasserie: Brasserie }) {
  const arret = arretDeLaFiche(fichier.fiches as unknown as ArretsParFiche, brasserie)
  if (arret === undefined) return null
  return (
    <div data-testid="fiche-arret">
      <p>{t('Arrêt « {nom} » à environ {metres} m à vol d’oiseau.', { nom: arret.nom, metres: metresAffiches(arret.metres) })}</p>
      <p className="fiche-aide">{t('La source ne dit ni les lignes, ni les jours, ni les horaires : un arrêt peut ne pas être desservi quand vous repartez. Vérifiez votre retour avant de partir.')}</p>
      <Provenance />
    </div>
  )
}

/** La source et sa licence, sur la fiche comme dans la tournée. */
function Provenance() {
  return (
    <p className="fiche-aide fiche-provenance">
      {t('D’après ')}
      <LienExterne href={SOURCE}>{t('Arrêts de transport en France (data.gouv.fr)')}</LienExterne>
      {t(', Licence Ouverte 2.0, export du {date}.', { date: libelleVerification(fichier.export) })}
    </p>
  )
}

/**
 * Les étapes de la tournée d'où repartir sans conduire (S819, #666, Samir).
 * Une étape tue n'est pas une étape sans transport : cela se dit (revue Samir).
 */
export function ArretsDeTournee({ etapes }: { etapes: readonly Brasserie[] }) {
  const avec = etapes.flatMap((b) => {
    const arret = arretDeLaFiche(fichier.fiches as unknown as ArretsParFiche, b)
    return arret === undefined ? [] : [{ brasserie: b.n, ...arret }]
  })
  if (etapes.length === 0) return null
  if (avec.length === 0) {
    return (
      <div className="champ-aide" data-testid="tournee-arrets">
        <p>{t('Aucun arrêt de transport retenu à 500 m de ces étapes : cela ne veut pas dire qu’il n’y en a pas. Vérifiez votre retour avant de partir.')}</p>
        <Provenance />
      </div>
    )
  }
  return (
    <div className="champ-aide" data-testid="tournee-arrets">
      <p>{t('Étapes avec un arrêt de transport à 500 m au plus, à vol d’oiseau :')}</p>
      <ul>
        {avec.map((a) => (
          <li key={a.brasserie} data-etape={a.brasserie}>
            {t('{brasserie} : arrêt « {nom} » à environ {metres} m', { brasserie: a.brasserie, nom: a.nom, metres: metresAffiches(a.metres) })}
          </li>
        ))}
      </ul>
      {avec.length < etapes.length && (
        <p>{t('Une étape absente de cette liste peut quand même en avoir un : la source n’a pas tous les réseaux, et la distance n’est pas calculée quand la carte ne situe pas la brasserie assez précisément.')}</p>
      )}
      <p>{t('La source ne dit ni les lignes, ni les jours, ni les horaires : un arrêt peut ne pas être desservi quand vous repartez. Vérifiez votre retour avant de partir.')}</p>
      <Provenance />
    </div>
  )
}
