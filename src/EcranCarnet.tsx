import type { ComponentProps } from 'react'
import { CarnetGarde } from './CarnetGarde'
import { MonCarnet } from './MonCarnet'
import { t } from './i18n'
import { Sauvegarde } from './Sauvegarde'

interface Props {
  carnet: Omit<ComponentProps<typeof MonCarnet>, 'children' | 'onReprendre' | 'disparues'>
  garde: Omit<ComponentProps<typeof CarnetGarde>, 'children' | 'contenu'>
  sauvegarde: ComponentProps<typeof Sauvegarde>
}

/**
 * Dit par `App.tsx`, l'échec dans une alerte en haut de l'écran, la reprise dans la barre du compte (S801, #629). Ici, et non là-bas :
 * ce fichier est demandé dès l'ouverture, et le premier écran n'a plus de place.
 */
// eslint-disable-next-line react-refresh/only-export-components -- seul le rechargement à chaud y perd
export function phraseDEcriture(ecrit: boolean): string {
  return ecrit
    ? t('Cet appareil garde de nouveau vos changements, les derniers compris.')
    : t('Cet appareil n’a pas pu garder ce changement : il sera oublié en fermant la page. Enregistrez une sauvegarde dans « Mon carnet ».')
}

/** Du carnet au bouton qui ouvre un fichier (S790, #605) : il est plus bas, dans un repli fermé. */
function versOuvrirSauvegarde() {
  const repli = document.querySelector<HTMLDetailsElement>('[data-testid="stockage-details"]')
  if (repli !== null) repli.open = true
  document.querySelector<HTMLElement>('[data-testid="ouvrir-sauvegarde"]')?.focus()
}

/**
 * L'écran « Mon carnet » et ce qu'il garde, dans un fichier à part : demandé
 * dès l'ouverture, mais hors du premier écran, dont le budget était épuisé
 * (20 octets le 27/12, S721). Gardé pour servir sans connexion, comme tout
 * `assets/`.
 */
export default function EcranCarnet({ carnet, garde, sauvegarde }: Props) {
  // Sans stockage, `CarnetGarde` n'offre pas la sauvegarde : ne pas y envoyer.
  const reprendre = garde.stockageDisponible ? versOuvrirSauvegarde : undefined
  return (
    <MonCarnet {...carnet} onReprendre={reprendre} disparues={garde.orphelins.length + garde.carnetOrphelins.length > 0}>
      <CarnetGarde {...garde} contenu={sauvegarde.actuelles}>
        {/* Changer d'appareil (S37) : un fichier, aucun serveur. Replié
            avec ce qui est gardé : ouvert, il repoussait la liste sous
            le premier écran d'ordinateur (porte, 904 px pour 800). */}
        <Sauvegarde {...sauvegarde} />
      </CarnetGarde>
    </MonCarnet>
  )
}
