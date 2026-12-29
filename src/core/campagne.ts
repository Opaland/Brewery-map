import { CATEGORIES } from './categories'
import { classerDuDepartement, type Candidat, type CandidatEnCause } from './candidats'
import { PLATEFORMES } from './curation'
import { coeurDuNom } from './decouverte'
import { normaliser } from './recherche'
import { MOTIF_DEPARTEMENT, type Brasserie } from './schema'
import { z } from './zod'

/**
 * S340 — la campagne départementale (E36) : ce que S328 a fait à la main pour
 * le Centre-Val de Loire, en fonctions pures. Les commandes sont dans
 * `outils/campagne.ts`, l'ordre des gestes dans le skill
 * `.claude/skills/campagne-departement/SKILL.md`.
 */

/** Ce qu'un agent `verificateur-de-brasserie` reçoit d'un candidat : jamais un nom de personne ni un SIREN. */
export interface CandidatPourAgent {
  cle: string
  enseigne: string
  dep: string
  communes: string[]
  adresses: string[]
  osm: string[]
  site?: string
  page?: string
  statut: string
}

const RIEN_A_CHERCHER = 'entreprise sans nom ni adresse : rien à chercher'

/**
 * Les candidats en paquets de cinq au plus (un paquet par agent, comme le
 * skill `lot-de-curation`). Une entreprise individuelle sans enseigne,
 * adresse, point OSM ni site est mise à part : la chercher obligerait à
 * passer par le nom d'une personne (S328 l'a fait à la main dix fois).
 */
export function paquetsDeCandidats(
  candidats: readonly CandidatEnCause[],
  taille = 5,
): { paquets: CandidatPourAgent[][]; sansRecherche: { cle: string; raison: string }[] } {
  if (!Number.isInteger(taille) || taille < 1) throw new Error(`taille de paquet invalide : ${String(taille)}`)
  const sansRecherche: { cle: string; raison: string }[] = []
  const aLire: CandidatPourAgent[] = []
  for (const c of candidats) {
    const rien = c.nom === null && c.adresses.length === 0 && c.osm.length === 0 && c.site === undefined
    if (rien) {
      sansRecherche.push({ cle: c.cle, raison: RIEN_A_CHERCHER })
      continue
    }
    const enseigne = c.personne
      ? c.nom === null
        ? 'entrepreneur individuel sans enseigne : cherche par l’adresse, ne recopie aucun nom de personne'
        : `${c.nom} (entrepreneur individuel : ne recopie jamais le nom de la personne ni son SIREN)`
      : (c.nom ?? '(sans nom au registre)')
    aLire.push({
      cle: c.cle,
      enseigne,
      dep: c.departement,
      communes: [...c.communes],
      adresses: [...c.adresses],
      osm: [...c.osm],
      ...(c.site === undefined ? {} : { site: c.site }),
      ...(c.page === undefined ? {} : { page: c.page }),
      statut: c.statut,
    })
  }
  const paquets: CandidatPourAgent[][] = []
  for (let i = 0; i < aLire.length; i += taille) paquets.push(aLire.slice(i, i + taille))
  return { paquets, sansRecherche }
}

/**
 * S356 — l'identifiant d'un lot départemental : le département seul, ou
 * suivi d'un passage `-r2`, `-r3`… (sans borne, S425) pour une relance. Une relance a son lot à
 * elle : la garde de `data/` rejoue chaque accord sur le lot tel qu'il est
 * dans `curation/`, et réécrire `dep-21.json` la ferait rougir.
 */
export interface LotDepartemental {
  dep: string
  id: string
  lot: string
}

export function lotDepartemental(id: string): LotDepartemental | null {
  const m = new RegExp(`^(${MOTIF_DEPARTEMENT})(-r(?:[2-9]|[1-9]\\d+))?$`).exec(id)
  return m?.[1] === undefined ? null : { dep: m[1], id, lot: `dep-${id}` }
}

/** Le passage d'avant une relance (S425, B6) : `21` pour `21-r2`, `21-r9` pour `21-r10` ; `null` sinon. */
export function passageDAvant(id: string): string | null {
  const lot = lotDepartemental(id)
  if (lot === null || lot.id === lot.dep) return null
  const n = Number(id.slice(id.lastIndexOf('-r') + 2))
  return n === 2 ? lot.dep : `${lot.dep}-r${String(n - 1)}`
}

/** `dep-21.json`, `dep-21-r2.json` : le fichier d'un lot départemental (lu par `osm-retirer`). */
export function estFichierDeLotDepartemental(fichier: string): boolean {
  const m = /^dep-(.+)\.json$/.exec(fichier)
  return m?.[1] !== undefined && lotDepartemental(m[1]) !== null
}

/**
 * S356 — les candidats d'un passage précédent dont la raison dit qu'ils sont
 * « à relancer » (quota épuisé, site en panne, source trop faible ce
 * jour-là). Un candidat lu, donc devenu une fiche, n'y revient jamais.
 */
export function candidatsARelancer(
  candidats: readonly CandidatEnCause[],
  raisons: Readonly<Record<string, string>>,
  lus: readonly string[],
): CandidatEnCause[] {
  const dejaLus = new Set(lus)
  return candidats.filter((c) => !dejaLus.has(c.cle) && /relancer/i.test(raisons[c.cle] ?? ''))
}

/**
 * Les réseaux sociaux, alias courts compris, en plus de `PLATEFORMES` : cette
 * liste-là sert au contrôle des contacts, qu'on ne change pas ici (revue S770).
 */
const RESEAUX = ['fb.com', 'fb.me', 'instagr.am', 'threads.net', 'threads.com', 'tiktok.com', 'x.com', 'twitter.com', 'linkedin.com', 'youtube.com', 'untp.beer']

/** La page est-elle celle d'une plateforme partagée (`m.facebook.com` compris) ? */
const surUnePlateforme = (page: string): boolean => {
  if (!URL.canParse(page)) return false // déjà refusée comme adresse
  const hote = new URL(page).hostname.toLowerCase().replace(/\.$/, '')
  return [...PLATEFORMES, ...RESEAUX].some((p) => hote === p || hote.endsWith(`.${p}`))
}

/**
 * S770 (#308, #400) : une brasserie trouvée sur sa page (son site, ou un
 * office de tourisme), que ni le registre ni OpenStreetMap ne donnent.
 * Décision de Cédric du 29/12 : « Oui, avec leur page comme source ».
 */
const trouveesSchema = z
  .array(
    z.strictObject({
      // Bornés : la clé qu'ils forment tient dans les 120 de `lectureAgentSchema`.
      nom: z.string().trim().min(1).max(60),
      commune: z.string().trim().min(1).max(50),
      adresse: z.string().trim().min(1).nullable(),
      page: z
        .url({ protocol: /^https$/ })
        .refine((u) => !surUnePlateforme(u), 'un réseau social ou une plateforme seuls ne suffisent pas'),
    }),
  )
  .min(1, 'liste vide')

/**
 * Les brasseries trouvées en candidats de la relance d'un département. Rien
 * n'est cru ici : la page se relit, puis `controler` cherche l'extrait. Une
 * brasserie déjà candidate de la relance (`deja`), ou déjà une fiche de la
 * commune, est refusée avec sa clé ou son nom.
 */
export function candidatsTrouves(
  brut: unknown,
  dep: string,
  fiches: readonly Brasserie[],
  deja: readonly CandidatEnCause[],
): CandidatEnCause[] {
  const lu = trouveesSchema.safeParse(brut)
  if (!lu.success) {
    throw new Error(lu.error.issues.map((i) => `${[...i.path, ...(i.code === 'unrecognized_keys' ? i.keys : [])].join('.')} : ${i.message}`).join('\n'))
  }
  const slug = (t: string) => normaliser(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const candidats: Candidat[] = []
  for (const t of lu.data) {
    const cle = `web:${slug(t.commune)}-${slug(t.nom)}`
    const double = [...deja, ...candidats].find(
      (c) =>
        c.cle === cle ||
        (c.nom !== null && coeurDuNom(c.nom) !== '' && coeurDuNom(c.nom) === coeurDuNom(t.nom) && c.communes.some((x) => slug(x) === slug(t.commune))),
    )
    if (double !== undefined) throw new Error(`${t.nom} (${t.commune}) est déjà un candidat : ${double.cle}`)
    candidats.push({
      cle,
      nom: t.nom,
      communes: [t.commune],
      departement: dep,
      adresses: t.adresse === null ? [] : [t.adresse],
      sources: ['page'],
      page: t.page,
      personne: false,
      sirets: [],
      osm: [],
    })
  }
  const classes = classerDuDepartement(candidats, fiches)
  const present = classes.find((c) => c.statut === 'present')
  if (present !== undefined) throw new Error(`${present.nom ?? present.cle} est déjà une fiche : « ${present.fiche ?? '?'} »`)
  return classes
}

/** Par code de catégorie ; le 4 (S368) vient en dernier, pour garder la phrase des comptes rendus déjà écrits. */
export const LIBELLES: readonly (readonly [number, string])[] = [
  [1, '« acheter et consommer »'],
  [2, '« acheter seulement »'],
  [3, '« pas de vente »'],
  [0, '« à confirmer »'],
  [4, '« consommer sur place seulement »'],
]

/** « 1 candidat », « 3 candidats » : en français, zéro reste au singulier (#582). */
const accorde = (nombre: number, mot: string): string => `${String(nombre)} ${mot}${nombre > 1 ? 's' : ''}`

/**
 * L'en-tête du compte rendu d'un lot départemental, puis le diff de l'outil.
 * Chaque candidat est lu (`lus`, ses clés) ou expliqué (`raisons`) : un
 * oubli fait échouer, avec la clé en cause (S328 : une raison manquait).
 */
export function compteRenduDuLot(e: {
  dep: string
  nomDuDepartement: string
  sprint: string
  candidats: readonly CandidatEnCause[]
  /** Les clés des candidats lus et proposés. */
  lus: readonly string[]
  /** La catégorie de chaque fiche proposée (0 à 4). */
  categories: readonly number[]
  raisons: Readonly<Record<string, string>>
  /** La sortie de `outils/curation.ts diff`. */
  diff: string
}): string {
  // Garde-fous (revue adverse S340) : un décompte faux passait sans bruit.
  const cles = new Set(e.candidats.map((c) => c.cle))
  const lus = new Set(e.lus)
  if (lus.size !== e.lus.length) throw new Error('une lecture en double dans `lus`')
  const etrangeres = e.lus.filter((c) => !cles.has(c))
  if (etrangeres.length > 0) throw new Error(`lectures hors des candidats : ${etrangeres.join(', ')}`)
  if (e.categories.length !== e.lus.length || e.categories.some((c) => !Number.isInteger(c) || !(c in CATEGORIES)))
    throw new Error('une catégorie par lecture, de 0 à 4')
  const non = e.candidats.filter((c) => !lus.has(c.cle))
  const oublies = non.filter((c) => e.raisons[c.cle] === undefined).map((c) => c.cle)
  if (oublies.length > 0) throw new Error(`candidats ni lus ni expliqués : ${oublies.join(', ')}`)
  const compte = [0, 0, 0, 0, 0]
  for (const cat of e.categories) compte[cat] = (compte[cat] ?? 0) + 1
  const n = e.lus.length
  const trouves = e.candidats.filter((c) => c.page !== undefined).map((c) => `\`${c.cle}\` (${c.page ?? ''})`)
  const origine =
    trouves.length === e.candidats.length && trouves.length > 0
      ? 'candidats trouvés sur leur page'
      : `candidats du registre SIRENE et de la couche OpenStreetMap${trouves.length > 0 ? ', et d’autres trouvés sur leur page' : ''}`
  const lignes = [
    `# Lot dep-${e.dep} — ${e.nomDuDepartement} (${e.sprint})`,
    '',
    `Ce lot ajoute **${accorde(n, 'fiche')} nouvelle${n > 1 ? 's' : ''}**, par la règle de Cédric du 21/10 (\`docs/DECISIONS.md\`).`,
    '',
    `**Décompte** : ${accorde(e.candidats.length, 'candidat')} = ${accorde(n, 'proposé')} + ${accorde(non.length, 'non proposé')} (tableau ci-dessous).`,
    `Catégories proposées : ${LIBELLES.map(([cat, libelle]) => `${libelle} : ${String(compte[cat])}`).join(', ')}.`,
    '',
    `**Comment le lot a été fait** (\`.claude/skills/campagne-departement/SKILL.md\`) : ${origine} ; lecture par les agents (site officiel, puis Untappd et office de tourisme, au moins deux recherches par candidat ; un annuaire, un article ou un réseau social seuls ne suffisent pas) ; chaque extrait contrôlé sur sa page par \`controler\` ; positions par le géocodeur de l’IGN.`,
    '',
    ...(trouves.length === 0 ? [] : [`**Hors registre et OpenStreetMap** (décision de Cédric du 29/12), trouvés sur leur page : ${trouves.join(', ')}.`, '']),
    '**Limite** : « rien sous ce nom » veut dire que ces recherches n’ont rien trouvé, pas que la brasserie n’existe pas.',
    '',
    '## Non proposés, et pourquoi',
    '',
    '| Candidat | Raison |',
    '|---|---|',
    ...non.map((c) => `| ${c.personne ? 'Entreprise individuelle' : (c.nom ?? '(sans nom)')} (\`${c.cle}\`) | ${e.raisons[c.cle] ?? ''} |`),
    '',
    '## Les fiches proposées',
    '',
  ]
  return `${lignes.join('\n')}\n${e.diff.replace(/\r\n/g, '\n')}`
}

/**
 * Les mots de Cédric qui fondent l'application (`docs/DECISIONS.md`, « Règle
 * de Cédric du 21/10 »), écrits dans chaque accord par `outils/campagne.ts`.
 * Chaque citation entre « » se lit telle quelle dans DECISIONS.md (S362).
 */
export const PAROLE_REGLE_21_10 =
  "Règle de Cédric du 21/10 (docs/DECISIONS.md) : « pour les modifs ou création de fiche » « si tu trouve les infos sur google par exemple ne me demande pas la persommission de la fiche » ; « pour les bières l'info est sur untapp ». Étendue le même jour aux déménagements, fermetures et portables : « tout oui, et ta règle couvre aussi ça »."
