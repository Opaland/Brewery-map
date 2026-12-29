import { useCallback, useState, useSyncExternalStore } from 'react'
import { chargerAnglais, choisirLangue, langueCourante, type Langue } from './i18n'

/**
 * La langue choisie (S777, #466). Le français d'abord, quelle que soit la
 * langue du navigateur : le robot d'un moteur lisait l'accueil en anglais
 * (décision de Cédric du 29/12, « Oui, français d'abord »). L'anglais se
 * choisit d'un toucher, dans l'en-tête, et reste sur cet appareil.
 *
 * `localStorage`, comme le miroir du thème : il se lit avant le premier rendu.
 */
export const CLE_LANGUE = 'mousse-de-poche-langue'

/** Le choix gardé, ou rien : jamais choisi, ou appareil qui ne garde rien. */
export function langueGardee(): Langue | undefined {
  try {
    const l = localStorage.getItem(CLE_LANGUE)
    return l === 'fr' || l === 'en' ? l : undefined
  } catch {
    return undefined
  }
}

function garder(l: Langue): void {
  try {
    localStorage.setItem(CLE_LANGUE, l)
  } catch {
    // Stockage refusé : le choix vaut pour cette visite.
  }
}

/** « Tout effacer » : l'écran garde sa langue jusqu'à la prochaine ouverture. */
export function oublierLangue(): void {
  try {
    localStorage.removeItem(CLE_LANGUE)
  } catch {
    // Rien n'était gardé.
  }
}

const abonnes = new Set<() => void>()
/** Prévient d'un changement de langue fait, quel que soit le bouton touché. */
export const abonner = (f: () => void) => {
  abonnes.add(f)
  return () => {
    abonnes.delete(f)
  }
}

/**
 * Change de langue sans recharger : la recherche, la fiche ouverte et un
 * départ « Autour de moi » seraient perdus (revues S777). Les textes sont lus
 * à chaque rendu par `t()` : redessiner suffit. Faux si l'anglais n'est pas
 * venu : rien n'a changé, à dire.
 */
export async function changerDeLangue(l: Langue, charger: () => Promise<void> = chargerAnglais): Promise<boolean> {
  if (l === 'en') {
    try {
      await charger()
    } catch {
      return false
    }
  }
  choisirLangue(l)
  garder(l)
  for (const f of abonnes) f()
  return true
}

/** La langue de l'interface ; redessine le composant quand elle change. */
export function useLangue(): Langue {
  // Rendue aussi sans navigateur (tests de la fiche, aperçu des lots) : la même lecture.
  return useSyncExternalStore(abonner, langueCourante, langueCourante)
}

/**
 * Ce que font les deux boutons, celui de l'en-tête et celui de la fiche
 * (S788, #606) : demander la langue, et retenir qu'elle n'est pas venue pour
 * le dire près du bouton touché. Effacé avant chaque essai : un second échec
 * se redit.
 */
export function useDemandeDeLangue(): { absent: boolean; demander: (l: Langue) => Promise<boolean> } {
  const [echec, setEchec] = useState(false)
  const langue = useLangue()
  const demander = useCallback(async (l: Langue) => {
    setEchec(false)
    const fait = await changerDeLangue(l)
    setEchec(!fait)
    return fait
  }, [])
  // L'autre bouton a pu réussir depuis.
  return { absent: echec && langue === 'fr', demander }
}

/**
 * Faut-il proposer l'anglais dans la fiche ? Un lien partagé y mène, l'en-tête
 * hors de l'écran (Emma, S777) : à qui lit l'application en français sans
 * l'avoir choisi, sur un navigateur qui ne demande pas le français.
 */
export function proposerAnglais(langues: readonly string[] = navigator.languages): boolean {
  return langueCourante() === 'fr' && langueGardee() === undefined && !langues.some((l) => l.toLowerCase().startsWith('fr'))
}
