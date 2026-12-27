import { readdirSync, readFileSync } from 'node:fs'
import { changementsParMois, pagesDesNouveautes, type AccordDuMois, type LotLu } from '../src/core/changements.ts'
import type { Brasserie } from '../src/core/schema.ts'

const lire = (chemin: string): unknown => JSON.parse(readFileSync(chemin, 'utf8'))

/** Les accords de `curation/accords/` et leur lot. Un accord sans lot arrête le build : la garde de `data/` le refuserait aussi. */
export function accordsDuDepot(): AccordDuMois[] {
  const lots = new Map<string, LotLu>()
  for (const f of readdirSync('curation').filter((x) => x.endsWith('.json') && !x.startsWith('osm-'))) {
    const j = lire(`curation/${f}`) as { lot?: unknown } | null
    if (typeof j?.lot === 'string') lots.set(j.lot, j as unknown as LotLu)
  }
  return readdirSync('curation/accords')
    .filter((f) => f.endsWith('.json'))
    .map((nom) => {
      const a = lire(`curation/accords/${nom}`) as { lot: string; acceptees: number[] }
      const lot = lots.get(a.lot)
      if (lot === undefined) throw new Error(`${nom} : lot « ${a.lot} » introuvable dans curation/`)
      return { nom, acceptees: a.acceptees, lot }
    })
}

/** Les pages des nouveautés (S617), pour le build et le plan du site. */
export function nouveautesDuDepot(fiches: readonly Brasserie[]): ReturnType<typeof pagesDesNouveautes> {
  return pagesDesNouveautes(changementsParMois(accordsDuDepot(), fiches))
}
