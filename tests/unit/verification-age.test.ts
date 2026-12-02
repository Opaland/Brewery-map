import { describe, expect, it } from 'vitest'
import { cookiesRendus, reponseVerificationAge } from '../../src/core/verification-age'

/** Le formulaire de l'extension « Age Gate », tel que le sert biere-leman.com le 02/12 (S386). */
const AGE_GATE = `<html><head><title>Vérification de l’âge - Brasserie du Léman</title></head><body>
<form method="post" class="age-gate-form">
<h2>ES-TU MAJEUR•E ?</h2>
<input type="hidden" name="age_gate[age]" value="U0TvG9/DUJHIudJqULEuUg==" />
<input type="hidden" name="age_gate[lang]" value="fr" />
<input type="checkbox" class="age-gate-remember-field" name="age_gate[remember]" value="1"  checked='checked' />
<button type="submit" class="age-gate-submit age-gate-submit-yes" data-submit="yes" value="1" name="age_gate[confirm]">+18</button>
<button class="age-gate-submit age-gate-submit-no" data-submit="no" value="0" name="age_gate[confirm]" type="submit">-18</button>
</form></body></html>`

describe('reponseVerificationAge (S386, Cédric le 02/12)', () => {
  it('répond « +18 » au formulaire Age Gate, avec ses champs cachés', () => {
    const r = reponseVerificationAge(AGE_GATE)
    expect(r).not.toBeNull()
    expect(Object.fromEntries(r ?? [])).toEqual({
      'age_gate[age]': 'U0TvG9/DUJHIudJqULEuUg==',
      'age_gate[lang]': 'fr',
      'age_gate[remember]': '1',
      'age_gate[confirm]': '1',
    })
  })
  it('rien pour une page ordinaire, ni pour un formulaire sans bouton « oui »', () => {
    expect(reponseVerificationAge('<html><body><h2>Horaires du Magasin</h2><form method="post"><input name="q"></form></body></html>')).toBeNull()
    const sansOui = AGE_GATE.replace(/<button type="submit" class="age-gate-submit age-gate-submit-yes"[^>]*>\+18<\/button>/, '')
    expect(reponseVerificationAge(sansOui)).toBeNull()
  })
  it('une case « se souvenir » non cochée n’est pas envoyée', () => {
    const r = reponseVerificationAge(AGE_GATE.replace(" checked='checked'", ''))
    expect(r?.has('age_gate[remember]')).toBe(false)
  })
})

describe('cookiesRendus (S386)', () => {
  it('garde « nom=valeur » de chaque Set-Cookie, sans ses attributs', () => {
    expect(cookiesRendus(['age_gate=18; expires=Thu, 01 Jan 2027 00:00:00 GMT; path=/', 'PHPSESSID=abc; path=/; HttpOnly'])).toBe('age_gate=18; PHPSESSID=abc')
    expect(cookiesRendus([])).toBe('')
  })
})
