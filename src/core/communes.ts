import { distanceKm, type Point } from './distance'
import { ABREVIATIONS, APOSTROPHES, normaliser } from './recherche'
import { departementDuCodePostal } from './code-postal'

/**
 * Une commune de France : nom, département, latitude, longitude. Le fichier
 * `public/communes-france.json` (fait par `outils/communes.ts`) les range de
 * la plus peuplée à la moins peuplée : l'ordre sert le classement.
 */
export type CommuneFrance = readonly [nom: string, dep: string, lat: number, lon: number]


/** Ce qui est tapé, séparé en mots du nom et en indice de département. */
export function lire(texte: string): { mots: string[]; dep: string | undefined } {
  const mots: string[] = []
  let dep: string | undefined
  for (const mot of normaliser(texte.replace(APOSTROPHES, '')).split(' ')) {
    if (/^\d{5}$/.test(mot)) dep = departementDuCodePostal(mot)
    else if (/^(\d{2,3}|2a|2b)$/.test(mot)) dep = mot.toUpperCase()
    else if (mot !== '') mots.push(ABREVIATIONS[mot] ?? mot)
  }
  return { mots, dep }
}

/**
 * Les communes qui répondent à un texte tapé (demande de Cédric du 16/10 :
 * « Je veux pouvoir chercher partout »). D'abord celles dont le nom commence
 * par le texte, puis celles dont un mot du nom commence par chaque mot tapé ;
 * dans chaque groupe, l'ordre du fichier (la population). Un nombre de deux
 * ou trois chiffres, ou un code postal, désigne le département : « Château
 * 71 ». Rien avant deux lettres : une seule lettre rendrait la moitié de la
 * France, sans aider à choisir.
 */
export interface CommuneIndexee {
  commune: CommuneFrance
  forme: string
  sansApostrophe: string
}

/**
 * Les formes comparables, calculées une fois au chargement : les refaire à
 * chaque frappe, pour 35 000 communes, coûterait sur un vieux téléphone.
 */
export function indexerCommunes(liste: readonly CommuneFrance[]): CommuneIndexee[] {
  return liste.map((commune) => {
    const sansApostrophe = normaliser(commune[0].replace(APOSTROPHES, ''))
    return { commune, forme: ` ${normaliser(commune[0])}`, sansApostrophe }
  })
}

/**
 * Avec `depuis`, chaque groupe se range du plus proche au plus loin : c'est
 * la recherche « près du départ », sur les communes à moins de 100 km.
 * Sans, l'ordre du fichier (la population) : la recherche dans toute la
 * France.
 */
export function chercherCommunes(
  index: readonly CommuneIndexee[],
  texte: string,
  max = 8,
  depuis?: Point,
): CommuneFrance[] {
  const { mots, dep } = lire(texte)
  const debut = mots.join(' ')
  if (debut.replace(/ /g, '').length < 2) return []
  const premiers: CommuneFrance[] = []
  const autres: CommuneFrance[] = []
  // Près du départ, il faut tout parcourir pour garder les plus proches ;
  // dans toute la France, les premiers trouvés sont les plus peuplés.
  const plafond = depuis === undefined ? max : Infinity
  for (const c of index) {
    if (dep !== undefined && c.commune[1] !== dep) continue
    // « labergement » trouve « L'Abergement » par la forme sans apostrophe ;
    // une forme où tous les mots étaient collés faisait trouver
    // « Saint-Étienne » par « sainte » (revue code S21).
    if (c.forme.startsWith(` ${debut}`) || c.sansApostrophe.startsWith(debut)) {
      premiers.push(c.commune)
      if (premiers.length >= plafond) break
    } else if (autres.length < plafond && mots.every((m) => c.forme.includes(` ${m}`))) {
      autres.push(c.commune)
    }
  }
  if (depuis !== undefined) {
    const loin = (c: CommuneFrance) => distanceKm(depuis, { lat: c[2], lon: c[3] })
    premiers.sort((a, b) => loin(a) - loin(b))
    autres.sort((a, b) => loin(a) - loin(b))
  }
  return [...premiers, ...autres].slice(0, max)
}

/** Sud, ouest, nord, est d'un département (`public/communes/departements.json`). */
export type Rectangle = readonly [number, number, number, number]

/** Les départements dont un point est à moins de `km` du départ. */
export function departementsProches(
  rectangles: Readonly<Record<string, Rectangle>>,
  depart: Point,
  km: number,
): string[] {
  return Object.entries(rectangles)
    .filter(([, [s, o, n, e]]) => {
      const plusPres = {
        lat: Math.min(Math.max(depart.lat, s), n),
        lon: Math.min(Math.max(depart.lon, o), e),
      }
      return distanceKm(depart, plusPres) <= km
    })
    .map(([dep]) => dep)
}

/**
 * La commune la plus proche d'une position, pour dire « près de … » après
 * « Autour de moi » : calculée dans le téléphone, rien n'est demandé à
 * personne (CLAUDE.md §0).
 */
export function communeLaPlusProche(
  liste: readonly CommuneFrance[],
  position: Point,
): CommuneFrance | undefined {
  let meilleure: CommuneFrance | undefined
  let mieux = Infinity
  for (const c of liste) {
    const d = distanceKm(position, { lat: c[2], lon: c[3] })
    if (d < mieux) {
      mieux = d
      meilleure = c
    }
  }
  return meilleure
}

/** Ce qui commence trop de noms pour en désigner un. Liste fermée, de présentation (§2). */
export const DEBUTS_VAGUES: ReadonlySet<string> = new Set(['saint', 'sainte', 'les', 'val', 'mont', 'ville', 'villers', 'sur'])

/**
 * La commune qu'on abrège par ce texte, quand elle est plus peuplée que
 * l'homonyme exact : « Aix » est Aix-en-Provence avant Aix (19) (S727, #478).
 * L'index est celui de toute la France, rangé par population.
 */
export function abregee(index: readonly CommuneIndexee[], texte: string): CommuneFrance | undefined {
  const { mots, dep } = lire(texte)
  const nom = mots.join(' ')
  if (nom.length < 3 || DEBUTS_VAGUES.has(nom)) return undefined
  // Les formes déjà calculées, pas `nomExact` : 35 000 communes à chaque frappe.
  for (const { commune, forme, sansApostrophe } of index) {
    if (dep !== undefined && commune[1] !== dep) continue
    if (sansApostrophe === nom || forme.slice(1) === nom) return undefined
    if (sansApostrophe.startsWith(`${nom} `)) return commune
  }
  return undefined
}

/**
 * S390 (#334, audit du 02/12) : la commune porte-t-elle exactement le nom
 * tapé ? Accents, casse, tirets et apostrophes ne comptent pas ; un
 * département tapé (« Paris 75 ») doit correspondre. « paris » ne désigne
 * pas Paris-l'Hôpital : sans nom exact, rien n'est choisi d'office.
 */
export function nomExact(c: CommuneFrance, texte: string): boolean {
  // L'apostrophe vaut une espace, des deux côtés : « l'abergement » et
  // « l abergement » sont le même nom (revue adverse S390). Les mots se
  // comparent un à un : coller « la bastide » en « labastide » désignait
  // une autre commune (code review du 03/12).
  const { mots, dep } = lire(texte.replace(APOSTROPHES, ' '))
  if (mots.length === 0) return false
  if (dep !== undefined && c[1] !== dep) return false
  return motsDuNom(c[0]) === mots.join(' ')
}

/** Le nom d'une commune en mots comparables ; l'apostrophe y vaut une espace. */
const motsDuNom = (nom: string): string => normaliser(nom.replace(APOSTROPHES, ' '))

/**
 * Une de ces brasseries est-elle dans la commune tapée ? La règle de
 * `nomExact`, « st » et « 42 » compris (#586) : l'application comparait les
 * lettres seules, et « st etienne » ne cherchait pas dans toute la France
 * comme « saint etienne ». Avec `debut`, le début du nom suffit (« Quimper »,
 * Quimperlé).
 */
export function communeDeBrasseries(liste: readonly { c: string; d: string }[], texte: string, debut = false): boolean {
  const { mots, dep } = lire(texte.replace(APOSTROPHES, ' '))
  const nom = mots.join(' ')
  if (nom === '') return false
  return liste.some((b) => {
    if (dep !== undefined && b.d !== dep) return false
    const commune = motsDuNom(b.c)
    return debut ? commune.startsWith(nom) : commune === nom
  })
}

/** Les communes au nom exact d'abord, les autres ensuite, chacune dans son ordre. */
export function exactDAbord(liste: readonly CommuneFrance[], texte: string): CommuneFrance[] {
  return [...liste.filter((c) => nomExact(c, texte)), ...liste.filter((c) => !nomExact(c, texte))]
}

/**
 * Le texte nomme-t-il une commune, par ses premiers mots entiers ? Pour
 * proposer « Compter depuis » à qui tape sa ville dans la recherche de
 * brasseries (S437, #463). Un numéro de département ou un code postal
 * restreint, comme dans `chercherCommunes`.
 *
 * Seuil de présentation, tranché au jugement (§2) : des mots entiers, et
 * trois lettres au moins. Pistes écartées : le début d'un mot (« lager »
 * proposait un départ par Lagery, « vente » par Ventenac : revue adverse
 * S437) ; un mot du milieu (« etienne »), qui proposerait un départ pour
 * bien des noms de brasserie. Ce que la règle coûte : « Vann » ne propose
 * rien avant « Vannes ».
 */
export function communeCommencePar(index: readonly CommuneIndexee[], texte: string): boolean {
  const { mots, dep } = lire(texte)
  const debut = mots.join(' ')
  if (debut.replace(/ /g, '').length < 3) return false
  const commence = (forme: string) => forme === debut || forme.startsWith(`${debut} `)
  return index.some((c) => (dep === undefined || c.commune[1] === dep) && (commence(c.forme.slice(1)) || commence(c.sansApostrophe)))
}
