// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import CorrigerOsm from '../../src/CorrigerOsm'
import type { Brasserie } from '../../src/core/schema'

afterEach(cleanup)

const B = { n: 'Essai', c: 'Beaufort', d: '73', cat: 0, conf: '', lat: 45.68534, lon: 6.56427, addr: 'Beaufort', note: '', src: 'https://www.openstreetmap.org/node/1', beers: [], coordPrecision: 'osm' } as unknown as Brasserie

describe('S413 (#382), CA2 : corriger un point OpenStreetMap', () => {
  it('la note, sans compte : le lien, ce qu’il y a à faire, et qu’elle est publique', () => {
    render(<CorrigerOsm brasserie={B} />)
    const lien = screen.getByTestId('note-osm')
    expect(lien.getAttribute('href')).toBe('https://www.openstreetmap.org/note/new#map=18/45.68534/6.56427')
    expect(lien.getAttribute('rel')).toBe('noopener noreferrer')
    expect(lien.textContent).toBe('Laisser une note sur OpenStreetMap (nouvel onglet)')
    const bloc = screen.getByTestId('corriger-osm').textContent
    for (const dit of ['Sans compte', 'le nom de la brasserie', '« Ajouter une note »', 'Votre note sera publique', 'rien ne change tant que personne ne l’a traitée', 'jamais votre position']) expect(bloc).toContain(dit)
  })

  it('avec un compte, l’objet lui-même, à sa source', () => {
    render(<CorrigerOsm brasserie={B} />)
    const liens = screen.getByTestId('corriger-osm').querySelectorAll('a')
    expect([...liens].map((a) => a.getAttribute('href'))).toEqual([expect.stringContaining('/note/new#'), B.src])
    expect(screen.getByTestId('corriger-osm').textContent).toContain('compte OpenStreetMap')
  })
})
