import { enActivite } from './core/activite'
import { Titre } from './Titre'
import { lienTelephone, numerosAppelables } from './core/fiche'
import type { Brasserie } from './core/schema'
import { t } from './i18n'
import { Icone } from './Icone'
import { LienExterne } from './LienExterne'

/**
 * Joindre la brasserie (S4). Rien d'inventé : seulement ce qui est sourcé.
 * Ce qui manque (le téléphone, et où le chercher) est dit une fois en tête
 * de fiche, pas ici ; sans rien à dire, la partie ne s'affiche pas (S308). Les liens externes s'ouvrent à part et
 * n'emportent rien de la personne (`noreferrer`).
 *
 * `horsActions` : dans la fiche, le téléphone vérifié et le site sont déjà
 * dans la rangée d'actions de tête (S399, #343) ; ils ne se répètent pas
 * ici. L'aperçu des lots (`src/apercu.ts`) les veut tous.
 */
export function Contact({ brasserie, horsActions = false }: { brasserie: Brasserie; horsActions?: boolean }) {
  // Fermée : rien à appeler (S424, #413) ; le site et Untappd restent.
  const actif = enActivite(brasserie)
  const contact = brasserie.contact
  // Un numéro cité par la source, sans téléphone vérifié (revue métier S4) :
  // un lien « Appeler », qui dit qu'il n'est pas revérifié (S382, #288).
  const cites = actif && contact?.tel === undefined ? numerosAppelables(brasserie.note) : []
  const numeroCite =
    cites.length > 0 ? (
      <>
        {cites.map((tel) => (
          <a key={tel} className="bouton-appeler" href={lienTelephone(tel)}>
            <Icone nom="appeler" />
            {t('Appeler le {tel} (numéro cité par la source, non revérifié)', { tel })}
          </a>
        ))}
      </>
    ) : null
  // Le nom de la brasserie, pour qui écoute la liste des liens.
  const pour = <span className="lecteur-seul"> {brasserie.n}</span>
  const titre = <Titre partie className="fiche-titre">{t('Joindre la brasserie')}</Titre>
  if (contact === undefined) {
    if (numeroCite === null) return null
    return (
      <div className="fiche-contact" data-testid="fiche-contact">
        {titre}
        {numeroCite}
      </div>
    )
  }
  const tel = horsActions || !actif ? undefined : contact.tel
  const site = horsActions ? undefined : contact.site
  if (tel === undefined && site === undefined && contact.untappd === undefined && numeroCite === null) return null
  return (
    <div className="fiche-contact" data-testid="fiche-contact">
      {titre}
      {tel !== undefined && (
        <a className="bouton-appeler" href={lienTelephone(tel)}>
          <Icone nom="appeler" />
          {t('Appeler le {tel}', { tel })}
        </a>
      )}
      {numeroCite}
      {(site !== undefined || contact.untappd !== undefined) && (
        <p className="fiche-liens">
          {site !== undefined && (
            <LienExterne href={site}>
              <Icone nom="site" />
              {t('Site de la brasserie')}
              {pour}
            </LienExterne>
          )}
          {contact.untappd !== undefined && (
            <LienExterne href={contact.untappd}>
              <Icone nom="bieres" />
              {t('Untappd (avis sur les bières)')}
              {pour}
            </LienExterne>
          )}
        </p>
      )}
      {/* D'où viennent ces coordonnées, et quand : dit dans la provenance,
          une fois par site (S312). */}
    </div>
  )
}
