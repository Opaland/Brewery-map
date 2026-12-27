// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Icone } from '../../src/Icone'
import { NOMS_ICONES } from '../../src/icones'

afterEach(() => {
  cleanup()
})

/**
 * S398 (#348, D9) : des icônes dessinées en SVG, en ligne, qui accompagnent un
 * libellé sans jamais le remplacer.
 */
describe('Icone', () => {
  it('dessine les dix icônes de la story, et les trois de la barre des écrans (S495)', () => {
    expect([...NOMS_ICONES].sort()).toEqual(
      ['appeler', 'bieres', 'carnet', 'carte', 'favori', 'favori-vide', 'itineraire', 'lieu', 'liste', 'note', 'partager', 'refermer', 'site', 'visite'].sort(),
    )
  })

  it.each([...NOMS_ICONES])('%s : cachée au lecteur d’écran, non focalisable, en currentColor', (nom) => {
    const { container } = render(<Icone nom={nom} />)
    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg?.getAttribute('aria-hidden')).toBe('true')
    expect(svg?.getAttribute('focusable')).toBe('false')
    expect(svg?.getAttribute('class')).toBe('icone')
    expect(svg?.querySelectorAll('path, circle').length).toBeGreaterThan(0)
    // Aucune couleur écrite : seul currentColor, pour suivre le texte et le thème.
    const couleurs = [svg, ...Array.from(svg?.querySelectorAll('*') ?? [])].flatMap((el) =>
      ['fill', 'stroke'].map((a) => el?.getAttribute(a)).filter((v): v is string => v !== null && v !== undefined),
    )
    expect(couleurs.every((c) => c === 'none' || c === 'currentColor')).toBe(true)
    expect(container.textContent).toBe('')
  })
})
