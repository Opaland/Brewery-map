import { useContext, type ReactNode } from 'react'
import type { EntreeDAide } from './core/aide'
import { OuvrirAide } from './ouvrirAide'

/** Une question écrite en entier, qui ouvre l'aide à sa réponse (S610, #345). */
export function BoutonAide({ entree, children }: { entree: EntreeDAide; children: ReactNode }) {
  const ouvrir = useContext(OuvrirAide)
  return (
    <button
      type="button"
      className="lien-bouton"
      aria-haspopup="dialog"
      onClick={(e) => {
        ouvrir(entree, e.currentTarget)
      }}
      data-testid={`aide-${entree}`}
    >
      {children}
    </button>
  )
}
