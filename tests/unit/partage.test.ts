import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { sansIdentifiant } from '../../build/decouper-donnees'
import { cheminDeBrasserie } from '../../src/core/pages'
import { ficheDuLien, lienAPartager, lienDeFiche } from '../../src/core/partage'
import type { Brasserie } from '../../src/core/schema'

describe('le lien d’une fiche (S27 : chaque partage fait connaître l’application)', () => {
  const base = 'https://opaland.github.io/Brewery-map/'

  it('aller-retour, accents et esperluette compris', () => {
    const url = lienDeFiche(base, 'Tom & Co')
    expect(url).toBe('https://opaland.github.io/Brewery-map/#fiche=Tom%20%26%20Co')
    expect(ficheDuLien(new URL(url).hash)).toBe('Tom & Co')
    expect(ficheDuLien(new URL(lienDeFiche(base, 'Brasserie de l’Œil')).hash)).toBe('Brasserie de l’Œil')
  })

  it('le lien ne porte que le nom : ni position, ni départ', () => {
    expect(lienDeFiche(`${base}?x=1#ancien`, 'A')).toBe(`${base}#fiche=A`)
  })

  it('un fragment étranger ou abîmé : rien', () => {
    expect(ficheDuLien('')).toBeUndefined()
    expect(ficheDuLien('#titre-liste')).toBeUndefined()
    expect(ficheDuLien('#fiche=%E0%A4%A')).toBeUndefined()
    expect(ficheDuLien('#fiche=')).toBeUndefined()
  })
})

describe('« Partager » envoie la page de la brasserie (S796, #615)', () => {
  const base = 'https://opaland.github.io/Brewery-map/'
  const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]

  it('pour chaque fiche, telle que l’application la reçoit, l’adresse de la page écrite au build', () => {
    expect(fiches.length).toBeGreaterThan(900)
    const faux = fiches.filter((b) => lienAPartager(`${base}?dep=69#x`, sansIdentifiant(b)) !== base + cheminDeBrasserie(b))
    expect(faux.map((b) => b.n)).toEqual([])
  })

  it('un point OpenStreetMap n’a pas de page : le lien de sa fiche', () => {
    const point = { ...fiches[0], n: 'Mash Pit', coordPrecision: 'osm', src: 'https://www.openstreetmap.org/node/1' } as Brasserie
    expect(lienAPartager(base, point)).toBe(`${base}#fiche=Mash%20Pit`)
  })
})
