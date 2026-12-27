import { useEffect, useRef, type ReactNode } from 'react'
import { t } from './i18n'

/**
 * Le panneau modal de l'aide (S640), partagé avec le message qui la remplace
 * quand elle n'a pas pu se charger. Le navigateur tient le focus dedans,
 * referme sur Échap et rend le focus au bouton d'où l'on vient.
 */
export function PanneauAide({ onFermer, children }: { onFermer: () => void; children: ReactNode }) {
  const panneau = useRef<HTMLDialogElement>(null)
  const appuiDehors = useRef(false)
  useEffect(() => {
    const d = panneau.current
    if (d === null || d.open) return
    // Arrivée trop tard sur un réseau lent : la personne écrit déjà ailleurs.
    // Lui prendre le clavier serait pire que de ne pas s'ouvrir (S616, #538).
    if (document.activeElement?.matches('input, select, textarea') === true) onFermer()
    else d.showModal()
  }, [onFermer])
  return (
    <dialog
      ref={panneau}
      className="aide"
      aria-labelledby="titre-aide"
      data-testid="aide"
      onClose={onFermer}
      onPointerDown={(e) => {
        appuiDehors.current = e.target === e.currentTarget
      }}
      onClick={(e) => {
        // À côté du panneau, le toucher arrive sur le `dialog` lui-même. Une
        // sélection de texte qui finit dehors aussi : l'appui doit donc y avoir
        // commencé, et le relâchement y finir.
        const r = e.currentTarget.getBoundingClientRect()
        const dehors = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
        if (appuiDehors.current && dehors) e.currentTarget.close()
      }}
    >
      <div className="aide-contenu">
        <div className="aide-tete depart-actions">
          <h2 id="titre-aide">{t('Aide')}</h2>
          <button
            type="button"
            onClick={() => {
              panneau.current?.close()
            }}
            data-testid="fermer-aide"
          >
            {t('Fermer')}
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
