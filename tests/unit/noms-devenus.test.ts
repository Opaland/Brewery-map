import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { validerDonneesOsm } from '../../build/valider-donnees'
import { erreursDesNomsDevenus, favorisSuivis, nomsActuels, notesSuivies, relever, visitesSuivies } from '../../src/core/noms-devenus'
import { memeBrasserieSurement } from '../../src/core/osm-france'

const fiches = [
  { id: '67-hochfelden-brasserie-meteor', n: 'Brasserie Meteor' },
  { id: '69-lyon-la-mousse', n: 'La Mousse' },
]
const points = [['3 Brasseurs', 'way/742123366']] as const
const table = {
  Météor: '67-hochfelden-brasserie-meteor',
  '3 Brasseurs (Poitiers)': 'way/742123366',
  'La Mousse': '67-hochfelden-brasserie-meteor',
  Partie: '01-nulle-part-partie',
}

describe('S553 (#192) : un point devenu une fiche garde son carnet', () => {
  const actuels = new Map(Object.entries(nomsActuels(table, fiches, points)))

  it('suit l’`id` d’une fiche et l’objet d’un point renommé ; jamais un nom encore porté (CA3)', () => {
    expect([...actuels]).toEqual([
      ['Météor', 'Brasserie Meteor'],
      ['3 Brasseurs (Poitiers)', '3 Brasseurs'],
    ])
  })

  it('les favoris suivent, sans doublon et dans leur ordre (CA1)', () => {
    expect(favorisSuivis(['Météor', 'La Mousse', 'Brasserie Meteor', 'Partie'], actuels)).toEqual(['Brasserie Meteor', 'La Mousse', 'Partie'])
    const rien = ['La Mousse']
    expect(favorisSuivis(rien, actuels)).toBe(rien)
  })

  it('visites et notes suivent ; si la fiche a déjà la sienne, les deux se réunissent (CA2)', () => {
    expect(notesSuivies([{ nom: 'Météor', texte: 'à revoir' }], actuels)).toEqual([{ nom: 'Brasserie Meteor', texte: 'à revoir' }])
    const notes = notesSuivies([{ nom: 'Météor', texte: 'avant' }, { nom: 'La Mousse', texte: 'x' }, { nom: 'Brasserie Meteor', texte: 'après' }], actuels)
    expect(notes).toEqual([{ nom: 'La Mousse', texte: 'x' }, { nom: 'Brasserie Meteor', texte: 'avant\naprès' }])
    // Une seconde passe ne change rien : le rendu se stabilise, et l'ancienne ne revient pas.
    expect(notesSuivies(notes, actuels)).toBe(notes)
    const pareil = { nom: 'Météor', texte: 'pareil' }
    expect(notesSuivies([pareil, { ...pareil, nom: 'Brasserie Meteor' }], actuels)).toEqual([{ nom: 'Brasserie Meteor', texte: 'pareil' }])
    // Rouverte depuis une vieille sauvegarde, l'ancienne note déjà réunie ne se redit pas (S790, #605).
    expect(notesSuivies([{ nom: 'Brasserie Meteor', texte: 'avant\naprès' }, { nom: 'Météor', texte: 'avant' }], actuels)).toEqual([{ nom: 'Brasserie Meteor', texte: 'avant\naprès' }])
    // Trop longues ensemble : rien n'est coupé, l'ancienne reste signalée.
    const longues = [{ nom: 'Météor', texte: 'a'.repeat(300) }, { nom: 'Brasserie Meteor', texte: 'b'.repeat(300) }]
    expect(notesSuivies(longues, actuels)).toBe(longues)
    expect(notesSuivies([...longues, { nom: '3 Brasseurs (Poitiers)', texte: 'c' }], actuels).map((n) => n.nom)).toEqual(['Brasserie Meteor', 'Météor', '3 Brasseurs'])
    expect(notesSuivies([...longues, { nom: '3 Brasseurs (Poitiers)', texte: 'c' }], actuels)).toEqual(expect.arrayContaining(longues))
    const v = (nom: string, date: string) => ({ nom, date })
    for (const dates of [['2026-10-01', '2026-11-01'], ['2026-11-01', '2026-10-01']] as const) {
      expect(visitesSuivies([v('Météor', dates[0]), v('Brasserie Meteor', dates[1])], actuels)).toEqual([v('Brasserie Meteor', '2026-11-01')])
    }
  })

  it('un nom qui a désigné deux brasseries n’entre pas dans la table (CA3)', () => {
    const l = (nom: string, osm: string, cible?: string) => ({ nom, osm, cible })
    expect(
      relever([l('Z', 'node/1', 'z'), l('Z', 'node/1', 'z'), l('Deux', 'node/2', 'a'), l('Deux', 'node/3', 'b'), l('Moitié', 'node/4', 'a'), l('Moitié', 'node/5'), l('Perdue', 'node/6'), l('A', 'node/7', 'a')]),
    ).toEqual({ A: 'a', Z: 'z' })
  })

  it('un nom seulement contenu dans l’autre ne suffit que tout près (vus faux le 27/12)', () => {
    const pompey = { nom: 'La Fabrique', commune: 'Pompey', lat: 48.76925, lon: 6.12881 }
    const gro = { n: 'La Fabrique des GrÔ', lat: 48.7095, lon: 6.1706 }
    expect(memeBrasserieSurement(pompey, gro)).toBe(false)
    expect(memeBrasserieSurement({ ...pompey, lat: gro.lat, lon: gro.lon }, gro)).toBe(true)
    expect(memeBrasserieSurement({ ...pompey, nom: 'Fabrique des GrÔ (Pompey)' }, gro)).toBe(true)
    // S556 : 5 km, pas 3 (« Célestin - Marquette », à 3,4 km, retiré par son site).
    expect(memeBrasserieSurement({ ...pompey, lat: gro.lat + 0.036, lon: gro.lon }, gro)).toBe(true) // 4,0 km
    expect(memeBrasserieSurement({ ...pompey, lat: gro.lat + 0.05, lon: gro.lon }, gro)).toBe(false) // 5,6 km
  })

  it('la table publiée est tenue, et le build la garde (CA5)', () => {
    const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { n: string; id: string }[]
    const couche = (JSON.parse(readFileSync('src/donnees-osm/brasseries-osm.json', 'utf8')) as { brasseries: [string, string][] }).brasseries
    const publiee = JSON.parse(readFileSync('src/donnees-osm/noms-devenus.json', 'utf8')) as Record<string, string>
    expect(erreursDesNomsDevenus(publiee, fiches, couche)).toEqual([])
    expect(Object.keys(publiee).length).toBeGreaterThan(150)
    expect(publiee['La Fabrique']).toBeUndefined()
    expect(erreursDesNomsDevenus({ Avant: 'nulle-part', [fiches[0]?.n ?? '']: fiches[0]?.id }, fiches, couche)).toHaveLength(2)
    expect(erreursDesNomsDevenus([], fiches, couche)).toHaveLength(1)
  })

  it('le build joint les noms à la couche, dans le même morceau (CA6)', async () => {
    const { transform } = validerDonneesOsm() as unknown as { transform: (this: { error: (m: string) => never }, code: string, id: string) => Promise<{ code: string } | null> }
    const chemin = 'src/donnees-osm/brasseries-osm.json'
    const rendu = await transform.call({ error: (m) => { throw new Error(m) } }, readFileSync(chemin, 'utf8'), `/x/${chemin}`)
    const f = JSON.parse(rendu?.code ?? '{}') as { brasseries: unknown[]; devenus: Record<string, string> }
    expect(f.brasseries.length).toBeGreaterThan(400)
    expect(f.devenus['Météor']).toBe('Brasserie Meteor')
  })

  it('ce qui fait sortir un nom de la couche met la table à jour (CA5)', () => {
    for (const outil of ['osm-retirer', 'osm-france']) expect(readFileSync(`outils/${outil}.ts`, 'utf8'), outil).toContain('ecrireNomsDevenus()')
  })
})
