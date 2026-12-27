// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AideAchatSeulement, NumeroDuTourisme, PrevenirLOffice } from '../../src/Fiche'
import type { Brasserie } from '../../src/core/schema'
import { estSiteDeTourisme } from '../../src/core/site-de-tourisme'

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

describe('S600 : corriger aussi à l’office de tourisme (#292)', () => {
  it('CA3 : la source est un office : il est nommé, avec le lien de sa page', () => {
    const src = 'https://www.tourisme-occitanie.com/fiche/essai/'
    render(<PrevenirLOffice brasserie={{ ...B, src }} />)
    const bloc = screen.getByTestId('fiche-office')
    expect(bloc.textContent).toContain('tourisme-occitanie.com')
    expect(bloc.textContent).toContain('prévenez-le aussi')
    expect(bloc.querySelector('a')?.getAttribute('href')).toBe(src)
  })

  it('CA3 : un site de destination sans le mot « tourisme » aussi (une brasserie, revue S600)', () => {
    for (const h of ['www.morbihan.com', 'en.visitlimousin.com', 'destination-angers.com', 'visit.alsace', 'www.ot-vermandois.com']) expect(estSiteDeTourisme(h), h).toBe(true)
    for (const h of ['brasserie-morbihan.com', 'morbihan.com.test', 'untappd.com', 'visite-brasserie.fr']) expect(estSiteDeTourisme(h), h).toBe(false)
  })

  it('CA3 : rien pour le site de la brasserie, OpenStreetMap, ni sans source ; seul le nom de domaine compte', () => {
    for (const src of ['https://brasserie.test/', 'https://www.openstreetmap.org/node/1', '', 'https://brasserie.test/tourisme']) {
      const { unmount } = render(<PrevenirLOffice brasserie={{ ...B, src }} />)
      expect(screen.queryByTestId('fiche-office'), src).toBeNull()
      unmount()
    }
  })
})

describe('S606 (#257) : d’où vient le numéro', () => {
  const avec = (source: string, reste: object = {}) =>
    ({ n: 'Exemple', c: 'Ici', cat: 1, contact: { tel: '04 72 00 00 00', source, verifieLe: '2026-12-01' }, ...reste }) as unknown as Brasserie

  it('CA1 : lu sur un site de tourisme, la fiche le dit', () => {
    render(<NumeroDuTourisme brasserie={avec('https://www.doubs.travel/fiche/x')} />)
    expect(screen.getByTestId('fiche-numero-tourisme').textContent).toBe('Numéro lu sur un site de tourisme, doubs.travel.')
  })

  it('CA2 : rien quand il vient d’ailleurs, sans numéro, ou fermée', () => {
    const cas = [
      avec('https://exemple.fr/'),
      avec('https://www.doubs.travel/x', { contact: { site: 'https://exemple.fr/', source: 'https://www.doubs.travel/x', verifieLe: '2026-12-01' } }),
      avec('https://www.doubs.travel/x', { fermee: { source: 'https://exemple.fr/', verifieLe: '2026-12-01' } }),
    ]
    for (const b of cas) expect(render(<NumeroDuTourisme brasserie={b} />).container.innerHTML).toBe('')
  })
})
