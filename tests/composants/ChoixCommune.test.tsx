// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { indexerCommunes, type CommuneFrance } from '../../src/core/communes'

/**
 * S236 : l'étage « composants ». Les fichiers de communes sont simulés ; on
 * relève qui les demande, pour la règle de confidentialité (S21).
 */
const COMMUNES: CommuneFrance[] = [
  ['Lyon', '69', 45.758, 4.835],
  ['Lyons-la-Forêt', '27', 49.398, 1.476],
  ['Anse', '69', 45.936, 4.72],
]
const appels = vi.hoisted(() => ({ proches: 0, france: 0, listeProches: undefined as CommuneFrance[] | undefined, listeFrance: undefined as CommuneFrance[] | undefined }))
vi.mock('../../src/communesFrance', () => ({
  RAYON_PRES_KM: 100,
  communesProches: () => {
    appels.proches++
    return Promise.resolve(indexerCommunes(appels.listeProches ?? COMMUNES))
  },
  communesDeFrance: () => {
    appels.france++
    return Promise.resolve(indexerCommunes(appels.listeFrance ?? COMMUNES))
  },
}))
const { ChoixCommune } = await import('../../src/ChoixCommune')

const DEPUIS = { lat: 45.6745, lon: 4.7545 }

beforeEach(() => {
  appels.proches = 0
  appels.france = 0
  appels.listeProches = undefined
  appels.listeFrance = undefined
  Element.prototype.scrollIntoView = () => undefined
})
afterEach(cleanup)

describe('ChoixCommune au clavier (motif combobox)', () => {
  it('taper propose les communes ; flèche bas puis Entrée choisit l’option soulignée', async () => {
    const choisir = vi.fn()
    render(<ChoixCommune depuis={DEPUIS} depuisPosition={false} onChoisir={choisir} />)
    const champ = screen.getByTestId('commune-depart')
    await userEvent.type(champ, 'lyo')
    const options = await screen.findAllByRole('option')
    expect(options[0]?.textContent).toContain('Lyon')
    // S390 : « lyo » n'est le nom exact d'aucune commune, rien n'est présélectionné ;
    // la première flèche va sur Lyon, la seconde sur Lyons-la-Forêt.
    expect(champ.getAttribute('aria-activedescendant')).toBeNull()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(options).toHaveLength(2)
    expect(choisir).toHaveBeenCalledExactlyOnceWith(COMMUNES[1])
    expect(champ).toHaveProperty('value', '')
  })

  it('Échap referme la liste sans rien choisir', async () => {
    const choisir = vi.fn()
    render(<ChoixCommune depuis={DEPUIS} depuisPosition={false} onChoisir={choisir} />)
    await userEvent.type(screen.getByTestId('commune-depart'), 'lyo')
    await screen.findAllByRole('option')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => {
      expect(screen.queryAllByRole('option')).toHaveLength(0)
    })
    expect(choisir).not.toHaveBeenCalled()
  })
})

describe('la position ne choisit pas les fichiers demandés (S21, CLAUDE.md §0)', () => {
  it('départ = la position : aucun fichier « par département » n’est demandé', async () => {
    render(<ChoixCommune depuis={DEPUIS} depuisPosition={true} onChoisir={() => undefined} />)
    await waitFor(() => {
      expect(appels.france).toBeGreaterThan(0)
    })
    expect(appels.proches).toBe(0)
  })

  it('témoin : départ = une commune, les fichiers proches sont demandés', async () => {
    render(<ChoixCommune depuis={DEPUIS} depuisPosition={false} onChoisir={() => undefined} />)
    await waitFor(() => {
      expect(appels.proches).toBeGreaterThan(0)
    })
  })
})

describe('S390 (#334) : la suggestion d’ailleurs ne présélectionne pas un nom voisin', () => {
  it('« Compter depuis « lyo » » : aucune option active, Entrée ne choisit pas Lyon', async () => {
    const choisir = vi.fn()
    // La suggestion arrive après le premier rendu, comme depuis « Compter depuis ».
    const { rerender } = render(<ChoixCommune depuis={DEPUIS} depuisPosition={false} onChoisir={choisir} />)
    rerender(
      <ChoixCommune depuis={DEPUIS} depuisPosition={false} onChoisir={choisir} suggestion={{ n: 1, texte: 'lyo' }} />,
    )
    const champ = screen.getByTestId('commune-depart')
    await screen.findAllByRole('option')
    expect(champ.getAttribute('aria-activedescendant')).toBeNull()
    await userEvent.type(champ, '{Enter}')
    expect(choisir).not.toHaveBeenCalled()
  })

  it('« Compter depuis « lyon » » : le nom exact reste présélectionné', async () => {
    const choisir = vi.fn()
    // La suggestion arrive après le premier rendu, comme depuis « Compter depuis ».
    const { rerender } = render(<ChoixCommune depuis={DEPUIS} depuisPosition={false} onChoisir={choisir} />)
    rerender(
      <ChoixCommune depuis={DEPUIS} depuisPosition={false} onChoisir={choisir} suggestion={{ n: 1, texte: 'lyon' }} />,
    )
    const champ = screen.getByTestId('commune-depart')
    await screen.findAllByRole('option')
    expect(champ.getAttribute('aria-activedescendant')).not.toBeNull()
  })
})

describe('S433 : sans départ choisi, la recherche part de toute la France', () => {
  // L'ordre du fichier de toute la France est la population : Nantes d'abord.
  const NANTES: CommuneFrance = ['Nantes', '44', 47.218, -1.553]
  const RATIER: CommuneFrance = ['Nantes-en-Ratier', '38', 44.93, 5.83]
  beforeEach(() => {
    appels.listeFrance = [NANTES, RATIER]
    appels.listeProches = [RATIER]
  })

  it('CA1, CA2 : « nant » propose Nantes (44) d’abord, sans fichier par département, « en France »', async () => {
    const choisir = vi.fn()
    render(<ChoixCommune depuis={DEPUIS} depuisPosition={false} sansDepart onChoisir={choisir} />)
    await userEvent.type(screen.getByTestId('commune-depart'), 'nant')
    const options = await screen.findAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Nantes (44)', 'Nantes-en-Ratier (38)'])
    expect(appels.proches).toBe(0)
    expect(screen.getByRole('status').textContent).toContain('en France')
    await userEvent.type(screen.getByTestId('commune-depart'), 'es{Enter}')
    expect(choisir).toHaveBeenCalledExactlyOnceWith(NANTES)
  })

  it('CA5 : rien n’est lu avant le premier caractère tapé (revue adverse)', async () => {
    render(<ChoixCommune depuis={DEPUIS} depuisPosition={false} sansDepart onChoisir={() => undefined} />)
    await new Promise((fin) => setTimeout(fin, 20))
    expect(appels.france + appels.proches).toBe(0)
    await userEvent.type(screen.getByTestId('commune-depart'), 'n')
    await waitFor(() => {
      expect(appels.france).toBeGreaterThan(0)
    })
    expect(appels.proches).toBe(0)
  })

  it('CA3, témoin : un départ choisi garde la recherche près de lui', async () => {
    render(<ChoixCommune depuis={DEPUIS} depuisPosition={false} onChoisir={() => undefined} />)
    await userEvent.type(screen.getByTestId('commune-depart'), 'nant')
    const options = await screen.findAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Nantes-en-Ratier (38)'])
    expect(appels.france).toBe(0)
  })
})
