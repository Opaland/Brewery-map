// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { compterTypes } from '../../src/core/bieres'
import { indexerCommunes } from '../../src/core/communes'
import type { Brasserie } from '../../src/core/schema'
import { compterParDepartement, rechercher, type Criteres, type Filtres } from '../../src/core/recherche'
import { usePropositions } from '../../src/usePropositions'
import * as communes from '../../src/communesFrance'

/**
 * S810 (#588) : les propositions de recherche, sorties d'`App.tsx`. Les gestes
 * se jouent dans les e2e ; ici, ce qui dépend de l'ordre d'arrivée des fiches,
 * de la couche OpenStreetMap et des modules.
 */
const FICHES = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
const FILTRES: Filtres = { categories: [1, 2, 3, 4] }

function entree(texte: string, attente: { fiches?: boolean; couche?: boolean } = {}, fiches: readonly Brasserie[] = FICHES) {
  const criteres: Criteres = { ...FILTRES, origine: undefined, rayonKm: 30, texte }
  return {
    texte,
    type: undefined,
    sansDep: true,
    fiches,
    nbParType: compterTypes(fiches),
    cherchees: fiches,
    filtres: FILTRES,
    criteres,
    departement: undefined,
    parDepartement: compterParDepartement(fiches),
    resultats: rechercher(fiches, criteres),
    fichesEnAttente: attente.fiches ?? false,
    coucheEnAttente: attente.couche ?? false,
  }
}

const monter = (e: ReturnType<typeof entree>) => renderHook((p: ReturnType<typeof entree>) => usePropositions(p), { initialProps: e })
/** Laisse passer les imports à la demande et leurs rendus. */
const laisserVenir = () => new Promise((r) => setTimeout(r, 150))

beforeEach(async () => {
  // Déjà lu : le premier `import()` du crochet arrive tout de suite.
  await import('../../src/core/propositions')
  vi.spyOn(communes, 'communesDeFrance').mockResolvedValue(indexerCommunes([['Vannes', '56', 47.66, -2.76]]))
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('les propositions pendant que les données arrivent', () => {
  it.each([
    ['la suite des fiches', { fiches: true }],
    ['la couche OpenStreetMap', { couche: true }],
  ])('%s en route : ni correction, ni fichier des communes ; arrivée : la correction', async (_, attente) => {
    const { result, rerender } = monter(entree('Caribrw', attente))
    await laisserVenir()
    expect(communes.communesDeFrance).not.toHaveBeenCalled()
    expect(result.current.proche).toBeUndefined()
    rerender(entree('Caribrw'))
    await waitFor(() => {
      expect(result.current.proche).toBe('Caribrew')
    })
    expect(communes.communesDeFrance).toHaveBeenCalled()
  })

  it('« blonde » et un département : le style se garde en attendant les fiches, puis tombe s’il ne montre rien', async () => {
    const sansBieres = FICHES.map((b) => ({ ...b, beers: [] }))
    const { result, rerender } = monter(entree('blonde Ardèche', { fiches: true }, sansBieres))
    await waitFor(() => {
      expect(result.current.typeDuDepartement?.type).toBe('blonde')
    })
    expect(result.current.departementCherche).toBe('07')
    rerender(entree('blonde Ardèche', {}, sansBieres))
    expect(result.current.typeDuDepartement).toBeUndefined()
    expect(result.current.departementCherche).toBe('07')
  })

  it('une région et un style sans résultat : rien ne se propose avant les fiches', async () => {
    const sansBieres = FICHES.map((b) => ({ ...b, beers: [] }))
    const { result, rerender } = monter(entree('ipa en Bretagne', { fiches: true }, sansBieres))
    await laisserVenir()
    expect(result.current.region).toBeUndefined()
    rerender(entree('ipa en Bretagne', {}, sansBieres))
    await waitFor(() => {
      expect(result.current.region?.codes).toContain('35')
    })
    expect(result.current.region?.style).toBeUndefined()
  })
})

it('`core/propositions` n’est importé qu’à la demande', () => {
  for (const f of ['src/App.tsx', 'src/usePropositions.ts', 'src/PropositionsDepart.tsx'])
    expect(readFileSync(f, 'utf8'), f).not.toMatch(/^import (?!type\b)[^\n]*'\.\/core\/propositions'/m)
  expect(readFileSync('src/usePropositions.ts', 'utf8')).toContain("import('./core/propositions').then(")
})
