// @vitest-environment jsdom
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import { pageDeBrasserie } from '../../src/core/pages'
import { validerBrasseries, type Brasserie } from '../../src/core/schema'
import { Fiche } from '../../src/Fiche'
import { choisirLangue } from '../../src/i18n'
import { LIGNES_REELLES } from './lignes-reelles'

/** S745 (#257, Cédric le 28/12 : « Dans la source »). */
const rien = () => undefined
const base = { ...LIGNES_REELLES[0], fermee: undefined, horaires: undefined } as unknown as Brasserie
const contact = { tel: '03 81 00 00 00', source: 'https://www.doubs.travel/x', verifieLe: '2026-12-28' }
const office = { ...base, contact: { ...contact, officeDeTourisme: true as const } }
const texte = (b: Brasserie, testid: string) => {
  const html = renderToStaticMarkup(
    createElement(Fiche, { brasserie: b, favori: false, onBasculerFavori: rien, visite: undefined, retiree: undefined, onBasculerVisite: rien, note: '', onEcrireNote: rien, onImprimer: rien, onRefermer: rien }),
  )
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return doc.querySelector(`[data-testid="${testid}"]`)?.textContent ?? ''
}

afterEach(() => {
  choisirLangue('fr')
})

describe('un numéro lu chez un office de tourisme (S745)', () => {
  it('le schéma l’accepte, avec un numéro seulement', () => {
    expect(validerBrasseries([office]).ok).toBe(true)
    const sansNumero = { ...base, contact: { site: 'https://brasserie.fr/', source: contact.source, verifieLe: contact.verifieLe, officeDeTourisme: true } }
    expect(validerBrasseries([sansNumero]).ok).toBe(false)
  })

  it('la source de la fiche le dit, et la phrase du numéro aussi', () => {
    expect(texte(office, 'fiche-source')).toContain('doubs.travel (nouvel onglet) (office de tourisme)')
    expect(texte(office, 'origine-du-numero')).toBe('Numéro lu sur doubs.travel, un office de tourisme.')
  })

  it('sans la marque, rien ne le déduit du nom de domaine', () => {
    const b = { ...base, contact }
    expect(texte(b, 'fiche-source')).not.toContain('office de tourisme')
    expect(texte(b, 'origine-du-numero')).toBe('Numéro lu sur doubs.travel.')
  })

  it('la marque ne s’écrit que sur le site du numéro', () => {
    const b = { ...office, src: 'https://brasserie.fr/', verifieLe: '2026-12-28' }
    const source = texte(b, 'fiche-source')
    expect(source.match(/office de tourisme/g)).toHaveLength(1)
    expect(source.indexOf('office de tourisme')).toBeGreaterThan(source.indexOf('doubs.travel'))
  })

  it('la page publique de la brasserie le dit', () => {
    expect(pageDeBrasserie(office, 'x')).toContain('</a>, un office de tourisme.')
    expect(pageDeBrasserie({ ...base, contact }, 'x')).not.toContain('office de tourisme.')
  })

  it('en anglais', () => {
    choisirLangue('en')
    expect(texte(office, 'fiche-source')).toContain('(tourist office)')
    expect(texte(office, 'origine-du-numero')).toBe('Number read on doubs.travel, a tourist office.')
  })
})
