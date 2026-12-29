import { DOSSIER_DES_BRASSERIES, identifiantDepart } from './adresse-de-page'
import { estDeOsm } from './osm-france'
import type { Brasserie } from './schema'

/**
 * Le lien d'une fiche (S27) : « regarde, on peut y boire sur place ». Il ne
 * porte que le nom de la brasserie, dans le fragment (`#fiche=…`), que le
 * navigateur n'envoie même pas au serveur de la page. Ni position, ni point
 * de départ, ni réglage (CLAUDE.md §0).
 */
const CLE = '#fiche='

export function lienDeFiche(adresseDeLaPage: string, nom: string): string {
  const u = new URL(adresseDeLaPage)
  return `${u.origin}${u.pathname}${CLE}${encodeURIComponent(nom)}`
}

/**
 * Ce que « Partager » envoie (S796, #615, choix de Cédric du 29/12) : la page
 * de la brasserie, dont le nom se lit dans l'aperçu d'une messagerie ; rien
 * après `#` n'arrive au serveur, l'aperçu était celui de l'accueil. Un point
 * d'OpenStreetMap n'a pas de page : le lien de sa fiche. L'hébergeur voit
 * donc quelle page s'ouvre (dit à Cédric), jamais une position.
 *
 * L'`id` ne voyage dans les données que s'il ne se retrouve pas depuis la
 * fiche (`sansIdentifiant`, `build/decouper-donnees.ts`).
 */
export function lienAPartager(adresseDeLaPage: string, b: Brasserie): string {
  if (estDeOsm(b)) return lienDeFiche(adresseDeLaPage, b.n)
  const u = new URL(adresseDeLaPage)
  return new URL(`${DOSSIER_DES_BRASSERIES}/${b.id ?? identifiantDepart(b)}/`, `${u.origin}${u.pathname}`).href
}

/** Le nom porté par un fragment `#fiche=…`, ou `undefined`. */
export function ficheDuLien(fragment: string): string | undefined {
  if (!fragment.startsWith(CLE)) return undefined
  try {
    const nom = decodeURIComponent(fragment.slice(CLE.length))
    return nom === '' ? undefined : nom
  } catch {
    return undefined
  }
}
