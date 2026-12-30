import { t } from '../i18n'
import { enActivite } from './activite'
import { citeUnNumero, idFiche } from './fiche'
import type { Brasserie } from './schema'

export type Acces = NonNullable<Brasserie['acces']>

/** Le titre de la partie, où mène le renvoi sous « En bref » (S805). */
export const idAcces = (b: Pick<Brasserie, 'n'>): string => `${idFiche(b.n)}-acces`

/**
 * Ce qu'une source dit de l'entrée et des toilettes (S701, #383). Jamais
 * « accessible » : la source décrit, elle ne garantit pas, et chacun sait ce
 * qu'il peut franchir. Ce qu'elle tait est « à confirmer » (Nadia).
 */
export function phraseAcces(a: Acces): string {
  const entree =
    a.entree === 'plain-pied'
      ? t('entrée de plain-pied')
      : a.marches === undefined
        ? t('des marches à l’entrée')
        : a.marches === 1
          ? t('1 marche à l’entrée')
          : t('{n} marches à l’entrée', { n: a.marches })
  const morceaux = [entree, ...(a.rampe === undefined ? [] : [a.rampe === 'fixe' ? t('une rampe') : t('une rampe amovible, à demander')])]
  const phrase = morceaux.join(', ')
  return `${phrase.charAt(0).toUpperCase()}${phrase.slice(1)}. ${a.toilettes === undefined ? t('Toilettes : à confirmer.') : TOILETTES[a.toilettes]()}`
}

/**
 * La fiche donne-t-elle de quoi demander à la brasserie (S805, #613) ? Un
 * numéro cité par la note compte, comme pour les horaires.
 */
const seJoint = (b: Pick<Brasserie, 'contact' | 'note'>): boolean => b.contact?.tel !== undefined || b.contact?.site !== undefined || citeUnNumero(b.note)

/**
 * Ce que vaut le relevé, à la suite de sa source et de son jour, sur la fiche
 * comme sur la page web. Sur acceslibre, on ne sait pas qui l'a écrit ; sur
 * le site, c'est la brasserie, qui a donc toujours un site où la joindre.
 */
export function reserveAcces(b: Pick<Brasserie, 'contact' | 'note'>, a: Acces): string {
  if (a.extrait !== undefined) return t('C’est la brasserie qui l’écrit, et nous ne l’avons pas vérifié sur place : en cas de doute, demandez-lui.')
  return seJoint(b)
    ? t('Nous ne savons pas qui l’a relevé, et ne l’avons pas vérifié sur place : en cas de doute, demandez à la brasserie.')
    : t('Nous ne savons pas qui l’a relevé, et ne l’avons pas vérifié sur place. Ni téléphone ni site dans la fiche : voyez sa source.')
}

/**
 * Aucune source ne dit l'entrée : le silence laissait chercher (Nadia, S701).
 * Vide quand il n'y a rien à dire : l'entrée est connue, la brasserie fermée,
 * ou en catégorie 0, dont « À confirmer » dit déjà tout. La fiche et sa page
 * statique la lisent ici (S791, §4ter).
 */
export function phraseAccesInconnu(b: Pick<Brasserie, 'acces' | 'cat' | 'contact' | 'fermee' | 'note'>): string {
  if (b.acces !== undefined || b.cat === 0 || !enActivite(b)) return ''
  return seJoint(b)
    ? t('L’entrée et les toilettes : à confirmer auprès de la brasserie.')
    : t('L’entrée et les toilettes : à confirmer. Ni téléphone ni site dans la fiche : voyez sa source.')
}

const TOILETTES = {
  adaptees: () => t('Toilettes adaptées.'),
  classiques: () => t('Toilettes classiques, pas dites adaptées.'),
  aucune: () => t('Pas de toilettes.'),
} as const satisfies Record<NonNullable<Acces['toilettes']>, () => string>

const comparable = (s: string): string =>
  s
    // Django écrit l'apostrophe ainsi : « d&#x27;une rampe ».
    .replaceAll('&#x27;', ' ')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')

const TOILETTES_SUR_LA_PAGE = { adaptees: / toilettes adaptees /, classiques: / toilettes classiques /, aucune: / pas de toilettes / } as const

/**
 * Ce que `controler` ne retrouve pas sur la page d'acceslibre (CA3), et ce
 * qu'elle dit de défavorable que `acces` tairait : des marches vers l'accueil
 * ou sur le chemin, une pente, un sol inadapté. Quatre « entrée de
 * plain-pied » cachaient ainsi des marches juste derrière (revue adverse) ;
 * une telle fiche n'entre pas.
 */
export function accesSurLaPage(a: Acces, page: string): string[] {
  const p = ` ${comparable(page)} `
  const defauts: string[] = []
  const exiger = (nom: string, present: boolean) => {
    if (!present) defauts.push(nom)
  }
  const marches = (n: string) => new RegExp(` presence ${n} marches? (?:montantes? |descendantes? )?pour atteindre l entree `).test(p)
  exiger('entrée', a.entree === 'plain-pied' ? p.includes(' entree de plain pied ') : marches('(?:de \\d+|d une ou plusieurs)'))
  if (a.marches !== undefined) exiger('nombre de marches', marches(`de ${String(a.marches)}`))
  if (a.rampe !== undefined) exiger('rampe', p.includes(` presence d une rampe ${a.rampe} `))
  else if (p.includes(' presence d une rampe ')) defauts.push('rampe tue')
  if (a.toilettes !== undefined) exiger('toilettes', TOILETTES_SUR_LA_PAGE[a.toilettes].test(p))
  else if (Object.values(TOILETTES_SUR_LA_PAGE).some((r) => r.test(p))) defauts.push('toilettes tues')
  if (/ marches? (?:montantes? |descendantes? )?(?:pour atteindre l accueil|sur le chemin) | presence d une pente | revetement non adapte /.test(p)) defauts.push('obstacle tu')
  return defauts
}
