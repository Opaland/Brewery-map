import { describe, expect, it } from 'vitest'
import { lieuTape } from '../../src/core/tournures'

describe('les tournures autour d’un lieu (S622)', () => {
  it.each([
    ['près de Lyon', ['Lyon']],
    ['Pres de lyon ', ['lyon']],
    ['près Lyon', ['Lyon']],
    ['proche Lyon', ['Lyon']],
    ['autour d’Annecy', ['Annecy']],
    ["près d'Annecy", ['Annecy']],
    ['à côté de Lille', ['Lille']],
    ['à proximité de Lyon', ['Lyon']],
    ['aux environs de Lyon', ['Lyon']],
    ['Lyon et alentours', ['Lyon']],
    ['Lyon centre', ['Lyon']],
    ['brasserie à Lyon', ['Lyon']],
    ['une brasserie sympa près de Lyon', ['Lyon']],
    ['bar sympa Lille', ['Lille']],
    ['où boire une bière à Lyon', ['Lyon']],
    ['brewery in Lyon', ['Lyon']],
    ['beer near Lyon', ['Lyon']],
    ['brasserie au Mans', ['Le Mans', 'Mans']],
    ['près du Mans', ['Le Mans', 'Mans']],
    ['à La Rochelle', ['La Rochelle', 'Rochelle']],
    ['une brasserie à la Rochelle', ['la Rochelle', 'Rochelle']],
  ])('%s', (texte, formes) => {
    expect(lieuTape(texte).formes).toEqual(formes)
  })
  it.each(['Lyon', 'La Rochelle', 'Le Mans', 'Les Sables', 'brasserie', 'Brasseries', 'Presles', 'Ninkasi', 'Enghien', 'autour', 'autour de moi', 'près de moi', 'à côté de chez moi', 'près d’ici', 'près de la gare', 'à emporter', 'sur place', ''])(
    '« %s » n’en est pas une',
    (texte) => {
      expect(lieuTape(texte).formes).toEqual([])
    },
  )
  it('un département se lit après « dans » ou un mot du métier, pas après « près de »', () => {
    expect(lieuTape('brasserie dans le Morbihan')).toEqual({ formes: ['le Morbihan', 'Morbihan'], departement: true, sur: false })
    expect(lieuTape('brasseries Ardèche')).toEqual({ formes: ['Ardèche'], departement: true, sur: false })
    expect(lieuTape('en Ardèche').departement).toBe(true)
    // Vienne près de Lyon, pas la Vienne (Marie, relecture adverse).
    for (const t of ['près de Vienne', 'à Vienne', 'Vienne et alentours', 'Vienne centre']) {
      expect(lieuTape(t), t).toEqual({ formes: ['Vienne'], departement: false, sur: true })
    }
  })
})
