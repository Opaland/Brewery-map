import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { dossierSansReseau, type Pages } from './faux-reseau'
import { LIGNES_REELLES } from './lignes-reelles'

/** S804 : `rendre` s'arrête au lieu d'annoncer un lot faux. */
const GEOCODEUR = 'https://data.geopf.fr/geocodage/search?q='
const mende = JSON.stringify({
  features: [{ geometry: { coordinates: [3.5, 44.51] }, properties: { type: 'municipality', city: 'Mende', context: '48, Lozère, Occitanie' } }],
})
const PAGES: Pages = {
  [GEOCODEUR]: { texte: mende },
  'https://causse.example/': { texte: '<p>Brasserie du Causse, vente à la ferme.</p>' },
  'https://gevaudan.example/': { texte: '<p>Brasserie du Gévaudan, vente à la ferme.</p>' },
}
const lecture = (cle: string, n: string, src: string) => ({ cle, n, c: 'Mende', adresse: null, cat: 2, conf: 'moyenne', note: 'Vente à la ferme.', src, extrait: 'vente à la ferme', beers: [] })
const CAUSSE = lecture('osm:node/1', 'Brasserie du Causse', 'https://causse.example/')
const GEVAUDAN = lecture('osm:node/2', 'Brasserie du Gévaudan', 'https://gevaudan.example/')
const candidat = (cle: string, nom: string) => ({ cle, nom, communes: ['Mende'], departement: '48', adresses: [], sources: ['osm'], personne: false, sirets: [], osm: [], statut: 'nouveau' })

let effacer: () => void = () => undefined
afterEach(() => {
  effacer()
})

function campagne(lus: unknown[], autres: Record<string, unknown> = {}) {
  const d = dossierSansReseau(
    {
      'data/breweries.json': [LIGNES_REELLES[0]],
      'curation/dep-48-candidats.json': [candidat('osm:node/1', 'Brasserie du Causse'), candidat('osm:node/2', 'Brasserie du Gévaudan')],
      'curation/campagne/48-lus.json': lus,
      'curation/campagne/48-raisons.json': {},
      ...autres,
    },
    PAGES,
  )
  effacer = d.effacer
  return { ...d, rendre: () => d.lancer('campagne.ts', 'rendre', '48', 'la Lozère', 'S804') }
}

describe('campagne.ts rendre', { timeout: 60_000 }, () => {
  it('CA1 : un lot entier se rend, avec toutes ses lectures', () => {
    const { dossier, rendre } = campagne([CAUSSE, GEVAUDAN])
    const r = rendre()
    expect(r.sortie).toContain('curation/dep-48.md écrit')
    expect(r.code).toBe(0)
    expect(readFileSync(join(dossier, 'curation/dep-48.md'), 'utf8')).toContain('**2 fiches nouvelles**')
  })

  it.each([
    ['refusée à l’assemblage', { ...GEVAUDAN, conf: 'certaine' }, 'fiche.conf'],
    ['sans position dans le département', { ...GEVAUDAN, c: 'Uberach' }, 'non écrite'],
  ])('CA1 : une lecture %s arrête tout, avec sa raison, sans compte rendu', (_, perdue, raison) => {
    const { dossier, rendre } = campagne([CAUSSE, perdue])
    const r = rendre()
    expect(r.code).not.toBe(0)
    expect(r.erreurs).toContain('2 lectures, 1 dans le lot')
    expect(r.erreurs).toContain('osm:node/2')
    expect(r.erreurs).toContain(raison)
    expect(existsSync(join(dossier, 'curation/dep-48.md'))).toBe(false)
  })

  it('CA2 : un lot déjà appliqué est refusé, et rien n’y est touché', () => {
    const { dossier, rendre } = campagne([CAUSSE], {
      'curation/dep-48.json': { lot: 'dep-48', propositions: [], ajouts: ['tel quel'] },
      'curation/dep-48-lectures/osm-node-1.json': { candidat: 'osm:node/1' },
      'curation/accords/2026-11-03-dep-48.json': { lot: 'dep-48', empreinte: 'x', acceptees: [1], date: '2026-11-03', parole: 'oui' },
    })
    const avant = readFileSync(join(dossier, 'curation/dep-48.json'), 'utf8')
    const r = rendre()
    expect(r.code).not.toBe(0)
    expect(r.erreurs).toContain('dep-48 est déjà appliqué')
    expect(readFileSync(join(dossier, 'curation/dep-48.json'), 'utf8')).toBe(avant)
    expect(readdirSync(join(dossier, 'curation/dep-48-lectures'))).toEqual(['osm-node-1.json'])
  })

  it('CA2 : l’accord d’un autre passage du même département ne bloque rien', () => {
    const { rendre } = campagne([CAUSSE, GEVAUDAN], {
      'curation/accords/2026-11-03-dep-48-r2.json': { lot: 'dep-48-r2', empreinte: 'x', acceptees: [1], date: '2026-11-03', parole: 'oui' },
    })
    expect(rendre().code).toBe(0)
  })
})
