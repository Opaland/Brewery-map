import type { Categorie } from './schema'

/**
 * Le pictogramme de chaque catégorie sur la carte (S564, #364) : la couleur
 * seule ne disait pas où l'on boit à qui distingue mal les couleurs.
 * Tracés dans un carré de 24 : `plein` est rempli, `trait` est au trait.
 * Chope pleine : on boit et on emporte ; verre vide : sur place seulement ;
 * sac : à emporter ; tiret : pas de vente ; point d'interrogation : à confirmer ;
 * croix : fermée (S600, #533).
 */
export const PICTOS: Readonly<Record<Categorie | 'fermee', { plein?: string; trait: string }>> = {
  1: { plein: 'M4.5 4.5h11V20h-11z', trait: 'M15.5 8.5h2.2a2 2 0 0 1 2 2v3.5a2 2 0 0 1-2 2h-2.2' },
  4: { trait: 'M5.5 4h13L16.5 20.5h-9z' },
  2: { plein: 'M4.5 9h15l1 12h-17z', trait: 'M8.3 9V7a3.7 3.7 0 0 1 7.4 0v2' },
  3: { trait: 'M5.5 12h13' },
  0: { trait: 'M8 8.8a4.1 4.1 0 1 1 5.8 3.8c-1.1.5-1.8 1.3-1.8 2.6M12 20h.01' },
  fermee: { trait: 'M6.5 6.5l11 11M17.5 6.5l-11 11' },
}
