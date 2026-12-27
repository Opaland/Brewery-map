import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { aideDeLEtat, etatAvecAide } from './core/retour'
import { t } from './i18n'
import { LimiteDeChargement } from './LimiteDeChargement'
import { ecouterAide, type SujetAide } from './ouvrirAide'
import { PanneauAide } from './PanneauAide'

/** Hors du premier écran (S640) : ses textes ne servent qu'à qui les demande. Gardé pour servir sans connexion, comme tout `assets/`. */
const Aide = lazy(() => import('./Aide'))

/**
 * L'aide, montée quand on l'ouvre. Elle pose une entrée d'historique, copie
 * de celle d'en dessous : « retour » la referme, elle seule (S435, S495).
 * Les autres écoutes de `popstate` ne doivent rien en voir : une vue ouverte
 * depuis le carnet se fermait derrière l'aide.
 */
export function AideDifferee() {
  const [ouverte, setOuverte] = useState<{ sujet: SujetAide | undefined } | null>(null)
  const ouverteRef = useRef(false)
  const recule = useRef(false)

  const fermer = useCallback(() => {
    ouverteRef.current = false
    setOuverte(null)
    if (!aideDeLEtat(window.history.state) || recule.current) return
    recule.current = true
    window.history.back()
  }, [])

  useEffect(
    () =>
      ecouterAide((sujet) => {
        // Rouverte avant que le navigateur ait reculé : l'entrée partirait sous elle.
        if (recule.current) return
        if (!aideDeLEtat(window.history.state)) window.history.pushState(etatAvecAide(window.history.state), '')
        ouverteRef.current = true
        setOuverte({ sujet })
      }),
    [],
  )
  useEffect(() => {
    const suivre = (e: PopStateEvent) => {
      if (!ouverteRef.current && !recule.current) return
      e.stopImmediatePropagation()
      recule.current = false
      if (!ouverteRef.current) return
      ouverteRef.current = false
      // Par le panneau lui-même : c'est lui qui rend le focus.
      const d = document.querySelector<HTMLDialogElement>('dialog.aide[open]')
      if (d === null) setOuverte(null)
      else d.close()
    }
    // En capture : avant les écoutes d'`App`, dans tous les ordres de montage.
    window.addEventListener('popstate', suivre, true)
    return () => {
      window.removeEventListener('popstate', suivre, true)
    }
  }, [])

  if (ouverte === null) return null
  return (
    // Le panneau tout de suite, son contenu quand il arrive (S644, #538) : ouvert
    // au bout de plusieurs secondes, il prenait le focus d'un champ entamé.
    <PanneauAide onFermer={fermer}>
      <LimiteDeChargement
        secours={
          <p role="alert" data-testid="aide-absente">
            {t('L’aide n’a pas pu se charger (connexion, ou nouvelle version publiée) : rechargez la page.')}
          </p>
        }
      >
        <Suspense fallback={<p role="status">{t('Ouverture de l’aide…')}</p>}>
          <Aide {...(ouverte.sujet === undefined ? {} : { sujet: ouverte.sujet })} />
        </Suspense>
      </LimiteDeChargement>
    </PanneauAide>
  )
}
