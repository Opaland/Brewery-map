import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { moduleDuMotDuMois } from '../../build/mot-du-mois.ts'
import { motDuMoisPublie } from '../../src/core/mot-du-mois'
import { MENTION_SANITAIRE } from '../../src/core/registre-evin'

/** S381 (#324) : le dernier mot du mois accepté, et lui seul, entre dans la page. */

const fichier = (mois: string, autre: Record<string, unknown> = {}) => ({
  mois,
  genereLe: `${mois}-04T13:54:23.581Z`,
  modele: 'claude-test-1',
  redigePar: 'IA (Claude), relu par Cédric avant toute publication',
  texte: `Le mot de ${mois}.\n\nSecond paragraphe. ${MENTION_SANITAIRE}`,
  verifie: true,
  ecartsRestants: { nombres: [], noms: [] },
  faits: { mois },
  usage: { requetes: 1, jetonsEntree: 10, jetonsSortie: 10, jetonsCacheLus: 0, coutUsd: 0.01 },
  ...autre,
})
const nomme = (contenu: ReturnType<typeof fichier>) => ({ nom: `mot-du-mois-${contenu.mois}.json`, contenu })

describe('S381 : le mot du mois publié', () => {
  it('CA1 : le mois le plus récent, quel que soit l’ordre des fichiers', () => {
    const r = motDuMoisPublie([nomme(fichier('2026-12')), nomme(fichier('2027-01')), nomme(fichier('2026-11'))])
    expect(r?.mois).toBe('2027-01')
  })
  it('CA1 : un fichier non vérifié, ou avec un écart, n’est jamais retenu', () => {
    const r = motDuMoisPublie([
      nomme(fichier('2026-12')),
      nomme(fichier('2027-01', { verifie: false })),
      nomme(fichier('2027-02', { ecartsRestants: { nombres: ['12'], noms: [] } })),
      nomme(fichier('2027-03', { ecartsRestants: { nombres: [], noms: ['Brasserie X'] } })),
    ])
    expect(r?.mois).toBe('2026-12')
  })
  it('CA1 : un texte que la grille « Loi Évin » refuse n’est jamais retenu (revue adverse)', () => {
    const r = motDuMoisPublie([
      nomme(fichier('2026-12')),
      nomme(fichier('2027-01', { texte: `Levez un verre ! ${MENTION_SANITAIRE}` })),
      nomme(fichier('2027-02', { texte: 'Un mot sans la mention sanitaire.' })),
    ])
    expect(r?.mois).toBe('2026-12')
  })
  it('CA1 : le nom d’une brasserie des faits n’est pas jugé par la grille', () => {
    const faits = { mois: '2027-01', fichesEnTout: 1, departementsEnTout: 1, nouveautes: [], fichesDuMois: [{ nom: 'La Fête des Bières', commune: 'Lyon', departement: '69' }], fichesDuMoisEnTout: 1 }
    const r = motDuMoisPublie([nomme(fichier('2027-01', { faits, texte: `Bienvenue à La Fête des Bières. ${MENTION_SANITAIRE}` }))])
    expect(r?.mois).toBe('2027-01')
  })
  it('CA1 : sans fichier retenu, rien', () => {
    expect(motDuMoisPublie([])).toBeNull()
    expect(motDuMoisPublie([nomme(fichier('2027-01', { verifie: false }))])).toBeNull()
  })
  it('CA2 : un fichier invalide fait échouer, en le nommant', () => {
    expect(() => motDuMoisPublie([{ nom: 'mot-du-mois-2026-12.json', contenu: { mois: '2026-12' } }])).toThrow(/mot-du-mois-2026-12\.json/)
  })
  it('CA2 : un fichier dont le nom ne dit pas son mois fait échouer', () => {
    expect(() => motDuMoisPublie([{ nom: 'mot-du-mois-2026-11.json', contenu: fichier('2026-12') }])).toThrow(/mot-du-mois-2026-11\.json/)
  })
  it('CA3 : seuls le mois, la date de rédaction et le texte', () => {
    const r = motDuMoisPublie([nomme(fichier('2026-12'))])
    expect(r).toEqual({ mois: '2026-12', redigeLe: '2026-12-04', texte: `Le mot de 2026-12.\n\nSecond paragraphe. ${MENTION_SANITAIRE}` })
  })
})

describe('S381 : le module rendu par le build', () => {
  const dossier = () => {
    const d = mkdtempSync(join(tmpdir(), 'mot-du-mois-'))
    mkdirSync(join(d, 'curation/ia'), { recursive: true })
    return d
  }
  it('CA3 : le module ne porte ni le modèle, ni l’usage, ni les faits', () => {
    const d = dossier()
    writeFileSync(join(d, 'curation/ia/mot-du-mois-2026-12.json'), JSON.stringify(fichier('2026-12')))
    // Un autre fichier de l'IA (une grille d'horaires) n'est pas un mot du mois.
    writeFileSync(join(d, 'curation/ia/grilles-2026-12.json'), '{"autre":true}')
    const code = moduleDuMotDuMois(join(d, 'curation/ia'))
    expect(code).toContain('Le mot de 2026-12.')
    for (const absent of ['claude-test-1', 'coutUsd', 'jetons', 'faits', 'genereLe', 'redigePar']) expect(code, absent).not.toContain(absent)
  })
  it('sans dossier ni fichier, le module rend null', () => {
    const d = dossier()
    expect(moduleDuMotDuMois(join(d, 'curation/ia'))).toBe('export default null')
    expect(moduleDuMotDuMois(join(d, 'absent'))).toBe('export default null')
  })
  it('CA2 : un JSON illisible fait échouer, en le nommant', () => {
    const d = dossier()
    writeFileSync(join(d, 'curation/ia/mot-du-mois-2027-01.json'), '{ pas du JSON')
    expect(() => moduleDuMotDuMois(join(d, 'curation/ia'))).toThrow(/mot-du-mois-2027-01\.json/)
  })
  it('les fichiers réels se construisent ; décembre 2026, d’avant la grille, n’entre pas dans la page', () => {
    // Pas de mois figé : le prochain mot accepté changera ce que le module rend.
    const code = moduleDuMotDuMois('curation/ia')
    expect(code).not.toContain('levez un verre')
    expect(code).not.toContain('"mois":"2026-12"')
  })
})

describe('S381 : le mot est branché dans « Quoi de neuf ? » (revue adverse, Emma)', () => {
  // Aucun mot publiable aujourd'hui (décembre est d'avant la grille) : un e2e
  // ne verrait rien. On tient donc le branchement dans le source même.
  it('App.tsx lit le module du build et rend le composant dans le bloc', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain("import motDuMois from 'virtual:mot-du-mois'")
    const bloc = /data-testid="quoi-de-neuf"[\s\S]*?<\/details>/.exec(app)?.[0] ?? ''
    expect(bloc).toContain('<MotDuMois mot={motDuMois} />')
  })
  it('le plugin est dans la configuration de Vite', () => {
    expect(readFileSync('vite.config.ts', 'utf8')).toMatch(/plugins: \[[^\]]*motDuMois\(\)/)
  })
})
