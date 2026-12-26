import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { lireRefus } from '../../outils/refus-ia'

// S451 (#425), revue adverse : le branchement et l'historique du 25/12.
describe('lireRefus (S451)', () => {
  it('lit l’historique et les fichiers de relecture du dépôt', () => {
    expect(lireRefus('categories').get('Brasserie Les Dameuses')).toBe('2026-12-25')
    expect(lireRefus('bieres').get('Bière des Frères Clavel')).toBe('2026-12-25')
    expect(lireRefus('bieres').has('Brasserie Cabule')).toBe(false)
  })

  it.each(['relecture-ia', 'bieres-ia'])('outils/%s.ts choisit ses fiches d’après les refus', (outil) => {
    expect(readFileSync(`outils/${outil}.ts`, 'utf8')).toMatch(/fiches\w+\(v\.brasseries, undefined, lireRefus\('\w+'\)\)/)
  })

  it('chaque fichier de curation/refus-ia porte sa date, son origine et des noms de fiches', () => {
    const noms = new Set((JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { n: string }[]).map((b) => b.n))
    for (const f of readdirSync('curation/refus-ia')) {
      const x = JSON.parse(readFileSync(`curation/refus-ia/${f}`, 'utf8')) as { date: string; origine: string; refus: { n: string; raison: string }[] }
      expect(f).toMatch(new RegExp(`^(categories|bieres)-${x.date}\\.json$`))
      expect(x.origine).not.toBe('')
      for (const r of x.refus) expect(noms.has(r.n) && r.raison !== '', r.n).toBe(true)
    }
  })
})
