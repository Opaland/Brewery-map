import { describe, expect, it } from 'vitest'
import { ecranDeLEtat, etatDEcran, etatDeFiche, ficheDeLEtat, gesteDEcran, gesteHistorique } from '../../src/core/retour'

describe('le geste « retour » referme la fiche (S435)', () => {
  const sansLien = { lienDansLAdresse: false }

  it('une première fiche pousse une entrée', () => {
    expect(gesteHistorique({ selection: 'A', ficheDeLEntree: undefined, ...sansLien })).toBe('pousser')
  })

  it('une autre fiche remplace l’entrée, la même ne fait rien', () => {
    expect(gesteHistorique({ selection: 'B', ficheDeLEntree: 'A', ...sansLien })).toBe('remplacer')
    expect(gesteHistorique({ selection: 'A', ficheDeLEntree: 'A', ...sansLien })).toBe('rien')
  })

  it('refermer par l’écran recule, seulement si l’entrée est celle d’une fiche', () => {
    expect(gesteHistorique({ selection: null, ficheDeLEntree: 'A', ...sansLien })).toBe('reculer')
    expect(gesteHistorique({ selection: null, ficheDeLEntree: undefined, ...sansLien })).toBe('rien')
  })

  it('au montage, une entrée de fiche sans fiche s’oublie : reculer ferait quitter la page rechargée', () => {
    expect(gesteHistorique({ selection: null, ficheDeLEntree: 'A', ...sansLien, auMontage: true })).toBe('oublier')
    expect(gesteHistorique({ selection: null, ficheDeLEntree: undefined, ...sansLien, auMontage: true })).toBe('rien')
  })

  it('un lien partagé dans l’adresse : l’historique n’est jamais touché', () => {
    for (const selection of ['A', null])
      for (const ficheDeLEntree of ['A', 'B', undefined])
        for (const auMontage of [true, false])
          expect(gesteHistorique({ selection, ficheDeLEntree, lienDansLAdresse: true, auMontage })).toBe('rien')
  })

  it('l’état ne porte que le nom', () => {
    expect(etatDeFiche('Ninkasi')).toEqual({ fiche: 'Ninkasi' })
  })

  it('un état venu d’ailleurs ne donne pas de fiche', () => {
    for (const etat of [null, undefined, 'A', 3, {}, { fiche: 3 }, { fiche: '' }, []]) expect(ficheDeLEtat(etat)).toBeUndefined()
    expect(ficheDeLEtat({ fiche: 'A', autre: 1 })).toBe('A')
  })
})

describe('les écrans du téléphone dans l’historique (S495)', () => {
  it('la carte ou le carnet pousse une entrée ; passer de l’un à l’autre la remplace', () => {
    expect(gesteDEcran('carte', undefined)).toBe('pousser')
    expect(gesteDEcran('carnet', 'carte')).toBe('remplacer')
    expect(gesteDEcran('carte', 'carnet')).toBe('remplacer')
  })
  it('revenir à la liste recule, seulement si l’entrée courante est celle d’un écran', () => {
    expect(gesteDEcran('liste', 'carte')).toBe('reculer')
    expect(gesteDEcran('liste', undefined)).toBe('rien')
  })
  it('un état venu d’ailleurs, ou celui d’une fiche, ne donne pas d’écran', () => {
    for (const etat of [null, undefined, 'carte', 3, {}, { ecran: 'liste' }, { ecran: 'ailleurs' }, { fiche: 'A' }, []]) expect(ecranDeLEtat(etat)).toBeUndefined()
    expect(ecranDeLEtat(etatDEcran('carte'))).toBe('carte')
    expect(ecranDeLEtat({ ecran: 'carnet', autre: 1 })).toBe('carnet')
  })
})

