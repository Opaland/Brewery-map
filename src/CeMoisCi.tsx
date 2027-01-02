import { useState } from 'react'
import donnees from '../data/evenements.json'
import './ce-mois-ci.css'
import { DOSSIER_DES_BRASSERIES } from './core/adresse-de-page'
import { icsDeLEvenement } from './core/agenda'
import { evenementsDuMois, type EvenementAffiche } from './core/evenements'
import { libelleVerification } from './core/fiche'
import { dateDuJour } from './core/preferences'
import { useMinute } from './crochets'
import { langueCourante, t } from './i18n'
import { LienExterne } from './LienExterne'

// Validé et complété du nom de la fiche par le build (`build/valider-donnees.ts`).
const EVENEMENTS = donnees as unknown as readonly EvenementAffiche[]

// Le jour de la semaine dit si c'est un samedi (revue Cédric S417).
const jour = (iso: string) =>
  new Intl.DateTimeFormat(langueCourante() === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${iso}T00:00:00Z`))
    .replace(',', '')

const quand = (e: EvenementAffiche) =>
  e.au === undefined || e.au === e.du
    ? t('Le {date}', { date: jour(e.du) })
    : t('Du {debut} au {fin}', { debut: jour(e.du), fin: jour(e.au) })

/**
 * « Ce mois-ci » (S417, #386) : les événements à venir du mois, repliés en
 * pied de page ; rien du tout quand il n'y en a pas. Les titres et les lieux
 * sont les mots des sources, en français (`lang`).
 */
export default function CeMoisCi({ evenements = EVENEMENTS }: { evenements?: readonly EvenementAffiche[] }) {
  const liste = evenementsDuMois(evenements, dateDuJour(useMinute()))
  // Quel fichier vient d'être remis, et combien de fois : un second geste se redit (nœud neuf, S317).
  const [remis, setRemis] = useState({ id: '', n: 0 })
  if (liste.length === 0) return null
  const ajouter = (e: EvenementAffiche) => {
    const url = URL.createObjectURL(new Blob([icsDeLEvenement(e, new Date())], { type: 'text/calendar;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${e.id}.ics`
    a.click()
    // Révoquée plus tard : tout de suite, le téléchargement peut s'annuler hors de Chromium (S34).
    setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 60_000)
    setRemis((r) => ({ id: e.id, n: r.n + 1 }))
  }
  return (
    <details className="ce-mois-ci" data-testid="ce-mois-ci">
      <summary>{t('Fêtes de la bière et portes ouvertes ce mois-ci ({n})', { n: liste.length })}</summary>
      <ul>
        {liste.map((e) => (
          <li key={e.id}>
            <strong lang="fr">{e.titre}</strong>
            <span>{quand(e)}</span>
            {e.precision !== undefined && <span lang="fr">{e.precision}</span>}
            <span lang="fr">{e.lieu}</span>
            {e.fiche !== undefined && e.nomDeFiche !== undefined && (
              <a href={`./${DOSSIER_DES_BRASSERIES}/${e.fiche}/`}>{t('La page de {nom}', { nom: e.nomDeFiche })}</a>
            )}
            <LienExterne href={e.source}>
              {t('L’annonce')}
              <span className="lecteur-seul" lang="fr"> : {e.titre}</span>
            </LienExterne>
            <span className="champ-aide">{t('Heures : voir l’annonce, avant de vous déplacer. Lue le {date}.', { date: libelleVerification(e.verifieLe) })}</span>
            <button
              type="button"
              onClick={() => {
                ajouter(e)
              }}
              data-testid="evenement-agenda"
            >
              {t('Ajouter à mon agenda')}
              <span className="lecteur-seul" lang="fr"> : {e.titre}</span>
            </button>
            <span className="champ-aide" role="status">
              {remis.id === e.id && <span key={remis.n}>{t('Enregistré dans vos téléchargements : ouvrez ce fichier pour l’ajouter à votre agenda.')}</span>}
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}
