import { createContext } from 'react'
import type { EntreeDAide } from './core/aide'

/**
 * Ouvrir l'aide depuis n'importe où (S610) : la fiche est loin de l'écran qui
 * tient la fenêtre. Le bouton est donné, pour lui rendre le focus : Safari ne
 * donne pas le focus à un bouton touché, `<dialog>` ne saurait pas où revenir.
 */
export const OuvrirAide = createContext<(entree: EntreeDAide | undefined, bouton: HTMLElement) => void>(() => undefined)
