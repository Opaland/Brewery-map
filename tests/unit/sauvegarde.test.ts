import { describe, expect, it } from 'vitest'
import { dateDuJour, NOTE_MAX, PREFERENCES_DEFAUT, type Preferences } from '../../src/core/preferences'
import { lireSauvegarde, nomDuFichier, reunir, TAILLE_MAX, versSauvegarde } from '../../src/core/sauvegarde'

/** S37 — sauvegarder et transférer son carnet, sans serveur. */
const present: Preferences = {
  ...PREFERENCES_DEFAUT,
  depart: { type: 'autour' },
  favoris: ['A', 'B'],
  visites: [{ nom: 'A', date: '2026-10-01' }],
  notes: [{ nom: 'A', texte: 'ici' }],
}

describe('sauvegarde (S37)', () => {
  it('le fichier porte favoris, visites, notes et réglages ; jamais de position', () => {
    const f = versSauvegarde(present, '2026-10-17')
    expect(f.application).toBe('mousse-de-poche')
    expect(f.version).toBe(1)
    expect(f.enregistreeLe).toBe('2026-10-17')
    expect(f.preferences.favoris).toEqual(['A', 'B'])
    expect(JSON.stringify(f)).not.toMatch(/"lat"|"lon"|latitude|position/)
  })

  it('une commune de départ ne voyage pas dans le fichier (revue adverse S37)', () => {
    const f = versSauvegarde(
      { ...present, depart: { type: 'commune', cle: 'Oullins|69', nom: 'Oullins', lat: 45.71, lon: 4.8 } },
      '2026-10-17',
    )
    expect(JSON.stringify(f)).not.toMatch(/Oullins|"lat"|"lon"|depart/)
  })

  it('la taille se compte en octets, pas en caractères (revue adverse S37)', () => {
    const texte = 'é'.repeat(600_000)
    expect(texte.length).toBeLessThan(TAILLE_MAX)
    expect(lireSauvegarde(texte)).toEqual({
      ok: false,
      raison: 'Ce fichier est trop gros pour une sauvegarde (plus de 1 Mo).',
    })
  })

  it('un fichier qui annonce plus de brasseries qu’il n’en existe est refusé (revue adverse S37)', () => {
    const favoris = Array.from({ length: 6000 }, (_, i) => `F${String(i)}`)
    const r = lireSauvegarde(JSON.stringify({ application: 'mousse-de-poche', version: 1, preferences: { favoris } }))
    expect(r.ok).toBe(false)
  })

  it('relit un fichier enregistré', () => {
    const r = lireSauvegarde(JSON.stringify(versSauvegarde(present, '2026-10-17')))
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.preferences.notes).toEqual([{ nom: 'A', texte: 'ici' }])
  })

  it('refuse ce qui n’est pas une sauvegarde, avec la raison', () => {
    expect(lireSauvegarde('pas du json')).toEqual({ ok: false, raison: 'Ce fichier n’est pas une sauvegarde lisible (JSON).' })
    expect(lireSauvegarde('{"application":"autre"}')).toEqual({
      ok: false,
      raison: 'Ce fichier ne vient pas de Mousse de Poche.',
    })
    expect(lireSauvegarde('x'.repeat(TAILLE_MAX + 1))).toEqual({
      ok: false,
      raison: 'Ce fichier est trop gros pour une sauvegarde (plus de 1 Mo).',
    })
  })

  it('un champ abîmé tombe seul, comme au stockage', () => {
    const r = lireSauvegarde(
      JSON.stringify({ application: 'mousse-de-poche', version: 1, preferences: { favoris: ['C'], visites: 'abîmé' } }),
    )
    expect(r.ok && r.preferences.favoris).toEqual(['C'])
    expect(r.ok && r.preferences.visites).toEqual([])
  })

  it('une position glissée dans le fichier n’est jamais reprise', () => {
    const r = lireSauvegarde(
      JSON.stringify({
        application: 'mousse-de-poche',
        version: 1,
        preferences: { depart: { type: 'position', point: { lat: 45, lon: 4 } } },
      }),
    )
    expect(r.ok && r.preferences.depart).toEqual({ type: 'brignais' })
  })

  it('réunir ajoute sans rien effacer ; les réglages de l’appareil restent', () => {
    const { preferences, bilan } = reunir(present, {
      ...PREFERENCES_DEFAUT,
      rayonKm: 80,
      favoris: ['B', 'C'],
      visites: [{ nom: 'C', date: '2026-09-01' }],
      notes: [{ nom: 'C', texte: 'nouvelle' }],
    })
    expect(preferences.favoris).toEqual(['A', 'B', 'C'])
    expect(preferences.visites).toEqual([...present.visites, { nom: 'C', date: '2026-09-01' }])
    expect(preferences.notes).toEqual([...present.notes, { nom: 'C', texte: 'nouvelle' }])
    expect(preferences.rayonKm).toBe(present.rayonKm)
    expect(bilan).toEqual({ ...RIEN, ajouts: { favoris: 1, visites: 1, notes: 1 } })
  })
})

const RIEN = { ajouts: { favoris: 0, visites: 0, notes: 0 }, notesReunies: [], notesTropLongues: [], visitesDuFichier: [], visitesDeLAppareil: [] }
const avec = (p: Partial<Preferences>): Preferences => ({ ...PREFERENCES_DEFAUT, ...p })
const note = (texte: string, nom = 'A') => avec({ notes: [{ nom, texte }] })

describe('S794 : les étapes cochées', () => {
  it('ne partent pas dans la sauvegarde', () => {
    const f = versSauvegarde({ ...PREFERENCES_DEFAUT, favoris: ['A', 'B', 'C'], etapes: ['A', 'C'] }, '2026-12-29')
    expect(f.preferences).not.toHaveProperty('etapes')
    expect(f.preferences.favoris).toEqual(['A', 'B', 'C'])
  })
})

describe('deux carnets qui diffèrent (S790, #605)', () => {
  it('deux notes différentes sont réunies, et nommées', () => {
    const { preferences, bilan } = reunir(note('octobre'), note('novembre'))
    expect(preferences.notes).toEqual([{ nom: 'A', texte: 'novembre\noctobre' }])
    expect(bilan).toEqual({ ...RIEN, notesReunies: ['A'] })
  })

  it('une espace ou un retour à la ligne au bout d’une note ne la double pas à la réouverture (revue adverse S790)', () => {
    for (const texte of ['Belle cour ', 'Belle cour \n', '  Belle cour\n\n', 'Belle cour \nTerrasse ']) {
      const une = reunir(note('Revenir en mai'), note(texte))
      expect(une.bilan.notesReunies).toEqual(['A'])
      const deux = reunir(une.preferences, note(texte))
      expect(deux.preferences).toEqual(une.preferences)
      expect(deux.bilan).toEqual(RIEN)
    }
  })

  it('rouvrir la même sauvegarde ne double rien et ne dit rien de nouveau', () => {
    const fichier = avec({ favoris: ['A'], visites: [{ nom: 'A', date: '2026-11-01' }], notes: [{ nom: 'A', texte: 'novembre' }] })
    const une = reunir(note('octobre'), fichier)
    const deux = reunir(une.preferences, fichier)
    expect(deux.preferences).toEqual(une.preferences)
    expect(deux.bilan).toEqual(RIEN)
  })

  it('deux téléphones qui s’échangent leurs sauvegardes arrivent à la même note', () => {
    const [a, b] = [note('zinc agréable'), note('blanche excellente')]
    const surA = reunir(a, b).preferences
    const surB = reunir(b, a).preferences
    expect(surA.notes).toEqual(surB.notes)
    expect(reunir(surA, surB).preferences.notes).toEqual(surA.notes)
  })

  it('une note continuée ailleurs remplace son début, sans le répéter', () => {
    const { preferences, bilan } = reunir(note('octobre'), note('octobre\nnovembre'))
    expect(preferences.notes).toEqual([{ nom: 'A', texte: 'octobre\nnovembre' }])
    expect(bilan.notesReunies).toEqual(['A'])
  })

  it('« bon » n’est pas déjà dans « pas bon »', () => {
    expect(reunir(note('pas bon'), note('bon')).preferences.notes).toEqual([{ nom: 'A', texte: 'bon\npas bon' }])
  })

  it('réunies, elles dépasseraient la borne : celle de l’appareil reste entière, l’autre est rendue', () => {
    const moitie = (NOTE_MAX - 1) / 2
    const [x, y] = ['x'.repeat(Math.floor(moitie)), 'y'.repeat(Math.ceil(moitie))]
    expect(reunir(note(x), note(y)).preferences.notes[0]?.texte).toHaveLength(NOTE_MAX)
    const { preferences, bilan } = reunir(note(x), note(`${y}y`))
    expect(preferences.notes).toEqual([{ nom: 'A', texte: x }])
    expect(bilan).toEqual({ ...RIEN, notesTropLongues: [{ nom: 'A', texte: `${y}y` }] })
  })

  it('la visite la plus récente est gardée, d’où qu’elle vienne, et nommée', () => {
    const ici = avec({ visites: [{ nom: 'A', date: '2026-10-01' }, { nom: 'B', date: '2026-10-01' }, { nom: 'C', date: '2026-10-01' }] })
    const lue = avec({ visites: [{ nom: 'A', date: '2026-11-01' }, { nom: 'B', date: '2025-01-01' }, { nom: 'C', date: '2026-10-01' }] })
    const { preferences, bilan } = reunir(ici, lue)
    expect(preferences.visites.map((v) => v.date)).toEqual(['2026-11-01', '2026-10-01', '2026-10-01'])
    expect(bilan).toEqual({
      ...RIEN,
      visitesDuFichier: [{ nom: 'A', gardee: '2026-11-01', ecartee: '2026-10-01' }],
      visitesDeLAppareil: [{ nom: 'B', gardee: '2026-10-01', ecartee: '2025-01-01' }],
    })
  })

  it('une brasserie renommée depuis la sauvegarde : réunie sous son nom d’aujourd’hui, sans rien compter en plus', () => {
    const actuels = new Map([['Météor', 'Brasserie Meteor']])
    const ici = avec({ favoris: ['Brasserie Meteor'], visites: [{ nom: 'Brasserie Meteor', date: '2026-10-01' }], notes: [{ nom: 'Brasserie Meteor', texte: 'avant\naprès' }] })
    const lue = avec({ favoris: ['Météor'], visites: [{ nom: 'Météor', date: '2026-10-01' }], notes: [{ nom: 'Météor', texte: 'avant' }] })
    const r = reunir(ici, lue, actuels)
    expect(r.preferences).toEqual(ici)
    expect(r.bilan).toEqual(RIEN)
  })

  it('le jour de la sauvegarde est relu ; illisible, il se tait', () => {
    const lu = (enregistreeLe: unknown) => {
      const r = lireSauvegarde(JSON.stringify({ application: 'mousse-de-poche', version: 1, enregistreeLe, preferences: {} }))
      return r.ok ? r.enregistreeLe : 'refusée'
    }
    expect(lu('2026-10-17')).toBe('2026-10-17')
    for (const faux of ['2026-13-45', 'hier', 3, undefined]) expect(lu(faux)).toBeUndefined()
  })

  it('le nom du fichier porte le jour, sans caractère qu’un système refuse', () => {
    expect(nomDuFichier('2026-12-29')).toBe('mousse-de-poche-sauvegarde-2026-12-29.json')
    expect(nomDuFichier(dateDuJour(new Date(2027, 0, 2)))).toMatch(/^[a-z0-9.-]+$/)
  })
})
