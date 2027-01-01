import { describe, expect, it } from 'vitest'
import { motsARelire, rapportMots } from '../../outils/mots-regles'
import type { Relecture } from '../../outils/recontrole-regles'

/** S816 CA2 (#654) : les extraits `visite` et `cuisine`, relus avec le recontrôle. */
const bloc = (extrait: string, source = 'https://zoulou.example/visites') => ({ extrait, source, verifieLe: '2026-12-30' })
const fiche = (plus: object = {}) => ({ n: 'Brasserie Zoulou', c: 'Ajaccio', d: '2A', ...plus })
const page = (texte: string, status = 200): Relecture => ({ src: 'https://zoulou.example/visites', page: { status, ok: status === 200, texte } })
const VISITE = { visite: { possible: 'sur-reservation' as const, ...bloc('Visites sur réservation') } }
const CUISINE = { cuisine: bloc('Planches à partager tous les soirs') }

describe('les pages à relire', () => {
  it('chacune une fois, fiches fermées laissées', () => {
    const fiches = [fiche({ ...VISITE, ...CUISINE }), fiche({ n: 'Fermée', fermee: {}, visite: { ...VISITE.visite, source: 'https://ferme.example/' } }), fiche({ n: 'Sans rien' })]
    expect(motsARelire(fiches)).toEqual(['https://zoulou.example/visites'])
  })
})

describe('le rapport des extraits', () => {
  it('un extrait toujours là ne se signale pas', () => {
    const r = rapportMots([fiche({ ...VISITE, ...CUISINE })], [page('<p>Visites sur réservation.</p><p>Planches à partager tous les soirs.</p>')])
    expect(r.texte).not.toContain('| Brasserie Zoulou |')
    expect(r.bilan).toBe('visite et cuisine : 2 extraits ; sans écart : 2 ; écarts : 0 ; page non lue : 0')
  })

  it('un extrait disparu est signalé, avec sa fiche, sa page et sa date', () => {
    const r = rapportMots([fiche({ ...VISITE, ...CUISINE })], [page('<p>Bienvenue chez Zoulou.</p>')])
    expect(r.texte).toContain('| Brasserie Zoulou | Ajaccio (2A) | visite | https://zoulou.example/visites | extrait disparu | 30/12/2026 |')
    expect(r.texte).toContain('| Brasserie Zoulou | Ajaccio (2A) | cuisine | https://zoulou.example/visites | extrait disparu | 30/12/2026 |')
  })

  it('une visite que sa phrase contredit à présent est signalée', () => {
    const r = rapportMots([fiche(VISITE)], [page('<p>Aucune Visites sur réservation.</p>')])
    expect(r.texte).toContain('extrait contredit par sa phrase')
  })

  it('page introuvable : signalée ; refus, panne, PDF ou page non relue : rien à conclure', () => {
    expect(rapportMots([fiche(CUISINE)], [page('', 404)]).texte).toContain('| page introuvable |')
    for (const relectures of [[page('', 403)], [page('', 503)], [page('%PDF-1.7')], []]) {
      const r = rapportMots([fiche(CUISINE)], relectures)
      expect(r.texte).not.toContain('| Brasserie Zoulou |')
      expect(r.bilan).toContain('page non lue : 1')
    }
  })
})
