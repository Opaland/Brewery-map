import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { CommuneFrance, Rectangle } from '../../src/core/communes'
import { candidatesMalEtiquetees, compteRenduDesCandidates, passageDeVeille } from '../../src/core/mal-etiquetees'
import type { ElementOverpass } from '../../src/core/osm-france'
import { OSM_ECARTES } from '../../src/core/osm-france'
import type { Brasserie } from '../../src/core/schema'

const communes: CommuneFrance[] = [['Brignais', '69', 45.674, 4.754]]
const rectangles: Record<string, Rectangle> = { '69': [45.4, 4.2, 46.3, 5.2] }
const fiche = { n: 'Brasserie du Garon', c: 'Brignais', lat: 45.674, lon: 4.754 } as unknown as Brasserie
const lieu = (id: number, tags: Record<string, string>, pos: { lat: number; lon: number } = { lat: 45.674, lon: 4.754 }): ElementOverpass => ({ type: 'node', id, ...pos, tags })
const lister = (elements: ElementOverpass[], couche: { nom: string; commune: string; lat: number; lon: number }[] = []) =>
  candidatesMalEtiquetees(elements, { fiches: [fiche], couche, communes, rectangles })
const noms = (elements: ElementOverpass[]) => lister(elements).map((c) => c.nom)

describe('S729 (#60) : les brasseries mal étiquetées dans OSM', () => {
  it('CA1 : une étiquette qui dit qu’on y brasse, même sur un bar, même sans « brasserie » dans le nom', () => {
    const lus = lister([
      lieu(1, { name: 'Le Comptoir', amenity: 'bar', microbrewery: 'yes' }),
      lieu(2, { name: 'Atelier Zéphyr', industrial: 'brewery' }),
      lieu(3, { name: 'La Grange', shop: 'farm', product: 'honey;beer' }),
    ])
    expect(lus.map((c) => [c.nom, c.signal])).toEqual([
      ['Atelier Zéphyr', 'etiquette'],
      ['La Grange', 'etiquette'],
      ['Le Comptoir', 'etiquette'],
    ])
    expect(lus[0]?.commune).toBe('Brignais')
    expect(lus[0]?.deduite).toBe(true)
  })

  it('CA1 : un nom qui dit « brasserie » ou « bière », sur une boutique ou un atelier', () => {
    const lus = lister([
      lieu(4, { name: 'Microbrasserie Zéphyr', shop: 'alcohol' }),
      lieu(5, { name: 'La Bière d’Ici', craft: 'yes', 'addr:postcode': '69530', 'addr:city': 'Brignais' }),
    ])
    expect(lus.map((c) => c.signal)).toEqual(['nom', 'nom'])
    expect(lus.find((c) => c.nom === 'La Bière d’Ici')?.deduite).toBe(false)
  })

  it('CA2 : ni restaurant, ni lettres au milieu d’un mot, ni déjà brasserie, ni rue', () => {
    expect(
      noms([
        lieu(6, { name: 'Brasserie de la Gare', amenity: 'restaurant' }),
        lieu(7, { name: 'Brasserie du Coin', amenity: 'bar', shop: 'tobacco' }),
        lieu(8, { name: 'Trésorerie de Corbières', office: 'government' }),
        lieu(9, { name: 'Autohaus Brass', shop: 'car' }),
        lieu(10, { name: 'Brasserie Zéphyr', craft: 'brewery' }),
        lieu(11, { name: 'Rue de la Brasserie' }),
        lieu(12, { name: 'Ancienne brasserie Zéphyr', man_made: 'works' }),
      ]),
    ).toEqual([])
  })

  it('CA2 : ni ce qui a une fiche ou un point de la carte, ni un objet écarté, ni l’étranger', () => {
    const [, ecarte] = [...OSM_ECARTES][0]?.split('/') ?? []
    expect(noms([lieu(13, { name: 'Brasserie du Garon', shop: 'alcohol' })])).toEqual([])
    const couche = [{ nom: 'Brasserie Zéphyr', commune: 'Brignais', lat: 45.675, lon: 4.754 }]
    expect(lister([lieu(14, { name: 'Zéphyr', microbrewery: 'yes' })], couche)).toEqual([])
    expect(noms([lieu(Number(ecarte), { name: 'Brasserie Zéphyr', shop: 'alcohol' })])).toEqual([])
    expect(
      noms([
        lieu(15, { name: 'Brasserie Zéphyr', shop: 'alcohol', 'addr:country': 'DE' }),
        lieu(16, { name: 'Brasserie Mistral', shop: 'alcohol', 'addr:postcode': '69469' }, { lat: 49.55, lon: 8.67 }),
        lieu(17, { name: 'Brasserie Autan', shop: 'alcohol' }, { lat: 49.55, lon: 8.67 }),
      ]),
    ).toEqual([])
  })

  it('CA2 : ni un lieu vide ou désaffecté, ni deux fois le même objet', () => {
    const brasse = { name: 'La Cuve', microbrewery: 'yes' }
    expect(noms([lieu(1, { ...brasse, shop: 'vacant' }), lieu(2, { ...brasse, 'disused:amenity': 'pub' })])).toEqual([])
    expect(noms([lieu(3, brasse), lieu(3, brasse)])).toEqual(['La Cuve'])
  })

  it('S738 CA4 : au même point qu’une fiche (50 m au plus), le lieu est signalé, pas retiré', () => {
    // 0,0004° de latitude ≈ 44 m ; 0,0005° ≈ 56 m.
    const lus = lister([
      lieu(1, { name: 'BMC', microbrewery: 'yes' }, { lat: 45.6744, lon: 4.754 }),
      lieu(2, { name: 'Atelier Zéphyr', microbrewery: 'yes' }, { lat: 45.6745, lon: 4.754 }),
    ])
    expect(lus.map((c) => [c.nom, c.voisine])).toEqual([
      ['Atelier Zéphyr', undefined],
      ['BMC', { fiche: 'Brasserie du Garon', metres: 44 }],
    ])
    const md = compteRenduDesCandidates(lus, { lot: 'veille-2027-01', base: '2027-01-02T00:00:00Z' })
    expect(md).toContain('### Peut-être déjà une fiche, au même point (1)')
    expect(md).toMatch(/\| BMC \|.*\| Brasserie du Garon, à 44 m \|/)
    expect(md).toContain('### Une étiquette dit qu’on y brasse (1)')
    expect(md.match(/\| BMC \|/g)).toHaveLength(1)
  })

  it('CA3 : le compte rendu a sa section « Candidates », les deux signaux à part, sans casser le tableau', () => {
    const loin = { lat: 45.7, lon: 4.754 }
    const md = compteRenduDesCandidates(
      lister([lieu(1, { name: 'Le | [Comptoir](x)', microbrewery: 'yes' }, loin), lieu(4, { name: 'Brasserie Zéphyr', shop: 'alcohol' }, loin)]),
      { lot: 'veille-2027-01', base: '2027-01-02T00:00:00Z' },
    )
    expect(md).toContain('## Candidates')
    expect(md).toContain('### Une étiquette dit qu’on y brasse (1)')
    expect(md).toContain('### Le nom seul le dit (1)')
    expect(md).toContain('Le \\| \\[Comptoir\\]')
    expect(md).toContain('https://www.openstreetmap.org/node/4')
  })

  it('CA3 : l’outil n’écrit que dans curation/, n’écrase rien, et la veille le lance', () => {
    const outil = readFileSync('outils/mal-etiquetees.ts', 'utf8')
    expect(outil.match(/writeFileSync\([^,]+,/g)).toEqual(['writeFileSync(sortie,', 'writeFileSync(TOUTES,', 'writeFileSync(MEMOIRE,'])
    expect(outil).toContain("const TOUTES = 'curation/mal-etiquetees/toutes.md'")
    expect(outil).toContain("const MEMOIRE = 'curation/mal-etiquetees/montrees.json'")
    expect(outil).toContain('const sortie = `curation/${lot}-candidates.md`')
    expect(outil).toContain('existsSync(sortie)')
    const veille = readFileSync('.claude/skills/veille/SKILL.md', 'utf8')
    expect(veille).toContain('npx tsx outils/mal-etiquetees.ts')
    expect(veille).toContain('curation/mal-etiquetees/toutes.md')
    expect(veille).toContain('curation/mal-etiquetees/montrees.json')
  })
})

describe('S746 (#563) : la veille ne montre que les lignes jamais montrées', () => {
  const ailleurs = { lat: 45.7, lon: 4.754 }
  const brasse = (id: number, name: string) => lieu(id, { name, microbrewery: 'yes' }, ailleurs)
  const passage = (elements: ElementOverpass[], memoire: string | undefined) =>
    passageDeVeille(lister(elements), memoire, { lot: 'veille-2027-02', base: '2027-02-02T00:00:00Z', toutes: 'curation/x/toutes.md' })

  it('CA1 : sans mémoire tout est montré ; ensuite, seuls les objets nouveaux', () => {
    const premier = passage([brasse(1, 'Zéphyr'), brasse(2, 'Mistral')], undefined)
    expect(premier.nouvelles).toBe(2)
    expect(premier.compteRendu).toContain('| Zéphyr |')

    const second = passage([brasse(1, 'Zéphyr renommé'), brasse(2, 'Mistral'), brasse(3, 'Autan')], premier.memoire)
    expect(second.nouvelles).toBe(1)
    expect(second.compteRendu).toContain('| Autan |')
    expect(second.compteRendu).not.toContain('Zéphyr')
    expect(second.compteRendu).not.toContain('| Mistral |')
  })

  it('CA2 : la liste complète garde les déjà montrés, et le compte rendu la nomme avec les deux nombres', () => {
    const premier = passage([brasse(1, 'Zéphyr')], undefined)
    const second = passage([brasse(1, 'Zéphyr'), brasse(3, 'Autan')], premier.memoire)
    expect(second.complete).toContain('| Zéphyr |')
    expect(second.complete).toContain('| Autan |')
    expect(second.complete).toContain('liste complète')
    expect(second.compteRendu).toContain('1 nouvelle sur 2')
    expect(second.compteRendu).toContain('curation/x/toutes.md')
  })

  it('CA3 : un lieu absent d’un passage n’est pas remontré ; la mémoire est triée, un objet par ligne', () => {
    const premier = passage([brasse(2, 'Mistral'), brasse(1, 'Zéphyr')], undefined)
    const vide = passage([], premier.memoire)
    expect(vide.nouvelles).toBe(0)
    expect(vide.memoire).toBe(premier.memoire)
    expect(passage([brasse(1, 'Zéphyr')], vide.memoire).nouvelles).toBe(0)
    expect(premier.memoire).toBe('{\n "montrees": [\n  "node/1",\n  "node/2"\n ]\n}\n')
  })

  it('CA4 : une mémoire illisible arrête tout au lieu de passer pour vide', () => {
    for (const memoire of ['', '{', '{}', '{"montrees":"node/1"}', '{"montrees":["1"]}']) {
      expect(() => passage([brasse(1, 'Zéphyr')], memoire), memoire).toThrow()
    }
  })
})
