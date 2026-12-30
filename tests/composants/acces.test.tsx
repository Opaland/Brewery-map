// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { Acces } from '../../src/Acces'
import type { Brasserie } from '../../src/core/schema'

afterEach(() => {
  cleanup()
})

const SOURCE = 'https://acceslibre.beta.gouv.fr/app/69-lyon/a/cafeteria/erp/essai/'
const contact = { site: 'https://exemple.fr/', source: 'https://exemple.fr/', verifieLe: '2026-12-27' }
const B = { n: 'Essai', c: 'Lyon', d: '69', cat: 1, note: 'Bar et boutique.', contact } as unknown as Brasserie
const acces = { entree: 'plain-pied', source: SOURCE, verifieLe: '2026-12-27' } as const

it('S701 CA2 : l’entrée, sa source, son jour, et la réserve', () => {
  render(<Acces brasserie={{ ...B, acces }} />)
  const bloc = screen.getByTestId('fiche-acces')
  expect(bloc.textContent).toContain('Entrée de plain-pied. Toilettes : à confirmer.')
  expect(bloc.textContent).toMatch(/D’après acceslibre.*lu le 27.*2026.*ne l’avons pas vérifié sur place/)
  expect(bloc.textContent).not.toMatch(/accessible/i)
  expect(screen.getByRole('link').getAttribute('href')).toBe(SOURCE)
})

it('S701 CA2 : sans source, « à confirmer » ; rien en catégorie 0 ni pour une brasserie fermée', () => {
  render(<Acces brasserie={{ ...B, cat: 0 }} />)
  render(<Acces brasserie={{ ...B, acces, fermee: { source: SOURCE, verifieLe: '2026-12-27' } }} />)
  expect(document.body.textContent).toBe('')
  render(<Acces brasserie={B} />)
  expect(screen.getByTestId('fiche-acces-inconnu').textContent).toBe('L’entrée et les toilettes : à confirmer auprès de la brasserie.')
  expect(screen.queryByTestId('fiche-acces')).toBeNull()
})

it('S805 CA3 : lu sur le site de la brasserie, l’extrait est cité, et acceslibre n’est pas nommé', () => {
  const source = 'https://www.exemple.fr/venir'
  render(<Acces brasserie={{ ...B, acces: { ...acces, extrait: 'La boutique est de plain-pied', source } }} />)
  const bloc = screen.getByTestId('fiche-acces')
  expect(bloc.textContent).toContain('« La boutique est de plain-pied »')
  expect(bloc.textContent).toMatch(/D’après exemple\.fr.*, lu le 27 décembre 2026\. C’est la brasserie qui l’écrit, et nous ne l’avons pas vérifié sur place : en cas de doute, demandez-lui\./)
  expect(bloc.textContent).not.toMatch(/acceslibre|accessible/i)
  expect(screen.getByRole('link').getAttribute('href')).toBe(source)
})

it('S805 CA6 : sans téléphone ni site, la fiche ne renvoie pas à la brasserie ; un seul des deux, ou un numéro dans la note, suffit', () => {
  const rien = /Ni téléphone ni site dans la fiche : voyez sa source\./
  const demander = /en cas de doute, demandez à la brasserie|à confirmer auprès de la brasserie/
  const sans = { ...B, contact: undefined }
  const texteDe = (b: Brasserie) => {
    const { container, unmount } = render(<Acces brasserie={b} />)
    const lu = container.textContent
    unmount()
    return lu
  }
  // Un lien Untappd ne permet pas de demander.
  const untappd = { ...contact, site: undefined, untappd: 'https://untappd.com/essai' } as unknown as Brasserie['contact']
  for (const releve of [{ acces }, {}]) {
    for (const b of [{ ...sans, ...releve }, { ...sans, ...releve, contact: untappd }] as Brasserie[]) {
      expect(texteDe(b)).toMatch(rien)
      expect(texteDe(b)).not.toMatch(demander)
    }
    const joignables = [{ ...B, ...releve }, { ...sans, ...releve, contact: { ...contact, site: undefined, tel: '04 78 00 00 00' } }, { ...sans, ...releve, note: 'Appelez le 04 78 00 00 00.' }] as unknown as Brasserie[]
    for (const b of joignables) {
      expect(texteDe(b)).toMatch(demander)
      expect(texteDe(b)).not.toMatch(rien)
    }
  }
})
