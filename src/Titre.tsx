import { createElement, useContext, type HTMLAttributes } from 'react'
import { NIVEAU_DE_FICHE } from './niveau'

/**
 * Un titre de la fiche, à son niveau dans la page (S487, Inès) : celui de la
 * fiche (`partie` absent), ou celui d'une de ses parties, un niveau plus
 * bas. Le niveau vient de la liste qui montre la fiche (`niveau.ts`) : le
 * balisage ne s'écrit qu'une fois, et l'allure tient à la classe, pas à la
 * balise.
 */
export function Titre({ partie = false, ...props }: { partie?: boolean } & HTMLAttributes<HTMLHeadingElement> & { 'data-testid'?: string }) {
  const niveau = useContext(NIVEAU_DE_FICHE) + (partie ? 1 : 0)
  return createElement(`h${String(niveau)}`, props)
}
