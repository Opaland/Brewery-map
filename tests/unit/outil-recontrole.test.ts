import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { dossierSansReseau, sansChamps } from './faux-reseau'
import { LIGNES_REELLES } from './lignes-reelles'

let effacer: () => void = () => undefined
afterEach(() => {
  effacer()
})

it('S804 CA8 : l’outil lit la page du contact et la dit dans son rapport', { timeout: 30_000 }, () => {
  const base = sansChamps(LIGNES_REELLES[0], 'horaires', 'acces', 'cuisine', 'fermee')
  const fiche = { ...base, n: 'Brasserie Zoulou', src: 'https://zoulou.example/', contact: { tel: '04 72 50 88 53', source: 'https://office.example/zoulou', verifieLe: '2026-10-16' } }
  const d = dossierSansReseau({ 'data/breweries.json': [fiche], 'curation/vide.json': {} }, {
    'https://zoulou.example/': { texte: '<h1>Zoulou</h1>' },
    'https://office.example/': { status: 404, texte: '' },
  })
  effacer = d.effacer
  const r = d.lancer('recontrole.ts', '--ecrire')
  expect(r.sortie).toContain('sources — lue : 1')
  expect(r.sortie).toContain('horaires et contact — introuvable : 1')
  expect(readFileSync(join(d.dossier, 'curation/RECONTROLE.md'), 'utf8')).toContain('| contact | https://office.example/zoulou | 404 | 16/10/2026 |')
})

it('S816 CA2 : l’outil lit la page de la visite et signale l’extrait disparu', { timeout: 30_000 }, () => {
  const base = sansChamps(LIGNES_REELLES[0], 'horaires', 'acces', 'cuisine', 'contact', 'fermee')
  const visite = { possible: 'sur-reservation', extrait: 'Visites sur réservation', source: 'https://visites.example/', verifieLe: '2026-12-30' }
  const fiche = { ...base, n: 'Brasserie Zoulou', src: 'https://zoulou.example/', contact: { site: 'https://visites.example/', source: 'https://zoulou.example/', verifieLe: '2026-12-30' }, visite }
  const d = dossierSansReseau({ 'data/breweries.json': [fiche], 'curation/vide.json': {} }, {
    'https://zoulou.example/': { texte: '<h1>Zoulou</h1>' },
    'https://visites.example/': { texte: '<h1>Zoulou</h1><p>Boutique.</p>' },
  })
  effacer = d.effacer
  const r = d.lancer('recontrole.ts', '--ecrire')
  expect(r.sortie).toContain('visite et cuisine : 1 extraits ; sans écart : 0 ; écarts : 1')
  expect(readFileSync(join(d.dossier, 'curation/RECONTROLE.md'), 'utf8')).toContain('| visite | https://visites.example/ | extrait disparu | 30/12/2026 |')
})
