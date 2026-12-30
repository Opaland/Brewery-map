import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Brasserie } from '../../src/core/schema'
import {
  lienAjout,
  lienSignalement,
  LONGUEUR_MAX_URL,
  SUITE_SIGNALEMENT,
} from '../../src/core/signalement'
import { LIGNES_REELLES } from './lignes-reelles'
import { numerosAppelables, phraseConfiance } from '../../src/core/fiche'
import { choisirLangue } from '../../src/i18n'

const TOUTES = LIGNES_REELLES as unknown as Brasserie[]
const B = TOUTES[0]

const parametres = (lien: string) => new URL(lien).searchParams

describe('le lien « Signaler une erreur »', () => {
  it('ouvre une issue du dépôt, en https, sur github.com', () => {
    const u = new URL(lienSignalement(B))
    expect(u.protocol).toBe('https:')
    expect(u.hostname).toBe('github.com')
    expect(u.pathname).toBe('/Opaland/Brewery-map/issues/new')
  })

  it('nomme la brasserie dans le titre, et la fiche telle qu’affichée dans le corps', () => {
    const p = parametres(lienSignalement(B))
    expect(p.get('title')).toBe(`Signalement : ${B.n} (${B.c})`)
    const corps = p.get('body') ?? ''
    expect(corps).toContain(B.n)
    expect(corps).toContain(`${B.c} (${B.d})`)
    expect(corps).toContain(B.addr)
  })

  it('dit aussi la confiance, le point sur la carte et une fermeture, que la brasserie vient corriger (S295)', () => {
    const fermee: Brasserie = {
      ...B,
      conf: 'faible',
      coordPrecision: 'centre',
      fermee: { source: 'https://exemple.fr/radiee', verifieLe: '2026-10-01' },
    }
    const corps = parametres(lienSignalement(fermee)).get('body') ?? ''
    // S600 : fermée, la fiche ne montre plus de phrase sur la source.
    expect(corps).not.toContain('Ce que la fiche affiche sur la source')
    expect(corps).toContain('- Point sur la carte : au centre de la commune selon l’IGN')
    expect(corps).toContain('- Dite fermée, selon : https://exemple.fr/radiee')
    expect(parametres(lienSignalement({ ...B, fermee: undefined })).get('body')).not.toContain('fermée')
  })

  it('dit dans l’issue ce qui se passe ensuite : qui décide, sans délai promis (revue S10)', () => {
    const corps = parametres(lienSignalement(B)).get('body') ?? ''
    expect(corps).toContain(SUITE_SIGNALEMENT)
    expect(SUITE_SIGNALEMENT).toMatch(/Aucun délai n’est garanti/)
  })

  it('demande ce qui est faux, la bonne information et une source', () => {
    const corps = parametres(lienSignalement(B)).get('body') ?? ''
    expect(corps).toMatch(/Ce qui est faux/)
    expect(corps).toMatch(/La bonne information/)
    expect(corps).toMatch(/Une source/)
  })

  it('n’emporte que ce qui est déjà public dans les données : ni distance, ni départ, ni favoris', () => {
    // La fonction ne reçoit que la ligne du fichier ; ce test fige qu'aucun
    // paramètre n'est ajouté en douce (un « depuis » ou un « km »).
    const p = parametres(lienSignalement(B))
    expect([...p.keys()].sort()).toEqual(['body', 'title'])
    expect(p.get('body')).not.toMatch(/\bkm\b|distance|position|favori/i)
  })

  it('reste sous la longueur d’URL retenue, pour chacune des lignes du fichier', () => {
    const fichier = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
    const longueurs = fichier.map((b) => lienSignalement(b).length)
    expect(longueurs.length).toBeGreaterThan(0)
    expect(Math.max(...longueurs)).toBeLessThanOrEqual(LONGUEUR_MAX_URL)
  })

  it('tient sous la longueur retenue même aux champs démesurés, en coupant le plus long d’abord (#54)', () => {
    const long = (x: string, n: number) => x.repeat(n)
    const b: Brasserie = {
      ...B,
      n: `Brasserie ${long('é', 300)}`,
      addr: long('🍺 rue ', 400),
      src: `https://exemple.fr/${long('a', 3000)}`,
      fermee: { source: `https://exemple.fr/${long('z', 3000)}`, verifieLe: '2026-10-01' },
    }
    const u = lienSignalement(b)
    expect(u.length).toBeLessThanOrEqual(LONGUEUR_MAX_URL)
    const corps = parametres(u).get('body') ?? ''
    // Le début de chaque champ reste, pour reconnaître la fiche ; la suite donnée aussi.
    expect(corps).toContain('- Nom : Brasserie é')
    expect(corps).toContain('- Dite fermée, selon : https://exemple.fr/z')
    expect(corps).toContain(SUITE_SIGNALEMENT)
    // Un emoji n'est jamais coupé en deux.
    expect(corps).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/)
    // Une fiche ordinaire n'est pas touchée.
    expect(parametres(lienSignalement(B)).get('body')).toContain(`- Adresse : ${B.addr}`)
  })

  it('un nom avec & ou # ne casse pas le lien', () => {
    const p = parametres(lienSignalement({ ...B, n: 'Tom & Co #2' }))
    expect(p.get('title')).toBe(`Signalement : Tom & Co #2 (${B.c})`)
  })
})

describe('le lien « Signaler une brasserie absente »', () => {
  it('ouvre une issue vierge de toute donnée de la personne', () => {
    const p = parametres(lienAjout())
    expect([...p.keys()].sort()).toEqual(['body', 'title'])
    expect(p.get('title')).toBe('Brasserie absente : ')
    expect(p.get('body')).toMatch(/Nom/)
    expect(p.get('body')).toMatch(/Une source/)
  })
})

describe('S389 (#336) : le signalement dit la confiance en phrases, comme la fiche', () => {
  const niveaux: Brasserie['conf'][] = ['solide', 'moyenne', 'faible', '']

  it.each(niveaux)('niveau « %s » : la phrase de la fiche, jamais « Confiance : »', (conf) => {
    const b: Brasserie = { ...B, conf }
    const corps = parametres(lienSignalement(b)).get('body') ?? ''
    expect(corps).toContain(phraseConfiance(b))
    expect(corps).not.toMatch(/Confiance\s*:/)
  })

  it('interface en anglais : l’issue reste en français, car Cédric la lit', () => {
    const b: Brasserie = { ...B, conf: 'moyenne' }
    const francais = phraseConfiance(b)
    choisirLangue('en')
    try {
      expect(phraseConfiance(b)).not.toBe(francais)
      const corps = parametres(lienSignalement(b)).get('body') ?? ''
      expect(corps).toContain(francais)
    } finally {
      choisirLangue('fr')
    }
  })

  it('une seule liste de phrases : plus de table de niveaux dans signalement.ts', () => {
    const code = readFileSync('src/core/signalement.ts', 'utf8')
    expect(code).not.toMatch(/'élevée'|solide:\s*'/)
  })
})

it('S490 : le signalement d’une fiche « Pas de vente » cite la phrase de sa catégorie', () => {
  const b = (JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]).find((x) => x.cat === 3 && x.conf === 'moyenne' && x.fermee === undefined)
  expect(b).toBeDefined()
  if (b === undefined) return
  expect(phraseConfiance(b, 'fr')).toContain('n’indique pas de vente sur place')
  expect(parametres(lienSignalement(b)).get('body') ?? '').toContain(`« ${phraseConfiance(b, 'fr')} »`)
})


describe('S500 (#439) : l’issue recopie les bières, pas le téléphone', () => {
  const fichier = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
  const corps = (b: Brasserie) => parametres(lienSignalement(b)).get('body') ?? ''

  it('CA3 : les bières telles que la fiche les affiche, libellé et type', () => {
    const b: Brasserie = {
      ...B,
      beers: [
        { type: 'ipa', libelle: 'La Houblonnée' },
        { type: 'blonde' },
        { type: 'autre', libelle: 'Saison & miel' },
      ],
    }
    expect(corps(b)).toContain('- Bières : La Houblonnée (IPA), Blonde, Saison & miel (Autre)')
    expect(corps({ ...B, beers: [] })).toContain('- Bières : aucune sur la fiche')
  })

  it('CA4 : dit si un téléphone est affiché, sans le recopier, pour chaque fiche', () => {
    const avec = fichier.filter((b) => b.contact?.tel !== undefined)
    expect(avec.length).toBeGreaterThan(100)
    for (const b of fichier) {
      const c = corps(b)
      const tel = b.contact?.tel
      expect(c, b.n).toContain(tel === undefined && numerosAppelables(b.note).length === 0 ? '- Téléphone : aucun sur la fiche' : '- Téléphone : affiché, non recopié ici')
      if (tel !== undefined) {
        // Ni tel quel, ni sans ses espaces, ni en +33.
        const chiffres = tel.replace(/\D/g, '')
        expect(c.replace(/[\s.-]/g, ''), b.n).not.toContain(chiffres)
        expect(c.replace(/[\s.-]/g, ''), b.n).not.toContain(chiffres.replace(/^0/, '+33'))
      }
    }
  })

  it('CA5 : une longue liste de bières se coupe, le lien tient', () => {
    const b: Brasserie = { ...B, beers: Array.from({ length: 60 }, (_, i) => ({ type: 'ipa' as const, libelle: `Une bière au nom assez long numéro ${String(i)}` })) }
    const u = lienSignalement(b)
    expect(u.length).toBeLessThanOrEqual(LONGUEUR_MAX_URL)
    expect(parametres(u).get('body')).toContain('- Bières : Une bière au nom assez long numéro 0 (IPA)')
    expect(parametres(u).get('body')).toMatch(/, et \d+ autres sur la fiche\n/)
    expect(parametres(u).get('body')).toContain(SUITE_SIGNALEMENT)
  })

  it('revue : les bières se retirent entières, la dernière d’abord, en disant combien manquent ; la source n’est jamais coupée pour elles', () => {
    let coupees = 0
    for (const b of fichier) {
      const c = corps(b)
      // La source reste entière, pour chaque fiche : un lien coupé est un lien mort.
      expect(c, b.n).toContain(`- Source : ${b.src === '' ? 'aucune' : b.src}\n`)
      const ligne = /^- Bières : (.*)$/m.exec(c)?.[1] ?? ''
      expect(ligne, b.n).not.toContain('…')
      const reste = /^(.*?)(?:, et | ?)(\d+) (?:autres?|bières?) sur la fiche$/.exec(ligne)
      if (reste !== null) coupees += 1
      const dites = b.beers.length === 0 ? 0 : reste === null ? b.beers.length : b.beers.length - Number(reste[2])
      // Chaque bière dite l'est en entier, dans l'ordre de la fiche.
      const attendu = b.beers.slice(0, dites).map((x) => x.libelle ?? '').filter((x) => x !== '')
      for (const libelle of attendu) expect(ligne, b.n).toContain(libelle)
    }
    // Des listes sont trop longues pour un lien : le test regarde bien ce cas.
    expect(coupees).toBeGreaterThan(0)
  })

  it('revue : un numéro cité dans la note s’affiche sur la fiche (S382) ; l’issue ne dit pas « aucun »', () => {
    const b = { ...B, contact: undefined, note: 'Vente sur place. Tél. 04 30 34 14 21.' } as unknown as Brasserie
    expect(corps(b)).toContain('- Téléphone : affiché, non recopié ici')
    expect(corps(b)).not.toContain('04 30 34 14 21')
  })

  it('revue : le formulaire accueille aussi qui vient compléter', () => {
    expect(corps(B)).toContain('## Ce qui est faux ou manque')
  })

  it('les exemples du gabarit parlent aussi des bières', () => {
    expect(corps(B)).toMatch(/par exemple[^)]*bière/)
  })
})

describe('S721 (#439) : la note et la source des horaires sont recopiées', () => {
  const corpsDe = (b: Brasserie) => new URL(lienSignalement(b)).searchParams.get('body') ?? ''
  it('la note, coupée à 200 caractères, et d’où viennent les horaires', () => {
    const b = {
      ...B,
      note: 'Bar le samedi. '.repeat(30),
      horaires: [{ nature: 'accueil', sam: [['15:00', '19:00']], source: 'https://exemple.fr/horaires', verifieLe: '2026-12-01' }],
    } as unknown as Brasserie
    const corps = corpsDe(b)
    const note = corps.split('\n').find((l) => l.startsWith('- Note affichée : ')) ?? ''
    expect(note).toContain('Bar le samedi.')
    expect(Array.from(note).length).toBeLessThanOrEqual('- Note affichée : '.length + 200)
    expect(corps).toContain('- Horaires affichés : lus sur https://exemple.fr/horaires le 2026-12-01')
    expect(lienSignalement(b).length).toBeLessThanOrEqual(LONGUEUR_MAX_URL)
  })
  it('sans note ni horaires : il le dit', () => {
    const corps = corpsDe({ ...B, note: '', horaires: undefined })
    expect(corps).toContain('- Note affichée : aucune')
    expect(corps).toContain('- Horaires affichés : aucun')
  })
})

describe('S721, revue adverse : sur les vraies fiches', () => {
  const toutes = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
  const corpsDe = (b: Brasserie) => new URL(lienSignalement(b)).searchParams.get('body') ?? ''

  it('la source des horaires reste tant que la note peut partir seule', () => {
    const [b] = toutes.filter((x) => x.n === 'Brasserie Longue Vie')
    expect(corpsDe(b)).toContain('- Horaires affichés : lus sur ')
  })

  it('un numéro écrit autrement ne part pas non plus', () => {
    const note = 'Appeler le +33 6 12 34 56 78, le 06-12-34-56-78 ou le 06/12/34/56/78.'
    expect(corpsDe({ ...B, note })).not.toMatch(/12.34/)
  })
})

describe('S808 (#439) : le site affiché est recopié', () => {
  const toutes = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
  const corpsDe = (b: Brasserie) => new URL(lienSignalement(b)).searchParams.get('body') ?? ''
  const avec = (site: string, src: string): Brasserie => ({ ...B, note: 'Bar.', src, contact: { site, source: site, verifieLe: '2026-12-01' } })

  it('CA3 : tel que la fiche l’affiche ; pas deux fois quand la source est une de ses pages', () => {
    expect(corpsDe(avec('https://exemple.fr/', 'https://office.fr/x'))).toContain('- Site affiché : https://exemple.fr/\n')
    expect(corpsDe({ ...B, note: 'Bar.', contact: undefined })).not.toContain('- Site affiché')
    // Une fiche OpenStreetMap affiche le site qu'OpenStreetMap indique (revue adverse).
    expect(corpsDe({ ...B, note: 'Bar.', contact: undefined, siteOsm: 'http://exemple.fr' } as Brasserie)).toContain('- Site affiché : http://exemple.fr\n')
    const deja = corpsDe(avec('https://exemple.fr/', 'https://exemple.fr/bar'))
    expect(deja).not.toContain('- Site affiché')
    expect(deja).toContain('- Source : https://exemple.fr/bar\n')
  })

  it('CA4 : le site parti faute de place, la note est celle d’une fiche sans site (revue adverse)', () => {
    let compares = 0
    for (const b of toutes) {
      const site = b.contact?.site
      if (site === undefined || b.src.startsWith(site) || corpsDe(b).includes('- Site affiché')) continue
      compares += 1
      const note = (c: string) => /^- Note affichée : (.*)$/m.exec(c)?.[1]
      // La même fiche, au site déjà dit par la source : la ligne « Site » n'y est pas essayée.
      expect(note(corpsDe(b)), b.n).toBe(note(corpsDe({ ...b, contact: b.contact === undefined ? undefined : { ...b.contact, site: undefined } })))
    }
    expect(compares).toBeGreaterThan(0)
  })

  it('CA4 : sur les vraies fiches, un site entier, ou rien quand le lien déborde', () => {
    let dits = 0
    let partis = 0
    for (const b of toutes) {
      const site = b.contact?.site
      if (site === undefined || b.src.startsWith(site)) continue
      const lu = /^- Site affiché : (.*)$/m.exec(corpsDe(b))?.[1]
      if (lu === undefined) partis += 1
      else {
        dits += 1
        expect(lu, b.n).toBe(site)
      }
    }
    expect(dits).toBeGreaterThan(0)
    expect(partis).toBeGreaterThan(0)
  })
})
