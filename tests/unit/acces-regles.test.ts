import { describe, expect, it } from 'vitest'
import { accesARelire, ecartsDAcces, rapportAcces } from '../../outils/acces-regles'
import type { Acces } from '../../src/core/acces'

/** S805 (#613) : l'accès relu sur sa page, par `controler` et par le recontrôle. */
const page = (numero: number) => `https://acceslibre.beta.gouv.fr/app/erp/${String(numero)}/`
const libre = (numero: number): Acces => ({ entree: 'plain-pied', source: page(numero), verifieLe: '2026-12-27' })
const DU_SITE: Acces = { entree: 'plain-pied', extrait: 'La boutique est de plain-pied', source: 'https://exemple.fr/venir', verifieLe: '2026-12-30' }

it('CA4 : le site se relit par son extrait, acceslibre par ses mots', () => {
  expect(ecartsDAcces(DU_SITE, '<p>La <b>boutique</b> est de plain-pied, au fond de la cour.</p>')).toEqual([])
  // Les mots d'acceslibre ne valent pas l'extrait du site, ni l'inverse.
  expect(ecartsDAcces(DU_SITE, 'Entrée de plain pied')).toEqual(['extrait'])
  expect(ecartsDAcces(libre(1), '<p>Entrée de <b>plain</b> pied</p>')).toEqual([])
  expect(ecartsDAcces(libre(1), 'La boutique est de plain-pied')).toEqual(['entrée'])
  expect(ecartsDAcces(libre(1), 'Entrée de plain pied. Pas de toilettes')).toEqual(['toilettes tues'])
})

it('CA4 : un extrait coupé d’une phrase qui le nie est un écart', () => {
  const court: Acces = { ...DU_SITE, extrait: 'de plain-pied' }
  expect(ecartsDAcces(court, '<p>Notre local n’est pas de plain-pied</p>')).toEqual(['extrait coupé d’une phrase qui le nie'])
  // S814 (#654) : un retour à la ligne du HTML ne coupe pas la phrase.
  expect(ecartsDAcces(court, '<p>Notre local n’est pas\n de plain-pied</p>')).toEqual(['extrait coupé d’une phrase qui le nie'])
  expect(ecartsDAcces(court, '<p>Notre local n’est pas<br>de plain-pied</p>')).toEqual(['extrait coupé d’une phrase qui le nie'])
  // Un bloc voisin qui nie autre chose ne contamine pas l'extrait (code review).
  expect(ecartsDAcces(court, '<tr><th>Animaux non admis</th></tr>\n<tr><th>Local de plain-pied</th></tr>')).toEqual([])
  expect(ecartsDAcces(court, '<ul><span>Pas de chien</span></ul>\n<article>Local de plain-pied</article>')).toEqual([])
  expect(ecartsDAcces(court, '<p>Pas de chien.</p><p>Notre local est de plain-pied.</p>')).toEqual([])
})

const FICHES = [
  { n: 'Sans Écart', c: 'Lyon', d: '69', acces: libre(1) },
  { n: 'Même Page', c: 'Lyon', d: '69', acces: libre(1) },
  { n: 'Changée', c: 'Brest', d: '29', acces: libre(2) },
  { n: 'Disparue', c: 'Brest', d: '29', acces: libre(3) },
  { n: 'En Panne', c: 'Brest', d: '29', acces: libre(4) },
  { n: 'Refusée', c: 'Brest', d: '29', acces: libre(5) },
  { n: 'Muette', c: 'Brest', d: '29', acces: libre(6) },
  { n: 'Site Changé', c: 'Gap | sud', d: '05', acces: DU_SITE },
  { n: 'Fermée', c: 'Brest', d: '29', acces: libre(7), fermee: { source: page(7), verifieLe: '2026-12-01' } },
  { n: 'Sans Relevé', c: 'Brest', d: '29' },
]
const lue = (texte: string) => ({ status: 200, ok: true, texte })
const refus = (status: number) => ({ status, ok: false, texte: '' })

describe('CA5 : le recontrôle', () => {
  it('relit chaque page une fois ; ni fermée, ni sans relevé', () => {
    expect(accesARelire(FICHES)).toEqual([1, 2, 3, 4, 5, 6].map(page).concat(DU_SITE.source))
  })

  it('liste les écarts et les pages disparues, compte les autres sans les accuser', () => {
    const { texte, bilan } = rapportAcces(FICHES, [
      { src: page(1), page: lue('Entrée de plain pied') },
      { src: page(2), page: lue('Présence de 2 marches montantes pour atteindre l’entrée') },
      { src: page(3), page: refus(404) },
      { src: page(4), page: refus(503) },
      { src: page(5), page: refus(403) },
      { src: page(6), page: null },
      { src: DU_SITE.source, page: lue('Travaux') },
    ])
    expect(texte).toContain('8 fiches ont un relevé ; 2 se relisent sans écart ; 3 ont un écart ; 3 dont la page n’a pas été lue')
    expect(texte).toContain(`| Changée | Brest (29) | ${page(2)} | entrée | 27/12/2026 |`)
    expect(texte).toContain(`| Disparue | Brest (29) | ${page(3)} | page introuvable | 27/12/2026 |`)
    expect(texte).toContain('| Site Changé | Gap \\| sud (05) | https://exemple.fr/venir | extrait | 30/12/2026 |')
    expect(texte.match(/^\| /gm)).toHaveLength(4) // l'en-tête et trois fiches
    expect(bilan).toBe('accès : 8 relevés ; sans écart : 2 ; écarts : 3 ; page non lue : 3')
  })

  it('une page absente des relectures n’est pas « sans écart »', () => {
    expect(rapportAcces(FICHES, []).bilan).toBe('accès : 8 relevés ; sans écart : 0 ; écarts : 0 ; page non lue : 8')
  })
})
