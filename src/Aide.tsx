import { useEffect, useRef, type ReactNode } from 'react'
import { TexteConfidentialite } from './Confidentialite'
import { CATEGORIES, ORDRE_CATEGORIES } from './core/categories'
import type { EntreeDAide } from './core/aide'
import type { Categorie } from './core/schema'
import { t } from './i18n'

/** Ce que veut dire chaque catégorie : le sens de `docs/DONNEES.md`, en mots de tous les jours. */
function sens(cat: Categorie): string {
  switch (cat) {
    case 1:
      return t('On peut y boire, et y acheter de la bière à emporter.')
    case 4:
      return t('On peut y boire, mais rien n’est vendu à emporter.')
    case 2:
      return t('On peut y acheter de la bière. Une visite, une dégustation ou un bar de temps en temps restent possibles.')
    case 3:
      return t('Rien n’est vendu sur place.')
    case 0:
      return t('Rien ne l’établit encore. La raison est écrite sous le nom, dans la liste.')
  }
}

/**
 * L'aide (S610, #345) : une fenêtre, ouverte à l'entrée demandée. `<dialog>`
 * donne le piège de focus, Échap et le retour du focus au bouton d'origine.
 * Chargée au premier geste : rien ici ne pèse sur le premier écran.
 */
export default function Aide({ entree, onFermer }: { entree?: EntreeDAide; onFermer: () => void }) {
  const fenetre = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = fenetre.current
    if (d === null) return
    if (!d.open) d.showModal()
    const titre = d.querySelector<HTMLElement>(entree === undefined ? 'h2' : `#aide-${entree}`)
    titre?.focus()
    titre?.scrollIntoView({ block: 'start' })
  }, [entree])

  // « Retour » ne laisse pas l'aide ouverte sur une fiche refermée.
  useEffect(() => {
    const fermer = () => fenetre.current?.close()
    window.addEventListener('popstate', fermer)
    return () => {
      window.removeEventListener('popstate', fermer)
    }
  }, [])

  const partie = (id: EntreeDAide, titre: string, contenu: ReactNode) => (
    <section aria-labelledby={`aide-${id}`} data-testid={`aide-partie-${id}`}>
      <h3 id={`aide-${id}`} tabIndex={-1}>
        {titre}
      </h3>
      {contenu}
    </section>
  )

  return (
    <dialog ref={fenetre} className="aide" aria-labelledby="aide-titre" onClose={onFermer} data-testid="aide">
      <div className="aide-tete depart-actions">
        <h2 id="aide-titre" tabIndex={-1}>
          {t('Aide')}
        </h2>
        <button type="button" onClick={() => fenetre.current?.close()} data-testid="aide-fermer">
          {t('Fermer')}
        </button>
      </div>
      {partie(
        'application',
        t('L’application'),
        <>
          <p>{t('Une brasserie, ici, c’est un lieu où l’on fabrique de la bière, pas un restaurant. L’application en montre en France, et dit ce qu’on peut y faire. Quand rien ne l’établit, elle écrit « À confirmer ».')}</p>
          <p>{t('Les distances sont en ligne droite, pas par la route. Sans adresse vérifiée, le point de la carte peut être à plusieurs kilomètres de la brasserie.')}</p>
          <p>{t('« OpenStreetMap », sous un nom : la brasserie vient de cette carte que tout le monde peut compléter. Nous ne l’avons pas vérifiée.')}</p>
        </>,
      )}
      {partie(
        'categories',
        t('Ce qu’on peut y faire'),
        <>
          <p>{t('Cinq catégories, d’après ce que dit la source. « Vérifiez avant d’y aller. », sous une catégorie : elle n’est que probable.')}</p>
        <dl>
          {ORDRE_CATEGORIES.map((cat) => (
            <div key={cat} className={`cat-${String(cat)}`}>
              <dt>
                <span className="pastille" aria-hidden="true" /> {t(CATEGORIES[cat])}
              </dt>
              <dd>{sens(cat)}</dd>
            </div>
          ))}
        </dl>
        </>,
      )}
      {partie(
        'fiabilite',
        t('Peut-on s’y fier ?'),
        <>
          <p>{t('Tout en bas, chaque fiche dit d’où elle vient, ou qu’elle n’a pas encore de source, et la date de lecture quand elle est connue. Une phrase dit ce que vaut la source : elle décrit précisément ce qu’on peut faire, elle le dit avec des réserves, ou ce n’est que probable.')}</p>
          <p>{t('Cette phrase porte sur ce qu’on peut faire sur place, jamais sur les horaires.')}</p>
        </>,
      )}
      {partie(
        'horaires',
        t('Les horaires'),
        <>
          <p>{t('« Ouvert » et « fermé » se calculent à l’heure de Paris, d’après les horaires publiés. L’application ne connaît pas les fermetures exceptionnelles.')}</p>
          <p>{t('« Sous réserve » : c’est un jour férié, ou les horaires ont une remarque à lire dans la fiche. « Non précisé » : la source ne dit rien de ce jour. « Ouverture connue » : la prochaine que la source annonce ; il peut y en avoir une avant.')}</p>
        </>,
      )}
      {partie(
        'vie-privee',
        t('Votre vie privée'),
        <>
          <p>
            <strong>{t('Votre position reste dans cet appareil.')}</strong>
          </p>
          <TexteConfidentialite testid="aide-confidentialite" />
          <p>{t('L’application n’envoie à personne vos favoris, vos visites ni vos notes. Ils ne quittent cet appareil que si vous les partagez ou les enregistrez dans un fichier. Un lien, un itinéraire ou un signalement ouvre un autre site ou une autre application, qui a ses propres règles.')}</p>
        </>,
      )}
      {partie(
        'corriger',
        t('Corriger une fiche'),
        <p>{t('Une erreur sur une fiche ? Ouvrez-la dans la liste, puis, tout en bas, « D’où vient cette fiche, la signaler, l’imprimer ».')}</p>,
      )}
    </dialog>
  )
}
