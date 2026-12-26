import liste from '@etalab/decoupage-administratif/data/departements.json'
import { normaliser } from './recherche'

/**
 * Les noms des départements (Code officiel géographique de l'INSEE, via le
 * paquet d'Etalab, comme les communes), pour parcourir par département
 * (S27). Seuls le code et le nom entrent dans l'application.
 */
export const NOMS_DEPARTEMENTS: Readonly<Record<string, string>> = Object.fromEntries(
  (liste as readonly { code: string; nom: string }[]).map((d) => [d.code, d.nom]),
)

/** « 73 · Savoie », ou le code seul s'il est inconnu. */
export function libelleDepartement(code: string): string {
  const nom = NOMS_DEPARTEMENTS[code]
  return nom === undefined ? code : `${code} · ${nom}`
}

/**
 * Le département que le texte cherché nomme (S462, #478 : « Ardèche » ou
 * « 56 » ne donnaient que « Aucune brasserie ne correspond »). L'égalité
 * seule, après la normalisation de la recherche : aucun seuil de
 * ressemblance, qui changerait ce qui est calculé (§2). Seulement parmi les
 * départements que l'appelant donne : ceux qui ont des brasseries.
 */
export function departementTape(texte: string, codes: Iterable<string>): string | undefined {
  const cherche = normaliser(texte).trim()
  if (cherche === '') return undefined
  for (const code of codes) {
    if (code.toLowerCase() === cherche) return code
    const nom = NOMS_DEPARTEMENTS[code]
    if (nom !== undefined && normaliser(nom).trim() === cherche) return code
  }
  return undefined
}
