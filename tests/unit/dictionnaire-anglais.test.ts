import { afterEach, describe, expect, it, vi } from 'vitest'
import { chargerAnglais, choisirLangue, langueCourante, poserAnglais, preparerLangue, t } from '../../src/i18n'
import { EN } from '../../src/textes/en'

describe('S559 : le dictionnaire anglais ne vient que pour qui le lit', () => {
  afterEach(() => {
    vi.useRealTimers()
    poserAnglais(EN)
    choisirLangue('fr')
  })

  it('en français, rien n’est demandé', async () => {
    const charger = vi.fn(() => Promise.resolve())
    await preparerLangue('fr', 1000, charger)
    expect(charger).not.toHaveBeenCalled()
    expect(langueCourante()).toBe('fr')
  })

  it('en anglais, la langue ne change qu’une fois le dictionnaire là', async () => {
    poserAnglais({})
    await preparerLangue('en', 1000, chargerAnglais)
    expect(langueCourante()).toBe('en')
    expect(t('Fiche de {nom}', { nom: 'X' })).toBe(EN['Fiche de {nom}'].replace('{nom}', 'X'))
  })

  it('dictionnaire refusé : la page part en français', async () => {
    await preparerLangue('en', 1000, () => Promise.reject(new Error('réseau')))
    expect(langueCourante()).toBe('fr')
  })

  it('dictionnaire jamais servi : le français au bout du délai, et pas de bascule tardive', async () => {
    vi.useFakeTimers()
    let servir: () => void = () => undefined
    const prete = preparerLangue('en', 3000, () => new Promise<void>((ok) => { servir = ok }))
    await vi.advanceTimersByTimeAsync(3000)
    await prete
    expect(langueCourante()).toBe('fr')
    servir()
    await vi.advanceTimersByTimeAsync(10)
    expect(langueCourante()).toBe('fr')
  })
})

describe('S671 (CA4) : un mot anglais, un sens', () => {
  it('« sous réserve » ne se dit pas comme la catégorie « À confirmer »', () => {
    const reserves = Object.entries(EN).filter(([fr]) => fr.includes('sous réserve') && !/à confirmer/i.test(fr))
    expect(reserves.length).toBeGreaterThan(10)
    expect(reserves.filter(([, en]) => /to be confirmed/i.test(en))).toEqual([])
  })
})
