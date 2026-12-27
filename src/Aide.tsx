import { useEffect, useRef, type ReactNode } from 'react'
import { SUJETS_AIDE, type SujetAide } from './ouvrirAide'
import { CATEGORIES, ORDRE_CATEGORIES } from './core/categories'
import { phraseConfiance } from './core/fiche'
import { lienAjout, SANS_COMPTE, SUITE_SIGNALEMENT } from './core/signalement'
import { t } from './i18n'
import { LienExterne } from './LienExterne'
import { Picto } from './Picto'

/** Le sens de chaque code, d'après la table de `docs/DONNEES.md`. */
const SENS_CATEGORIE: Readonly<Record<(typeof ORDRE_CATEGORIES)[number], () => string>> = {
  1: () => t('La source cite la vente et la consommation sur place.'),
  4: () => t('On y boit ; la source dit qu’on n’y vend pas à emporter.'),
  2: () => t('La source cite la vente, sans bar ni dégustation ouverte.'),
  3: () => t('La source dit que rien n’est vendu sur place.'),
  0: () => t('Rien n’est établi. La raison est dans la fiche : vérifiez avant d’y aller.'),
}

const TITRES: Readonly<Record<SujetAide, () => string>> = {
  application: () => t('L’application'),
  categories: () => t('Ce qu’on peut y faire'),
  confiance: () => t('D’où viennent les fiches, et ce qu’elles valent'),
  horaires: () => t('Les horaires'),
  'vie-privee': () => t('Votre vie privée'),
  corriger: () => t('Corriger une fiche, signaler un oubli'),
}

const CORPS: Readonly<Record<SujetAide, () => ReactNode>> = {
  application: () => (
    <>
      <p>{t('Mousse de Poche montre les brasseries artisanales autour d’un point de départ, la plus proche d’abord. Choisissez « Autour de moi » ou une commune, puis touchez une brasserie pour ouvrir sa fiche.')}</p>
      <p>{t('Distances à vol d’oiseau, depuis le point de chaque fiche. Sauf adresse vérifiée, ce point n’est pas l’adresse et peut en être à plusieurs kilomètres ; pour les fiches d’OpenStreetMap, c’est le point de la carte.')}</p>
      <p>{t('Vos favoris, vos visites et vos notes sont dans « Mon carnet ».')}</p>
    </>
  ),
  categories: () => (
    <dl className="aide-categories">
      {ORDRE_CATEGORIES.map((cat) => (
        <div key={cat} className={`cat-${String(cat)}`}>
          <dt>
            <span className="pastille" aria-hidden="true">
              <Picto cat={cat} />
            </span>
            {t(CATEGORIES[cat])}
          </dt>
          <dd>{SENS_CATEGORIE[cat]()}</dd>
        </div>
      ))}
    </dl>
  ),
  confiance: () => (
    <>
      <p>{t('Chaque fiche vérifiée dit d’où elle vient : le site de la brasserie, une page officielle, un office de tourisme. Tout en bas, « D’où vient cette fiche » mène à la page lue, avec sa date quand elle est connue.')}</p>
      <p>{t('Une phrase dit ce que vaut la source sur ce qu’on peut faire sur place, jamais sur les horaires :')}</p>
      <ul>
        {(['solide', 'moyenne', 'faible', ''] as const).map((conf) => (
          <li key={conf}>{phraseConfiance({ conf, note: '' })}</li>
        ))}
      </ul>
      <p>{t('Les brasseries marquées « OpenStreetMap » viennent de cette carte libre : elles y sont repérées comme brasseries, rien d’autre n’est vérifié.')}</p>
    </>
  ),
  horaires: () => (
    <>
      <p>{t('Ce sont ceux que la source publie, à l’heure de Paris. L’accueil du public et la vente peuvent différer : la fiche donne les deux quand la source les distingue.')}</p>
      <p>{t('« Sous réserve » : c’est un jour férié dont la source ne dit rien, ou une remarque de la source restreint ces heures.')}</p>
      <p>{t('Sans horaires connus, l’application ne dit ni ouvert ni fermé. Avant un long trajet, mieux vaut vérifier auprès de la brasserie.')}</p>
    </>
  ),
  'vie-privee': () => (
    <div data-testid="confidentialite">
      <p>{t('Ni compte, ni publicité, ni mesure d’audience.')}</p>
      <h4>{t('Votre position')}</h4>
      <p>{t('« Autour de moi » utilise votre position seulement dans cet appareil, pour calculer les distances : ce site n’envoie vos coordonnées à personne, et seul le choix « Autour de moi » est gardé, pas la position. Pour vous situer, le navigateur peut interroger le service de localisation de son éditeur : ce site n’y a pas la main.')}</p>
      <h4>{t('Ce qui part sur le réseau')}</h4>
      <p>{t('La carte se centre sur le point de départ — votre position ou la commune choisie — et charge auprès d’OpenStreetMap les images de cette zone : ce serveur voit donc cette zone, à quelques kilomètres près, et votre adresse IP — comme pour toute carte en ligne.')}</p>
      <p>{t('Le serveur de cette page (GitHub Pages) voit aussi votre adresse IP, comme tout site ouvert. Le point de départ fait demander à ce site, dès l’ouverture, la liste des communes de sa région — ou, avec « Autour de moi » et tant qu’aucun départ n’est choisi, celle de toute la France, la même pour tous.')}</p>
      <h4>{t('Ce que cet appareil garde')}</h4>
      <p>{t('Vos favoris, vos visites (le nom et le jour, rien d’autre), vos notes et vos réglages (distance, départ, filtres) sont gardés sur cet appareil seulement. L’application ne les envoie à personne. Pour « Autour de moi », seul ce choix est gardé, jamais la position : elle se redemande au retour, sans fenêtre si le navigateur l’a déjà permise. Le fond de carte déjà vu est gardé aussi, pour servir sans connexion. « Mon carnet » permet de tout effacer.')}</p>
    </div>
  ),
  corriger: () => (
    <>
      <p data-testid="signaler-erreur-aide">{t('Une erreur sur une fiche ? Ouvrez-la dans la liste, puis, tout en bas, « D’où vient cette fiche, la signaler, l’imprimer ».')}</p>
      <p>
        {t('Une brasserie manque ?')} <LienExterne href={lienAjout()}>{t('La signaler')}</LienExterne>{' '}
        {t('(sur GitHub, compte gratuit nécessaire, signalement public).')} {t(SANS_COMPTE)}
      </p>
      <p>{t(SUITE_SIGNALEMENT)}</p>
    </>
  ),
}

/**
 * L'aide (S640, #345) : six entrées repliées, dans un panneau modal. Le
 * navigateur tient le focus dedans, referme sur Échap et le rend au bouton
 * d'où l'on vient. Demandée depuis un endroit précis, elle s'ouvre sur son
 * entrée. Seul endroit où la confidentialité s'explique en entier.
 */
export default function Aide({ sujet, onFermer }: { sujet?: SujetAide; onFermer: () => void }) {
  const panneau = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = panneau.current
    if (d === null) return
    if (!d.open) d.showModal()
    if (sujet === undefined) return
    const resume = d.querySelector<HTMLElement>(`[data-sujet="${sujet}"] > summary`)
    resume?.focus()
    resume?.scrollIntoView({ block: 'start' })
  }, [sujet])
  return (
    <dialog
      ref={panneau}
      className="aide"
      aria-labelledby="titre-aide"
      data-testid="aide"
      onClose={onFermer}
      onClick={(e) => {
        // À côté du panneau, le toucher arrive sur le `dialog` lui-même.
        if (e.target === e.currentTarget) e.currentTarget.close()
      }}
    >
      <div className="aide-contenu">
        <div className="aide-tete depart-actions">
          <h2 id="titre-aide">{t('Aide')}</h2>
          <button
            type="button"
            onClick={() => {
              panneau.current?.close()
            }}
            data-testid="fermer-aide"
          >
            {t('Fermer')}
          </button>
        </div>
        {SUJETS_AIDE.map((s) => (
          <details key={s} data-sujet={s} data-testid={`aide-${s}`} open={s === sujet}>
            <summary>
              <h3 className="aide-titre">{TITRES[s]()}</h3>
            </summary>
            <div className="aide-texte">{CORPS[s]()}</div>
          </details>
        ))}
      </div>
    </dialog>
  )
}
