/**
 * S509 : placer une fiche à son adresse écrite, seulement si le géocodeur de
 * l'IGN rend **cette** adresse : même numéro, même voie, même code postal,
 * même commune. Aucun seuil sur son score : il en faudrait un, et rien ne le
 * fonde (AGENTS.md §2). Plus stricte que `positionDuGeocodeur`, qui prend le
 * premier numéro rendu dans la commune, fût-il dans une autre rue.
 */
import type { Brasserie } from './schema'
import { normaliser } from './recherche'

export type PositionALAdresse = { ok: true; lat: number; lon: number } | { ok: false; raison: string }

const ABREGES: Readonly<Record<string, string>> = {
  av: 'avenue',
  ave: 'avenue',
  bd: 'boulevard',
  bld: 'boulevard',
  bvd: 'boulevard',
  ch: 'chemin',
  che: 'chemin',
  chem: 'chemin',
  imp: 'impasse',
  pl: 'place',
  r: 'rue',
  rte: 'route',
  all: 'allee',
  st: 'saint',
  ste: 'sainte',
}

const mots = (t: string): string =>
  normaliser(t)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .map((m) => ABREGES[m] ?? m)
    .join(' ')

/** Le numéro et la voie d'une adresse écrite : la partie, entre virgules, qui commence par un numéro. */
function numeroEtVoie(addr: string): { numero: string; voie: string } | undefined {
  const sansCommune = addr.replace(/,?\s*\b\d{5}\b.*$/, '')
  const m = /(?:^|,)\s*(\d{1,4})(?:\s?(bis|ter|quater|[a-z]))?(?![\p{L}\d])\s*,?\s*(?=\p{L})([^,]+)/iu.exec(sansCommune)
  if (m === null) return undefined
  return { numero: `${m[1] ?? ''}${(m[2] ?? '').toLowerCase()}`, voie: mots(m[3] ?? '') }
}

/**
 * L'IGN rend « Lyon » et le code postal pour « Lyon 7e » : l'arrondissement
 * se lit alors dans le code (69007, 75011, 13002).
 */
function memeCommune(ville: string, codePostal: string, c: string): boolean {
  const m = /^(Lyon|Paris|Marseille) (\d{1,2})(?:er|e)$/.exec(c)
  if (m === null) return mots(ville) === mots(c)
  return mots(ville) === mots(m[1] ?? '') && Number(codePostal.slice(-2)) === Number(m[2])
}

/**
 * L'adresse de la fiche est-elle écrite sur la page lue : le numéro, la voie,
 * puis tout près le code postal ou la commune ? Une adresse « vérifiée » est
 * une adresse relue (règles du 18/10 et du 21/10), pas seulement une adresse
 * que l'IGN connaît. Limite : une page qui dit « nous avons quitté le… »
 * passe ; la relecture du lot cherche les déménagements et les fermetures.
 */
export function adresseSurLaPage(html: string, fiche: Pick<Brasserie, 'addr' | 'c'>): boolean {
  const ecrite = numeroEtVoie(fiche.addr)
  if (ecrite === undefined) return false
  const texte = ` ${mots(
    html
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&(?:#0?39|#x27|rsquo|apos);/gi, "'")
      .replace(/&([a-z])(?:acute|grave|circ|cedil|uml);/gi, '$1')
      .replace(/&[a-z#0-9]+;/gi, ' '),
  )} `
  const codePostal = /\b(\d{5})\b/.exec(fiche.addr)?.[1]
  const [, chiffres = '', lettre = ''] = /^(\d+)(.*)$/.exec(ecrite.numero) ?? []
  const motif = new RegExp(` ${chiffres}${lettre === '' ? '' : ` ?${lettre}`} ${ecrite.voie} `, 'g')
  // 120 signes, le temps d'un « ZA de… » ou d'un complément : présentation d'une adresse,
  // pas un calcul. Limite : « route de Lyon Sud » passe pour « route de Lyon » ;
  // le numéro, la voie et la commune ont déjà été rendus par l'IGN.
  return [...texte.matchAll(motif)].some((m) => {
    const suite = texte.slice(m.index + m[0].length - 1, m.index + m[0].length + 120)
    // Le premier code postal écrit après la voie est le sien : un autre dit une autre commune.
    const lu = / (\d{5}) /.exec(suite)?.[1]
    if (codePostal !== undefined && lu !== undefined) return lu === codePostal
    return suite.includes(` ${mots(fiche.c.replace(/ \d{1,2}(?:er|e)$/, ''))} `)
  })
}

/** Cinq décimales, soit un mètre environ. Les lots d'avant S509 en écrivent six : on compare arrondi à arrondi. */
export const arrondi5 = (x: number | undefined): number | undefined => (x === undefined ? undefined : Math.round(x * 1e5) / 1e5)

export function positionALAdresse(reponse: unknown, fiche: Pick<Brasserie, 'addr' | 'c' | 'd'>): PositionALAdresse {
  const ecrite = numeroEtVoie(fiche.addr)
  if (ecrite === undefined) return { ok: false, raison: 'pas de numéro unique dans l’adresse' }
  const codePostal = /\b(\d{5})\b/.exec(fiche.addr)?.[1]
  const features = (reponse as { features?: unknown } | null)?.features
  const raisons: string[] = []
  for (const f of Array.isArray(features) ? (features as { geometry?: { coordinates?: unknown }; properties?: Record<string, unknown> }[]) : []) {
    const p = f.properties ?? {}
    const texte = (k: string) => (typeof p[k] === 'string' ? p[k] : '')
    const point = f.geometry?.coordinates
    const [lon, lat] = Array.isArray(point) ? (point as unknown[]) : []
    if (texte('type') !== 'housenumber') raisons.push(`sans numéro (${texte('type')})`)
    else if (texte('context').split(',')[0]?.trim() !== fiche.d) raisons.push(`autre département (${texte('context')})`)
    else if (!memeCommune(texte('city'), texte('postcode'), fiche.c)) raisons.push(`autre commune (${texte('city')})`)
    else if (codePostal !== undefined && texte('postcode') !== codePostal) raisons.push(`autre code postal (${texte('postcode')})`)
    else if (mots(texte('street')) !== ecrite.voie) raisons.push(`autre voie (${texte('street')})`)
    else if (texte('housenumber').toLowerCase().replace(/\s/g, '') !== ecrite.numero) raisons.push(`autre numéro (${texte('housenumber')})`)
    else if (typeof lat !== 'number' || typeof lon !== 'number') raisons.push('sans coordonnées')
    else return { ok: true, lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5 }
  }
  return { ok: false, raison: raisons[0] ?? 'aucune réponse' }
}
