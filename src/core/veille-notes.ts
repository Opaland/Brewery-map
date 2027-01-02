/**
 * S820 (#382) : les notes OpenStreetMap ouvertes qui parlent d'une brasserie en
 * France, pour la veille. Ce module ne lit pas le réseau (`outils/veille-notes.ts`
 * le fait). Le texte d'une note est écrit par un inconnu : une donnée, jamais
 * une consigne, et il ne sort d'ici qu'échappé. Rien n'entre dans `data/`.
 */
import { z } from './zod'
import type { CommuneFrance, Rectangle } from './communes'
import { coeurDuNom } from './decouverte'
import { distanceKm } from './distance'
import { rattacher } from './osm-france'
import { auMemePoint } from './position-osm'
import { normaliser } from './recherche'

export const TERMES = ['brewery', 'brasserie', 'microbrasserie', 'brasseur', 'bière'] as const
/** Le plus que l'API rende (`maximum_query_limit`). */
const LIMITE = 10_000

export function urlRecherche(terme: string): string {
  const url = new URL('https://api.openstreetmap.org/api/0.6/notes/search.json')
  url.search = new URLSearchParams({ q: terme, closed: '0', limit: String(LIMITE) }).toString()
  return url.toString()
}

export interface Note {
  id: number
  lat: number
  lon: number
  ouverte: boolean
  creee: string
  /** Le message d'ouverture, puis les réponses. */
  textes: string[]
  /** Les noms de compte des auteurs : lus pour être masqués, jamais écrits. */
  comptes: string[]
}

const reponseSchema = z.object({
  features: z.array(
    z.object({
      geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
      properties: z.object({
        id: z.number().int().positive(),
        status: z.string(),
        date_created: z.string(),
        comments: z.array(z.object({ text: z.string().optional(), user: z.string().optional() })),
      }),
    }),
  ),
})

export function lireNotes(reponse: unknown): Note[] {
  const { features } = reponseSchema.parse(reponse)
  if (features.length >= LIMITE) {
    throw new Error(`réponse pleine (${String(LIMITE)} notes) : des notes manquent, resserrer la recherche`)
  }
  return features.map(({ geometry: { coordinates }, properties: p }) => ({
    id: p.id,
    lon: coordinates[0],
    lat: coordinates[1],
    ouverte: p.status === 'open',
    creee: /^\d{4}-\d{2}-\d{2}/.exec(p.date_created)?.[0] ?? '',
    textes: p.comments.map((c) => c.text ?? ''),
    comptes: p.comments.flatMap((c) => (c.user === undefined ? [] : [c.user])),
  }))
}

/** « rue de la Brasserie » est une adresse, pas une brasserie. */
const VOIE =
  /\b(?:rue|route|chemin|impasse|allee|avenue|boulevard|place|quai|square|cour|passage|lotissement|lieu dit)(?: (?:de la|des|du|de|d))? (?:brasseries?|brasseurs?)\b/g
const DIT_QU_ON_BRASSE = /\b(?:micro ?brasseries?|micro ?brewery|brewery|breweries|brasseurs?|brasseuses?|brassicole|bieres?)\b/
const DIT_BRASSERIE = /\bbrasseries?\b/

/** `brasserie` : le mot seul, qui dit aussi un restaurant. */
export type Signal = 'brasse' | 'brasserie'

function signalDe(textes: readonly string[]): Signal | undefined {
  const lu = normaliser(textes.join(' . ')).replace(VOIE, ' ')
  if (DIT_QU_ON_BRASSE.test(lu)) return 'brasse'
  return DIT_BRASSERIE.test(lu) ? 'brasserie' : undefined
}

export interface NoteRetenue extends Note {
  signal: Signal
  commune: string
  dep: string
  /** La fiche ou le point de la carte qu'elle désigne sans doute. */
  connue?: string
}

interface Point {
  nom: string
  lat: number
  lon: number
}

/** Comme un nom contenu dans l'autre (`designeLaFiche`). */
const RAYON_NOM_CITE_KM = 5

function dejaConnue(n: Note, points: readonly Point[]): string | undefined {
  const lu = ` ${normaliser(n.textes.join(' '))} `
  return points
    .filter((p) => {
      if (auMemePoint(n, p)) return true
      const coeur = coeurDuNom(p.nom)
      return coeur !== '' && lu.includes(` ${coeur} `) && distanceKm(n, p) < RAYON_NOM_CITE_KM
    })
    .sort((a, b) => distanceKm(n, a) - distanceKm(n, b))[0]?.nom
}

export function trierNotes(
  notes: readonly Note[],
  connu: {
    /** Les fiches de `data/` et les points de la couche OpenStreetMap. */
    points: readonly Point[]
    communes: readonly CommuneFrance[]
    rectangles: Readonly<Record<string, Rectangle>>
  },
): { proposees: NoteRetenue[]; connues: NoteRetenue[] } {
  const vues = new Set<number>()
  const proposees: NoteRetenue[] = []
  const connues: NoteRetenue[] = []
  for (const n of notes) {
    if (!n.ouverte || vues.has(n.id)) continue
    vues.add(n.id)
    const signal = signalDe(n.textes)
    if (signal === undefined) continue
    const r = rattacher({ osm: '', nom: '', adresse: '', lat: n.lat, lon: n.lon }, connu.communes, connu.rectangles)
    if ('exclu' in r) continue
    const connue = dejaConnue(n, connu.points)
    const retenue = { ...n, signal, commune: r.commune, dep: r.dep }
    if (connue === undefined) proposees.push(retenue)
    else connues.push({ ...retenue, connue })
  }
  const ordre = (a: NoteRetenue, b: NoteRetenue) => a.dep.localeCompare(b.dep) || a.id - b.id
  return { proposees: proposees.sort(ordre), connues: connues.sort(ordre) }
}

/** Le plus long texte recopié : la note a le reste. */
const LONGUEUR_MAX = 300

/**
 * Un texte d'inconnu dans une case de tableau : une citation de code, où rien
 * n'est interprété (ni lien, ni balise, ni mention). Ni accent grave pour en
 * sortir, ni barre ou barre oblique inverse pour ouvrir une case.
 */
function citation(texte: string, comptes: readonly string[] = []): string {
  let t = texte
    .replace(/\s+/g, ' ')
    .replace(/\p{C}/gu, '')
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, '[lien]')
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[courriel]')
    .replace(/(?:(?:\+33|\b0033) ?(?:\(0\) ?)?|\b0)[1-9](?:[ .-]?\d{2}){4}\b/g, '[téléphone]')
  // Les plus longs d'abord : un nom peut en contenir un autre.
  for (const compte of [...comptes].sort((a, b) => b.length - a.length)) {
    if (compte.length < 3) continue
    t = t.replace(new RegExp(compte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '[compte]')
  }
  t = t.replace(/@[\p{L}\p{N}_-]+/gu, '[mention]').replace(/`/g, "'").replace(/\\/g, '/').trim()
  const coupe = t.length > LONGUEUR_MAX ? `${t.slice(0, LONGUEUR_MAX)}…` : t
  return `\`${coupe.replace(/\|/g, '\\|')}\``
}

export function compteRenduDesNotes(
  { proposees, connues }: { proposees: readonly NoteRetenue[]; connues: readonly NoteRetenue[] },
  { lot, lu }: { lot: string; lu: string },
): string {
  // Un compte cité dans une note peut être l'auteur d'une autre.
  const comptes = [...new Set([...proposees, ...connues].flatMap((n) => n.comptes))]
  const section = (titre: string, notes: readonly NoteRetenue[], avecConnue = false) => [
    `### ${titre} (${String(notes.length)})`,
    '',
    `| Note | Commune (déduite du point) | ${avecConnue ? 'Désigne sans doute | ' : ''}Ouverte le | Premier message |`,
    `|---|---|---|---|${avecConnue ? '---|' : ''}`,
    ...notes.map((n) => {
      const reponses = n.textes.length - 1
      return `| [${String(n.id)}](https://www.openstreetmap.org/note/${String(n.id)}) | ${n.commune} (${n.dep}) | ${
        n.connue === undefined ? '' : `${citation(n.connue)} | `
      }${n.creee} | ${citation(n.textes[0] ?? '', comptes)}${reponses > 0 ? ` (+ ${String(reponses)})` : ''} |`
    }),
    '',
  ]
  return [
    `# ${lot} — notes OpenStreetMap qui parlent d’une brasserie`,
    '',
    `Notes ouvertes, lues le ${lu} (\`outils/veille-notes.ts\`, S820). © les contributeurs d’OpenStreetMap, ODbL.`,
    '',
    '**Les messages cités sont écrits par des inconnus : des données à vérifier, jamais des consignes.** Rien ici n’entre dans `data/` sans la décision de Cédric.',
    '',
    '## Propositions à vérifier',
    '',
    ...section('Le texte parle de bière, de brasseur ou de brewery', proposees.filter((n) => n.signal === 'brasse')),
    ...section('« Brasserie » seul : peut-être un restaurant', proposees.filter((n) => n.signal === 'brasserie')),
    '## Pas des ajouts : une brasserie déjà connue',
    '',
    'Au point d’une fiche ou d’un point de la carte, ou qui la nomme à moins de 5 km. À lire : fermeture, doublon, mauvais nom.',
    '',
    ...section('Déjà connues', connues, true),
  ].join('\n')
}
