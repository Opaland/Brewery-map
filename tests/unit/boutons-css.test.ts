import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * S463 (#473) : chaque allure de bouton n'est écrite qu'une fois. L'audit du
 * 26/12 en comptait neuf, nées chacune d'une règle à part. Ce test tient la
 * liste des règles qui peignent un bouton (bord, rayon, fond, couleur,
 * graisse) : en ajouter une le fait échouer, et oblige à dire de quelle
 * allure elle relève. Il ne lit que les sélecteurs qui nomment un bouton
 * (`button`, « bouton », les classes ci-dessous) : un bouton peint par
 * une classe au nom neuf lui échappe, et c'est `tests/e2e/boutons.spec.ts`
 * qui compare alors ce qui est peint.
 */
const css = readFileSync('src/index.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** Les règles (sélecteur, corps) du fichier, blocs @media traversés. */
function regles(): { selecteur: string; corps: string }[] {
  return [...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].map((m) => ({
    selecteur: m[1].trim().replace(/\s+/g, ' '),
    corps: m[2],
  }))
}

const SECONDAIRE =
  '.depart-actions button, .depart-actions .bouton-action, .bandeau-mise-a-jour button, .carte-absente button, .raccourci-categorie, .tout-afficher, .bouton-lien, .bouton-appeler'
const PRINCIPAL = '.depart-actions .bouton-principal, .bouton-lien, .bouton-appeler'
/** Les deux pleins n'ont pas le survol pâle ni l'appui des autres : ils ont les leurs. */
const PLEINS = ['.bouton-lien', '.bouton-appeler']
const avec = (liste: string, etat: string, sauf: string[] = []) =>
  liste
    .split(', ')
    .filter((x) => !sauf.includes(x))
    .map((x) => x + etat)
    .join(', ')

const BOUTONS = /bouton|\.fiche-tuile|\.raccourci-categorie|\.tout-afficher|button/
const PEINT = /(^|[;\s])(border(-color|-radius|-style)?|background(-color)?|color|font-weight)\s*:/

describe('S463 : les allures de bouton', () => {
  it('les règles qui peignent un bouton sont celles-ci, et pas une de plus', () => {
    const quiPeint = regles()
      .filter((r) => !r.selecteur.includes('::') && BOUTONS.test(r.selecteur) && PEINT.test(r.corps))
      .map((r) => r.selecteur)
    expect(quiPeint).toEqual([
      // Le lien : souligné, sans boîte.
      '.lien-bouton',
      // L'en-tête, à part : en voile sur le cuivre.
      '.entete .champ-aide, .entete a, .entete button',
      '.entete button',
      // La langue (S777) et « Aide » : des liens.
      '.entete .bouton-langue, .entete .bouton-aide',
      // Le secondaire, son survol.
      SECONDAIRE,
      avec(SECONDAIRE, ':hover', PLEINS),
      // Un état, pour tous.
      'button:disabled',
      // Le principal.
      PRINCIPAL,
      // À part : la tuile de la fiche (S646), le secondaire en colonne.
      '.fiche-actions > .fiche-tuile',
      // Un état : le raccourci actif.
      ".raccourci-categorie[aria-pressed='true']",
      // Le même état, en couleurs forcées (S775).
      ".raccourci-categorie[aria-pressed='true']",
      // Le survol du principal, en clair puis en sombre.
      avec(PRINCIPAL, ':hover'),
      avec(PRINCIPAL, ':hover'),
      // À part : la barre des écrans du téléphone (S495), sans boîte, et son
      // état « écran montré ».
      '.barre-ecrans button',
      ".barre-ecrans button[aria-current='page']",
    ])
  })

  it('l’appui couvre chaque bouton secondaire (§4ter : la liste est écrite trois fois)', () => {
    expect(regles().map((r) => r.selecteur)).toContain(avec(SECONDAIRE, ':active', PLEINS))
  })

  it('aucun bouton ne prend la couleur d’une catégorie', () => {
    const fautifs = regles().filter((r) => BOUTONS.test(r.selecteur) && /var\(--(texte-sur-)?cat-\d\)/.test(r.corps))
    expect(fautifs.map((r) => r.selecteur)).toEqual([])
  })
})
