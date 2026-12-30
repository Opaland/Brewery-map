// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import VoirOsm from '../../src/VoirOsm'
import type { Brasserie } from '../../src/core/schema'

afterEach(() => {
  cleanup()
})

const FICHES = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]

describe('S412 CA5 : « Voir et corriger sur OpenStreetMap »', () => {
  it('mène à l’objet de la fiche, et dit qu’une correction là-bas n’arrive pas ici', () => {
    const b = FICHES.find((f) => f.osm !== undefined)
    if (b?.osm === undefined) throw new Error('aucune fiche avec « osm »')
    render(<VoirOsm brasserie={b} />)
    const lien = screen.getByRole('link', { name: /^Voir et corriger sur OpenStreetMap/ })
    expect(lien.getAttribute('href')).toBe(`https://www.openstreetmap.org/${b.osm}`)
    expect(lien.textContent).toBe(`Voir et corriger sur OpenStreetMap ${b.n} (nouvel onglet)`)
    expect(lien.getAttribute('rel')).toContain('noreferrer')
    expect(screen.getByTestId('voir-osm').textContent).toContain('n’arrive pas ici')
  })

  it('ne montre rien quand le rapprochement n’est pas sûr', () => {
    const b = FICHES.find((f) => f.osm === undefined)
    if (b === undefined) throw new Error('toutes les fiches ont « osm »')
    const { container } = render(<VoirOsm brasserie={b} />)
    expect(container.innerHTML).toBe('')
  })
})
