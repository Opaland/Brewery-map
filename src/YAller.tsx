import { useState } from 'react'
import { phrasePosition } from './core/fiche'
import { liensItineraire, PHRASE_DU_RETOUR, plateformeDe, TRAJETS, type Trajet } from './core/itineraire'
import type { Brasserie } from './core/schema'
import { t } from './i18n'
import { Icone } from './Icone'
import { LienExterne } from './LienExterne'

/**
 * « Y aller » (S19, persona Hugo) : l'application de navigation est au choix
 * de la personne, et le lien n'emporte que la destination
 * (`src/core/itineraire.ts`). L'adresse est dite en tête de fiche (« En
 * bref ») ; ici, une phrase dit où mène vraiment le point de la carte (S308 :
 * une seule, là où il y en avait trois).
 */
export function YAller({ brasserie }: { brasserie: Brasserie }) {
  const position = phrasePosition(brasserie)
  const [trajet, setTrajet] = useState<Trajet>()
  const liens = liensItineraire(brasserie, plateformeDe(navigator.userAgent, navigator.maxTouchPoints), trajet)
  const muets = liens.filter((l) => l.sansTrajet === true).map((l) => l.appli)
  return (
    <div className="fiche-y-aller" data-testid="fiche-y-aller">
      {brasserie.fermee !== undefined && (
        <p className="fiche-aide" data-testid="y-aller-fermee">
          <strong>{t('Rappel : cette brasserie est fermée.')}</strong>
        </p>
      )}
      {position !== '' && (
        <p className="fiche-aide" data-testid="fiche-precision">
          {position}
        </p>
      )}
      {/* Penser au retour (S410, #379), avant de choisir son itinéraire.
          Pas sur une fiche fermée : on n'y va pas boire. */}
      {brasserie.fermee === undefined && (
        <p className="fiche-aide" data-testid="y-aller-retour">
          {t(PHRASE_DU_RETOUR)}
        </p>
      )}
      {/* À pied, à vélo, en transports (S405, #374) : les liens suivent. */}
      <label className="champ y-aller-trajet">
        <span>{t('Trajet')}</span>
        <select
          value={trajet ?? ''}
          onChange={(e) => {
            setTrajet(TRAJETS.find((x) => x.trajet === e.target.value)?.trajet)
          }}
          data-testid="y-aller-trajet"
        >
          <option value="">{t('Au choix de l’application')}</option>
          {TRAJETS.map((x) => (
            <option key={x.trajet} value={x.trajet}>
              {t(x.libelle)}
            </option>
          ))}
        </select>
      </label>
      <ul className="fiche-liens">
        {liens.map((l) => (
          <li key={l.appli}>
            <LienExterne href={l.url}>
              <Icone nom="itineraire" />
              {l.appli}
              <span className="lecteur-seul">{t(' : itinéraire vers {nom}', { nom: brasserie.n })}</span>
            </LienExterne>
          </li>
        ))}
      </ul>
      {muets.length > 0 && (
        <p className="fiche-aide" data-testid="y-aller-sans-trajet">
          {t('Trajet à choisir dans l’application elle-même : {liste}.', { liste: muets.join(', ') })}
        </p>
      )}
      <p className="fiche-aide" data-testid="y-aller-confidentialite">
        {trajet === undefined
          ? t('Le lien ne contient que la destination, pas votre position.')
          : t('Le lien ne contient que la destination et le trajet choisi, pas votre position.')}
      </p>
    </div>
  )
}
