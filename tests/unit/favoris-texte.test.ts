import { afterEach, describe, expect, it } from 'vitest'
import { texteDeLaTournee, texteDesFavoris } from '../../src/core/favoris-texte'
import { choisirLangue } from '../../src/i18n'
import type { Brasserie } from '../../src/core/schema'
import { LIGNES_REELLES } from './lignes-reelles'

const BASE = 'https://opaland.github.io/Brewery-map/'
const modele = (LIGNES_REELLES as unknown as Brasserie[])[0]
const fiche = (n: string, c: string, d: string, addr: string): Brasserie => ({ ...modele, n, c, d, addr, cat: 1, lat: 45.123456, lon: 4.654321 })

const zeta = fiche('Zeta & Fils', 'Annecy', '74', '12 rue du Lac, 74000 Annecy')
const alpha = fiche('alpha', 'Brignais', '69', 'Brignais')
const ecume = fiche('Écume', 'Étel', '56', '56410 Étel')

afterEach(() => {
  choisirLangue('fr')
})

describe('S482 : mes favoris en texte', () => {
  it('un titre, puis chaque favori : nom, commune (département), adresse de rue seulement, lien de sa fiche ; la mention sanitaire à la fin', () => {
    expect(texteDesFavoris([zeta, alpha, ecume], `${BASE}?dep=56#ancien`)).toBe(
      [
        'Mes brasseries favorites (Mousse de Poche)',
        '',
        'alpha',
        'Brignais (69)',
        `${BASE}#fiche=alpha`,
        '',
        'Écume',
        'Étel (56)',
        `${BASE}#fiche=%C3%89cume`,
        '',
        'Zeta & Fils',
        'Annecy (74)',
        '12 rue du Lac, 74000 Annecy',
        `${BASE}#fiche=Zeta%20%26%20Fils`,
        '',
        'L’abus d’alcool est dangereux pour la santé, à consommer avec modération.',
      ].join('\n'),
    )
  })

  it('l’ordre est alphabétique, quel que soit celui de l’entrée : rien du départ ne s’y lit (§0)', () => {
    expect(texteDesFavoris([ecume, zeta, alpha], BASE)).toBe(texteDesFavoris([alpha, ecume, zeta], BASE))
  })

  it('ni coordonnée, ni distance', () => {
    const texte = texteDesFavoris([zeta, alpha, ecume], BASE)
    expect(texte).not.toMatch(/45[.,]12|4[.,]65|\bkm\b/)
  })

  it('une fiche fermée reste hors du texte, comme de la tournée', () => {
    const fermee = { ...fiche('Bêta', 'Lyon', '69', 'Lyon'), fermee: { source: 'https://exemple.fr', verifieLe: '2026-01-01' } }
    expect(texteDesFavoris([alpha, fermee], BASE)).not.toContain('Bêta')
  })

  it('une fiche « À confirmer » le dit sous son nom : le destinataire ne la prend pas pour établie (§0)', () => {
    const incertaine = { ...zeta, cat: 0 as const }
    expect(texteDesFavoris([incertaine, alpha], BASE).split('\n').slice(2, 9)).toEqual([
      'alpha',
      'Brignais (69)',
      `${BASE}#fiche=alpha`,
      '',
      'Zeta & Fils',
      'À confirmer : sa fiche dit pourquoi.',
      'Annecy (74)',
    ])
  })

  it('aucun favori en activité : pas de texte', () => {
    expect(texteDesFavoris([], BASE)).toBe('')
  })

  it('en anglais : le titre et la mention traduits, les noms et les adresses tels quels', () => {
    choisirLangue('en')
    const texte = texteDesFavoris([zeta], BASE)
    expect(texte.split('\n')[0]).toBe('My favourite breweries (Mousse de Poche)')
    expect(texte).toContain('12 rue du Lac, 74000 Annecy')
    expect(texte).not.toContain('L’abus')
  })
})

describe('S795 (#612) : la tournée en texte, pour le groupe', () => {
  it('CA1, CA2 : les étapes par ordre alphabétique, le retour, la mention', () => {
    const texte = texteDeLaTournee([zeta, alpha], BASE)
    expect(texte.split('\n\n')).toEqual([
      'Notre tournée de brasseries, par ordre alphabétique (Mousse de Poche)',
      `alpha\nBrignais (69)\n${BASE}#fiche=alpha`,
      `Zeta & Fils\nAnnecy (74)\n12 rue du Lac, 74000 Annecy\n${BASE}#fiche=Zeta%20%26%20Fils`,
      'Pensez au retour : prévoyez qui conduit, ou prenez les transports.',
      'L’abus d’alcool est dangereux pour la santé, à consommer avec modération.',
    ])
    expect(texteDeLaTournee([alpha, zeta], BASE)).toBe(texte)
  })
})
