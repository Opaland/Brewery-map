import { setTimeout as pause } from 'node:timers/promises'
import { lireCompte } from './requetes'
// La même constante que la règle des positions (`estUneRequeteDeCommune`) :
// une seule écriture (S285).
import { GEOCODEUR } from '../src/core/curation'

/** Une requête au géocodeur, avec reprise (le mandataire coupe souvent). */
export async function geocoder(params: Record<string, string>): Promise<{ url: string; reponse: unknown }> {
  const url = GEOCODEUR + new URLSearchParams({ ...params, limit: '5' }).toString()
  let raison: unknown
  for (let essai = 1; essai <= 8; essai++) {
    try {
      return { url, reponse: JSON.parse(await lireCompte(url, 20)) as unknown }
    } catch (e) {
      raison = e
      if (essai < 8) await pause(2000 * essai)
    }
  }
  throw new Error(`géocodeur injoignable : ${url}`, { cause: raison })
}
