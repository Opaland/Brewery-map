import { describe, expect, it, vi } from 'vitest'
import { cookiesRendus, reponseVerificationAge } from '../../outils/verification-age'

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
  it('envoie tous les champs nommés du formulaire, comme un navigateur (S423, brasserie-respekt.fr le 09/12)', () => {
    const respekt = `<form method="post" action="https://brasserie-respekt.fr" class="age-gate-form">
<input type="checkbox" name="age_gate[remember]" value="1" checked="checked"  />
<input type="hidden" name="age_gate[age]" value="TVRnPQ==" />
<input type="hidden" name="action" value="age_gate_submit" />
<input type="hidden"  name="age_gate[nonce]" value="1cd939173b" />
<input type="hidden" name="_wp_http_referer" value="/" />
<input type="hidden" name="confirm_action" value="0" />
<button type="submit" value="0" name="age_gate[confirm]" class="age-gate-submit-no">Non</button>
<button type="submit" value="1" name="age_gate[confirm]" class="age-gate-submit-yes">Oui</button>
</form>`
    expect(Object.fromEntries(reponseVerificationAge(respekt) ?? [])).toEqual({
      'age_gate[remember]': '1',
      'age_gate[age]': 'TVRnPQ==',
      action: 'age_gate_submit',
      'age_gate[nonce]': '1cd939173b',
      _wp_http_referer: '/',
      confirm_action: '0',
      'age_gate[confirm]': '1',
    })
  })
  it('comme un navigateur, n’envoie ni champ désactivé ni bouton, lit le vrai nom et décode les entités (S423, revue adverse)', () => {
    const form = `<form method="post" class="age-gate-form">
<input type="hidden" name="garde" value="1" disabled>
<input type="submit" name="refus" value="Non">
<input type="button" name="b" value="x"><input type="image" name="im" value="x"><input type="reset" name="r" value="x"><input type="file" name="fi">
<input type="hidden" data-name="faux" name="vrai" data-value="mauvais" value="bon">
<input type="hidden" name="etat" value="disabled">
<input type="hidden" name="_wp_http_referer" value="/?a=1&#038;b=2&amp;c=&quot;3&quot;" />
<button type="submit" value="1" name="age_gate[confirm]">Oui</button>
</form>`
    expect(Object.fromEntries(reponseVerificationAge(form) ?? [])).toEqual({
      vrai: 'bon',
      etat: 'disabled',
      _wp_http_referer: '/?a=1&b=2&c="3"',
      'age_gate[confirm]': '1',
    })
  })
  it('comme un navigateur, encore (S620, #404) : cases, valeurs sans guillemets, listes, zones de texte, groupes désactivés, champs rattachés', () => {
    const form = `<form method="post" class="age-gate-form" id="porte">
<input type="checkbox" name="piege" value="1" data-checked="checked" title="checked">
<input type=hidden name=action value=age_gate_submit>
<input type="hidden" title="name='faux' value='mauvais'" name="vrai" value="bon">
<select name="pays"><option value="be">Belgique</option><option value="fr" selected>France</option></select>
<textarea name="mot">bonjour</textarea>
<input type="hidden" name="accent" value="&eacute;t&eacute;">
<fieldset disabled><input type="hidden" name="eteint" value="1"></fieldset>
<input type="hidden" name="ailleurs" value="1" form="autre">
<button type="submit" value="1" name="age_gate[confirm]">Oui</button>
</form>
<form id="autre"></form>
<input type="hidden" name="dehors" value="2" form="porte">`
    expect(Object.fromEntries(reponseVerificationAge(form) ?? [])).toEqual({
      action: 'age_gate_submit',
      vrai: 'bon',
      pays: 'fr',
      mot: 'bonjour',
      accent: 'été',
      dehors: '2',
      'age_gate[confirm]': '1',
    })
  })
  it('n’écrit rien dans la console pour une feuille de style cassée (S620, revue adverse)', () => {
    const erreur = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      expect(reponseVerificationAge(`<style>}}}</style>${AGE_GATE}`)).not.toBeNull()
      expect(erreur).not.toHaveBeenCalled()
    } finally {
      erreur.mockRestore()
    }
  })
  it('n’exécute pas les scripts de la page (S620)', () => {
    const r = reponseVerificationAge(AGE_GATE.replace('</form>', '</form><script>document.querySelector("form").remove()</script>'))
    expect(r?.get('age_gate[confirm]')).toBe('1')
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
