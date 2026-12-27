/**
 * S574 — les hôtes qui ont été le site d'une brasserie et ne le sont plus :
 * nom de domaine abandonné, puis racheté par un casino en ligne, un site
 * d'escorte ou de référencement, ou mis en vente. Relus un par un le
 * 27/12/2026 ; `outils/liens-detournes.ts` désigne les suivants, un humain
 * les ajoute ici. La carte garde le point et retire le lien.
 */
export const SITES_DETOURNES: ReadonlySet<string> = new Set([
  // Cités par OpenStreetMap.
  'mandrin.biz',
  'biere-alzina.com',
  'biereautrement.com',
  'biereribella.com',
  'brasserie-du-val-de-sevre.fr',
  'olieu.fr',
  'brasserie-les-costieres.com',
  'lesbrassinsdesaintmalo.com',
  // Un texte sur la brasserie, réécrit autour de liens vers des casinos.
  'brasserie-osseus.fr',
  'brasseriedes3croquants.com',
  // Devenu une boutique de bottes.
  'latelierdesbrasseurs.fr',
  'audacieuse-bab.com',
  'lamoussedebleau.fr',
  // Jamais cités par la carte : vus en cherchant le site de fiches qui n'en ont
  // pas (S574). Listés pour qu'un lot ne les propose pas.
  'papposilene-brasserie.fr',
  'laoucataise.fr',
  'brasserie-vacqueroise.fr',
  'brasserie-lazureenne.com',
  'brewen.fr',
  'brasseursenclaree.com',
])

/** Le site mène-t-il à un domaine détourné ? « www. » compris ; un site illisible n'est pas accusé. */
export function estSiteDetourne(site: string): boolean {
  try {
    return SITES_DETOURNES.has(new URL(site).hostname.toLowerCase().replace(/^www\./, ''))
  } catch {
    return false
  }
}

/** Le site à écrire dans la couche OpenStreetMap : vide s'il manque ou s'il est détourné. Extraction et retrait la partagent. */
export const siteAGarder = (site: string | undefined): string => (site === undefined || estSiteDetourne(site) ? '' : site)
