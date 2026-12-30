import { TYPES_BIERE, typeADire } from './bieres'
import { CATEGORIES } from './categories'
import { t } from '../i18n'
import { numerosAppelables, phraseConfiance, sansNumeros } from './fiche'
import { siteOsm } from './osm-france'
import type { Brasserie } from './schema'

/**
 * « Signaler une erreur » (S10) : une issue GitHub préremplie, sans serveur.
 *
 * **Ce que le lien emporte** : seulement ce qui est déjà public dans
 * `data/breweries.json` pour cette brasserie. Ni distance, ni point de
 * départ, ni favoris : les fonctions ne reçoivent que la ligne du fichier,
 * elles ne peuvent rien emporter d'autre (CLAUDE.md §0).
 *
 * **Ce que la personne doit savoir** (dit à l'écran) : il faut un compte
 * GitHub, et l'issue est publique, sous son nom de compte.
 */
const DEPOT = 'https://github.com/Opaland/Brewery-map/issues/new'

/**
 * Ce qui se passe après l'envoi, dit à l'écran **et** dans l'issue (revue
 * métier S10). Vrai d'après le processus du plan (SPRINTS.md, « Comment les
 * À confirmer se reconfirment ») et CLAUDE.md §0 : Cédric décide ligne par
 * ligne. Aucun délai n'est établi : il n'en est promis aucun.
 */
export const SUITE_SIGNALEMENT =
  'Chaque signalement est lu par l’éditeur de la carte, qui décide de changer ou non la fiche. Sans source qui montre l’information, la fiche ne change pas. Aucun délai n’est garanti.'

/** Dit tel quel faute d'autre voie, sauf sur un point OpenStreetMap (S413) : aucune adresse de contact n'a été décidée (BACKLOG). */
export const SANS_COMPTE = 'Pas de compte GitHub ? Il n’y a pas d’autre moyen pour l’instant.'

/**
 * Ce qu'un signalement implique, dit avant le geste (S10), dans la langue de
 * l'interface (S49). Pour la fiche et sa page statique (S791). Celle-ci, en
 * français seulement, garde le lien dans l'onglet : la phrase ne passe pas par
 * `t()`, aucun écran anglais ne la montre. `noteOsm` : la fiche offre une note
 * sans compte (S413), « pas d'autre moyen » y serait faux.
 */
export function mentionSignalement(nouvelOnglet: boolean, noteOsm = false): string {
  const ouvre = nouvelOnglet
    ? t('Ouvre GitHub dans un nouvel onglet, avec la fiche déjà recopiée. Il faut un compte GitHub (gratuit).')
    : 'Ouvre GitHub, avec la fiche déjà recopiée. Il faut un compte GitHub (gratuit).'
  return `${ouvre}${noteOsm ? '' : ` ${t(SANS_COMPTE)}`} ${t('Votre signalement sera public, sous votre nom de compte. Seule la fiche est transmise : ni votre position, ni vos favoris.')} ${t(SUITE_SIGNALEMENT)}`
}

/**
 * Pas une limite connue de GitHub (non mesurée) : 2 000 caractères, sous
 * les 2 083 d'Internet Explorer, valeur prudente d'usage pour un lien.
 * Mesuré le 16/10 : 1 446 au plus sur les 166 lignes. Tenue par
 * `lienSignalement` lui-même depuis #54 : une fiche future aux champs longs
 * ne la dépasse pas non plus.
 */
export const LONGUEUR_MAX_URL = 2000

function lien(titre: string, corps: string): string {
  const u = new URL(DEPOT)
  u.searchParams.set('title', titre)
  u.searchParams.set('body', corps)
  return u.toString()
}

const QUESTIONS = [
  '## Ce qui est faux ou manque',
  '(par exemple : « on ne peut pas consommer sur place », « il manque une bière », « la phrase sur la source est fausse »)',
  '',
  '',
  '## La bonne information',
  '(par exemple : « bar ouvert le samedi de 15 h à 20 h »)',
  '',
  '',
  '## Une source qui le montre',
  '(site de la brasserie, page officielle, photo d’affiche… un lien si possible)',
  '',
  '',
  '## Vous êtes',
  '- [ ] la brasserie — un lien vers une page de votre site officiel aide à vérifier',
  '- [ ] un client ou une cliente',
  '',
  '---',
  SUITE_SIGNALEMENT,
].join('\n')

/** En français, quelle que soit la langue de l'interface : l'issue est lue par Cédric. */
const PRECISION: Readonly<Record<Brasserie['coordPrecision'], string>> = {
  address: 'à l’adresse vérifiée',
  centre: 'au centre de la commune selon l’IGN',
  commune: 'approximatif',
  osm: 'placé sur OpenStreetMap',
}

/** « La Houblonnée (IPA) », « Blonde » : le libellé et le type, comme la fiche ; le type seul quand la bière n'a pas de nom. */
function biereAffichee(x: Brasserie['beers'][number]): string {
  const type = TYPES_BIERE.find((t) => t.type === x.type)?.libelle ?? x.type
  if (x.libelle === undefined) return type
  return x.type === 'autre' || typeADire(x) ? `${x.libelle} (${type})` : x.libelle
}

/** Les `dites` premières bières, puis combien d'autres la fiche affiche : jamais un nom coupé. */
function lesBieres(bieres: readonly string[], dites: number): string {
  if (bieres.length === 0) return 'aucune sur la fiche'
  const reste = bieres.length - dites
  if (reste === 0) return bieres.join(', ')
  if (dites === 0) return `${String(bieres.length)} ${bieres.length === 1 ? 'bière' : 'bières'} sur la fiche`
  return `${bieres.slice(0, dites).join(', ')}, et ${String(reste)} ${reste === 1 ? 'autre' : 'autres'} sur la fiche`
}

/** Au moins ce nombre de caractères reste d'un champ coupé : assez pour le reconnaître. */
const COUPE_MIN = 8

/** La note recopiée s'arrête là : de quoi reconnaître la phrase fausse, sans manger l'URL (S721). */
const NOTE_MAX = 200
/** Raccourcie jusque-là quand le lien déborde ; en dessous, elle part. */
const NOTE_MIN = 60

/** Coupé par caractères (pas par unités UTF-16 : un emoji n'est pas coupé en deux). */
function couper(texte: string, longueur: number): string {
  const car = Array.from(texte)
  return car.length <= longueur ? texte : `${car.slice(0, longueur - 1).join('')}…`
}

/**
 * Le lien tient toujours sous `LONGUEUR_MAX_URL` (#54, revue code S10 : la
 * garde ne valait que pour les lignes présentes). Trop long, le champ le plus
 * long est raccourci, puis le suivant, jusqu'à tenir ; un champ garde au
 * moins `COUPE_MIN` caractères, assez pour reconnaître la fiche.
 */
export function lienSignalement(b: Brasserie): string {
  // Tous les champs recopiés, y compris ceux que le schéma borne déjà
  // (département, date) : la garde ne dépend pas de lui.
  // D'où viennent les horaires affichés : ce qu'une brasserie vient le plus souvent corriger (S721, #439).
  const horaires = (Array.isArray(b.horaires) ? b.horaires : []).map((bloc) => `lus sur ${bloc.source} le ${bloc.verifieLe}`)
  const site = b.contact?.site ?? siteOsm(b)
  const champs: Record<'n' | 'c' | 'd' | 'addr' | 'src' | 'verifie' | 'fermee' | 'note' | 'horaires' | 'site', string> = {
    // Ce qu'elle vient aussi corriger (S808, #439). Rien quand la fiche n'en a pas, ou que la source est déjà une de ses pages.
    site: site === undefined || (typeof b.src === 'string' && b.src.startsWith(site)) ? '' : site,
    note: typeof b.note === 'string' && b.note !== '' ? couper(sansNumeros(b.note), NOTE_MAX) : 'aucune',
    horaires: horaires.length === 0 ? 'aucun' : [...new Set(horaires)].join(' ; '),
    n: b.n,
    c: b.c,
    d: b.d,
    verifie: b.verifieLe ?? 'non renseigné',
    addr: b.addr,
    src: b.src,
    fermee: b.fermee?.source ?? '',
  }
  // Le fuzz (S282) passe des fiches hors schéma : une liste absente ne doit pas tout faire tomber.
  const bieres = Array.isArray(b.beers) ? b.beers.map(biereAffichee) : []
  let dites = bieres.length
  const affiche = typeof b.note === 'string' && numerosAppelables(b.note).length > 0
  const construire = () => {
    const fiche = [
      '## La fiche telle qu’affichée',
      `- Nom : ${champs.n}`,
      `- Commune : ${champs.c} (${champs.d})`,
      `- Adresse : ${champs.addr}`,
      `- Ce qu’on peut y faire : ${CATEGORIES[b.cat]}`,
      `- Source : ${champs.src === '' ? 'aucune' : champs.src}`,
      `- Vérifiée le : ${champs.verifie}`,
      // Ce qu'une brasserie vient le plus souvent corriger : sans ces lignes,
      // elle devait redire ce que la fiche affiche (S295).
      // S389 (#336) : la phrase que la fiche montre (S320), pas « Confiance : moyenne ».
      // Fermée, la fiche ne montre plus cette phrase (S600).
      ...(b.fermee !== undefined
        ? []
        : [
          `- Ce que la fiche affiche sur la source ci-dessus : « ${phraseConfiance(
            // Le fuzz (S282) passe des fiches hors schéma : une note absente ne doit pas tout faire tomber.
            { conf: b.conf, note: typeof b.note === 'string' ? b.note : '', contact: b.contact, cat: b.cat, src: typeof b.src === 'string' ? b.src : '' },
            'fr',
          )} »`,
          ]),
      `- Point sur la carte : ${PRECISION[b.coordPrecision]}`,
      ...(champs.note === '' ? [] : [`- Note affichée : ${champs.note}`]),
      ...(champs.horaires === '' ? [] : [`- Horaires affichés : ${champs.horaires}`]),
      ...(champs.site === '' ? [] : [`- Site affiché : ${champs.site}`]),
      // S500 (#439) : ce qu'une brasserie vient aussi corriger. Le téléphone
      // n'est pas recopié : une issue est publique et durable, et une partie
      // des numéros sont des portables (même choix que les données ouvertes, S408).
      `- Bières : ${lesBieres(bieres, dites)}`,
      // Un numéro cité dans la note s'affiche aussi sur la fiche (S382).
      `- Téléphone : ${b.contact?.tel === undefined && !affiche ? 'aucun sur la fiche' : 'affiché, non recopié ici'}`,
      ...(b.fermee === undefined ? [] : [`- Dite fermée, selon : ${champs.fermee}`]),
    ].join('\n')
    return lien(`Signalement : ${champs.n} (${champs.c})`, `${fiche}\n\n${QUESTIONS}\n`)
  }
  let url = construire()
  // Ce qui s'ajoute depuis S721 cède avant le reste : la note se raccourcit,
  // puis le site (S808) et les deux lignes partent, et les bières comme la source gardent la
  // place qu'elles avaient.
  const noteEntiere = champs.note
  const raccourcirLaNote = () => {
    while (url.length > LONGUEUR_MAX_URL && Array.from(champs.note).length > NOTE_MIN) {
      champs.note = couper(champs.note, Math.max(NOTE_MIN, Math.floor(Array.from(champs.note).length * 0.7)))
      url = construire()
    }
  }
  raccourcirLaNote()
  // Le site parti, la note reprend sa place : 35 fiches la perdaient pour rien (revue adverse S808).
  if (url.length > LONGUEUR_MAX_URL && champs.site !== '') {
    champs.site = ''
    champs.note = noteEntiere
    url = construire()
    raccourcirLaNote()
  }
  // La note part d'abord : la source des horaires tient souvent sans elle
  // (63 fiches sur 105 la perdaient avec, revue adverse S721).
  for (const cle of ['note', 'horaires'] as const) {
    if (url.length <= LONGUEUR_MAX_URL) break
    champs[cle] = ''
    url = construire()
  }
  // Les bières d'abord, entières et par la fin, en disant combien restent sur
  // la fiche : une source coupée est un lien mort (revues S500).
  while (url.length > LONGUEUR_MAX_URL && dites > 0) {
    dites -= 1
    url = construire()
  }
  while (url.length > LONGUEUR_MAX_URL) {
    const [cle, valeur] = Object.entries(champs).sort(([, a], [, z]) => Array.from(z).length - Array.from(a).length)[0] ?? ['n', '']
    const n = Array.from(valeur).length
    if (n <= COUPE_MIN) break
    champs[cle as keyof typeof champs] = couper(valeur, Math.max(COUPE_MIN, Math.floor(n * 0.8)))
    url = construire()
  }
  return url
}

export function lienAjout(): string {
  const corps = [
    '## La brasserie',
    '- Nom : ',
    '- Commune : ',
    '- Adresse : ',
    '',
    '## Ce qu’on peut y faire',
    '(acheter sur place ? consommer sur place ? quels jours ?)',
    '',
    '',
    '## Une source qui le montre',
    '(site de la brasserie, page officielle… un lien si possible)',
    '',
  ].join('\n')
  return lien('Brasserie absente : ', corps)
}
