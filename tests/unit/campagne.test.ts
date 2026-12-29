import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CATEGORIES } from '../../src/core/categories'
import { candidatsARelancer, candidatsTrouves, compteRenduDuLot, estFichierDeLotDepartemental, LIBELLES, lotDepartemental, paquetsDeCandidats, passageDAvant, PAROLE_REGLE_21_10 } from '../../src/core/campagne'
import type { CandidatEnCause } from '../../src/core/candidats'
import { validerBrasseries } from '../../src/core/schema'

/** S340 — l'outil de campagne départementale (E36). */
const candidat = (cle: string, autre: Partial<CandidatEnCause> = {}): CandidatEnCause =>
  ({
    cle,
    nom: `BRASSERIE ${cle}`,
    communes: ['ORLEANS'],
    departement: '45',
    adresses: ['1 RUE X 45000 ORLEANS'],
    sources: ['sirene'],
    personne: false,
    sirets: [],
    osm: [],
    statut: 'nouveau',
    ...autre,
  })

describe('paquetsDeCandidats', () => {
  it('découpe par cinq au plus', () => {
    const c = Array.from({ length: 12 }, (_, i) => candidat(`sirene:${String(i)}`))
    const { paquets } = paquetsDeCandidats(c)
    expect(paquets.map((p) => p.length)).toEqual([5, 5, 2])
  })

  it('une entreprise individuelle sans enseigne, adresse, point ni site : à part, avec sa raison', () => {
    const rien = candidat('personne:1', { nom: null, personne: true, adresses: [], statut: 'nom-a-etablir' })
    const avecPoint = candidat('personne:2', { nom: null, personne: true, adresses: [], osm: ['node/1'] })
    const { paquets, sansRecherche } = paquetsDeCandidats([rien, avecPoint, candidat('sirene:9')])
    expect(sansRecherche).toEqual([{ cle: 'personne:1', raison: 'entreprise sans nom ni adresse : rien à chercher' }])
    expect(paquets.flat().map((p) => p.cle)).toEqual(['personne:2', 'sirene:9'])
  })

  it('aucun nom de personne ne part vers un agent : une entreprise individuelle n’a que son enseigne', () => {
    const ei = candidat('personne:3', { nom: 'THELEMITE', personne: true })
    const { paquets } = paquetsDeCandidats([ei])
    expect(paquets[0]?.[0]?.enseigne).toBe('THELEMITE (entrepreneur individuel : ne recopie jamais le nom de la personne ni son SIREN)')
    expect(JSON.stringify(paquets)).not.toMatch(/siren|sirets/)
  })
})

describe('compteRenduDuLot', () => {
  const candidats = [candidat('sirene:1'), candidat('sirene:2'), candidat('personne:1', { nom: null, personne: true, adresses: [] })]
  const base = {
    dep: '45',
    nomDuDepartement: 'le Loiret',
    sprint: 'S341',
    candidats,
    lus: ['sirene:1'],
    categories: [2],
    diff: '## Lot dep-45\n\nEmpreinte du lot : abc\n',
  }

  it('un candidat ni lu ni expliqué est refusé, avec sa clé', () => {
    expect(() => compteRenduDuLot({ ...base, raisons: { 'personne:1': 'rien à chercher' } })).toThrow(/sirene:2/)
  })

  it('le décompte est juste, et chaque non-proposé a sa ligne', () => {
    const md = compteRenduDuLot({ ...base, raisons: { 'sirene:2': 'registre seul', 'personne:1': 'rien à chercher' } })
    expect(md).toContain('**Décompte** : 3 candidats = 1 proposé + 2 non proposés')
    expect(md).toContain('| BRASSERIE sirene:2 (`sirene:2`) | registre seul |')
    expect(md).toContain('| Entreprise individuelle (`personne:1`) | rien à chercher |')
    expect(md).toContain('Catégories proposées : « acheter et consommer » : 0, « acheter seulement » : 1')
    expect(md.endsWith('Empreinte du lot : abc\n')).toBe(true)
  })
})

describe('le décompte s’accorde avec ses nombres (#582)', () => {
  const lot = (cles: string[], lus: string[]) =>
    compteRenduDuLot({ dep: '19', nomDuDepartement: 'la Corrèze', sprint: 'S767', diff: '', candidats: cles.map((c) => candidat(c)), lus, categories: lus.map(() => 1), raisons: Object.fromEntries(cles.map((c) => [c, 'registre seul'])) })

  it('un candidat, un proposé : au singulier, zéro compris', () => {
    expect(lot(['sirene:1'], ['sirene:1'])).toContain('**Décompte** : 1 candidat = 1 proposé + 0 non proposé (')
  })
  it('deux et plus : au pluriel', () => {
    expect(lot(['sirene:1', 'sirene:2', 'sirene:3', 'sirene:4'], ['sirene:1', 'sirene:2'])).toContain('**Décompte** : 4 candidats = 2 proposés + 2 non proposés (')
  })
})

describe('les garde-fous (revue adverse S340)', () => {
  const candidats = [candidat('sirene:1'), candidat('sirene:2')]
  const e = { dep: '45', nomDuDepartement: 'le Loiret', sprint: 'S341', candidats, raisons: { 'sirene:2': 'registre seul' }, diff: '' }
  it('une lecture en double, une clé hors des candidats ou une catégorie de trop sont refusées', () => {
    expect(() => compteRenduDuLot({ ...e, lus: ['sirene:1', 'sirene:1'], categories: [1, 1] })).toThrow(/double/)
    expect(() => compteRenduDuLot({ ...e, lus: ['sirene:1', 'zzz'], categories: [1, 1] })).toThrow(/zzz/)
    expect(() => compteRenduDuLot({ ...e, lus: ['sirene:1'], categories: [9] })).toThrow(/catégorie/)
    expect(() => compteRenduDuLot({ ...e, lus: ['sirene:1'], categories: [5] })).toThrow(/catégorie/)
    // S368 : « Consommer sur place seulement » est une catégorie de vente.
    expect(compteRenduDuLot({ ...e, lus: ['sirene:1'], categories: [4] })).toContain('« consommer sur place seulement »')
    expect(() => compteRenduDuLot({ ...e, lus: ['sirene:1'], categories: [] })).toThrow(/catégorie/)
  })
  it('une taille de paquet nulle est refusée, au lieu de boucler', () => {
    expect(() => paquetsDeCandidats(candidats, 0)).toThrow()
  })
})

/** S356 — la relance d'une campagne, sous un lot à part (#217). */
describe('candidatsARelancer', () => {
  const candidats = [candidat('sirene:1'), candidat('sirene:2'), candidat('sirene:3'), candidat('node/4')]
  it('garde les seuls candidats dont la raison dit « relancer », jamais un candidat lu', () => {
    const raisons = {
      'sirene:2': 'registre seul ; quota épuisé : à relancer',
      'sirene:3': 'Relancer avec le point OSM',
      'node/4': 'fermée en 2024',
      'sirene:1': 'à relancer',
    }
    expect(candidatsARelancer(candidats, raisons, ['sirene:1']).map((c) => c.cle)).toEqual(['sirene:2', 'sirene:3'])
  })
  it('rien à relancer : une liste vide', () => {
    expect(candidatsARelancer(candidats, { 'sirene:2': 'annuaire seul' }, [])).toEqual([])
  })
})

describe('lotDepartemental', () => {
  it('un département seul, ou suivi d’un passage -r2 à -r9', () => {
    expect(lotDepartemental('21')).toEqual({ dep: '21', id: '21', lot: 'dep-21' })
    expect(lotDepartemental('2A-r2')).toEqual({ dep: '2A', id: '2A-r2', lot: 'dep-2A-r2' })
  })
  it('le fichier d’un lot départemental, relance comprise, se reconnaît (revue adverse S356 : osm-retirer l’ignorait)', () => {
    expect(['dep-21.json', 'dep-2B.json', 'dep-21-r2.json'].every(estFichierDeLotDepartemental)).toBe(true)
    expect(['dep-21-candidats.json', 'dep-21.md', 'dep-21-x.json', 'dep-21-r2-candidats.json'].some(estFichierDeLotDepartemental)).toBe(false)
  })
  it('un identifiant mal formé est refusé', () => {
    for (const x of ['21-x', '2A-r1', '21-r01', '21-r0', '1', '21r2', '../21', '21-r2/']) expect(lotDepartemental(x)).toBeNull()
  })
  it('S425 (B6) : 21-r10 est une relance valide, qui reprend après 21-r9', () => {
    expect(lotDepartemental('21-r10')).toEqual({ dep: '21', id: '21-r10', lot: 'dep-21-r10' })
    expect(lotDepartemental('2A-r12')?.dep).toBe('2A')
    expect(passageDAvant('21-r10')).toBe('21-r9')
    expect(passageDAvant('21-r11')).toBe('21-r10')
    expect(passageDAvant('21-r3')).toBe('21-r2')
    expect(passageDAvant('21-r2')).toBe('21')
    expect(passageDAvant('21')).toBeNull()
    expect(passageDAvant('21-x')).toBeNull()
  })
})

describe('la règle de Cédric du 21/10, citée telle qu’elle est écrite (S362, #215)', () => {
  const decisions = readFileSync('docs/DECISIONS.md', 'utf8')
  const debut = decisions.indexOf('## Règle de Cédric du 21/10')
  const section = decisions.slice(debut, decisions.indexOf('\n## ', debut + 1))
  // Les citations de DECISIONS.md se coupent aux fins de ligne : on compare espaces réduits.
  const aplatir = (t: string) => t.replace(/\s+/g, ' ')

  it('chaque citation de PAROLE_REGLE_21_10 se lit telle quelle dans docs/DECISIONS.md', () => {
    expect(debut).toBeGreaterThan(-1)
    const citations = [...PAROLE_REGLE_21_10.matchAll(/« ([^»]+) »/g)].map((m) => m[1])
    expect(citations.length).toBeGreaterThan(3)
    expect(
      citations.filter((c) => !aplatir(section).includes(`« ${c} »`)),
      'src/core/campagne.ts : PAROLE_REGLE_21_10 doit citer docs/DECISIONS.md caractère pour caractère (apostrophes comprises)',
    ).toEqual([])
  })

  it('le tableau ne laisse à Cédric que le retrait et la brasserie d’un annuaire seul', () => {
    const resteACedric = section
      .split('\n')
      .filter((l) => l.startsWith('| ') && !l.startsWith('| Ce qui') && !l.startsWith('|---'))
      .map((l) => l.split('|')[2]?.trim() ?? '')
      .filter((c) => c !== '')
    expect(resteACedric.join(' '), 'DECISIONS.md : le retrait d’une fiche reste à Cédric').toMatch(/Retirer une fiche/)
    expect(resteACedric.join(' '), 'DECISIONS.md : la brasserie d’un annuaire seul reste à Cédric').toMatch(/annuaire seul/)
    for (const cellule of resteACedric) {
      expect(cellule, 'DECISIONS.md : l’extension du 21/10 a fait entrer déménagements, fermetures et portables dans la règle').not.toMatch(/portable|fermée|déménag/i)
    }
  })
})

describe('les libellés du compte rendu (S425, P2)', () => {
  it('chaque code de CATEGORIES a son libellé, une fois', () => {
    const codes = LIBELLES.map(([cat]) => cat)
    expect([...codes].sort()).toEqual(Object.keys(CATEGORIES).map(Number).sort())
  })
})

/** S770 (#308, #400) — une brasserie trouvée sur sa page, sans registre ni point OSM. */
describe('candidatsTrouves', () => {
  const trouvee = {
    nom: 'Microbrasserie & compagnie',
    commune: 'Belfort',
    adresse: '20 rue Dreyfus Schmidt 90000 Belfort',
    page: 'https://www.belfort-tourisme.com/restaurant/microbrasserie-compagnie/',
  }
  const lu = validerBrasseries(JSON.parse(readFileSync('data/breweries.json', 'utf8')))
  // Sans le 90 : l'exemple y est entré depuis (S792).
  const fiches = lu.ok ? lu.brasseries.filter((b) => b.d !== '90') : []
  const lire = (brut: unknown, dep = '90', deja: CandidatEnCause[] = []) => candidatsTrouves(brut, dep, fiches, deja)

  it('devient un candidat : une clé web:, sa page pour source, ni registre ni position', () => {
    expect(lire([trouvee])).toEqual([
      {
        cle: 'web:belfort-microbrasserie-compagnie',
        nom: 'Microbrasserie & compagnie',
        communes: ['Belfort'],
        departement: '90',
        adresses: ['20 rue Dreyfus Schmidt 90000 Belfort'],
        sources: ['page'],
        page: trouvee.page,
        personne: false,
        sirets: [],
        osm: [],
        statut: 'nouveau',
      },
    ])
  })

  it('sans adresse : une liste vide, jamais une adresse inventée', () => {
    expect(lire([{ ...trouvee, adresse: null }])[0]?.adresses).toEqual([])
  })

  it('sa page part vers le lecteur, et le compte rendu la nomme', () => {
    const candidats = lire([trouvee])
    expect(paquetsDeCandidats(candidats).paquets[0]?.[0]?.page).toBe(trouvee.page)
    const rendu = (c: CandidatEnCause[]) =>
      compteRenduDuLot({ dep: '90-r2', nomDuDepartement: 'le Territoire de Belfort', sprint: 'S770', candidats: c, lus: [], categories: [], raisons: Object.fromEntries(c.map((x) => [x.cle, 'x'])), diff: '' })
    expect(rendu(candidats)).toContain(`trouvés sur leur page : \`web:belfort-microbrasserie-compagnie\` (${trouvee.page})`)
    expect(rendu(candidats)).not.toContain('registre SIRENE')
    expect(rendu([...candidats, candidat('sirene:1')])).toContain('candidats du registre SIRENE et de la couche OpenStreetMap, et d’autres trouvés sur leur page ;')
    expect(rendu([candidat('sirene:1')])).toContain('candidats du registre SIRENE et de la couche OpenStreetMap ; lecture')
    expect(rendu([candidat('sirene:1')])).not.toContain('trouvés sur leur page')
  })

  it('un réseau social, un annuaire de plateforme ou une page non https ne suffit pas', () => {
    for (const page of ['https://www.facebook.com/microbrasserie', 'https://m.facebook.com/x', 'https://untappd.com/w/x/1', 'https://fb.com/x', 'https://www.facebook.com./x', 'https://untp.beer/x', 'http://exemple.fr/', 'javascript:alert(1)', 'https://'])
      expect(() => lire([{ ...trouvee, page }]), page).toThrow(/page/)
  })

  it('un champ inconnu, un nom vide ou trop long pour sa clé sont refusés', () => {
    expect(() => lire([{ ...trouvee, cat: 1 }])).toThrow(/cat/)
    expect(() => lire([{ ...trouvee, nom: ' ' }])).toThrow(/nom/)
    expect(() => lire([{ ...trouvee, nom: 'x'.repeat(61) }])).toThrow(/nom/)
    expect(lire([{ ...trouvee, nom: 'x'.repeat(60), commune: 'y'.repeat(50) }])[0]?.cle.length).toBeLessThanOrEqual(120)
    expect(() => lire([])).toThrow(/vide/)
  })

  it('deux fois la même, ou déjà parmi les candidats à relancer : refusée', () => {
    expect(() => lire([trouvee, { ...trouvee, nom: 'MICROBRASSERIE ET COMPAGNIE' }, trouvee])).toThrow(/déjà/)
    expect(() => lire([trouvee], '90', [candidat('sirene:1', { nom: 'MICROBRASSERIE & COMPAGNIE', communes: ['BELFORT'] })])).toThrow(/sirene:1/)
  })

  it('une fiche de la même commune et du même nom existe : refusée, sa fiche nommée', () => {
    const f = fiches.find((b) => b.n === 'Brasserie Petit Monde')
    expect(f).toBeDefined()
    if (f === undefined) return
    expect(() => lire([{ ...trouvee, nom: f.n, commune: f.c }], f.d)).toThrow(/Brasserie Petit Monde/)
  })

  it('les trois de Cédric (#308, #400) se lisent : 90-r2 et 75-r3', () => {
    const noms = ['90-r2', '75-r3'].flatMap((id) => candidatsTrouves(JSON.parse(readFileSync(`curation/campagne/${id}-trouves.json`, 'utf8')), id.slice(0, 2), [], []).map((c) => c.nom))
    expect(noms).toEqual(['Microbrasserie & compagnie', 'Brasserie des Belles Filles', 'Paname Brewing Company'])
  })
})
