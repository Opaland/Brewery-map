import type { z } from './zod'
import type { Brasserie, typeChercheSchema } from './schema'
import { typesCherches } from './styles-de-biere'
import { normaliser } from './recherche'
import { t } from '../i18n'

type Biere = Brasserie['beers'][number]
export type TypeDeBiere = Biere['type']
/** Un type du filtre (S609) : ceux des fiches, plus triple, pale ale et saison. */
export type TypeCherche = z.infer<typeof typeChercheSchema>

/**
 * Les types de bière, avec une explication pour qui ne connaît pas le mot
 * (persona Marie). Descriptions générales des styles, pas des affirmations
 * sur une brasserie donnée. Même ordre et mêmes clés que `typeChercheSchema`
 * — `satisfies` le fait vérifier par le typage (§4ter).
 */
export const TYPES_BIERE = [
  { type: 'blonde', libelle: 'Blonde', explication: 'claire et légère' },
  // Ajoutée après la revue métier S5 : le style le plus courant tombait
  // sous « Autre ».
  { type: 'lager', libelle: 'Lager / Pils', explication: 'blonde nette et désaltérante' },
  { type: 'blanche', libelle: 'Blanche', explication: 'au blé, souvent trouble et rafraîchissante' },
  { type: 'ipa', libelle: 'IPA', explication: 'très houblonnée, souvent amère' },
  { type: 'ambree', libelle: 'Ambrée', explication: 'cuivrée, notes de caramel' },
  { type: 'brune', libelle: 'Brune', explication: 'foncée, notes torréfiées' },
  { type: 'stout', libelle: 'Stout', explication: 'noire, café et chocolat' },
  { type: 'sour', libelle: 'Sour', explication: 'acidulée, souvent fruitée' },
  // Pas de seuil chiffré : il varie selon les pays et les époques (revue
  // métier S5). L'étiquette fait foi.
  { type: 'sans-alcool', libelle: 'Sans alcool', explication: 'pas ou très peu d’alcool' },
  // Le filtre seul (S609, #50) : la fiche garde le libellé de la source.
  { type: 'triple', libelle: 'Triple', explication: 'forte, de tradition belge' },
  { type: 'pale-ale', libelle: 'Pale ale', explication: 'blonde ou ambrée, houblonnée' },
  { type: 'saison', libelle: 'Saison', explication: 'de tradition belge, sèche et rafraîchissante' },
  { type: 'autre', libelle: 'Autre', explication: 'un autre style, ou un style que la brasserie ne dit pas' },
] as const satisfies readonly { type: TypeCherche; libelle: string; explication: string }[]

/**
 * Le lien d'une bière, dans l'ordre du cahier des charges (§1.4) : la page
 * de la bière sur le site de la brasserie, sinon la fiche d'annuaire de la
 * brasserie, sinon rien — « pas de page à lier ». Une page d'accueil où la
 * brasserie présente ses bières est dite comme telle (`estUnAccueil`, S572),
 * et un lien untappd.com est nommé (S818, #670).
 */
export function lienDeBiere(
  biere: Biere,
  brasserie: Brasserie,
): { url: string; nature: 'produit' | 'catalogue' | 'annuaire' } | null {
  if (biere.url !== undefined) {
    // Partagée par plusieurs bières de la fiche, l'adresse est la page des
    // bières de la brasserie, pas celle de cette bière (S295, Karim). La page
    // d'accueil non plus, même pour une seule bière (S788, #607), ni la page
    // Untappd d'une brasserie : seules ses adresses `/b/…` sont des bières.
    const commune =
      estUnAccueil(biere.url) ||
      (estUntappd(biere.url) && !new URL(biere.url).pathname.startsWith('/b/')) ||
      brasserie.beers.filter((b) => b.url === biere.url).length > 1
    return { url: biere.url, nature: commune ? 'catalogue' : 'produit' }
  }
  if (brasserie.directoryUrl !== undefined) return { url: brasserie.directoryUrl, nature: 'annuaire' }
  return null
}

type LienDeBiere = ReturnType<typeof lienDeBiere>

/**
 * Le lien de chaque bière et, quand toutes partagent la même page des bières,
 * cette page : un seul lien, plutôt que le même sous chaque nom (S295).
 */
export function liensDesBieres(brasserie: Brasserie): { liens: LienDeBiere[]; catalogue: string | undefined } {
  const liens = brasserie.beers.map((b) => lienDeBiere(b, brasserie))
  const premier = liens[0]
  const commune = premier?.nature === 'catalogue' && liens.every((l) => l?.url === premier.url)
  return { liens, catalogue: commune ? premier.url : undefined }
}

/** Le texte du lien unique : où il mène vraiment (S572, Karim). */
export function phraseDuCatalogue(url: string): string {
  if (estUntappd(url)) return t('Les bières de la brasserie sur Untappd, un annuaire tenu par ses utilisateurs')
  return estUnAccueil(url) ? t('Le site de la brasserie, où elle présente ses bières') : t('La page des bières de la brasserie')
}

/**
 * Ce qu'il faut savoir du lien d'une bière, à la suite de son nom ; vide quand
 * il mène à la page de cette bière. Pour la fiche et sa page statique (S791).
 */
export function mentionDuLien(lien: LienDeBiere): string {
  if (lien === null) return t('(pas de page à lier)')
  if (lien.nature === 'annuaire') return t(' (page de la brasserie dans un annuaire, pas de cette bière)')
  if (lien.nature === 'produit') return ''
  if (estUntappd(lien.url)) return t(' (page Untappd de la brasserie, un annuaire tenu par ses utilisateurs, pas de cette seule bière)')
  return estUnAccueil(lien.url)
    ? t(' (page d’accueil de la brasserie, pas de cette seule bière)')
    : t(' (page des bières de la brasserie, pas de cette seule bière)')
}

/** Nombre de brasseries qui proposent chaque type du filtre (une fois par brasserie). */
export function compterTypes(brasseries: readonly Brasserie[]): Map<TypeCherche, number> {
  const n = new Map<TypeCherche, number>(TYPES_BIERE.map((x) => [x.type, 0]))
  for (const b of brasseries) {
    for (const type of new Set(b.beers.flatMap(typesCherches))) n.set(type, (n.get(type) ?? 0) + 1)
  }
  return n
}

/**
 * Le type d'une bière d'après le style qu'Untappd affiche (S53). Le style
 * décide, jamais le nom : une « Ambrée » au style Brown Ale est une brune,
 * une « Blonde » au style Pale Ale reste « autre ». Ordre des règles : la
 * plus précise d'abord (« Lager - Amber / Red » est une ambrée, « Lager -
 * IPL » une lager). Tout style sans règle tombe en « autre », et le lot
 * recopie alors le style dans le libellé.
 */
const REGLES_UNTAPPD: readonly (readonly [RegExp, TypeDeBiere])[] = [
  [/Non-Alcoholic|Low Alcohol/i, 'sans-alcool'],
  [/^IPA\b/, 'ipa'],
  [/^Stout\b/, 'stout'],
  [/^Sour\b|Gose|Berliner|Lambic/, 'sour'],
  [/^Wheat Beer\b|Witbier|Weizen|Hefeweizen/, 'blanche'],
  [/Amber|^Red Ale\b/, 'ambree'],
  [/^Brown Ale\b|^Porter\b/, 'brune'],
  [/^Lager\b|^Pilsner\b|Helles|Kellerbier/, 'lager'],
  [/Blonde|^Golden\b/, 'blonde'],
]

export function typeDuStyleUntappd(style: string): TypeDeBiere {
  return REGLES_UNTAPPD.find(([motif]) => motif.test(style))?.[1] ?? 'autre'
}

/** Untappd est un annuaire tenu par ses utilisateurs, pas le site de la brasserie (S818, #670). */
function estUntappd(url: string): boolean {
  return /^(www\.)?untappd\.com$/.test(new URL(url).hostname)
}

/** L'adresse est la page d'accueil d'un site, pas une page de bières (S572, Karim). */
export function estUnAccueil(url: string): boolean {
  const { pathname, search } = new URL(url)
  return search === '' && /^\/(index\.(html?|php))?$/i.test(pathname)
}

/** Le mot du nom qui dit déjà le style : « La Blonde », « Ambrée bio », « Hop Pils ». */
const DEJA_DIT: Readonly<Partial<Record<TypeDeBiere, RegExp>>> = {
  blonde: /\bblondes?\b/,
  lager: /\b(lagers?|pils|pilsner)\b/,
  blanche: /\bblanches?\b/,
  ipa: /\b(ne|d)?ipa\b/,
  ambree: /\bambrees?\b/,
  brune: /\bbrunes?\b/,
  stout: /\bstouts?\b/,
  sour: /\bsours?\b/,
  'sans-alcool': /\bsans alcool\b/,
}

/**
 * Le style se dit-il à côté du nom ? Oui, sauf « autre » à libellé (le libellé
 * porte déjà le style, S16), et sauf si le nom le dit : « Blonde · Blonde »
 * n'apprend rien (S572, Karim). Une seule règle pour la fiche, sa page
 * statique et le signalement (§4).
 */
export function typeADire(b: Pick<Biere, 'type' | 'libelle'>): boolean {
  if (b.libelle === undefined) return true
  if (b.type === 'autre') return false
  return DEJA_DIT[b.type]?.test(normaliser(b.libelle)) !== true
}
