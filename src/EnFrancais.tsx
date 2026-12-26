import type { ReactNode } from 'react'
import { langueCourante, t } from './i18n'

/**
 * Un texte venu des fiches, donc en français, même quand l'interface est en
 * anglais (S295, Emma et Inès). `lang="fr"` fait lire un lecteur d'écran
 * avec la bonne voix ; en anglais, la mention « (in French) » dit que ce
 * n'est pas un oubli de traduction.
 */
export function EnFrancais({ children, testid, cite = true }: { children: ReactNode; testid?: string; cite?: boolean }) {
  // `cite` faux : un texte que l'application a écrit et traduit (la note d'un
  // point OpenStreetMap, S467, #496) ; ni mention ni voix française.
  if (langueCourante() === 'fr' || !cite) return <span data-testid={testid}>{children}</span>
  return (
    <>
      <span lang="fr" data-testid={testid}>
        {children}
      </span>
      <span className="en-francais"> {t('(en français)')}</span>
    </>
  )
}
