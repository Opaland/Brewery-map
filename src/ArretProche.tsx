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
      <p className="fiche-aide">{t('La source ne dit ni les lignes ni les horaires : vérifiez votre retour avant de partir.')}</p>
      <p className="fiche-aide fiche-provenance">
        {t('D’après ')}
        <LienExterne href={SOURCE}>{t('Arrêts de transport en France (data.gouv.fr)')}</LienExterne>
        {t(', Licence Ouverte 2.0, export du {date}.', { date: libelleVerification(fichier.export) })}
      </p>
    </div>
  )
}
