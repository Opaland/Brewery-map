/**
 * S269 — les fiches nouvelles des lots départementaux placées au centre de
 * leur commune passent en précision `centre` (S268), avec leur requête de
 * commune parmi leurs sources, quand l'IGN confirme le point.
 *
 *   npx tsx outils/centres-ajouts.ts 14 27 50 61 76
 *
 * Réécrit `curation/dep-<dép.>.json`. Une fiche dont l'IGN ne confirme pas
 * le point reste `commune`, et l'outil le dit. Seuls des noms de commune
 * partent au géocodeur.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { centreConfirme } from '../src/core/candidats'
import { lireLot, type Lot } from '../src/core/curation'
import { geocoder } from './geocodeur'

function exigerValide(lot: unknown, quoi: string): asserts lot is Lot {
  const lu = lireLot(lot, '9999-12-31')
  if (lu.ok) return
  console.error(`${quoi} :\n${lu.erreurs.join('\n')}`)
  process.exit(1)
}

const deps = process.argv.slice(2)
if (deps.length === 0) {
  console.error('usage : npx tsx outils/centres-ajouts.ts <dép.> [<dép.> …]')
  process.exit(2)
}
for (const dep of deps) {
  const chemin = `curation/dep-${dep}.json`
  // Validé avant la première requête (S789) ; écrit ensuite tel que lu, sans que le schéma en change l'ordre.
  const lot: unknown = JSON.parse(readFileSync(chemin, 'utf8'))
  exigerValide(lot, `${chemin} invalide`)
  let passees = 0
  for (const a of lot.ajouts ?? []) {
    if (a.fiche.coordPrecision !== 'commune') continue
    const { url, reponse } = await geocoder({ q: a.fiche.c, type: 'municipality' })
    if (!centreConfirme(reponse, a.fiche, a.fiche)) {
      console.log(`${dep} — ${a.fiche.n} (${a.fiche.c}) : l'IGN ne confirme pas le point, reste « commune »`)
      continue
    }
    a.fiche.coordPrecision = 'centre'
    if (!a.sources.includes(url)) a.sources.push(url)
    passees++
  }
  exigerValide(lot, `${chemin} invalide après réécriture`)
  writeFileSync(chemin, `${JSON.stringify(lot, null, 1)}\n`)
  console.log(`${chemin} : ${String(passees)} fiche(s) au centre IGN`)
}
