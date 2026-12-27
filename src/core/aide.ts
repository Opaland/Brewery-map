/** Les six entrées de l'aide (S610, #345), dans l'ordre de l'écran. */
export const ENTREES_DAIDE = ['application', 'categories', 'fiabilite', 'horaires', 'vie-privee', 'corriger'] as const
export type EntreeDAide = (typeof ENTREES_DAIDE)[number]
