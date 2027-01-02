import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { icsDeLEvenement } from '../../src/core/agenda'
import { evenementsDuMois, validerEvenements, verifierEvenements, type Evenement } from '../../src/core/evenements'

/** S417 (#386) : les événements, leur garde, le mois en cours et l'agenda sans réseau. */
const UN: Evenement = {
  id: '2027-01-fete-a-sours',
  titre: 'Fête à Sours',
  du: '2027-01-15',
  au: '2027-01-17',
  lieu: 'Salle Hermine, Sours',
  source: 'https://exemple.fr/fete',
  verifieLe: '2027-01-02',
}
const FICHES = [
  { id: '28-sours-la-ferme', n: 'La Ferme' },
  { id: '28-sours-close', n: 'La Close', fermee: {} },
]
const erreurs = (donnees: unknown) => {
  const v = validerEvenements(donnees, FICHES)
  return v.ok ? [] : v.erreurs
}

describe('CA1 : le schéma strict', () => {
  it('accepte un événement, avec ou sans fiche et sans fin', () => {
    expect(erreurs([UN, { ...UN, au: undefined, id: '2027-02-un-jour', fiche: '28-sours-la-ferme' }])).toEqual([])
    expect(erreurs([])).toEqual([])
  })

  it.each([
    ['un champ inconnu', [{ ...UN, organisateur: 'x' }]],
    ['une date impossible', [{ ...UN, du: '2027-02-30', au: '2027-03-01' }]],
    ['une fin avant le début', [{ ...UN, au: '2027-01-14' }]],
    ['un identifiant en double', [UN, UN]],
    ['une fiche inconnue', [{ ...UN, fiche: '28-sours-personne' }]],
    ['une fiche fermée', [{ ...UN, fiche: '28-sours-close' }]],
    ['une source qui n’est pas un lien web', [{ ...UN, source: 'javascript:alert(1)#https://x' }]],
    ['un titre vide', [{ ...UN, titre: ' ' }]],
    ['autre chose qu’une liste', {}],
  ])('refuse %s', (_quoi, donnees) => {
    expect(erreurs(donnees)).not.toEqual([])
  })

  it('data/evenements.json passe, fiches liées comprises', () => {
    const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { id: string; n: string }[]
    const v = validerEvenements(JSON.parse(readFileSync('data/evenements.json', 'utf8')), fiches)
    expect(v.ok ? [] : v.erreurs).toEqual([])
  })
})

describe('CA2 : la garde — aucun événement sans sa lecture', () => {
  const lot = { evenements: [{ ...UN, extraits: ['Les 15, 16 et 17 Janvier 2027.'] }] }

  it('accepte ce qui est dans un lot, mot pour mot', () => {
    expect(verifierEvenements([UN], [lot])).toEqual([])
    // Un événement retiré de data/ ne gêne pas la garde.
    expect(verifierEvenements([], [lot])).toEqual([])
  })

  it.each([
    ['une date changée', [{ ...UN, du: '2027-01-16' }], [lot]],
    ['aucun lot', [UN], []],
    ['un lot sans extrait', [UN], [{ evenements: [{ ...UN, extraits: [] }] }]],
    ['un extrait vide', [UN], [{ evenements: [{ ...UN, extraits: [' '] }] }]],
    ['une fiche ajoutée après la lecture', [{ ...UN, fiche: '28-sours-la-ferme' }], [lot]],
  ])('refuse %s', (_quoi, donnees, lots) => {
    expect(verifierEvenements(donnees, lots)).toHaveLength(1)
  })
})

describe('CA3 : le mois en cours, sans le passé', () => {
  const e = (id: string, du: string, au?: string): Evenement => ({ ...UN, id, titre: id, du, au })
  const liste = [
    e('fevrier', '2027-02-07'),
    e('fin-du-mois', '2027-01-29', '2027-01-31'),
    e('passe', '2027-01-08', '2027-01-09'),
    e('en-cours', '2027-01-09', '2027-01-10'),
    e('a-cheval', '2026-12-28', '2027-01-12'),
    e('dernier-jour', '2027-01-10'),
  ]
  const ids = (jour: string) => evenementsDuMois(liste, jour).map((x) => x.id)

  it('garde le mois, dernier jour compris, dans l’ordre des dates', () => {
    expect(ids('2027-01-10')).toEqual(['a-cheval', 'en-cours', 'dernier-jour', 'fin-du-mois'])
  })

  it('change de mois', () => {
    expect(ids('2027-02-01')).toEqual(['fevrier'])
    expect(ids('2027-03-01')).toEqual([])
  })
})

describe('CA5 : le fichier d’agenda', () => {
  const instant = new Date('2027-01-02T08:09:10.500Z')
  const ics = icsDeLEvenement({ ...UN, titre: 'Bières ; malt, houblon \\ fin', lieu: 'Salle\nHermine' }, instant)
  const deplie = ics.replace(/\r\n /g, '')

  it('porte des journées entières, la fin exclue', () => {
    expect(deplie).toContain('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')
    expect(deplie).toContain('UID:2027-01-fete-a-sours@mousse-de-poche\r\n')
    expect(deplie).toContain('DTSTAMP:20270102T080910Z\r\n')
    expect(deplie).toContain('DTSTART;VALUE=DATE:20270115\r\n')
    expect(deplie).toContain('DTEND;VALUE=DATE:20270118\r\n')
    expect(ics.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n')).toBe(true)
  })

  it('un seul jour, à la fin d’une année : le lendemain', () => {
    expect(icsDeLEvenement({ ...UN, au: undefined, du: '2027-12-31' }, instant)).toContain('DTEND;VALUE=DATE:20280101\r\n')
  })

  it('échappe le texte et dit la source', () => {
    expect(deplie).toContain('SUMMARY:Bières \\; malt\\, houblon \\\\ fin\r\n')
    expect(deplie).toContain('LOCATION:Salle\\nHermine\r\n')
    expect(deplie).toContain('URL:https://exemple.fr/fete\r\n')
    expect(deplie).toMatch(/DESCRIPTION:.*https:\/\/exemple\.fr\/fete\r\n/)
  })

  it('plie à 75 octets sans couper un caractère', () => {
    const long = icsDeLEvenement({ ...UN, titre: 'é'.repeat(200) }, instant)
    for (const ligne of long.split('\r\n')) expect(Buffer.byteLength(ligne)).toBeLessThanOrEqual(75)
    expect(long.replace(/\r\n /g, '')).toContain(`SUMMARY:${'é'.repeat(200)}\r\n`)
  })
})
