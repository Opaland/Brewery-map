import { describe, expect, it } from 'vitest'
import { couper, planTournee } from '../../src/core/image-tournee'

/** S34 — l'image de la tournée ne dit que les étapes, jamais le départ. */
describe('image de la tournée (S34)', () => {
  const etapes = [
    { nom: 'Caribrew', commune: 'Soucieu-en-Jarrest', departement: '69' },
    { nom: 'Tom & Co', commune: 'Lyon', departement: '69' },
  ]

  it('ne porte que la marque, les étapes numérotées, l’adresse de l’application et la mention sanitaire (S404)', () => {
    const plan = planTournee(etapes)
    expect(plan.textes.map((t) => t.texte)).toEqual([
      'Ma tournée',
      '1. Caribrew',
      'Soucieu-en-Jarrest (69)',
      '2. Tom & Co',
      'Lyon (69)',
      'Mousse de Poche',
      'opaland.github.io/Brewery-map',
      'L’abus d’alcool est dangereux pour la santé, à consommer avec modération.',
    ])
  })

  it('S404 : la mention sanitaire est la dernière ligne, sous l’adresse', () => {
    const plan = planTournee([...etapes, ...etapes])
    const mention = plan.textes.find((t) => t.role === 'mention')
    const adresse = plan.textes.find((t) => t.role === 'adresse')
    expect(mention?.texte).toBe('L’abus d’alcool est dangereux pour la santé, à consommer avec modération.')
    expect(mention?.y ?? 0).toBeGreaterThan((adresse?.y ?? Infinity) + 30)
    expect(plan.textes.at(-1)).toBe(mention)
  })

  it('aucun texte ne parle du départ ni d’une distance', () => {
    const tout = planTournee(etapes).textes.map((t) => t.texte).join(' ')
    expect(tout).not.toMatch(/départ|km|position|autour/i)
  })

  it('quatre étapes (le plafond de la tournée) tiennent dans l’image, marges comprises', () => {
    const plan = planTournee([...etapes, ...etapes])
    for (const t of plan.textes) {
      expect(t.x).toBeGreaterThanOrEqual(96)
      expect(t.x + t.largeurMax).toBeLessThanOrEqual(plan.largeur - 96)
      expect(t.y).toBeLessThanOrEqual(plan.hauteur - 60)
    }
    const etapesY = plan.textes.filter((t) => t.role === 'lieu').map((t) => t.y)
    const marque = plan.textes.find((t) => t.role === 'marque')?.y ?? 0
    expect(Math.max(...etapesY)).toBeLessThan(marque - 60)
  })

  it('un nom trop long est coupé, avec des points de suspension', () => {
    const long = 'Brasserie artisanale de la vallée du Gier et des monts du Pilat réunis'
    expect(couper(long, 28)).toBe('Brasserie artisanale de la…')
    expect(couper('Court', 28)).toBe('Court')
    const plan = planTournee([{ nom: long, commune: 'Rive-de-Gier', departement: '42' }, etapes[0]])
    expect(plan.textes[1].texte.length).toBeLessThanOrEqual(31)
  })
})
