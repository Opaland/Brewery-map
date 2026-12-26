import { useState } from 'react'

/** Ce que l'écran dit après le geste ; `n` change à chaque annonce (S317). */
export interface EtatPartage {
  dit: '' | 'partage' | 'copie' | 'echec'
  n: number
}

/**
 * Remettre quelque chose au menu de partage du téléphone, ou le copier
 * (S27, S482, S483). Une seule fois écrit (CLAUDE.md §4) : le bouton
 * « Partager » d'une fiche avalait tout refus du menu, pas seulement
 * l'annulation, et toucher ne faisait rien (#509).
 *
 * - pas de menu : la copie ;
 * - menu refermé (`AbortError`) : c'est annuler, rien à dire ;
 * - tout autre refus du menu : la copie, plutôt que rien ;
 * - pas de presse-papiers (page non sécurisée, vue intégrée), ou copie
 *   refusée : l'écran le dit, sans erreur (revue S27).
 *
 * Chaque annonce est un nouveau nœud (`n`) : à texte égal, une seconde
 * copie n'était pas redite par un lecteur d'écran (S317).
 */
export function usePartage(): { etat: EtatPartage; partager: (donnees: ShareData, aCopier: string) => void } {
  const [etat, setEtat] = useState<EtatPartage>({ dit: '', n: 0 })
  const dire = (dit: EtatPartage['dit']) => {
    setEtat((e) => ({ dit, n: e.n + 1 }))
  }
  const copier = (texte: string) => {
    const pressePapiers = (navigator as { clipboard?: Clipboard }).clipboard
    if (pressePapiers === undefined) {
      dire('echec')
      return
    }
    pressePapiers.writeText(texte).then(
      () => {
        dire('copie')
      },
      () => {
        dire('echec')
      },
    )
  }
  const partager = (donnees: ShareData, aCopier: string) => {
    // Un nouveau geste efface ce que disait le précédent : après un menu
    // refermé, « Lien copié. » restait à l'écran (revue adverse S483).
    setEtat((e) => ({ dit: '', n: e.n }))
    if (typeof navigator.share !== 'function') {
      copier(aCopier)
      return
    }
    navigator.share(donnees).then(
      () => {
        dire('partage')
      },
      (e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return
        copier(aCopier)
      },
    )
  }
  return { etat, partager }
}
