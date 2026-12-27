import type { ComponentProps } from 'react'
import { CarnetGarde } from './CarnetGarde'
import { MonCarnet } from './MonCarnet'
import { Sauvegarde } from './Sauvegarde'

interface Props {
  carnet: Omit<ComponentProps<typeof MonCarnet>, 'children'>
  garde: Omit<ComponentProps<typeof CarnetGarde>, 'children'>
  sauvegarde: ComponentProps<typeof Sauvegarde>
}

/**
 * L'écran « Mon carnet » et ce qu'il garde, dans un fichier à part : demandé
 * dès l'ouverture, mais hors du premier écran, dont le budget était épuisé
 * (20 octets le 27/12, S721). Gardé pour servir sans connexion, comme tout
 * `assets/`.
 */
export default function EcranCarnet({ carnet, garde, sauvegarde }: Props) {
  return (
    <MonCarnet {...carnet}>
      <CarnetGarde {...garde}>
        {/* Changer d'appareil (S37) : un fichier, aucun serveur. Replié
            avec ce qui est gardé : ouvert, il repoussait la liste sous
            le premier écran d'ordinateur (porte, 904 px pour 800). */}
        <Sauvegarde {...sauvegarde} />
      </CarnetGarde>
    </MonCarnet>
  )
}
