/**
 * L'interface en anglais (S48–S50), pour les visiteurs étrangers (epic E10).
 *
 * La clé d'un texte est le texte français lui-même (à la gettext) : le code
 * reste lisible, et une phrase française oubliée dans le dictionnaire se
 * voit. `tests/unit/i18n.test.ts` lit tous les appels `t('…')` du code et
 * exige leur traduction, et aucune traduction orpheline (CLAUDE.md §4ter).
 *
 * Les fiches (justifications, notes, adresses) restent en français : ce
 * sont des citations de leurs sources, pas des textes de l'application.
 *
 * L'anglais ne s'allume qu'une fois tous les écrans traduits
 * (`ANGLAIS_PRET`, S50) : une interface à moitié traduite serait pire
 * qu'une interface française.
 */
export type Langue = 'fr' | 'en'

export const ANGLAIS_PRET = true

/** La langue de l'interface : la première langue du navigateur que l'on sait parler. */
export function langueDe(langues: readonly string[], anglaisPret: boolean = ANGLAIS_PRET): Langue {
  for (const l of langues) {
    const code = l.toLowerCase().slice(0, 2)
    if (code === 'fr') return 'fr'
    if (code === 'en' && anglaisPret) return 'en'
  }
  return 'fr'
}

let langue: Langue = 'fr'

/**
 * Le dictionnaire anglais (22 Ko gzip le 27/12) ne vient que pour qui lit
 * l'anglais (S559) : embarqué, il pesait un dixième du premier écran de tous.
 */
let anglais: Readonly<Record<string, string>> = {}

/** Pose le dictionnaire. Les tests l'appellent une fois pour tous (`tests/setup-langue.ts`). */
export function poserAnglais(dictionnaire: Readonly<Record<string, string>>): void {
  anglais = dictionnaire
}

/** Va chercher le dictionnaire anglais et le pose. Rejette s'il ne vient pas. */
export async function chargerAnglais(): Promise<void> {
  poserAnglais((await import('./textes/en')).EN)
}

/**
 * Met l'interface dans la langue demandée, avant le premier rendu. L'anglais
 * attend son dictionnaire, `delaiMs` au plus : sans lui, la page part en
 * français et le dit (`lang="fr"`), et n'en change plus en cours de visite,
 * un dictionnaire tardif laisserait un écran à moitié traduit.
 */
export async function preparerLangue(l: Langue, delaiMs: number, charger: () => Promise<void> = chargerAnglais): Promise<void> {
  if (l === 'fr') {
    choisirLangue('fr')
    return
  }
  const venu = await Promise.race([
    charger().then(() => true, () => false),
    new Promise<boolean>((ok) => {
      setTimeout(() => {
        ok(false)
      }, delaiMs)
    }),
  ])
  choisirLangue(venu ? l : 'fr')
}

export function choisirLangue(l: Langue): void {
  langue = l
  if (typeof document !== 'undefined') document.documentElement.lang = l
}

export function langueCourante(): Langue {
  return langue
}

/**
 * Le texte dans la langue de l'interface. `{nom}` est remplacé par
 * `params.nom`, dans les deux langues. `dans` impose une langue : l'affichette
 * reste en français quelle que soit l'interface (S49, S480).
 */
export function t(fr: string, params?: Readonly<Record<string, string | number>>, dans: Langue = langue): string {
  const texte = dans === 'en' ? (anglais[fr] ?? fr) : fr
  return params === undefined ? texte : texte.replace(/\{(\w+)\}/g, (m, k: string) => String(params[k] ?? m))
}
