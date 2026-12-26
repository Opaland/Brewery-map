import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * S404 (#373) : la mention sanitaire est la même phrase partout où
 * l'application la porte, et sur tout ce qui sort d'elle (image d'aperçu,
 * affichette, image de la tournée). Les surfaces ne peuvent pas partager une
 * constante : `t('…')` doit recevoir le texte écrit (test des traductions),
 * l'affichette reste en français, `og.jpg` est fabriquée par un outil. D'où
 * ce test, qui les tient d'accord (§4ter).
 */
const MENTION = 'L’abus d’alcool est dangereux pour la santé, à consommer avec modération.'

describe('S404 : la mention sanitaire', () => {
  it.each([
    ['le pied de page', 'src/App.tsx'],
    ['l’affichette de comptoir', 'src/Affichette.tsx'],
    ['l’image de la tournée', 'src/core/image-tournee.ts'],
    ['l’image d’aperçu (og.jpg)', 'outils/image-partage.ts'],
    ['la grille « Loi Évin » des textes de l’IA (S409)', 'src/core/registre-evin.ts'],
    ['les pages par département (S411)', 'src/core/pages-departement.ts'],
  ])('%s la porte, mot pour mot', (_, fichier) => {
    expect(readFileSync(fichier, 'utf8')).toContain(MENTION)
  })

  it('le bloc <noscript> la porte aussi', () => {
    expect(readFileSync('index.html', 'utf8').replaceAll("'", '’')).toContain(MENTION)
  })
})
