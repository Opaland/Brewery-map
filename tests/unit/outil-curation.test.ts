import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Brasserie } from '../../src/core/schema'
import { TSX_CLI } from '../../outils/tsx'
import { ecartDeVisite } from '../../outils/visite-sur-la-page'
import { dossierSansReseau, sansChamps } from './faux-reseau'
import { LIGNES_REELLES } from './lignes-reelles'

/*
  L'outil tourne dans un dossier jetable qui contient une COPIE de
  data/breweries.json : le vrai fichier n'est jamais écrit par ces tests.
*/
const RACINE = resolve('.')
const OUTIL = join(RACINE, 'outils', 'curation.ts')
const LOT = join(RACINE, 'curation', 's11-exemples-s4.json')

let dossier = ''

let parole = ''
const lancer = (...args: string[]) => {
  try {
    const env = { ...process.env, PAROLE_DE_CEDRIC: parole }
    return { code: 0, sortie: execFileSync(process.execPath, [TSX_CLI, OUTIL, ...args], { cwd: dossier, encoding: 'utf8', stdio: 'pipe', env }) }
  } catch (e) {
    const err = e as { status: number; stdout: string; stderr: string }
    return { code: err.status, sortie: err.stdout + err.stderr }
  }
}
const donnees = () => readFileSync(join(dossier, 'data', 'breweries.json'), 'utf8')

beforeEach(() => {
  parole = ''
  dossier = mkdtempSync(join(tmpdir(), 'curation-'))
  mkdirSync(join(dossier, 'data'))
  copyFileSync(join(RACINE, 'data', 'breweries.json'), join(dossier, 'data', 'breweries.json'))
  // Ce qu'« appliquer » tient à jour avec data/ (S811).
  for (const f of ['src/donnees-osm/noms-devenus.json', 'curation/noms-connus.json', 'curation/pages-reunies.json']) {
    mkdirSync(join(dossier, f, '..'), { recursive: true })
    copyFileSync(join(RACINE, f), join(dossier, f))
  }
})
afterEach(() => {
  rmSync(dossier, { recursive: true, force: true })
})

const empreinte = () => /Empreinte du lot : ([0-9a-f]{12})/.exec(lancer('diff', LOT).sortie)?.[1] ?? ''

/*
  Chaque lancement démarre tsx (≈ 0,65 s mesuré le 16/10). Les règles des
  numéros sont testées en pur (`lireNumeros`, curation-numeros.test.ts) :
  ici, un seul cas de chaque sortie suffit à prouver que l'outil s'en sert
  (revue lead S295 : ce test en lançait treize, 8 s). 30 s : marge de
  présentation, sans effet sur ce qui est vérifié.
*/
describe('l’outil n’écrit data/ qu’avec l’empreinte du lot lu (revue code S11)', { timeout: 30_000 }, () => {
  it('S300 CA4 : « diff » montre la fiche telle que la page la montrera, sous chaque numéro', () => {
    const r = lancer('diff', LOT)
    expect(r.code).toBe(0)
    expect(r.sortie).toContain('**Aperçu de la fiche**')
    expect(r.sortie).toContain('> - Ce qu’on peut y faire')
  })

  it('sans --ecrire, rien n’est écrit', () => {
    const avant = donnees()
    expect(lancer('appliquer', LOT, '1').code).toBe(0)
    expect(donnees()).toBe(avant)
  })

  it('une empreinte absente ou fausse refuse l’écriture', () => {
    const avant = donnees()
    expect(lancer('appliquer', LOT, '1', '--ecrire').code).toBe(1)
    expect(lancer('appliquer', LOT, '1', '--ecrire', '000000000000').code).toBe(1)
    expect(donnees()).toBe(avant)
  })

  it('des numéros mal écrits sont refusés, pas interprétés', () => {
    expect(lancer('appliquer', LOT, '0x1').code).toBe(2)
    // « 1 3 » au lieu de « 1,3 » n'appliquait que la 1, sans un mot (revue S12).
    expect(lancer('appliquer', LOT, '1', '3').code).toBe(2)
    // Une plage écrite par Cédric (S14) passe.
    expect(lancer('appliquer', LOT, '1-3').code).toBe(0)
  })

  it('« lot » ignore les candidats OSM bruts rangés dans curation/ (vu en S15 : il refusait de tourner)', () => {
    mkdirSync(join(dossier, 'curation'), { recursive: true })
    writeFileSync(join(dossier, 'curation', 'osm-2026-10-16.json'), JSON.stringify({ source: 'x', lu: '2026-10-16', requetes: 1, candidats: [] }))
    const r = lancer('lot', '3')
    expect(r.code).toBe(0)
    expect(r.sortie.trim().split('\n')).toHaveLength(3)
  })

  it('la découverte n’écrase jamais un lot existant, en attente de Cédric (revue code S15)', () => {
    mkdirSync(join(dossier, 'curation'), { recursive: true })
    const brut = join(dossier, 'curation', 'osm-2026-10-16.json')
    copyFileSync(join(RACINE, 'curation', 'osm-2026-10-16.json'), brut)
    const decouvrir = (...a: string[]) => {
      try {
        execFileSync(process.execPath, [TSX_CLI, join(RACINE, 'outils', 'decouverte.ts'), '--depuis', brut, ...a], { cwd: dossier, stdio: 'pipe' })
        return 0
      } catch (e) {
        return (e as { status: number }).status
      }
    }
    expect(decouvrir('--lot', 'essai')).toBe(0)
    const premier = readFileSync(join(dossier, 'curation', 'essai.json'), 'utf8')
    expect(decouvrir('--lot', 'essai')).not.toBe(0)
    expect(readFileSync(join(dossier, 'curation', 'essai.json'), 'utf8')).toBe(premier)
  })

  it('sans la parole de Cédric, rien n’est écrit (S230)', () => {
    const avant = donnees()
    expect(lancer('appliquer', LOT, '2', '--ecrire', empreinte()).code).toBe(1)
    expect(donnees()).toBe(avant)
  })

  it('avec la bonne empreinte, seule la fiche acceptée change, et l’accord est enregistré (S230)', () => {
    const e = empreinte()
    expect(e).toMatch(/^[0-9a-f]{12}$/)
    const avant = JSON.parse(donnees()) as Brasserie[]
    parole = 'j’accepte la 2'
    expect(lancer('appliquer', LOT, '2', '--ecrire', e).code).toBe(0)
    const fichiers = readdirSync(join(dossier, 'curation', 'accords'))
    expect(fichiers).toHaveLength(1)
    const accord = JSON.parse(readFileSync(join(dossier, 'curation', 'accords', fichiers[0] ?? ''), 'utf8')) as Record<string, unknown>
    expect(accord).toMatchObject({ lot: 's11-exemples-s4', empreinte: e, acceptees: [2], parole: 'j’accepte la 2' })
    const apres = JSON.parse(donnees()) as Brasserie[]
    expect(apres).toHaveLength(avant.length)
    apres.forEach((b, i) => {
      if (b.n === 'GreDam') expect(b.contact?.tel).toBe('04 78 33 84 95')
      else expect(b).toEqual(avant[i])
    })
  })

  it('S811 CA3 : un renommage écrit la table et la liste des noms avec data/', () => {
    const avant = (JSON.parse(donnees()) as Brasserie[]).find((b) => b.n === 'GreDam')
    if (avant === undefined) throw new Error('GreDam attendue')
    // La fiche nouvelle se relit en entier : ici, sans ses blocs datés.
    const fiche = Object.fromEntries(Object.entries(avant).filter(([k]) => !['id', 'verifieLe', 'contact', 'horaires', 'acces'].includes(k)))
    const lot = join(dossier, 'curation', 'renommer.json')
    const [ailleurs, sources] = ['Un nom d’essai', ['https://exemple.fr/']]
    writeFileSync(lot, JSON.stringify({
      lot: 'renommer',
      propositions: [],
      ajouts: [{ fiche: { ...fiche, n: ailleurs }, verifieLe: '2026-10-16', sources: [avant.src], extrait: 'x' }],
      retraits: [{ n: 'GreDam', devient: ailleurs, raison: 'nouveau nom', sources, verifieLe: '2026-10-16' }],
    }))
    const e = /Empreinte du lot : ([0-9a-f]{12})/.exec(lancer('diff', lot).sortie)?.[1] ?? ''
    parole = 'j’accepte 1 et 2'
    const r = lancer('appliquer', lot, '1,2', '--ecrire', e)
    expect(r.code, r.sortie).toBe(0)
    const lire = (f: string) => JSON.parse(readFileSync(join(dossier, f), 'utf8')) as Record<string, unknown>
    expect(lire('src/donnees-osm/noms-devenus.json')).toMatchObject({ GreDam: avant.id, Météor: '67-hochfelden-brasserie-meteor' })
    expect(lire('curation/noms-connus.json').noms).toEqual(expect.arrayContaining(['GreDam', ailleurs]))
  })

  it('S816 CA1 : une fiche réunie à une autre écrit la redirection de sa page', () => {
    const fiches = JSON.parse(donnees()) as Brasserie[]
    const ancienne = fiches.find((b) => b.n === 'GreDam')
    const cible = fiches.find((b) => b.id === '67-hochfelden-brasserie-meteor')
    const lot = join(dossier, 'curation', 'reunir.json')
    writeFileSync(lot, JSON.stringify({
      lot: 'reunir',
      propositions: [],
      retraits: [{ n: 'GreDam', devient: cible?.n, raison: 'même brasserie', sources: ['https://exemple.fr/'], verifieLe: '2026-10-16' }],
    }))
    const e = /Empreinte du lot : ([0-9a-f]{12})/.exec(lancer('diff', lot).sortie)?.[1] ?? ''
    parole = 'j’accepte 1'
    const r = lancer('appliquer', lot, '1', '--ecrire', e)
    expect(r.code, r.sortie).toBe(0)
    expect(JSON.parse(readFileSync(join(dossier, 'curation/pages-reunies.json'), 'utf8'))).toEqual({ [ancienne?.id ?? '']: cible?.id })
  })
})

describe('S804 (#618) : controler et trier, sans réseau', { timeout: 30_000 }, () => {
  const modele = sansChamps(LIGNES_REELLES[0], 'id', 'verifieLe', 'contact', 'horaires', 'acces', 'cuisine', 'fermee')
  const ajout = (n: string, src: string) => ({ fiche: { ...modele, n, src, coordPrecision: 'address' }, verifieLe: '2026-10-16', sources: [src], extrait: 'vente à la ferme' })
  let effacer: () => void = () => undefined
  afterEach(() => {
    effacer()
  })
  const essai = (lot: Record<string, unknown>, pages: Parameters<typeof dossierSansReseau>[1]) => {
    const d = dossierSansReseau({ 'data/breweries.json': LIGNES_REELLES.slice(0, 2), 'curation/dep-48.json': { lot: 'dep-48', propositions: [], ...lot } }, pages)
    effacer = d.effacer
    return d
  }

  it('CA5 : trier montre une ligne en écart que rien ne disait « ABSENT », et garde l’autre', () => {
    const d = essai(
      { ajouts: [ajout('Brasserie du Causse', 'https://causse.example/'), ajout('Brasserie du Gévaudan', 'https://gevaudan.example/')] },
      { 'https://causse.example/': { texte: 'vente à la ferme' }, 'https://gevaudan.example/': { status: 302, texte: '' } },
    )
    expect(d.lancer('curation.ts', 'trier').sortie).toContain('1 acceptées, 1 à montrer')
    const md = readFileSync(join(d.dossier, 'curation', 'decision-regle.md'), 'utf8')
    expect(md).toMatch(/\| dep-48 \| [0-9a-f]{12} \| 1 \| 1 \|/)
    expect(md).toContain('| dep-48 | 2 | Brasserie du Gévaudan | controler signale un écart |')
  })

  it('S415 CA4 : la visite se relit sur sa page ; absente, ou coupée d’une phrase qui la nie, c’est un écart', () => {
    const src = 'https://causse.example/'
    const visite = { possible: 'oui', extrait: 'visite le samedi', source: src, verifieLe: '2026-10-16' }
    const proposition = { n: LIGNES_REELLES[0].n, changements: { visite }, verifieLe: '2026-10-16', sources: [src], extrait: 'visite le samedi' }
    const nouvelle = ajout('Brasserie du Causse', src)
    for (const [page, attendu] of [['<p>vente à la ferme</p><p>Une visite le samedi.</p>', 'trouvée'], ['<p>vente à la ferme</p><p>Pas de visite le samedi.</p>', 'CONTREDITE'], ['<p>vente à la ferme</p>', 'ABSENTE']] as const) {
      const d = essai({ propositions: [proposition], ajouts: [{ ...nouvelle, fiche: { ...nouvelle.fiche, visite } }] }, { [src]: { texte: page } })
      const r = d.lancer('curation.ts', 'controler', 'curation/dep-48.json')
      expect(r.sortie).toContain(`1. ${LIGNES_REELLES[0].n} — visite sur ${src} : ${attendu}`)
      expect(r.sortie).toContain(`2. Brasserie du Causse — visite sur ${src} : ${attendu}`)
      expect(r.code, attendu).toBe(attendu === 'trouvée' ? 0 : 1)
      d.effacer()
    }
  })

  it('S415 : la règle juge la phrase entière de la page, pas l’extrait seul', () => {
    const e = 'visite sur rendez-vous'
    const lit = (page: string, possible: 'oui' | 'sur-reservation' | 'non' = 'sur-reservation', extrait = e) => ecartDeVisite({ possible, extrait }, page)
    expect(lit('<p>Aucune visite sur rendez-vous.</p>')).toBe('CONTREDITE par sa phrase')
    expect(lit('<p>Visite sur rendez-vous suspendue.</p>')).toBe('CONTREDITE par sa phrase')
    expect(lit('<p>Aucune\n <b>visite</b> sur rendez&#8209;vous.</p>')).toBe('CONTREDITE par sa phrase')
    expect(lit('<p>Visite sur rendez-vous.</p><p>Groupes : visite sur rendez-vous par 10 personnes minimum.</p>')).toBe('CONTREDITE par sa phrase')
    expect(lit('<p>Pas de visite le dimanche.</p>', 'non', 'Pas de visite')).toBe('CONTREDITE par sa phrase')
    expect(lit('<p>Vente à la ferme</p>')).toBe('ABSENTE')
    // S814 (#654) : un <br> ne sépare pas la visite de sa condition.
    expect(lit('<p>Visite sur rendez-vous<br>pour les groupes</p>')).toBe('CONTREDITE par sa phrase')
    // Ni lue d'un trait : la réservation de la ligne suivante est celle d'autre chose (revue adverse).
    expect(lit('<p>Visite le samedi<br>Vente sur rendez-vous</p>', 'sur-reservation', 'Visite le samedi Vente sur rendez-vous')).toBe('CONTREDITE par sa phrase')
    expect(lit('<p>Pas de parking.</p><p>Une visite sur rendez-vous, le samedi.</p><p>Boutique fermée.</p>')).toBeUndefined()
    // Un extrait de deux phrases, et le texte rendu sans balises, une ligne par bloc.
    expect(lit('<p>Nous brassons le week-end. Des visites sont\norganisées sur RDV à ces moments-là. La vente aussi.</p>', 'sur-reservation', 'le week-end. Des visites sont organisées sur RDV à ces moments-là.')).toBeUndefined()
    expect(lit('Pas de bar\nVisite sur rendez-vous\nFermée le lundi')).toBeUndefined()
  })

  it('CA5 : un lot que « tout accepter » casserait est montré en entier', () => {
    const d = essai({ ajouts: [ajout(LIGNES_REELLES[0].n, 'https://causse.example/')] }, { 'https://causse.example/': { texte: 'vente à la ferme' } })
    d.lancer('curation.ts', 'trier')
    expect(readFileSync(join(d.dossier, 'curation', 'decision-regle.md'), 'utf8')).toContain('controler : tout accepter échouerait')
  })

  it('CA6 : les pages d’un retrait s’ouvrent ; celle qui ne répond pas est un écart', () => {
    const retraits = [{ n: LIGNES_REELLES[0].n, raison: 'aucune trace', sources: ['https://registre.example/a', 'https://registre.example/b'], verifieLe: '2026-10-16' }]
    const d = essai({ retraits }, { 'https://registre.example/a': { texte: 'rien' }, 'https://registre.example/b': { status: 404, texte: '' } })
    const r = d.lancer('curation.ts', 'controler', 'curation/dep-48.json')
    expect(r.code).toBe(1)
    expect(r.sortie).toContain(`1. ${LIGNES_REELLES[0].n} (retrait) — https://registre.example/a : 200`)
    expect(r.sortie).toContain('https://registre.example/b : 404')
    expect(r.erreurs).toContain('1 écart(s)')
  })

  it('CA7 : un signalement d’avant un déménagement rend la fiche, et dit que la commune a changé', () => {
    const { n, c } = LIGNES_REELLES[0]
    const d = essai({}, {})
    const r = d.lancer('curation.ts', 'signalement', `Signalement : ${n} (Ailleurs)`)
    expect(r.code).toBe(0)
    expect(r.sortie.trim()).toBe(n)
    expect(r.erreurs).toContain(`la fiche est à ${c}`)
    expect(d.lancer('curation.ts', 'signalement', `Signalement : ${n} (${c})`).erreurs).not.toContain('attention')
  })
})
