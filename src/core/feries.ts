import { t } from '../i18n'

/**
 * Le dimanche de Pâques (calendrier grégorien), « MM-JJ » : l'algorithme
 * anonyme dit de Meeus, Jones et Butcher.
 */
function paques(annee: number): { mois: number; jour: number } {
  const a = annee % 19
  const b = Math.floor(annee / 100)
  const c = annee % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mois = Math.floor((h + l - 7 * m + 114) / 31)
  const jour = ((h + l - 7 * m + 114) % 31) + 1
  return { mois, jour }
}

/** Moselle, Bas-Rhin, Haut-Rhin : le droit local (code du travail, L3134-13). */
const ALSACE_MOSELLE: ReadonlySet<string> = new Set(['57', '67', '68'])

const mmjj = (date: Date): string =>
  `${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`

/** Le seul jour nommé sans être sûr : son nom le dit déjà. */
export const VENDREDI_SAINT = (): string => t('Vendredi saint, férié selon la commune')

/** « Noël, jour férié » ; le Vendredi saint n'est pas affirmé férié (S616). */
export const nommerFerie = (nom: string): string => (nom === VENDREDI_SAINT() ? nom : t('{ferie}, jour férié', { ferie: nom }))

/**
 * Le jour férié de France métropolitaine qui tombe ce jour « MM-JJ » de
 * cette année, nommé ; `undefined` un jour ordinaire (S91). Les onze jours
 * du code du travail (L3133-1), et, dans le département `departement` de
 * la fiche, le 26 décembre d'Alsace-Moselle (L3134-13 ; S429, #448). Le
 * Vendredi saint n'y est férié que dans les communes qui ont un temple
 * protestant ou une église mixte. Le dépôt n'a pas cette liste : il est dit
 * dans tout le département, « férié selon la commune » (S616).
 * Ni les outre-mer, où aucune fiche n'a d'horaires.
 */
export function jourFerie(annee: number, jour: string, departement?: string): string | undefined {
  const fixes: Readonly<Record<string, string>> = {
    '01-01': t('jour de l’an'),
    '05-01': t('1er mai'),
    '05-08': t('8 mai'),
    '07-14': t('14 juillet'),
    '08-15': t('15 août'),
    '11-01': t('Toussaint'),
    '11-11': t('11 novembre'),
    '12-25': t('Noël'),
  }
  const fixe = fixes[jour]
  if (fixe !== undefined) return fixe
  if (jour === '12-26' && departement !== undefined && ALSACE_MOSELLE.has(departement)) return t('Saint-Étienne')
  const p = paques(annee)
  const apres = (n: number) => mmjj(new Date(Date.UTC(annee, p.mois - 1, p.jour + n)))
  if (jour === apres(-2) && departement !== undefined && ALSACE_MOSELLE.has(departement)) return VENDREDI_SAINT()
  if (jour === apres(1)) return t('lundi de Pâques')
  if (jour === apres(39)) return t('Ascension')
  if (jour === apres(50)) return t('lundi de Pentecôte')
  return undefined
}

/**
 * Férié à coup sûr, dans toute commune du département ? Pas le Vendredi saint :
 * « fermé les jours fériés » n'y prouve pas la fermeture (S616).
 */
export function ferieCertain(annee: number, jour: string, departement?: string): string | undefined {
  const nom = jourFerie(annee, jour, departement)
  return nom === VENDREDI_SAINT() ? undefined : nom
}
