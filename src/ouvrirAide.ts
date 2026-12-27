/** Les six entrées de l'aide (S640, #345), dans l'ordre où elles se lisent. */
export const SUJETS_AIDE = ['application', 'categories', 'confiance', 'horaires', 'vie-privee', 'corriger'] as const
export type SujetAide = (typeof SUJETS_AIDE)[number]

const EVENEMENT = 'mousse-aide'

/**
 * Ouvrir l'aide depuis n'importe où : l'en-tête, les filtres, une fiche, le
 * bloc du départ. Un évènement plutôt qu'une propriété passée de composant en
 * composant : la fiche est à quatre niveaux de la page, et aucun de ceux du
 * milieu n'a affaire à l'aide.
 */
export function ouvrirAide(sujet?: SujetAide): void {
  window.dispatchEvent(new CustomEvent<SujetAide | undefined>(EVENEMENT, { detail: sujet }))
}

export function ecouterAide(faire: (sujet: SujetAide | undefined) => void): () => void {
  const recu = (e: Event) => {
    const { detail } = e as CustomEvent<SujetAide | null | undefined>
    faire(detail ?? undefined)
  }
  window.addEventListener(EVENEMENT, recu)
  return () => {
    window.removeEventListener(EVENEMENT, recu)
  }
}
