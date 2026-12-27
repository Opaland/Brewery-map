import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { origineDuNumero } from '../../src/core/fiche'
import type { Brasserie } from '../../src/core/schema'
import { pageDeBrasserie } from '../../src/core/pages'
import { Fiche } from '../../src/Fiche'
import { LIGNES_REELLES } from './lignes-reelles'

const rien = () => undefined
const base = { ...LIGNES_REELLES[0], fermee: undefined } as unknown as Brasserie
const contact = (c: Partial<NonNullable<Brasserie['contact']>>) => ({ tel: '03 81 00 00 00', source: 'https://www.doubs.travel/x', verifieLe: '2026-12-01', ...c })
const html = (b: Brasserie) =>
  renderToStaticMarkup(
    createElement(Fiche, { brasserie: b, favori: false, onBasculerFavori: rien, visite: undefined, retiree: undefined, onBasculerVisite: rien, note: '', onEcrireNote: rien, onImprimer: rien, onRefermer: rien }),
  ).replace(/<[^>]*>/g, '')

describe('d’où vient le numéro (S560, #257)', () => {
  it('l’hôte de la page lue, quand ce n’est pas le site de la brasserie', () => {
    expect(origineDuNumero({ contact: contact({}) })).toBe('doubs.travel')
    expect(origineDuNumero({ contact: contact({ site: 'https://brasserie.fr/' }) })).toBe('doubs.travel')
    expect(origineDuNumero({ contact: contact({ site: 'https://doubs.travel/' }) })).toBeUndefined()
    expect(origineDuNumero({ contact: { ...contact({}), tel: undefined } })).toBeUndefined()
    expect(origineDuNumero({})).toBeUndefined()
  })

  it('la fiche le dit ; fermée, elle n’a plus de numéro à expliquer', () => {
    expect(html({ ...base, contact: contact({}) })).toContain('Numéro lu sur doubs.travel.')
    expect(html({ ...base, contact: contact({ source: 'https://brasserie.fr/contact', site: 'https://brasserie.fr/' }) })).not.toContain('Numéro lu sur')
    const fermee = { source: 'https://exemple.fr/', verifieLe: '2026-12-01' }
    expect(html({ ...base, contact: contact({}), fermee })).not.toContain('Numéro lu sur')
  })
})

describe('la page publique d’une brasserie (S560, revue adverse)', () => {
  it('dit où le numéro a été lu, avec le lien', () => {
    const page = pageDeBrasserie({ ...base, contact: contact({}) }, 'x')
    expect(page).toContain('Numéro lu sur <a')
    expect(page).toContain('href="https://www.doubs.travel/x"')
  })
})

describe('corriger à la source (S560, #292)', () => {
  it('dit sur quelle page la faire corriger ; rien sans source, ni pour un point OpenStreetMap', () => {
    const phrase = 'Si l’erreur vient de la page que nous avons lue, faites-la corriger là-bas aussi : elle pourrait revenir.'
    expect(html({ ...base, src: 'https://www.tourisme-occitanie.com/x' })).toContain(phrase)
    const fermee = { source: 'https://exemple.fr/', verifieLe: '2026-12-01' }
    expect(html({ ...base, src: '', fermee })).toContain(phrase)
    expect(html({ ...base, src: '' })).not.toContain(phrase)
    expect(html({ ...base, coordPrecision: 'osm', src: 'https://www.openstreetmap.org/node/1' })).not.toContain(phrase)
  })
})
