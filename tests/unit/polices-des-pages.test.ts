import { describe, expect, it } from 'vitest'
import { feuilleDesPolices } from '../../build/polices-des-pages'

describe('S607 (#470) : la police des titres sur les pages publiques', () => {
  it('CA1 : la feuille nomme le fichier de Fraunces de ce build', () => {
    const css = feuilleDesPolices(['assets/index-a1.js', 'assets/fraunces-latin-wght-normal-ukD1.woff2', 'assets/inter-latin-wght-normal-Dx4k.woff2'])
    expect(css).toContain("url('assets/fraunces-latin-wght-normal-ukD1.woff2')")
    expect(css).toContain('font-display: swap')
    expect(css).not.toContain('inter')
  })

  it('CA1 : sans ce fichier, ou avec deux, le build s’arrête', () => {
    expect(() => feuilleDesPolices(['assets/inter-latin.woff2'])).toThrow(/Fraunces/)
    expect(() => feuilleDesPolices(['assets/fraunces-a.woff2', 'assets/fraunces-b.woff2'])).toThrow(/Fraunces/)
  })
})
