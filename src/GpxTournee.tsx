import { useState } from 'react'
import { etapesHorsAdresse, gpxDeLaTournee, NOM_DU_FICHIER_GPX } from './core/gpx'
import { dateEnMots, type JourDate } from './core/horaires'
import type { Brasserie } from './core/schema'
import { JOURS_DE_TOURNEE, joursDeLaTournee, type AuMieux } from './core/tournee'
import { useMinute } from './crochets'
import { langueCourante, t } from './i18n'

/** Ce que le fichier contient (Léa) ; `CarnetGarde.tsx` le montre avant les boutons. */
export function AideGpx({ etapes }: { etapes: readonly Brasserie[] }) {
  const horsAdresse = etapesHorsAdresse(etapes)
  return (
    <p className="champ-aide" data-testid="tournee-gpx-aide">
      {t('Le fichier GPX ne contient que ces étapes, dans l’ordre.')}
      {horsAdresse === 0
        ? ''
        : ` ${
            horsAdresse === 1
              ? t('Une étape n’y est pas placée à son adresse, mais à un point approché, parfois à plusieurs kilomètres : le fichier le dit.')
              : t('{n} étapes n’y sont pas placées à leur adresse, mais à un point approché, parfois à plusieurs kilomètres : le fichier le dit.', { n: horsAdresse })
          }`}
    </p>
  )
}

/**
 * La tournée en fichier GPX (S407, #376) : fabriqué ici, remis au
 * navigateur, sans requête. Ce qu'il dit est fixé par `core/gpx.ts`.
 */
export function GpxTournee({ etapes }: { etapes: readonly Brasserie[] }) {
  // Le fichier remis, et combien de fois : d'autres étapes, et « enregistrée »
  // ne vaut plus ; un second geste se redit (nœud neuf, S317).
  const [remis, setRemis] = useState<{ gpx: string; n: number }>({ gpx: '', n: 0 })
  const gpx = gpxDeLaTournee(etapes)
  const enregistrer = () => {
    const url = URL.createObjectURL(new Blob([gpx], { type: 'application/gpx+xml' }))
    const a = document.createElement('a')
    a.href = url
    a.download = NOM_DU_FICHIER_GPX
    a.click()
    // Révoquée plus tard : tout de suite, le téléchargement peut s'annuler
    // hors de Chromium (revue adverse S34).
    setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 60_000)
    setRemis((r) => ({ gpx, n: r.n + 1 }))
  }
  return (
    <>
      <button type="button" onClick={enregistrer} data-testid="tournee-gpx">
        {t('Fichier GPX')}
      </button>
      <span className="champ-aide" role="status" data-testid="tournee-gpx-etat">
        {remis.gpx === gpx && (
          <span key={remis.n}>{t('Tournée enregistrée dans vos téléchargements : ouvrez ce fichier dans votre application de vélo ou de randonnée.')}</span>
        )}
      </span>
    </>
  )
}

const JOUR_DE_LA_SEMAINE = {
  fr: new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: 'UTC' }),
  en: new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' }),
}

/** « samedi 17 octobre », « dimanche 1er novembre » : la date comme partout ailleurs (`dateEnMots`). */
function nomDuJour(j: JourDate): string {
  const [mois = '1', jour = '1'] = j.mmjj.split('-')
  return `${JOUR_DE_LA_SEMAINE[langueCourante()].format(new Date(Date.UTC(j.annee, Number(mois) - 1, Number(jour))))} ${dateEnMots(j.mmjj)}`
}

/** « samedi 17 octobre (sous réserve) ». */
const jourDit = (j: JourDate & { reserve: boolean }): string => (j.reserve ? t('{jour} (sous réserve)', { jour: nomDuJour(j) }) : nomDuJour(j))

/** « Au mieux », pas « le meilleur jour » : un autre peut en réunir autant (S788, #611). */
const phraseAuMieux = (m: AuMieux): string =>
  t('Au mieux, {jour} : toutes sauf {noms}, ouvertes à un moment de la journée, boutique comprise, pas forcément aux mêmes heures. Les heures sont sur chaque fiche.', {
    jour: jourDit(m),
    noms: m.manquent.map(({ n, inconnu }) => (inconnu ? t('{nom} (horaires non précisés ce jour-là)', { nom: n }) : n)).join(', '),
  })

/** Les jours à venir où chaque étape est annoncée ouverte (S407), ou pourquoi on ne peut pas le dire. */
export function JoursDeTournee({ etapes }: { etapes: readonly Brasserie[] }) {
  const instant = useMinute()
  const lu = joursDeLaTournee(etapes, instant)
  const phrase =
    lu.etat === 'non-precise'
      ? t('Jour où toutes sont ouvertes : non précisé. Pas d’horaires pour ces jours-là dans la fiche de : {noms}.', { noms: lu.sansHoraires.join(', ') })
      : lu.jours.length === 0
        ? [
            t('Dans les {n} jours qui viennent, aucun jour où toutes sont annoncées ouvertes d’après leurs horaires publiés.', { n: JOURS_DE_TOURNEE }),
            ...(lu.auMieux === undefined ? [] : [phraseAuMieux(lu.auMieux)]),
          ].join(' ')
        : t('D’après leurs horaires publiés, toutes sont annoncées ouvertes à un moment de la journée, boutique comprise, pas forcément aux mêmes heures : {jours}. Les heures sont sur chaque fiche.', {
            jours: lu.jours.map(jourDit).join(', '),
          })
  return (
    <p className="champ-aide" data-testid="tournee-jours">
      {phrase}
    </p>
  )
}
