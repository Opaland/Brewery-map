import { describe, expect, it, vi } from 'vitest'
import { demandeUnique } from '../../src/core/demandeUnique'

describe('demandeUnique (S735, #250)', () => {
  it('deux demandes d’affilée n’en lancent qu’une', async () => {
    const charger = vi.fn(() => Promise.resolve('module'))
    const demander = demandeUnique(charger)
    const [a, b] = [demander(), demander()]
    expect(charger).toHaveBeenCalledTimes(1)
    expect(await a).toBe('module')
    expect(await b).toBe('module')
  })

  it('après un échec, la demande suivante recommence', async () => {
    const charger = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error('coupé')).mockResolvedValue('module')
    const demander = demandeUnique(charger)
    await expect(demander()).rejects.toThrow('coupé')
    expect(await demander()).toBe('module')
    expect(charger).toHaveBeenCalledTimes(2)
  })
})
