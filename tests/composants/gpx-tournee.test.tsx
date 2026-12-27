// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GpxTournee, JoursDeTournee } from '../../src/GpxTournee'
import { gpxDeLaTournee } from '../../src/core/gpx'
import type { Brasserie } from '../../src/core/schema'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const b = (n: string, plus: Partial<Brasserie> = {}): Brasserie =>
  ({ n, c: 'Lyon', d: '69', cat: 1, lat: 45.76, lon: 4.83, addr: '1 rue de l’Essai, 69001 Lyon', coordPrecision: 'address', note: '', beers: [], ...plus }) as unknown as Brasserie

describe('S407 (#376) : le bouton du fichier GPX', () => {
  it('CA4 : remet au navigateur le fichier de `gpxDeLaTournee`, sous son nom, et le dit', async () => {
    const remis: Blob[] = []
    URL.createObjectURL = vi.fn((x: Blob) => {
      remis.push(x)
      return 'blob:essai'
    })
    const revoquer = vi.fn()
    URL.revokeObjectURL = revoquer
    const clics: { href: string; download: string }[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clics.push({ href: this.href, download: this.download })
    })
    const etapes = [b('Une'), b('Deux')]
    render(<GpxTournee etapes={etapes} />)
    expect(screen.getByTestId('tournee-gpx-etat').textContent).toBe('')
    fireEvent.click(screen.getByTestId('tournee-gpx'))
    expect(clics).toEqual([{ href: 'blob:essai', download: 'mousse-de-poche-tournee.gpx' }])
    expect(remis).toHaveLength(1)
    expect(remis[0]?.type).toBe('application/gpx+xml')
    expect(await remis[0]?.text()).toBe(gpxDeLaTournee(etapes))
    expect(screen.getByTestId('tournee-gpx-etat').textContent).toContain('enregistrée dans vos téléchargements')
    // Revue adverse : un second téléchargement se redit (nœud neuf, S317)…
    const premier = screen.getByTestId('tournee-gpx-etat').firstElementChild
    fireEvent.click(screen.getByTestId('tournee-gpx'))
    expect(screen.getByTestId('tournee-gpx-etat').firstElementChild).not.toBe(premier)
    // … la révocation attend (S34)…
    expect(revoquer).not.toHaveBeenCalled()
  })

  it('revue adverse : d’autres étapes, et « enregistrée » ne reste pas affiché', () => {
    URL.createObjectURL = vi.fn(() => 'blob:essai')
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    const { rerender } = render(<GpxTournee etapes={[b('Une'), b('Deux')]} />)
    fireEvent.click(screen.getByTestId('tournee-gpx'))
    expect(screen.getByTestId('tournee-gpx-etat').textContent).not.toBe('')
    rerender(<GpxTournee etapes={[b('Une'), b('Trois')]} />)
    expect(screen.getByTestId('tournee-gpx-etat').textContent).toBe('')
  })

  it('CA2 : l’écran dit, avant le téléchargement, combien d’étapes ne sont pas à leur adresse', () => {
    const { rerender } = render(<GpxTournee etapes={[b('Une'), b('Deux')]} />)
    expect(screen.getByTestId('tournee-gpx-aide').textContent).toBe('Le fichier GPX ne contient que ces étapes, dans l’ordre : ni votre départ, ni votre position. Comme l’image, il laisse deviner d’où vous partez : ce sont les étapes les plus proches du départ, la plus proche d’abord.')
    rerender(<GpxTournee etapes={[b('Une', { coordPrecision: 'centre' }), b('Deux')]} />)
    expect(screen.getByTestId('tournee-gpx-aide').textContent).toContain('Une étape n’y est pas placée à son adresse')
    rerender(<GpxTournee etapes={[b('Une', { coordPrecision: 'centre' }), b('Deux', { coordPrecision: 'commune' })]} />)
    expect(screen.getByTestId('tournee-gpx-aide').textContent).toContain('2 étapes n’y sont pas placées à leur adresse')
    // Léa : ce que le fichier contient se lit avant le geste.
    expect(screen.getByTestId('tournee-gpx-aide').compareDocumentPosition(screen.getByTestId('tournee-gpx')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

describe('S407 : la phrase des jours', () => {
  const horaires = (jours: object) => [{ nature: 'accueil', source: 'https://exemple.test/', verifieLe: '2026-10-01', ...jours }]
  const ouvert = [['10:00', '18:00']]

  it('CA3 : nomme les jours en clair, « sous réserve » compris', () => {
    // Jeudi 15 octobre 2026.
    vi.useFakeTimers({ now: new Date('2026-10-15T08:00:00Z') })
    render(
      <JoursDeTournee
        etapes={[
          b('Une', { horaires: horaires({ sam: ouvert, dim: ouvert, remarque: 'sur rendez-vous le dimanche' }) } as Partial<Brasserie>),
          b('Deux', { horaires: horaires({ sam: ouvert, dim: ouvert }) } as Partial<Brasserie>),
        ]}
      />,
    )
    expect(screen.getByTestId('tournee-jours').textContent).toBe(
      'D’après leurs horaires publiés, toutes sont annoncées ouvertes à un moment de la journée, boutique comprise, pas forcément aux mêmes heures : samedi 17 octobre (sous réserve), dimanche 18 octobre (sous réserve). Les heures sont sur chaque fiche.',
    )
  })

  it('revue adverse : « 1er novembre », comme partout dans l’application, et la ligne suit la minute', () => {
    // Samedi 31 octobre 2026, 23 h 59 à Paris.
    vi.useFakeTimers({ now: new Date('2026-10-31T22:59:30Z') })
    const tous = { lun: ouvert, mar: ouvert, mer: ouvert, jeu: ouvert, ven: ouvert, sam: [['10:00', '23:59:59'.slice(0, 5)]], dim: ouvert }
    render(<JoursDeTournee etapes={[b('Une', { horaires: horaires(tous) } as Partial<Brasserie>), b('Deux', { horaires: horaires(tous) } as Partial<Brasserie>)]} />)
    expect(screen.getByTestId('tournee-jours').textContent).toContain(': dimanche 1er novembre (sous réserve), lundi 2 novembre')
    expect(screen.getByTestId('tournee-jours').textContent).not.toContain('samedi 31 octobre')
  })

  it('CA3 : sans horaires pour une étape, « non précisé », et elle est nommée', () => {
    render(<JoursDeTournee etapes={[b('Une', { horaires: horaires({ sam: ouvert }) } as Partial<Brasserie>), b('La Muette')]} />)
    expect(screen.getByTestId('tournee-jours').textContent).toBe('Jour où toutes sont ouvertes : non précisé. Pas d’horaires pour ces jours-là dans la fiche de : La Muette.')
  })

  it('CA3 : aucun jour commun, dit avec le nombre de jours regardés', () => {
    vi.useFakeTimers({ now: new Date('2026-10-15T08:00:00Z') })
    render(<JoursDeTournee etapes={[b('Une', { horaires: horaires({ sam: ouvert }) } as Partial<Brasserie>), b('Deux', { horaires: horaires({ mar: ouvert }) } as Partial<Brasserie>)]} />)
    expect(screen.getByTestId('tournee-jours').textContent).toBe('Dans les 7 jours qui viennent, aucun jour où toutes sont annoncées ouvertes d’après leurs horaires publiés.')
  })
})
