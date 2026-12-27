import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { liensDe, raisonDeRelire } from '../../outils/liens-detournes-regles'
import { retirerCeQuiADesFiches } from '../../src/core/osm-france'
import { estSiteDetourne, siteAGarder, SITES_DETOURNES } from '../../src/core/sites-detournes'

const lire = (f: string) => JSON.parse(readFileSync(f, 'utf8')) as unknown

describe('S574 : aucun lien de la carte ne mène à un domaine détourné', () => {
  it('ni data/ ni la couche OpenStreetMap n’en citent un', () => {
    const liens = liensDe([lire('data/breweries.json'), lire('src/donnees-osm/brasseries-osm.json')])
    expect(liens.length).toBeGreaterThan(1000)
    expect(liens.filter(estSiteDetourne)).toEqual([])
  })

  it('le point reste, sans son lien', () => {
    const [detourne] = [...SITES_DETOURNES]
    const couche = { source: 's', licence: 'l', extrait: 'e', brasseries: [
      ['Garde', 'node/1', 'X', '91', 48, 2, '', 'https://garde.example/', 1],
      ['Reprise', 'node/2', 'X', '91', 48, 2, 'rue', `https://www.${detourne}/bieres`, 1],
    ] } as unknown as Parameters<typeof retirerCeQuiADesFiches>[0]
    expect(retirerCeQuiADesFiches(couche, []).couche.brasseries.map((b) => [b[0], b[6], b[7]])).toEqual([
      ['Garde', '', 'https://garde.example/'],
      ['Reprise', 'rue', ''],
    ])
  })

  it('l’extraction passe par la même règle que le retrait', () => {
    expect(siteAGarder('https://olieu.fr/')).toBe('')
    expect(siteAGarder(undefined)).toBe('')
    expect(siteAGarder('https://garde.example/')).toBe('https://garde.example/')
    // L'outil appelle Overpass : on lit ici qu'il écrit la colonne du site par la règle.
    expect(readFileSync('outils/osm-france.ts', 'utf8')).toMatch(/u\.adresse,\s+siteAGarder\(u\.site\),/)
  })

  it('« www. » et la casse ne trompent pas ; un sous-domaine d’un autre, si', () => {
    expect(estSiteDetourne('https://www.Olieu.fr/')).toBe(true)
    expect(estSiteDetourne('https://olieu.fr.example.com/')).toBe(false)
    expect(estSiteDetourne('pas une adresse')).toBe(false)
  })
})

describe('S574 : ce que le relevé désigne', () => {
  const page = (titre: string, corps: string) => `<html><head><title>${titre}</title></head><body>${corps}</body></html>`

  it('jeux d’argent, escorte, domaine à vendre', () => {
    expect(raisonDeRelire(page('Royal Reels Casino', 'bienvenue'))).toBe('jeux d’argent')
    expect(raisonDeRelire(page('Bières La Belette', 'casino slot gratuit poker'))).toBe('jeux d’argent')
    expect(raisonDeRelire(page('Accompagnements exclusifs et discrets', 'x'))).toBe('site d’escorte')
    expect(raisonDeRelire(page('Dovendi - Domain for sale', 'x'))).toBe('domaine à vendre')
    expect(raisonDeRelire(page('x', 'Ce domaine est &agrave; vendre'))).toBe('domaine à vendre')
  })

  it('une brasserie près du casino n’est pas accusée, ni un mot caché dans un script', () => {
    expect(raisonDeRelire(page('La Géromoise', 'Suivre « Le Lac – Le Casino », à côté du Casino.'))).toBeUndefined()
    expect(raisonDeRelire(page('Brasserie', '<script>casino casino casino</script> nos bières'))).toBeUndefined()
  })
})
