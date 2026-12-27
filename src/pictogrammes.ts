import type { Categorie } from './core/schema'

/**
 * Le signe de chaque catégorie sur la carte (S604, #364) : la couleur seule
 * ne disait rien à qui distingue mal le vert, le bleu et le violet (WCAG
 * 1.4.1). Un verre : on boit sur place ; une bouteille : on achète ; les deux
 * pour les deux. Tracés pleins, dans une boîte de 16.
 */
export const PICTOGRAMMES: Record<Categorie | 'fermee', string> = {
  0: 'M8 1.8c-2.4 0-4 1.4-4.1 3.6h2.4c.1-.9.7-1.5 1.7-1.5s1.6.5 1.6 1.3c0 .7-.3 1.1-1.2 1.7C7.2 7.7 6.8 8.5 6.8 9.9v.4h2.3v-.3c0-.8.3-1.2 1.2-1.8C11.5 7.4 12.1 6.5 12.1 5.2 12.1 3.2 10.5 1.8 8 1.8ZM6.6 11.6h2.7v2.7H6.6Z',
  1: 'M.5 5h7l-.9 9.5H1.4ZM10.9 1.5h2.2v3.4l1.7 2.1v7.5H9.2V7l1.7-2.1Z',
  2: 'M6.6 1h2.8v3.9l2 2.3V15H4.6V7.2l2-2.3Z',
  3: 'M2.5 6.7h11v2.6h-11Z',
  4: 'M3 2h10l-1.2 12.5H4.2Z',
  fermee: 'M3.9 2.3 8 6.4l4.1-4.1 1.6 1.6L9.6 8l4.1 4.1-1.6 1.6L8 9.6l-4.1 4.1-1.6-1.6L6.4 8 2.3 3.9Z',
}

/** Le même signe, pour un marqueur que MapLibre reçoit en DOM. */
export function dessinerPictogramme(cle: keyof typeof PICTOGRAMMES): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('class', 'pictogramme')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('aria-hidden', 'true')
  const trace = document.createElementNS(NS, 'path')
  trace.setAttribute('d', PICTOGRAMMES[cle])
  svg.append(trace)
  return svg
}
