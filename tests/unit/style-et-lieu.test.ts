import { describe, expect, it } from 'vitest'
import { styleEtLieu } from '../../src/core/style-et-lieu'

describe('un style et un lieu tapés ensemble (S764)', () => {
  it.each([
    ['blonde Lyon', 'blonde', 'Lyon'],
    ['Lyon ipa', 'ipa', 'Lyon'],
    ['une ipa à Lyon', 'ipa', 'Lyon'],
    ['bière blonde près de Lyon', 'blonde', 'Lyon'],
    ['brasserie ipa Lyon', 'ipa', 'Lyon'],
    ['où boire une ipa à Lyon', 'ipa', 'Lyon'],
    ['bière blanche de Lille', 'blanche', 'Lille'],
    ['bière sans alcool à Lyon', 'sans-alcool', 'Lyon'],
    ['0 % Lyon', 'sans-alcool', 'Lyon'],
    ['pale ale Lyon', 'pale-ale', 'Lyon'],
    ['ipa près du Mans', 'ipa', 'Le Mans'],
    ['stout la Rochelle', 'stout', 'la Rochelle'],
    ['ipa Lille 59', 'ipa', 'Lille 59'],
    ['ipa 07', 'ipa', '07'],
    ['ipa dans l’Ardèche', 'ipa', 'l’Ardèche'],
    ['wheat beer near Lyon', 'blanche', 'Lyon'],
    ['an ipa in Lyon', 'ipa', 'Lyon'],
    ['stout around Lyon', 'stout', 'Lyon'],
    ['the best ipa in Lyon', 'ipa', 'Lyon'],
    ['craft ipa Lyon', 'ipa', 'Lyon'],
    ['la meilleure ipa de Lyon', 'ipa', 'Lyon'],
    ['La Rochelle blonde', 'blonde', 'La Rochelle'],
    ['Le Mans ipa', 'ipa', 'Le Mans'],
    ['blonde-Lyon', 'blonde', 'Lyon'],
    ['blonde, Lyon', 'blonde', 'Lyon'],
    ['ipa/Lyon', 'ipa', 'Lyon'],
    ['ipa - Lyon', 'ipa', 'Lyon'],
    ['ipa Saint-Étienne', 'ipa', 'Saint-Étienne'],
    ['ipa au Mans', 'ipa', 'Le Mans'],
    ['ipa du Mans', 'ipa', 'Le Mans'],
    ['ipa aux Sables d’Olonne', 'ipa', 'Les Sables d’Olonne'],
    ['ipa Paris 11e', 'ipa', 'Paris'],
    ['ipa Lyon 3ème', 'ipa', 'Lyon'],
  ])('« %s »', (texte, type, lieu) => {
    const lu = styleEtLieu(texte)
    expect(lu?.type).toBe(type)
    expect(lu?.lieu.formes[0]).toBe(lieu)
  })
  it('« près de » dit une ville, « dans » ou rien peut dire un département', () => {
    expect(styleEtLieu('ipa près de Vienne')?.lieu.departement).toBe(false)
    expect(styleEtLieu('ipa Ardèche')?.lieu.departement).toBe(true)
    expect(styleEtLieu('ipa dans l’Ardèche')?.lieu.formes).toContain('Ardèche')
    // « In » vaut « à » et « dans ».
    expect(styleEtLieu('ipa in Ardèche')?.lieu).toEqual({ formes: ['Ardèche'], departement: true, sur: true })
  })
  it.each(['ipa', 'pale ale', 'double ipa', 'bière blonde', 'sans alcool', 'Lyon', 'près de Lyon', 'La Rochelle', 'Ninkasi', 'ipa bio', 'blonde forte', 'ipa pression', 'ipa autour de moi', 'ipa près de moi', 'blonde à emporter', 'ipa aux alentours', 'ipa au marché', 'ipa en Bretagne', 'ipa in Corsica', 'ipa Corse', 'blonde cassis', 'blanche cerise', 'ipa rouge', 'ipa blonde', ''])(
    '« %s » n’en est pas un',
    (texte) => {
      expect(styleEtLieu(texte)).toBeUndefined()
    },
  )
})
