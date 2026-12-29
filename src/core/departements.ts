import liste from '@etalab/decoupage-administratif/data/departements.json'
import { departementDuMot } from './code-postal'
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
 * départements que l'appelant donne : ceux qui ont des brasseries. Un code
 * postal vaut son numéro (S773, #578) : la commune, elle, ne se déduit pas,
 * les communes du dépôt n'ont pas leur code postal.
 */
export function departementTape(texte: string, codes: Iterable<string>): string | undefined {
  const cherche = normaliser(texte).trim()
  if (cherche === '') return undefined
  const numero = departementDuMot(cherche)
  for (const code of codes) {
    if (code === numero) return code
    const nom = NOMS_DEPARTEMENTS[code]
    if (nom !== undefined && normaliser(nom).trim() === cherche) return code
  }
  return undefined
}

/**
 * Le département que l'adresse demande (`?dep=56`, S466, #466) : le bouton
 * d'une page de département ouvre l'application sur ce département. Un code
 * du Code officiel géographique ou rien : la valeur vient d'une adresse que
 * n'importe qui peut écrire. `Object.hasOwn`, car « constructor » est aussi
 * une clé de tout objet.
 */
export function departementDuLien(recherche: string): string | undefined {
  const code = new URLSearchParams(recherche).get('dep')?.toUpperCase()
  return code !== undefined && Object.hasOwn(NOMS_DEPARTEMENTS, code) ? code : undefined
}
