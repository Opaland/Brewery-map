import { NOTE_MAX, type Note, type Visite } from './preferences.ts'

/**
 * S553 (#192) — Les noms qu'une brasserie a portés dans la couche
 * OpenStreetMap avant de devenir une fiche, ou avant qu'OSM la renomme. Le
 * carnet et le lien partagé tiennent au nom (S9) : sans cette table, un
 * favori posé sur « Météor » était perdu le jour où la fiche « Brasserie
 * Meteor » entrait.
 *
 * La cible est l'`id` figé d'une fiche (S492), ou l'objet OSM (« node/123 »)
 * d'un point encore dans la couche : ni l'un ni l'autre ne suit le nom.
 */
export type NomsDevenus = Readonly<Record<string, string>>

type Fiches = readonly { n: string; id?: string | undefined }[]
type Points = readonly (readonly [nom: string, osm: string])[]

/**
 * De l'ancien nom au nom d'aujourd'hui. Fait au build
 * (`build/valider-donnees.ts`) : la page ne porte pas les `id` (S492). Un nom
 * encore porté ne se traduit jamais : il désigne celle qui le porte.
 */
export function nomsActuels(table: NomsDevenus, fiches: Fiches, points: Points): Record<string, string> {
  const nomDe = new Map<string | undefined, string>([...fiches.map((b) => [b.id, b.n] as const), ...points.map(([n, osm]) => [osm, n] as const)])
  const portes = new Set(nomDe.values())
  return Object.fromEntries(
    Object.entries(table).flatMap(([ancien, cle]) => {
      const nom = nomDe.get(cle)
      return nom === undefined || portes.has(ancien) ? [] : [[ancien, nom]]
    }),
  )
}

export function favorisSuivis(favoris: readonly string[], actuels: ReadonlyMap<string, string>): readonly string[] {
  if (!favoris.some((f) => actuels.has(f))) return favoris
  return [...new Set(favoris.map((f) => actuels.get(f) ?? f))]
}

/**
 * Visites et notes : une par brasserie. Si le nom d'aujourd'hui a déjà la
 * sienne, les deux se réunissent (`reunir`) : gardée à part, l'ancienne
 * revenait sur la fiche dès que la personne retirait l'autre (revue adverse
 * S553).
 */
function suivre<T extends { nom: string }>(liste: T[], actuels: ReadonlyMap<string, string>, reunir: (a: T, b: T) => T | undefined): T[] {
  // Les noms d'aujourd'hui d'abord : l'ordre de la liste ne décide pas de ce
  // qui se perd.
  const parNom = new Map(liste.filter((x) => !actuels.has(x.nom)).map((x) => [x.nom, x]))
  let change = false
  for (const x of liste) {
    const nom = actuels.get(x.nom)
    if (nom === undefined) continue
    const deja = parNom.get(nom)
    const suivie = deja === undefined ? { ...x, nom } : reunir(x, deja)
    if (suivie === undefined) parNom.set(x.nom, x)
    else {
      parNom.set(nom, { ...suivie, nom })
      change = true
    }
  }
  return change ? [...parNom.values()] : liste
}

/** Le carnet ne garde qu'un jour par brasserie : le plus récent. */
export const visitesSuivies = (visites: Visite[], actuels: ReadonlyMap<string, string>): Visite[] =>
  suivre(visites, actuels, (a, b) => (a.date >= b.date ? a : b))

/**
 * Les deux textes, l'un sous l'autre : une note ne s'efface pas sans un geste.
 * Celui qui est déjà dans l'autre, en lignes entières (« bon » n'est pas dans
 * « pas bon »), ne se redit pas : rouvrir une sauvegarde ne double rien
 * (S790, #605). `undefined` : trop longs ensemble, ils seraient coupés à la
 * relecture (`NOTE_MAX`).
 */
export function joindreNotes(a: string, b: string): string | undefined {
  // Sans les blancs du bout : une espace laissée par le clavier du téléphone,
  // gardée au milieu, faisait ajouter la même note à chaque réouverture.
  const net = (x: string) => x.trim().replace(/[^\S\n]+$/gm, '')
  const contient = (x: string, y: string) => `\n${x}\n`.includes(`\n${y}\n`)
  const [na, nb] = [net(a), net(b)]
  const texte = contient(nb, na) ? b : contient(na, nb) ? a : `${na}\n${nb}`
  return texte.length > NOTE_MAX ? undefined : texte
}

/** Trop longues ensemble, l'ancienne reste sous son nom, signalée comme avant (A16). */
export const notesSuivies = (notes: Note[], actuels: ReadonlyMap<string, string>): Note[] =>
  suivre(notes, actuels, (a, b) => {
    const texte = joindreNotes(a.texte, b.texte)
    return texte === undefined ? undefined : { ...a, texte }
  })

/**
 * La table tirée des noms disparus : pour chacun, l'objet OSM qui le portait
 * et sa cible d'aujourd'hui, si on la connaît. Un nom qui a désigné deux
 * brasseries n'y entre pas : on ne saurait pas laquelle la personne a gardée.
 */
export function relever(disparus: readonly { nom: string; osm: string; cible: string | undefined }[]): Record<string, string> {
  const vus = new Map<string, Set<string>>()
  for (const { nom, osm, cible } of disparus) vus.set(nom, (vus.get(nom) ?? new Set()).add(cible ?? `perdu:${osm}`))
  return Object.fromEntries(
    [...vus]
      .flatMap(([nom, cibles]): [string, string][] => {
        const [cible] = cibles
        return cibles.size === 1 && cible !== undefined && !cible.startsWith('perdu:') ? [[nom, cible]] : []
      })
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  )
}

/** Les lignes de la table qui ne mènent nulle part, ou qui prennent un nom porté. */
export function erreursDesNomsDevenus(
  table: unknown,
  fiches: Fiches,
  couche: Points,
): string[] {
  if (typeof table !== 'object' || table === null || Array.isArray(table)) return ['un objet « ancien nom : cible » est attendu']
  const cibles = new Set<unknown>([...fiches.map((b) => b.id).filter((id) => id !== undefined), ...couche.map(([, osm]) => osm)])
  const noms = new Set([...fiches.map((b) => b.n), ...couche.map(([n]) => n)])
  return Object.entries(table).flatMap(([ancien, cible]) => [
    ...(cibles.has(cible) ? [] : [`« ${ancien} » : la cible « ${String(cible)} » n'existe pas`]),
    ...(noms.has(ancien) ? [`« ${ancien} » est le nom d'une brasserie d'aujourd'hui`] : []),
  ])
}
