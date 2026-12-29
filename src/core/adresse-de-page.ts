/**
 * L'adresse d'une page statique (S411, #380), à part de `pages.ts` : ce
 * fichier n'importe rien, et les tests de bout en bout le lisent sans
 * charger les départements ni le schéma.
 */

/**
 * Un texte en mots d'adresse : minuscules sans accent, chiffres et tirets.
 * Sert à l'`id` d'une fiche qui entre (`identifiant.ts`, S492) et aux ancres
 * des communes ; l'adresse d'une page de brasserie est son `id`, écrit dans
 * `data/`, jamais recalculé d'ici.
 */
export function identifiantDAdresse(nom: string): string {
  return nom
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/&/g, ' et ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Le dossier des pages de brasserie, sous la racine du site ; le service worker le nomme aussi (`public/sw.js`), un test les tient d'accord. */
export const DOSSIER_DES_BRASSERIES = 'brasseries'

/** L'`id` que reçoit une fiche à son entrée (S492), sans le suffixe d'une homonyme. */
export function identifiantDepart(f: { d: string; c: string; n: string }): string {
  return [f.d.toLowerCase(), identifiantDAdresse(f.c), identifiantDAdresse(f.n)].filter((m) => m !== '').join('-')
}

/** La politique d'une page statique : aucun script, rien hors de l'origine. */
export const POLITIQUE_DES_PAGES = "default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'"

