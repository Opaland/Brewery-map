import { langueCourante, t } from '../i18n'
import { enActivite } from './activite'
import { ferieCertain, jourFerie, nommerFerie, VENDREDI_SAINT } from './feries'
import { estGrilleDatee, fermetureDatee } from './fermetures'
import { dansLaPeriode, type Brasserie } from './schema'

export type Horaires = NonNullable<Brasserie['horaires']>
export type Bloc = Horaires[number]
type Jour = Bloc['lun']
export type CleJour = 'lun' | 'mar' | 'mer' | 'jeu' | 'ven' | 'sam' | 'dim'
export type Ouverture = 'oui' | 'non' | 'sous-reserve' | 'inconnu'

export const JOURS: readonly { cle: CleJour; nom: string }[] = [
  { cle: 'lun', nom: 'Lundi' },
  { cle: 'mar', nom: 'Mardi' },
  { cle: 'mer', nom: 'Mercredi' },
  { cle: 'jeu', nom: 'Jeudi' },
  { cle: 'ven', nom: 'Vendredi' },
  { cle: 'sam', nom: 'Samedi' },
  { cle: 'dim', nom: 'Dimanche' },
]

/** Un jour du calendrier : son nom de la semaine, sa date « MM-JJ » (S70) et son année (S91 : les jours fériés). */
export interface JourDate {
  cle: CleJour
  mmjj: string
  annee: number
}

/**
 * Les seules formes lues dans une remarque (S501, #298) : « fermé », « sauf »
 * ou « hors » suivi des jours fériés, avec au plus « le dimanche et » ou « le
 * week-end et » entre les deux ; et « fermé le 25 décembre ». Tout le reste
 * (« ouvert les jours fériés », « vacances de Noël ») demeure une remarque à
 * lire, donc « sous réserve ». Un test passe toutes les remarques de `data/`.
 */
const FERME_LES_FERIES = /(?:\bfermée?s?|\bsauf|\bhors)(?: le (dimanche|week-end) et)?(?: les)? jours fériés(?:, même tombant un week-end)?/i
const FERME_A_NOEL = /\bfermée? le 25 décembre/i

/**
 * Le jour férié où la remarque dit la brasserie fermée, nommé ; `undefined`
 * sinon (S501). Phrase par phrase : « pendant les vacances scolaires : du
 * lundi au samedi, sauf jours fériés » (La Franche) ne dit rien du reste de
 * l'année, et reste une remarque à lire (revue adverse S501).
 */
function ferieFerme(bloc: Bloc, jour: Pick<JourDate, 'annee' | 'mmjj'>, departement: string | undefined): string | undefined {
  const dit = bloc.remarque
    ?.split(/[.;]/)
    .some((phrase) => !/vacances/i.test(phrase) && (FERME_LES_FERIES.test(phrase) || (jour.mmjj === '12-25' && FERME_A_NOEL.test(phrase))))
  return dit === true ? ferieCertain(jour.annee, jour.mmjj, departement) : undefined
}

/**
 * « Seulement le premier samedi de chaque mois » (S616, #450) : après le 7,
 * ce jour est fermé, quoi que dise la grille. Cette forme seule, celle des
 * données ; « ouvert aussi le 1er samedi » ajoute un jour et n'en ferme aucun.
 */
const PREMIER_DU_MOIS = /^seulement le premier (lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) de chaque mois/i

function pasLePremier(bloc: Bloc, jour: Pick<JourDate, 'mmjj'>): boolean {
  return bloc.remarque !== undefined && PREMIER_DU_MOIS.test(bloc.remarque) && Number(jour.mmjj.slice(3)) > 7
}

/** La source dit la brasserie fermée ce jour-là, malgré la grille : un jour férié (S501), ou pas le premier du mois (S616). */
function fermeMalgreLaGrille(bloc: Bloc, jour: Pick<JourDate, 'annee' | 'mmjj'>, departement: string | undefined): boolean {
  return pasLePremier(bloc, jour) || ferieFerme(bloc, jour, departement) !== undefined
}

/**
 * La remarque nuance-t-elle les heures d'un jour ordinaire ? Pas quand elle
 * ne dit rien d'autre que cette fermeture, déjà comptée (S501). « Le dimanche
 * et » n'est compté que si la grille n'ouvre pas ces jours-là : sinon la
 * remarque la contredit, et reste à lire. Pas non plus quand la relecture a
 * jugé qu'elle ne met aucune heure en doute (« Horaires du brewpub. », S768).
 */
function remarqueNuance(bloc: Bloc): boolean {
  if (bloc.remarque === undefined || bloc.remarqueSimple === true) return false
  const aussi = FERME_LES_FERIES.exec(bloc.remarque)?.[1]?.toLowerCase()
  const jours: readonly CleJour[] = aussi === undefined ? [] : aussi === 'dimanche' ? ['dim'] : ['sam', 'dim']
  if (jours.some((j) => (bloc[j]?.length ?? 0) > 0)) return true
  return /[^\s.]/.test(bloc.remarque.replace(FERME_LES_FERIES, '').replace(FERME_A_NOEL, ''))
}

/**
 * Ouvert tel jour, pour telle nature (l'accueil du public par défaut) ?
 * « inconnu » dès que la source ne le dit pas, ou ne publie rien pour la
 * saison de ce jour (S299) ; « sous-reserve » quand une remarque nuance les
 * horaires (`remarqueNuance`) : un « oui » sec la contredirait. Rien
 * n'est déduit du texte `note`. Lu par le juge des moments « samedi » et
 * « dimanche » (S70, S487).
 */
export function ouvertLe(
  horaires: Horaires | undefined,
  jour: JourDate,
  nature: Bloc['nature'] = 'accueil',
  departement?: string,
): Ouverture {
  const { bloc } = blocDuJour(horaires, nature, `${String(jour.annee)}-${jour.mmjj}`)
  const valeur = bloc?.[jour.cle]
  if (bloc !== undefined && fermeMalgreLaGrille(bloc, jour, departement)) return 'non'
  if (bloc === undefined || valeur === undefined) return 'inconnu'
  if (Array.isArray(valeur) && valeur.length === 0) return 'non'
  // Un jour férié, les horaires d'un jour ordinaire ne disent pas tout (S91).
  return !remarqueNuance(bloc) && jourFerie(jour.annee, jour.mmjj, departement) === undefined ? 'oui' : 'sous-reserve'
}

/** « 15:00 » → « 15 h », « 09:30 » → « 9 h 30 », « 00:00 » → « minuit ». */
export function formaterHeure(hhmm: string): string {
  if (hhmm === '00:00') return t('minuit')
  // En anglais, l'heure sur 24 h telle qu'elle est écrite : « 15:00 ».
  if (langueCourante() === 'en') return hhmm
  const [h = '0', m = '00'] = hhmm.split(':')
  return m === '00' ? `${String(Number(h))} h` : `${String(Number(h))} h ${m}`
}

export function formaterCreneaux(jour: Jour): string {
  if (jour === undefined) return t('non précisé')
  if (jour === 'heures-non-precisees') return t('ouvert, heures non précisées')
  if (jour.length === 0) return t('fermé')
  return jour
    .map(([d, f]) => {
      const lendemain = f <= d && f !== '00:00' ? t(' (le lendemain)') : ''
      return `${formaterHeure(d)} – ${formaterHeure(f)}${lendemain}`
    })
    .join(', ')
}

export interface Maintenant {
  /** « sous-reserve » : ouvert selon les créneaux, mais une remarque les nuance. */
  etat: 'ouvert' | 'ferme' | 'sous-reserve' | 'inconnu'
  /** Fin du créneau en cours, « HH:MM ». */
  jusqua?: string
  /** S299 : la source ne publie d'horaires que pour d'autres périodes de l'année. */
  horsPeriode?: boolean
  /** S426 : la grille qui couvrait ce jour ne valait que jusqu'à cette date « AAAA-MM-JJ ». */
  perimeLe?: string
  /** S91 : le créneau tombe un jour férié, nommé ; la source ne dit pas s'il vaut ce jour-là. */
  ferie?: string
  /** S601 : la source dit ce jour ouvert, sans ses heures ; « sous-reserve » avec une remarque ou un jour férié. */
  sansHeure?: 'oui' | 'sous-reserve'
  /** Le bloc qui a décidé porte une remarque : celui du jour, ou de la veille pour un créneau passé minuit (revue adverse S91). */
  remarque?: true
}

/**
 * Le bloc de cette nature qui vaut ce jour « AAAA-MM-JJ » (S299) : celui sans
 * période, ou celui dont la période couvre le jour. `horsPeriode` quand la
 * source a des blocs de cette nature, mais aucun pour ce jour. Un bloc dont
 * le dernier jour (`jusquau`) est passé ne compte plus : `perimeLe` dit alors
 * jusqu'à quand valait celui qui couvrait le jour (S426, #429 ; revue
 * adverse : un bloc de saison périmé n'est pas « hors période »). Une grille
 * datée passe devant l'ordinaire tant qu'elle vaut (S578).
 */
export function blocDuJour(
  horaires: Horaires | undefined,
  nature: Bloc['nature'],
  date: string,
): { bloc?: Bloc; horsPeriode: boolean; perimeLe?: string } {
  const mmjj = date.slice(5)
  const blocs = (horaires ?? []).filter((b) => b.nature === nature)
  if (blocs.length === 0) return { horsPeriode: false }
  const couvrants = blocs.filter((b) => b.periode === undefined || dansLaPeriode(b.periode, mmjj))
  const valables = couvrants.filter((b) => b.jusquau === undefined || date <= b.jusquau)
  const bloc = valables.find(estGrilleDatee) ?? valables[0]
  if (bloc !== undefined) return { bloc, horsPeriode: false }
  // Des fermetures seules ne sont pas des horaires : passées, rien n'est « hors saison » ni périmé (S814).
  if (blocs.every((b) => fermetureDatee(b) !== undefined)) return { horsPeriode: false }
  const perime = couvrants[0]?.jusquau
  return perime === undefined ? { horsPeriode: true } : { horsPeriode: false, perimeLe: perime }
}

/** « 07-01 » → « 1er juillet » (français), « 1 July » (anglais). */
export function dateEnMots(mmjj: string): string {
  const [m = 1, j = 1] = mmjj.split('-').map(Number)
  // Des appels littéraux : le test des traductions les retrouve (§4ter).
  const mois = [t('janvier'), t('février'), t('mars'), t('avril'), t('mai'), t('juin'), t('juillet'), t('août'), t('septembre'), t('octobre'), t('novembre'), t('décembre')][m - 1] ?? ''
  if (langueCourante() === 'en') return `${String(j)} ${mois}`
  return `${j === 1 ? '1er' : String(j)} ${mois}`
}

/** « 2026-12-31 » → « 31 décembre 2026 ». */
function dateLongue(iso: string): string {
  return `${dateEnMots(iso.slice(5))} ${iso.slice(0, 4)}`
}

/**
 * Pourquoi l'état est « inconnu », la même phrase dans « En bref » et dans
 * la fiche (§4ter) : grille périmée (S426), hors saison (S299), ou jour non dit.
 */
export function phraseInconnu(m: Maintenant): string {
  if (m.perimeLe !== undefined) return t('la source ne donnait ses horaires que jusqu’au {date}.', { date: dateLongue(m.perimeLe) })
  return m.horsPeriode === true ? t('la source ne publie pas d’horaires pour cette période de l’année.') : t('la source ne dit pas les heures de ce jour.')
}

/**
 * Ce que le tableau dit de la date de fin d'une grille (S426, #429), ou
 * `undefined` quand la source n'en donne pas.
 */
export function phraseJusquau(bloc: Bloc, instant: Date): string | undefined {
  if (bloc.jusquau === undefined) return undefined
  const date = dateLongue(bloc.jusquau)
  return dateDeParis(instant) <= bloc.jusquau
    ? t('D’après la source, ils valent jusqu’au {date}.', { date })
    : t('La source les donnait jusqu’au {date} : ils ne valent peut-être plus.', { date })
}

/**
 * Les grilles à montrer dans la fiche (S578) : une grille datée passée se tait
 * dès qu'il en reste une autre de même nature ; seule, elle reste, et dit
 * jusqu'à quand elle valait.
 */
export function grillesAMontrer(horaires: Horaires, instant: Date): Bloc[] {
  const date = dateDeParis(instant)
  const passee = (b: Bloc) => estGrilleDatee(b) && b.jusquau !== undefined && date > b.jusquau
  return horaires.filter((b) => !passee(b) || !horaires.some((x) => x.nature === b.nature && !passee(x)))
}

/** La même fiche, sans ses grilles passées : pour les pages écrites au build (S578). */
export function sansGrillesPassees<F extends { horaires?: Horaires | undefined }>(b: F, instant: Date): F {
  return b.horaires === undefined ? b : { ...b, horaires: grillesAMontrer(b.horaires, instant) }
}

/** « du 1er juillet au 31 août » — la période d'un bloc de saison (S299). */
export function libellePeriode(periode: { du: string; au: string }): string {
  // Un seul jour (S558 : « sauf le 25 décembre »).
  if (periode.du === periode.au) return t('le {date}', { date: dateEnMots(periode.du) })
  return t('du {du} au {au}', { du: dateEnMots(periode.du), au: dateEnMots(periode.au) })
}

/**
 * « Vente fermée du 1er janvier au 31 janvier » : une fermeture datée en une
 * phrase, à la place de sept lignes « fermé » (S558) ; `undefined` pour un
 * bloc qui a des jours ouverts.
 */
export function phraseFermeture(bloc: Bloc): string | undefined {
  const fermeture = fermetureDatee(bloc)
  if (fermeture === undefined) return undefined
  const periode = libellePeriode(fermeture)
  return bloc.nature === 'accueil' ? t('Fermé au public {periode}, d’après la source.', { periode }) : t('Vente fermée {periode}, d’après la source.', { periode })
}

const ORDRE: readonly CleJour[] = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim']
const ABREGE: Readonly<Record<string, CleJour>> = {
  Mon: 'lun',
  Tue: 'mar',
  Wed: 'mer',
  Thu: 'jeu',
  Fri: 'ven',
  Sat: 'sam',
  Sun: 'dim',
}

/**
 * Construits une fois : le moment « maintenant » (S436, S487) juge chaque fiche à
 * chaque minute, et un `Intl.DateTimeFormat` neuf par appel en faisait
 * l'essentiel du coût (revue adverse S436).
 */
const FORMAT_PARIS = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Paris',
  weekday: 'short',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const FORMAT_JOUR_PARIS = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' })

/** Le jour et l'heure à Paris, quel que soit le fuseau du téléphone. */
function aParis(instant: Date): { jour: CleJour; hhmm: string; mmjj: string; annee: number } {
  const parts = FORMAT_PARIS.formatToParts(instant)
  const val = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return {
    jour: ABREGE[val('weekday')] ?? 'lun',
    hhmm: `${val('hour')}:${val('minute')}`,
    mmjj: `${val('month')}-${val('day')}`,
    annee: Number(val('year')),
  }
}

/**
 * Le jour du calendrier à Paris, `n` jours plus tard (ou plus tôt) : « MM-JJ ».
 * En jours, pas en 24 heures : le jour du changement d'heure dure 23 ou
 * 25 heures (revue adverse S299).
 */
function jourDecale(instant: Date, n: number): { mmjj: string; annee: number } {
  const parts = FORMAT_JOUR_PARIS.formatToParts(instant)
  const val = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? '0')
  const jour = new Date(Date.UTC(val('year'), val('month') - 1, val('day') + n))
  return {
    mmjj: `${String(jour.getUTCMonth() + 1).padStart(2, '0')}-${String(jour.getUTCDate()).padStart(2, '0')}`,
    annee: jour.getUTCFullYear(),
  }
}

/** Le jour du calendrier à Paris, à cet instant. */
export const jourDeParis = (instant: Date): { mmjj: string; annee: number } => jourDecale(instant, 0)

/** Le jour du calendrier à Paris, `n` jours plus tard : « AAAA-MM-JJ ». */
const dateDecalee = (instant: Date, n: number): string => {
  const j = jourDecale(instant, n)
  return `${String(j.annee)}-${j.mmjj}`
}

/** Le jour férié qui tombe `n` jours plus tard à Paris, nommé (S91), dans le département de la fiche (S429). */
const ferieDecale = (instant: Date, n: number, departement: string | undefined): string | undefined => {
  const j = jourDecale(instant, n)
  return jourFerie(j.annee, j.mmjj, departement)
}

/** Le prochain samedi ou dimanche, à Paris (S487) ; le jour même compte. */
export function prochainJour(instant: Date, cle: 'sam' | 'dim'): JourDate {
  const ecart = (ORDRE.indexOf(cle) - ORDRE.indexOf(aParis(instant).jour) + 7) % 7
  return { cle, ...jourDecale(instant, ecart) }
}

/**
 * L'heure où commence « ce soir » : choix de Cédric du 26/12 (#468, « Oui,
 * "ce soir" dès 18 h »), consigné dans `docs/DECISIONS.md`. La soirée finit
 * à minuit.
 */
export const SOIR_DES = '18:00'

/** Une soirée : son jour, et l'heure « HH:MM » à partir de laquelle on la juge. */
export interface Soir {
  jour: JourDate
  des: string
}

/**
 * « Ce soir », à Paris (S487) : le soir du jour en cours, à partir de 18 h,
 * ou de l'heure qu'il est quand la soirée a commencé : à 21 h 30, un bar
 * qui a fermé à 21 h n'est plus « ouvert ce soir ».
 */
export function ceSoir(instant: Date): Soir {
  const { jour, hhmm } = aParis(instant)
  return { jour: { cle: jour, ...jourDecale(instant, 0) }, des: hhmm > SOIR_DES ? hhmm : SOIR_DES }
}

/**
 * Un créneau du jour touche-t-il la soirée qui commence à `des` ? Il finit
 * après `des`, à minuit, ou le lendemain. Une règle, lue par le juge
 * (`ouvertLeSoir`) et par la phrase de la ligne (`etatAuMoment`) : §4.
 */
const toucheLaSoiree =
  (des: string) =>
  ([debut, fin]: readonly [string, string]): boolean =>
    fin <= debut || fin > des

/**
 * Ouvert ce soir-là, pour telle nature (S487) ? Oui dès qu'un créneau publié
 * du jour touche la soirée : il finit après `des`, à minuit, ou le
 * lendemain. Comme `ouvertLe` : « inconnu » quand la source ne dit rien du
 * jour ou ne donne pas d'heures, « sous-reserve » avec une remarque ou un
 * jour férié. Un créneau de la veille qui passe minuit ne compte pas : il
 * est fini avant 18 h.
 */
export function ouvertLeSoir(
  horaires: Horaires | undefined,
  soir: Soir,
  nature: Bloc['nature'] = 'accueil',
  departement?: string,
): Ouverture {
  const { jour, des } = soir
  const { bloc } = blocDuJour(horaires, nature, `${String(jour.annee)}-${jour.mmjj}`)
  const valeur = bloc?.[jour.cle]
  if (bloc !== undefined && fermeMalgreLaGrille(bloc, jour, departement)) return 'non'
  if (bloc === undefined || valeur === undefined || valeur === 'heures-non-precisees') return 'inconnu'
  if (!valeur.some(toucheLaSoiree(des))) return 'non'
  return !remarqueNuance(bloc) && jourFerie(jour.annee, jour.mmjj, departement) === undefined ? 'oui' : 'sous-reserve'
}

/** Les `n` jours à venir à Paris, aujourd'hui compris, dans l'ordre du calendrier (S407). */
export function joursAVenir(instant: Date, n: number): JourDate[] {
  const debut = ORDRE.indexOf(aParis(instant).jour)
  return Array.from({ length: n }, (_, i) => ({ cle: ORDRE[(debut + i) % ORDRE.length] ?? 'lun', ...jourDecale(instant, i) }))
}

/** « AAAA-MM-JJ » à Paris : le jour qui choisit le bloc de saison (S299) et dit si une grille vaut encore (S426). */
export function dateDeParis(instant: Date): string {
  return dateDecalee(instant, 0)
}

/** Les jours avant la fin d'une grille où « En bref » (S702) et le tableau (S774) le disent : l'horizon de « Samedi » et « Dimanche ». */
const JOURS_AVANT_LA_FIN = 7

/**
 * « Ces horaires s'arrêtent le 31 décembre 2026. » (S702, #432, Hugo), quand
 * la grille du jour finit dans la semaine et que la source n'en donne pas
 * d'autre pour le lendemain. `dit` : l'état écrit juste avant ; le dernier
 * créneau passé, il donne déjà cette date, qui ne s'écrit pas deux fois (S806).
 */
export function phraseFinProche(horaires: Horaires | undefined, nature: Bloc['nature'], instant: Date, dit = ''): string | undefined {
  const { bloc } = blocDuJour(horaires, nature, dateDeParis(instant))
  const fin = bloc?.jusquau
  if (bloc === undefined || fin === undefined || phraseFermeture(bloc) !== undefined) return undefined
  for (let n = 0; n <= JOURS_AVANT_LA_FIN; n++) {
    if (dateDecalee(instant, n) !== fin) continue
    if (blocDuJour(horaires, nature, dateDecalee(instant, n + 1)).bloc !== undefined) return undefined
    const date = dateLongue(fin)
    return dit.includes(date) ? undefined : t('Ces horaires s’arrêtent le {date}.', { date })
  }
  return undefined
}

/** « HH:MM » à Paris, pour dire l'heure à laquelle l'état a été calculé. */
export function heureDeParis(instant: Date): string {
  return aParis(instant).hhmm
}

/**
 * Ouvert à cet instant, pour telle nature (S19, Hugo) ? Seulement d'après les
 * créneaux publiés : « inconnu » dès que la source ne dit rien du jour, ou
 * ne donne pas d'heures. Un créneau dont la fin précède le début (« 20:00 –
 * 02:00 ») couvre le début du jour suivant ; « 00:00 » en fin veut dire
 * minuit. Une remarque (saison, rendez-vous) rend le « ouvert » sous réserve,
 * comme dans `ouvertLe`.
 */
export function ouvertMaintenant(
  horaires: Horaires | undefined,
  instant: Date,
  nature: Bloc['nature'] = 'accueil',
  departement?: string,
): Maintenant {
  const { jour, hhmm } = aParis(instant)
  // Un jour férié, « ouvert » d'après les créneaux reste sous réserve (S91) :
  // celui du jour où le créneau a commencé.
  const ouvert = (b: Bloc, jusqua: string, ferie: string | undefined): Maintenant => ({
    etat: !remarqueNuance(b) && ferie === undefined ? 'ouvert' : 'sous-reserve',
    jusqua,
    ...(ferie === undefined ? {} : { ferie }),
    ...(remarqueNuance(b) ? { remarque: true as const } : {}),
  })

  // La veille d'abord : un créneau qui a passé minuit, d'après le bloc de la
  // veille (S299 : la veille peut être dans une autre saison).
  const hier = blocDuJour(horaires, nature, dateDecalee(instant, -1)).bloc
  const veille = hier?.[ORDRE[(ORDRE.indexOf(jour) + 6) % 7] ?? 'dim']
  if (hier !== undefined && Array.isArray(veille) && !fermeMalgreLaGrille(hier, jourDecale(instant, -1), departement)) {
    for (const [d, f] of veille) {
      if (f <= d && f !== '00:00' && hhmm < f) return ouvert(hier, f, ferieDecale(instant, -1, departement))
    }
  }

  const { bloc, horsPeriode, perimeLe } = blocDuJour(horaires, nature, dateDecalee(instant, 0))
  if (bloc === undefined) {
    if (perimeLe !== undefined) return { etat: 'inconnu', perimeLe }
    return horsPeriode ? { etat: 'inconnu', horsPeriode: true } : { etat: 'inconnu' }
  }
  const aujourdhui = bloc[jour]
  // Fermé ce jour férié, dit la source (S501) ; un jour déjà fermé dans la grille n'a pas besoin de cette raison.
  const fermeFerie = Array.isArray(aujourdhui) && aujourdhui.length === 0 ? undefined : ferieFerme(bloc, jourDecale(instant, 0), departement)
  if (fermeFerie !== undefined) return { etat: 'ferme', ferie: fermeFerie }
  if (aujourdhui === undefined) return { etat: 'inconnu' }
  if (pasLePremier(bloc, jourDecale(instant, 0))) return { etat: 'ferme' }
  if (aujourdhui === 'heures-non-precisees') return { etat: 'inconnu', sansHeure: remarqueNuance(bloc) || ferieDecale(instant, 0, departement) !== undefined ? 'sous-reserve' : 'oui' }
  for (const [d, f] of aujourdhui) {
    const finDuJour = f <= d
    if (hhmm >= d && (finDuJour || hhmm < f)) return ouvert(bloc, f, ferieDecale(instant, 0, departement))
  }
  return { etat: 'ferme' }
}

/**
 * « ouvert jusqu'à 22 h selon les créneaux, sous réserve… » : la phrase d'un
 * état « sous réserve », la même dans la fiche et dans « En bref » (§4ter).
 * Un jour férié (S91) la dit avant la remarque : « sous réserve de la
 * remarque » mentait quand il n'y en avait pas.
 */
export function phraseSousReserve(m: Maintenant): string {
  const jusqua = m.jusqua === undefined ? '' : t(' jusqu’à {heure}', { heure: formaterHeure(m.jusqua) })
  if (m.ferie === undefined) return t('ouvert{jusqua} selon les créneaux, sous réserve de la remarque ci-dessous.', { jusqua })
  const ferie = m.ferie === VENDREDI_SAINT() ? t('ouvert{jusqua} selon les créneaux, mais c’est le {ferie} : la source ne dit pas si ses horaires valent ce jour-là.', { jusqua, ferie: m.ferie }) : t('ouvert{jusqua} selon les créneaux, mais c’est un jour férié ({ferie}) : la source ne dit pas si ses horaires valent ce jour-là.', {
    jusqua,
    ferie: m.ferie,
  })
  return m.remarque === true ? `${ferie} ${t('Voyez aussi la remarque ci-dessous.')}` : ferie
}

/** La phrase d'un état « fermé », la même dans la fiche et dans « En bref » : un jour férié où la source dit fermer se nomme (S501). */
export function phraseFerme(m: Maintenant): string {
  if (m.ferie !== undefined) return t('fermé aujourd’hui, jour férié ({ferie}), d’après la source.', { ferie: m.ferie })
  return t('fermé, d’après les horaires publiés.')
}

/**
 * La phrase d'un état « inconnu », la même dans la fiche et dans « En bref » :
 * pourquoi on ne sait pas, puis ce qu'on sait, la prochaine ouverture (S601,
 * #286). La plupart des sources ne citent que leurs jours d'ouverture : les
 * autres restent « non précisés », jamais « fermés » (AGENTS.md §0).
 */
export function phraseEtatInconnu(m: Maintenant, horaires: Horaires, nature: Bloc['nature'], instant: Date, departement?: string): string {
  // Ouvert ce jour, sans heures : une ouverture plus tard ferait croire qu'elle est la première.
  if (m.sansHeure !== undefined) return t('ouvert aujourd’hui, d’après la source, qui ne dit pas à quelles heures.')
  const pourquoi = phraseInconnu(m)
  const p = prochaineOuverture(horaires, instant, nature, departement)
  if (p.etat === 'inconnue') return pourquoi
  // Un jour dit ouvert sans heures vient avant le créneau (S624) : le dire d'abord.
  if (p.etat === 'jour-sans-heure' || p.dAbord !== undefined) return `${pourquoi} ${phraseProchaine(horaires, nature, instant, departement)}`
  // « Les jours d'avant ne sont pas précisés » (S384) redirait `pourquoi`.
  const quand = quandProchaine(p)
  const connue =
    p.ferie !== undefined
      ? t('Prochaine ouverture connue : {quand}, sous réserve ({ferie}).', { quand, ferie: nommerFerie(p.ferie) })
      : p.sousReserve
        ? t('Prochaine ouverture connue : {quand}, sous réserve.', { quand })
        : t('Prochaine ouverture connue : {quand}.', { quand })
  return `${pourquoi} ${connue}`
}

/** S431 (#456) : un jour dit ouvert, sans heures. */
type JourSansHeure = { etat: 'jour-sans-heure'; jour: CleJour; date?: string; dansJours: number; sousReserve: boolean; ferie?: string; joursNonPrecises?: true }

export type Prochaine =
  /** `date`, « MM-JJ », au-delà d'une semaine seulement : « vendredi » seul se lirait le plus proche (S501). */
  | { etat: 'connue'; jour: CleJour; date?: string; heure: string; dansJours: number; sousReserve: boolean; ferie?: string; joursNonPrecises?: true; dAbord?: JourSansHeure }
  /** `fermeture` : la source annonce une fermeture datée dans la semaine (S558, #302). */
  | { etat: 'inconnue'; perimeLe?: string; fermeture?: { du: string; au: string } }
  /** Aucun créneau dans la semaine, mais un jour ouvert sans heures. */
  | JourSansHeure

/**
 * La prochaine ouverture d'après les créneaux publiés (S295 : « fermé »
 * seul ne disait pas quand revenir ; Google Maps le dit). On avance jour
 * par jour depuis maintenant. Un jour que la source ne dit pas, ou ouvert
 * sans heures, ne s'annonce pas comme une ouverture (on ne sait pas quand) :
 * on le passe, et le créneau trouvé ensuite porte `joursNonPrecises` (S384,
 * #278 : le vendredi seul de Tête de Mule n'était jamais annoncé). Une
 * semaine entière sans créneau : le premier jour ouvert sans heures
 * s'annonce comme tel (S431, #456), sinon rien.
 */
export function prochaineOuverture(
  horaires: Horaires | undefined,
  instant: Date,
  nature: Bloc['nature'] = 'accueil',
  departement?: string,
): Prochaine {
  const { jour, hhmm } = aParis(instant)
  const depart = ORDRE.indexOf(jour)
  // Jusqu'au même jour de la semaine suivante : ouvert le seul samedi
  // matin, samedi après-midi doit dire « samedi » (revue adverse S295).
  // Chaque jour lit le bloc de sa saison ; hors de toute période, rien ne
  // s'annonce (S299).
  let nonPrecis = false
  let tu = false
  let fermeture: { du: string; au: string } | undefined
  let sansHeure: JourSansHeure | undefined
  const inconnue = (): Prochaine => (fermeture === undefined ? { etat: 'inconnue' } : { etat: 'inconnue', fermeture })
  // Un jour férié sauté (S501) : le même jour, une semaine plus tard, est
  // hors de cette fenêtre ; elle s'allonge d'autant.
  let dernier = 7
  const dateLointaine = (n: number) => (n > 7 ? { date: jourDecale(instant, n).mmjj } : {})
  for (let n = 0; n <= dernier; n++) {
    const cle = ORDRE[(depart + n) % 7] ?? 'lun'
    const { bloc, perimeLe } = blocDuJour(horaires, nature, dateDecalee(instant, n))
    // Une grille datée qui s'arrête avant le prochain créneau le dit (S427, Hugo).
    if (bloc === undefined) return sansHeure ?? (perimeLe === undefined ? inconnue() : { etat: 'inconnue', perimeLe })
    fermeture ??= fermetureDatee(bloc)
    // Fermé ce jour férié, dit la source : on le passe, sans dire « non précisé » (S501).
    // De même un samedi qui n'est pas le premier du mois (S616) : seul un jour
    // de la grille allonge la recherche, sinon elle ne finirait pas.
    if (fermeMalgreLaGrille(bloc, jourDecale(instant, n), departement)) {
      if (bloc[cle] !== undefined || !pasLePremier(bloc, jourDecale(instant, n))) dernier = n + 7
      continue
    }
    const valeur = bloc[cle]
    if (valeur === undefined || valeur === 'heures-non-precisees') {
      nonPrecis = true
      if (valeur === undefined) tu = true
      // Aujourd'hui (n = 0) se dit par l'état de l'instant, pas par « prochain ».
      else if (n > 0 && sansHeure === undefined) {
        const ferie = ferieDecale(instant, n, departement)
        sansHeure = {
          etat: 'jour-sans-heure',
          jour: cle,
          ...dateLointaine(n),
          dansJours: n,
          sousReserve: remarqueNuance(bloc) || ferie !== undefined,
          ...(ferie === undefined ? {} : { ferie }),
          ...(tu ? { joursNonPrecises: true as const } : {}),
        }
      }
      continue
    }
    const debut = valeur.map(([d]) => d).find((d) => n > 0 || d > hhmm)
    if (debut !== undefined) {
      const ferie = ferieDecale(instant, n, departement)
      return {
        etat: 'connue',
        jour: cle,
        ...dateLointaine(n),
        heure: debut,
        dansJours: n,
        sousReserve: remarqueNuance(bloc) || ferie !== undefined,
        ...(ferie === undefined ? {} : { ferie }),
        ...(nonPrecis ? { joursNonPrecises: true as const } : {}),
        // Un jour dit ouvert sans heures vient avant : la fiche le dit d'abord (S624).
        ...(sansHeure === undefined ? {} : { dAbord: sansHeure }),
      }
    }
  }
  return sansHeure ?? inconnue()
}

/** « vendredi », ou « vendredi 8 janvier » au-delà d'une semaine (S501). */
const jourEtDate = (p: { jour: CleJour; date?: string }): string =>
  p.date === undefined ? nomDuJour(p.jour) : t('{jour} {date}', { jour: nomDuJour(p.jour), date: dateEnMots(p.date) })

/**
 * « aujourd'hui à 15 h », « demain à 9 h », « jeudi à 18 h » : le « quand »
 * d'une prochaine ouverture, le même dans la fiche et sur la ligne de liste
 * (S434, §4).
 */
export function quandProchaine(p: Extract<Prochaine, { etat: 'connue' }>): string {
  const heure = formaterHeure(p.heure)
  return p.dansJours === 0
    ? t('aujourd’hui à {heure}', { heure })
    : p.dansJours === 1
      ? t('demain à {heure}', { heure })
      : p.dansJours === 7
        ? // Le même jour de la semaine, la semaine suivante : « vendredi » seul, dit un vendredi soir, se lit « aujourd'hui » (S384, Hugo).
          t('{jour} prochain à {heure}', { jour: nomDuJour(p.jour), heure })
        : t('{jour} à {heure}', { jour: jourEtDate(p), heure })
}

/** « Prochain jour ouvert : samedi, heures non précisées par la source. » (S431) */
function phraseJourSansHeure(p: JourSansHeure): string {
  const jour = p.dansJours === 7 ? t('{jour} prochain', { jour: nomDuJour(p.jour) }) : jourEtDate(p)
  if (p.joursNonPrecises === true) {
    if (p.ferie !== undefined)
      return t('Prochain jour ouvert connu : {jour}, heures non précisées par la source, sous réserve ({ferie}) ; les jours d’avant ne sont pas précisés.', { jour, ferie: nommerFerie(p.ferie) })
    return p.sousReserve
      ? t('Prochain jour ouvert connu : {jour}, heures non précisées par la source, sous réserve ; les jours d’avant ne sont pas précisés.', { jour })
      : t('Prochain jour ouvert connu : {jour}, heures non précisées par la source ; les jours d’avant ne sont pas précisés.', { jour })
  }
  if (p.ferie !== undefined) return t('Prochain jour ouvert : {jour}, heures non précisées par la source, sous réserve ({ferie}).', { jour, ferie: nommerFerie(p.ferie) })
  return p.sousReserve
    ? t('Prochain jour ouvert : {jour}, heures non précisées par la source, sous réserve.', { jour })
    : t('Prochain jour ouvert : {jour}, heures non précisées par la source.', { jour })
}

/**
 * « Prochaine ouverture : vendredi à 14 h. » — ou rien de déduit (S295, RF3).
 * Tous les blocs de la nature : la saison suivante, si elle est publiée,
 * dit quand on rouvre (revue adverse S299).
 */
export function phraseProchaine(horaires: Horaires, nature: Bloc['nature'], instant: Date, departement?: string): string {
  const p = prochaineOuverture(horaires, instant, nature, departement)
  if (p.etat === 'inconnue' && p.fermeture !== undefined) return t('La source annonce une fermeture {periode}.', { periode: libellePeriode(p.fermeture) })
  if (p.etat === 'inconnue')
    return p.perimeLe === undefined
      ? t('La source ne dit pas quand elle rouvre.')
      : t('La source ne donne ses horaires que jusqu’au {date}.', { date: dateLongue(p.perimeLe) })
  if (p.etat === 'jour-sans-heure') return phraseJourSansHeure(p)
  const quand = quandProchaine(p)
  if (p.dAbord !== undefined) {
    // S624 (#484) : « les jours d'avant ne sont pas précisés » était faux d'un jour dit ouvert.
    const heure =
      p.ferie !== undefined
        ? t('Prochaine heure connue : {quand}, sous réserve ({ferie}).', { quand, ferie: nommerFerie(p.ferie) })
        : p.sousReserve
          ? t('Prochaine heure connue : {quand}, sous réserve.', { quand })
          : t('Prochaine heure connue : {quand}.', { quand })
    return `${phraseJourSansHeure(p.dAbord)} ${heure}`
  }
  if (p.joursNonPrecises === true) {
    // S384 : le créneau est publié, les jours d'avant ne le sont pas.
    if (p.ferie !== undefined)
      return t('Prochaine ouverture connue : {quand}, sous réserve ({ferie}) ; les jours d’avant ne sont pas précisés par la source.', { quand, ferie: nommerFerie(p.ferie) })
    return p.sousReserve
      ? t('Prochaine ouverture connue : {quand}, sous réserve ; les jours d’avant ne sont pas précisés par la source.', { quand })
      : t('Prochaine ouverture connue : {quand} ; les jours d’avant ne sont pas précisés par la source.', { quand })
  }
  if (p.ferie !== undefined) return t('Prochaine ouverture : {quand}, sous réserve ({ferie}).', { quand, ferie: nommerFerie(p.ferie) })
  return p.sousReserve ? t('Prochaine ouverture : {quand}, sous réserve.', { quand }) : t('Prochaine ouverture : {quand}.', { quand })
}


/**
 * L'autre nature passe-t-elle devant celle de tête, sur la ligne (S601, Hugo) ?
 * Quand celle de tête ne dit rien du jour, et que le prochain créneau de
 * l'autre vient plus tôt : « mercredi à 17 h » cachait une vente ouverte
 * l'après-midi même.
 */
function passeAvant(horaires: Horaires | undefined, instant: Date, autre: Bloc['nature'], enTete: Bloc['nature'], departement?: string): boolean {
  const m = ouvertMaintenant(horaires, instant, enTete, departement)
  if (m.etat !== 'inconnu' || m.sansHeure !== undefined) return false
  const deLAutre = prochaineOuverture(horaires, instant, autre, departement)
  if (deLAutre.etat !== 'connue') return false
  const deLaTete = prochaineOuverture(horaires, instant, enTete, departement)
  if (deLaTete.etat !== 'connue') return true
  return deLAutre.dansJours !== deLaTete.dansJours ? deLAutre.dansJours < deLaTete.dansJours : deLAutre.heure < deLaTete.heure
}

/**
 * L'état court de la ligne de liste (S295, Hugo : il fallait ouvrir chaque
 * fiche pour savoir). L'accueil du public d'abord, sinon la vente, sauf
 * quand seule la vente est ouverte ; quand la source ne dit rien de
 * l'instant, la prochaine ouverture connue (S601), sinon rien : la ligne ne
 * devine pas.
 */
export function etatPourLaListe(horaires: Horaires | undefined, instant: Date, departement?: string): string | undefined {
  const enTete = natureEnTete(horaires, instant, departement)
  if (enTete === undefined) return undefined
  // Quand la nature en tête n'est pas ouverte et que l'autre l'est, la ligne
  // dit celle qui est ouverte (S436, Hugo : le filtre « maintenant » gardait
  // des lignes qui se disaient fermées, la boutique étant ouverte). « En
  // bref » et le tableau gardent l'accueil en tête : la fiche dit les deux.
  const estOuvert = (n: Bloc['nature']) => {
    const etat = ouvertMaintenant(horaires, instant, n, departement).etat
    return etat === 'ouvert' || etat === 'sous-reserve'
  }
  const autre = horaires?.find((b) => b.nature !== enTete)?.nature
  const nature = autre !== undefined && !estOuvert(enTete) && (estOuvert(autre) || passeAvant(horaires, instant, autre, enTete, departement)) ? autre : enTete
  const m = ouvertMaintenant(horaires, instant, nature, departement)
  if (m.etat === 'inconnu') {
    // « Ouvert, heures non précisées » : une réponse, pas un renvoi à plus
    // tard (S601, Hugo : 1989 Brewing, ouvert ce soir, se rayait).
    if (m.sansHeure !== undefined) {
      const dit = nature === 'accueil' ? t('Ouvert aujourd’hui, heures non précisées') : t('Vente ouverte aujourd’hui, heures non précisées')
      return m.sansHeure === 'oui' ? dit : t('{etat}, sous réserve', { etat: dit })
    }
    // Le jour n'est pas dit, le prochain créneau l'est (S601, #286) : la
    // ligne le donne, sans laisser croire « fermé jusque-là ».
    const p = prochaineOuverture(horaires, instant, nature, departement)
    if (p.etat !== 'connue') return undefined
    const quand = quandProchaine(p)
    const connue =
      nature === 'accueil'
        ? t('Aujourd’hui non précisé · ouverture connue : {quand}', { quand })
        : t('Aujourd’hui non précisé · vente connue : {quand}', { quand })
    // Une remarque peut contredire la date (« fermé en janvier ») : la ligne y envoie.
    // La même formule que partout, celle que l’aide explique (S720, #549).
    return p.sousReserve ? t('{etat}, sous réserve', { etat: connue }) : connue
  }
  const ouvert = m.etat !== 'ferme'
  const texte =
    nature === 'accueil'
      ? ouvert
        ? t('Ouvert au public maintenant')
        : t('Fermé au public maintenant')
      : ouvert
        ? t('Vente ouverte maintenant')
        : t('Vente fermée maintenant')
  if (ouvert) {
    // L'heure de fin du créneau (S434) : « ouvert » seul ne disait pas si le détour valait encore la peine.
    const jusqua = m.jusqua === undefined ? texte : t('{etat}, jusqu’à {heure}', { etat: texte, heure: formaterHeure(m.jusqua) })
    return m.etat === 'sous-reserve' ? t('{etat}, sous réserve', { etat: jusqua }) : jusqua
  }
  // Fermé : quand ça rouvre (S434). Des jours non précisés avant le créneau
  // trouvé (S384, le cas le plus courant : une source qui ne cite que ses
  // jours d'ouverture) : « ouverture connue », la fiche dit le reste.
  const p = prochaineOuverture(horaires, instant, nature, departement)
  if (p.etat === 'inconnue' && p.fermeture !== undefined) return t('{etat} · fermeture jusqu’au {date}', { etat: texte, date: dateEnMots(p.fermeture.au) })
  if (p.etat !== 'connue') return texte
  const quand = quandProchaine(p)
  const rouvre =
    p.joursNonPrecises === true
      ? t('{etat} · ouverture connue : {quand}', { etat: texte, quand })
      : t('{etat} · ouvre {quand}', { etat: texte, quand })
  return p.sousReserve ? t('{etat}, sous réserve', { etat: rouvre }) : rouvre
}

/**
 * La nature dont on dit l'état en tête : l'accueil du public d'abord, sinon
 * la première (la vente). Une seule règle pour la ligne de liste, « En
 * bref » et le tableau des horaires, qui ne la redit pas (S312, CLAUDE.md §4).
 * Quand l'accueil ne dit plus rien parce que sa grille a passé sa date de
 * fin, et que la vente dit un état à cet instant, la vente passe en tête
 * (S427, revue adverse de S426). Lu sur l'état calculé, pas sur les dates :
 * une vente hors saison ou un créneau d'accueil commencé la veille gardent
 * l'accueil en tête (revue adverse de S427). Sans vente utile, l'accueil
 * reste en tête pour dire sa date de fin.
 *
 * De même quand l'accueil est inconnu à cet instant et que la vente est
 * ouverte (S601, #286) : « la source ne dit pas » cachait la seule réponse
 * utile. Un accueil dit fermé, lui, répond : il garde sa place.
 */
export function natureEnTete(horaires: Horaires | undefined, instant: Date, departement?: string): Bloc['nature'] | undefined {
  if (horaires?.some((b) => b.nature === 'accueil') !== true) return horaires?.[0]?.nature
  const accueil = ouvertMaintenant(horaires, instant, 'accueil', departement)
  const autre = horaires.find((b) => b.nature !== 'accueil')?.nature
  if (accueil.etat !== 'inconnu' || autre === undefined) return 'accueil'
  const { etat } = ouvertMaintenant(horaires, instant, autre, departement)
  return etat === 'ouvert' || etat === 'sous-reserve' || (accueil.perimeLe !== undefined && etat !== 'inconnu') ? autre : 'accueil'
}

/**
 * Les natures dont « En bref » dit l'état : celle en tête, et la vente quand
 * le bar est dit fermé à cet instant et que la boutique a une grille ce
 * jour-là (S742, #551, « Les deux », 28/12). Lu aussi par le tableau des
 * horaires, qui ne redit pas ces états (S312, §4).
 */
export function naturesEnBref(horaires: Horaires | undefined, instant: Date, departement?: string): Bloc['nature'][] {
  const enTete = natureEnTete(horaires, instant, departement)
  if (enTete === undefined) return []
  if (enTete !== 'accueil' || ouvertMaintenant(horaires, instant, 'accueil', departement).etat !== 'ferme') return [enTete]
  return blocDuJour(horaires, 'vente', dateDeParis(instant)).bloc === undefined ? [enTete] : [enTete, 'vente']
}

/** « samedi » en français, « Saturday » en anglais : les jours anglais prennent une majuscule. */
export function nomDuJour(cle: CleJour): string {
  const nom = t(JOURS.find((j) => j.cle === cle)?.nom ?? '')
  return langueCourante() === 'fr' ? nom.toLowerCase() : nom
}

/** Un moment qui n'est pas « maintenant » (S487) : ce soir, le prochain samedi ou dimanche. */
export type MomentDuJour = { quand: 'soir'; soir: Soir } | { quand: 'sam' | 'dim'; jour: JourDate }

/**
 * Ce que la ligne de liste dit d'un moment demandé (S487, CA7) : « Samedi :
 * 15 h – 22 h », « Ce soir : 17 h – 23 h », « , sous réserve » avec une
 * remarque ou un jour férié, « Samedi : fermé » ; rien quand la source ne
 * dit rien de ce jour, la ligne ne devine pas. Pour « ce soir », seuls les
 * créneaux qui touchent la soirée sont dits ; un jour « ouvert, heures non
 * précisées » ne dit rien du soir.
 *
 * L'accueil d'abord ; la vente, nommée, quand l'accueil ne dit rien du
 * moment ou n'ouvre pas alors qu'elle ouvre : comme pour « maintenant »
 * (S436, Hugo), une ligne rangée parmi les ouvertes ne se dit pas fermée.
 */
export function etatAuMoment(horaires: Horaires | undefined, moment: MomentDuJour, departement?: string): string | undefined {
  const jour = moment.quand === 'soir' ? moment.soir.jour : moment.jour
  const lire = (nature: Bloc['nature']): { ouvert: boolean; heures: string } | undefined => {
    const ouverture = moment.quand === 'soir' ? ouvertLeSoir(horaires, moment.soir, nature, departement) : ouvertLe(horaires, moment.jour, nature, departement)
    if (ouverture === 'inconnu') return undefined
    if (ouverture === 'non') return { ouvert: false, heures: t('fermé') }
    const valeur = blocDuJour(horaires, nature, `${String(jour.annee)}-${jour.mmjj}`).bloc?.[jour.cle]
    const dits = moment.quand === 'soir' && Array.isArray(valeur) ? valeur.filter(toucheLaSoiree(moment.soir.des)) : valeur
    const heures = formaterCreneaux(dits)
    return { ouvert: true, heures: ouverture === 'sous-reserve' ? t('{etat}, sous réserve', { etat: heures }) : heures }
  }
  const accueil = lire('accueil')
  const vente = lire('vente')
  // Des appels littéraux : le test des traductions les retrouve (§4ter).
  const quand = { soir: t('Ce soir'), sam: t('Samedi'), dim: t('Dimanche') }[moment.quand]
  if (accueil !== undefined && (accueil.ouvert || vente?.ouvert !== true)) return t('{quand} : {heures}', { quand, heures: accueil.heures })
  return vente === undefined ? undefined : t('{quand}, vente : {heures}', { quand, heures: vente.heures })
}

/**
 * L'état de la ligne d'une brasserie : aucun quand elle est fermée (S424,
 * revue adverse et Bernard : la ligne disait « ouvert » à côté de « fermée »).
 * Avec un moment demandé (S487), ses horaires de ce moment, à la place de
 * l'état de maintenant.
 */
export function etatDeLaLigne(b: Pick<Brasserie, 'horaires' | 'fermee'> & { d?: string }, instant: Date, moment?: MomentDuJour): string | undefined {
  if (!enActivite(b)) return undefined
  return moment === undefined ? etatPourLaListe(b.horaires, instant, b.d) : etatAuMoment(b.horaires, moment, b.d)
}
