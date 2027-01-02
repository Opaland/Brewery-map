import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ArretsDeTournee } from '../../src/ArretProche'
import { arretDeLaFiche, type ArretsParFiche, metresAffiches } from '../../src/core/arrets'
import type { Brasserie } from '../../src/core/schema'
import fichier from '../../src/donnees-transport/arrets.json'
import donnees from '../../data/breweries.json'

const fiches = donnees as unknown as Brasserie[]
const arrets = fichier.fiches as unknown as ArretsParFiche
const avec = fiches.filter((b) => arretDeLaFiche(arrets, b) !== undefined).slice(0, 2)
const sans = fiches.find((b) => arretDeLaFiche(arrets, b) === undefined) as Brasserie
const rendu = (etapes: readonly Brasserie[]) => renderToStaticMarkup(createElement(ArretsDeTournee, { etapes }))

describe('S819 : les arrêts des étapes de la tournée', () => {
  it('nomme chaque étape qui en a un, avec l’arrêt et la distance, et tait les autres', () => {
    const html = rendu([...avec.slice(0, 1), sans, ...avec.slice(1)])
    for (const b of avec) {
      const a = arretDeLaFiche(arrets, b)
      expect(html).toContain(`<li data-etape="${b.n.replaceAll("'", '&#x27;')}">`)
      expect(html).toContain(`environ ${String(metresAffiches(a?.metres ?? 0))} m`)
    }
    expect(html.match(/<li /g)).toHaveLength(2)
    expect(html).toContain('Une étape absente de cette liste peut quand même en avoir un')
    expect(html).toContain('Licence Ouverte 2.0')
  })

  it('aucune étape avec arrêt : le dit, sans conclure qu’il n’y en a pas', () => {
    const html = rendu([sans])
    expect(html).toContain('Aucun arrêt de transport retenu à 500 m de ces étapes')
    expect(html).not.toContain('<li ')
    expect(rendu([])).toBe('')
  })

  it('toutes les étapes listées : rien à dire des absentes', () => {
    expect(rendu(avec)).not.toContain('Une étape absente')
  })
})
