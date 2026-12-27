import { createContext } from 'react'

/**
 * Le niveau du titre d'une fiche dans la liste (S487, Inès) : `h3` dans la
 * liste simple, sous le `h2` « Liste » ; `h4` quand un moment est choisi,
 * car la fiche est alors sous un titre de groupe, lui-même `h3`. Ses parties
 * sont un niveau plus bas. `Liste` le fournit ; hors d'elle (l'aperçu d'un
 * lot de curation), le niveau de la liste simple vaut.
 */
export type NiveauDeFiche = 3 | 4
export const NIVEAU_DE_FICHE = createContext<NiveauDeFiche>(3)
