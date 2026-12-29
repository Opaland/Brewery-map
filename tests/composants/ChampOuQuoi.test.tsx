// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState, type ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { indexerCommunes, type CommuneFrance } from '../../src/core/communes'

/**
 * S236 : l'étage « composants » ; le champ « Où ? Quoi ? » depuis S765. Les fichiers de communes sont simulés ; on
 * relève qui les demande, pour la règle de confidentialité (S21).
 */
const COMMUNES: CommuneFrance[] = [
  ['Lyon', '69', 45.758, 4.835],
  ['Lyons-la-Forêt', '27', 49.398, 1.476],
  ['Anse', '69', 45.936, 4.72],
]
const appels = vi.hoisted(() => ({ proches: 0, france: 0, listeProches: undefined as CommuneFrance[] | undefined, listeFrance: undefined as CommuneFrance[] | undefined, retenir: false, lacher: undefined as (() => void) | undefined, echecFrance: false }))
vi.mock('../../src/communesFrance', () => ({
  RAYON_PRES_KM: 100,
  communesProches: () => {
    appels.proches++
    const index = indexerCommunes(appels.listeProches ?? COMMUNES)
    if (!appels.retenir) return Promise.resolve(index)
    return new Promise((r) => {
      appels.lacher = () => {
        r(index)
      }
    })
  },
  communesDeFrance: () => {
    appels.france++
    if (appels.echecFrance) return Promise.reject(new Error('hors ligne'))
    return Promise.resolve(indexerCommunes(appels.listeFrance ?? COMMUNES))
  },
}))
const { ChampOuQuoi } = await import('../../src/ChampOuQuoi')

const DEPUIS = { lat: 45.6745, lon: 4.7545 }

type Surcharge = Partial<Pick<ComponentProps<typeof ChampOuQuoi>, 'depuisPosition' | 'sansDepart' | 'onCommune' | 'onValider' | 'onDepartement' | 'onBrasserie' | 'demande' | 'brasseries' | 'departements' | 'bouton' | 'villeConnue'>>
function Champ({ texteInitial = '', ...p }: Surcharge & { texteInitial?: string }) {
  const [texte, setTexte] = useState(texteInitial)
  const champ = useRef<HTMLInputElement>(null)
  return (
    <ChampOuQuoi
      texte={texte}
      onTexte={setTexte}
      champ={champ}
      depuis={DEPUIS}
      depuisPosition={false}
      sansDepart={false}
      brasseries={[]}
      pret
      villeConnue={false}
      departements={[]}
      departementChoisi={undefined}
      onCommune={() => undefined}
      onDepartement={() => undefined}
      onBrasserie={() => undefined}
      onValider={() => undefined}
      demande={undefined}
      bouton={null}
      apres={() => null}
      {...p}
    />
  )
}
const champ = () => screen.getByRole('combobox')

beforeEach(() => {
  appels.proches = 0
  appels.france = 0
  appels.listeProches = undefined
  appels.listeFrance = undefined
  appels.retenir = false
  appels.lacher = undefined
  appels.echecFrance = false
  Element.prototype.scrollIntoView = () => undefined
})
afterEach(cleanup)

describe('le champ au clavier (motif combobox à groupes)', () => {
  it('taper propose les communes ; les flèches puis Entrée choisissent l’option soulignée', async () => {
    const choisir = vi.fn()
    render(<Champ onCommune={choisir} />)
    await userEvent.type(champ(), 'lyo')
    const options = await screen.findAllByRole('option')
    expect(options[0]?.textContent).toContain('Lyon')
    // S390 : « lyo » n'est le nom exact d'aucune commune, rien n'est présélectionné.
    expect(champ().getAttribute('aria-activedescendant')).toBeNull()
    expect(screen.getByRole('group', { name: 'Communes' })).toBeTruthy()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(options).toHaveLength(2)
    expect(choisir).toHaveBeenCalledExactlyOnceWith(COMMUNES[1])
  })

  it('un département se choisit à Entrée, et le statut le compte', async () => {
    const dep = vi.fn()
    render(<Champ departements={['69']} onDepartement={dep} />)
    await userEvent.type(champ(), 'rhône')
    await screen.findByRole('group', { name: 'Départements' })
    expect(screen.getByTestId('commune-statut').textContent).toContain('1 département.')
    await userEvent.keyboard('{Enter}')
    expect(dep).toHaveBeenCalledExactlyOnceWith('69')
  })

  it('Échap referme la liste sans rien choisir ni effacer ; Tab aussi', async () => {
    const choisir = vi.fn()
    render(<Champ onCommune={choisir} />)
    // Deux Tab : le premier va au bouton « dans toute la France », la liste reste.
    for (const touche of ['{Escape}', '{Tab}{Tab}']) {
      await userEvent.clear(champ())
      await userEvent.type(champ(), 'lyo')
      await screen.findAllByRole('option')
      await userEvent.keyboard(touche)
      await waitFor(() => {
        expect(screen.queryAllByRole('option')).toHaveLength(0)
      })
      expect(champ()).toHaveProperty('value', 'lyo')
      expect(champ().getAttribute('aria-expanded')).toBe('false')
    }
    expect(choisir).not.toHaveBeenCalled()
  })

  it('toucher « Autour de moi », à côté, ferme la liste', async () => {
    render(<Champ bouton={<button type="button">Autour de moi</button>} />)
    await userEvent.type(champ(), 'lyo')
    await screen.findAllByRole('option')
    await userEvent.click(screen.getByRole('button', { name: 'Autour de moi' }))
    expect(screen.queryAllByRole('option')).toHaveLength(0)
  })

  it('Entrée sans option choisie valide le texte (S727)', async () => {
    const valider = vi.fn()
    render(<Champ sansDepart onValider={valider} brasseries={[{ n: 'Autre', c: 'Lyon', d: '69' } as never]} />)
    await userEvent.type(champ(), 'lyon')
    await screen.findAllByRole('option')
    await userEvent.keyboard('{Enter}')
    expect(valider).toHaveBeenCalledExactlyOnceWith('lyon')
  })
})

describe('la position ne choisit pas les fichiers demandés (S21, CLAUDE.md §0)', () => {
  it('départ = la position : aucun fichier « par département » n’est demandé', async () => {
    render(<Champ depuisPosition />)
    await waitFor(() => {
      expect(appels.france).toBeGreaterThan(0)
    })
    expect(appels.proches).toBe(0)
  })

  it('témoin : départ = une commune, les fichiers proches sont demandés', async () => {
    render(<Champ />)
    await waitFor(() => {
      expect(appels.proches).toBeGreaterThan(0)
    })
  })
})

describe('S390 (#334) : « Compter depuis » ne présélectionne pas un nom voisin', () => {
  it('« lyo » : la liste s’ouvre, aucune option active, Entrée ne choisit pas Lyon', async () => {
    const choisir = vi.fn()
    const { rerender } = render(<Champ texteInitial="lyo" onCommune={choisir} />)
    rerender(<Champ texteInitial="lyo" onCommune={choisir} demande={1} />)
    await screen.findAllByRole('option')
    expect(champ().getAttribute('aria-activedescendant')).toBeNull()
    await userEvent.type(champ(), '{Enter}')
    expect(choisir).not.toHaveBeenCalled()
  })

  it('« lyon » : le nom exact reste présélectionné', async () => {
    const { rerender } = render(<Champ texteInitial="lyon" />)
    rerender(<Champ texteInitial="lyon" demande={1} />)
    await screen.findAllByRole('option')
    expect(champ().getAttribute('aria-activedescendant')).not.toBeNull()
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
    render(<Champ sansDepart onCommune={choisir} />)
    await userEvent.type(champ(), 'nant')
    const options = await screen.findAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Nantes (44)', 'Nantes-en-Ratier (38)'])
    expect(appels.proches).toBe(0)
    expect(screen.getByTestId('commune-statut').textContent).toContain('en France')
    await userEvent.type(champ(), 'es{Enter}')
    expect(choisir).toHaveBeenCalledExactlyOnceWith(NANTES)
  })

  it('CA5 : rien n’est lu avant le premier caractère tapé (revue adverse)', async () => {
    render(<Champ sansDepart texteInitial="Caribrew" />)
    await new Promise((fin) => setTimeout(fin, 20))
    expect(appels.france + appels.proches).toBe(0)
    await userEvent.type(champ(), 'n')
    await waitFor(() => {
      expect(appels.france).toBeGreaterThan(0)
    })
    expect(appels.proches).toBe(0)
  })

  it('CA3, témoin : un départ choisi garde la recherche près de lui', async () => {
    render(<Champ />)
    await userEvent.type(champ(), 'nant')
    const options = await screen.findAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Nantes-en-Ratier (38)'])
    expect(appels.france).toBe(0)
  })
})

/** S765, revues : ce que la première version du champ avait cassé. */
describe('les défauts trouvés en revue', () => {
  const statut = () => screen.getByTestId('commune-statut').textContent
  const LOIN: CommuneFrance[] = [...COMMUNES, ['Lille', '59', 50.632, 3.058]]

  it('la commune trouvée loin n’est pas annoncée « à moins de 100 km »', async () => {
    appels.listeFrance = LOIN
    render(<Champ villeConnue />)
    await userEvent.type(champ(), 'lille')
    await screen.findByRole('option', { name: /Lille/ })
    await waitFor(() => {
      expect(statut()).toContain('en France')
    })
    expect(statut()).not.toContain('à moins de')
    expect(screen.queryByTestId('chercher-partout')).toBeNull()
  })

  it('Tab mène au bouton « dans toute la France » sans l’enlever', async () => {
    render(<Champ />)
    await userEvent.type(champ(), 'lyo')
    const bouton = await screen.findByTestId('chercher-partout')
    await userEvent.tab()
    expect(document.activeElement).toBe(bouton)
    await userEvent.tab()
    expect(screen.queryAllByRole('option')).toHaveLength(0)
  })

  it('Entrée avant l’arrivée des communes ne ferme pas la liste', async () => {
    appels.retenir = true
    render(<Champ />)
    await userEvent.type(champ(), 'lyo{Enter}')
    appels.lacher?.()
    await screen.findAllByRole('option')
  })

  it('après un échec du fichier de France, la frappe suivante réessaie', async () => {
    appels.echecFrance = true
    appels.listeFrance = LOIN
    render(<Champ villeConnue />)
    await userEvent.type(champ(), 'lill')
    await waitFor(() => {
      expect(statut()).toContain('n’a pas pu se charger')
    })
    appels.echecFrance = false
    await userEvent.type(champ(), 'e')
    await screen.findByRole('option', { name: /Lille/ })
  })

  it('un texte posé par un lien, touché sans rien taper, n’annonce aucune recherche', async () => {
    render(<Champ sansDepart texteInitial="Caribrew" brasseries={[{ n: 'Caribrew', c: 'Anse', d: '69' } as never]} />)
    await userEvent.click(champ())
    await screen.findByRole('option', { name: /Caribrew/ })
    expect(statut()).toBe('')
    expect(appels.france).toBe(0)
  })

  it('sans départ, Entrée sur le nom exact d’une brasserie l’ouvre', async () => {
    const ouvrir = vi.fn()
    render(<Champ sansDepart onBrasserie={ouvrir} brasseries={[{ n: 'Caribrew', c: 'Anse', d: '69' } as never]} />)
    await userEvent.type(champ(), 'caribrew')
    await screen.findByRole('option', { name: /Caribrew/ })
    await waitFor(() => {
      expect(champ().getAttribute('aria-activedescendant')).not.toBeNull()
    })
    await userEvent.keyboard('{Enter}')
    expect(ouvrir).toHaveBeenCalledExactlyOnceWith('Caribrew')
  })

  it('avec un départ, Entrée sur un texte non exact cherche dans toute la France', async () => {
    render(<Champ brasseries={[{ n: 'Lyon Beer', c: 'Lyon', d: '69' } as never]} />)
    await userEvent.type(champ(), 'lyo')
    await screen.findByTestId('chercher-partout')
    expect(appels.france).toBe(0)
    await userEvent.keyboard('{Enter}')
    await waitFor(() => {
      expect(appels.france).toBe(1)
    })
  })

  it('le statut dit les brasseries proposées, sans les donner pour un total ni parler de nom exact', async () => {
    render(<Champ brasseries={[{ n: 'Lyon Beer', c: 'Lyon', d: '69' } as never]} />)
    await userEvent.type(champ(), 'lyo')
    await screen.findByRole('option', { name: /Lyon Beer/ })
    expect(statut()).toContain('1 brasserie proposée.')
    expect(statut()).not.toContain('exactement')
  })

  it('le champ dit ce qu’il accepte', () => {
    render(<Champ />)
    const id = champ().getAttribute('aria-describedby')
    expect(id && document.getElementById(id)?.textContent).toContain('brasserie')
  })
})
