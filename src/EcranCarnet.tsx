import type { ComponentProps } from 'react'
import { CarnetGarde } from './CarnetGarde'
import { MonCarnet } from './MonCarnet'
import { Sauvegarde } from './Sauvegarde'

interface Props {
  carnet: Omit<ComponentProps<typeof MonCarnet>, 'children' | 'onReprendre'>
  garde: Omit<ComponentProps<typeof CarnetGarde>, 'children' | 'contenu'>
  sauvegarde: ComponentProps<typeof Sauvegarde>
}

/** Du carnet vide au bouton qui ouvre un fichier (S790, #605) : il est plus bas, dans un repli fermé. */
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
    <MonCarnet {...carnet} onReprendre={reprendre}>
      <CarnetGarde {...garde} contenu={sauvegarde.actuelles}>
        {/* Changer d'appareil (S37) : un fichier, aucun serveur. Replié
            avec ce qui est gardé : ouvert, il repoussait la liste sous
            le premier écran d'ordinateur (porte, 904 px pour 800). */}
        <Sauvegarde {...sauvegarde} />
      </CarnetGarde>
    </MonCarnet>
  )
}
