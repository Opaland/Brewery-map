// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AideAchatSeulement } from '../../src/Fiche'
import type { Brasserie } from '../../src/core/schema'

afterEach(() => {
  cleanup()
})

const B = { n: 'Essai', c: 'Lyon', d: '69', cat: 2, conf: 'moyenne', lat: 45.76, lon: 4.83, addr: '1 rue de l’Essai, 69001 Lyon', note: '', src: '', beers: [], coordPrecision: 'address' } as unknown as Brasserie
const FERMEE = { source: 'https://exemple.test/', verifieLe: '2026-11-01' }

describe('S600 : « Acheter seulement » n’exclut pas une visite (#288)', () => {
  it('CA2 : catégorie 2 en activité : la phrase d’aide', () => {
    render(<AideAchatSeulement brasserie={B} />)
    expect(screen.getByTestId('fiche-achat-seulement').textContent).toBe(
      'Cette catégorie n’exclut ni une visite, ni une dégustation, ni un bar ouvert de temps en temps : voyez ce que dit la source.',
    )
  })

  it('CA2 : rien pour les autres catégories, ni pour une fermée', () => {
    for (const cat of [0, 1, 3, 4]) {
      const { unmount } = render(<AideAchatSeulement brasserie={{ ...B, cat } as Brasserie} />)
      expect(screen.queryByTestId('fiche-achat-seulement'), String(cat)).toBeNull()
      unmount()
    }
    render(<AideAchatSeulement brasserie={{ ...B, fermee: FERMEE }} />)
    expect(screen.queryByTestId('fiche-achat-seulement')).toBeNull()
  })
})
