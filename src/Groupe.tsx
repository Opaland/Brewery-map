import { type ReactNode } from 'react'

/**
 * Des réglages sous un titre commun (S628). Pas un `fieldset` : dès qu'il est
 * en `grid` ou en `flex`, Safari pose sa légende sur le bord du cadre, et ce
 * qui la suit dessous. Un groupe nommé par son titre s'annonce de même au
 * lecteur d'écran, et tous les navigateurs le dessinent pareil.
 */
export function Groupe({ titre, className, testid, children }: { titre: string; className: string; testid?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={titre} className={className} data-testid={testid}>
      <p className="groupe-titre">{titre}</p>
      {children}
    </div>
  )
}
