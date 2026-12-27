import { PICTOS } from './core/pictos'
import type { Categorie } from './core/schema'

/** Le pictogramme d'une catégorie, dans la légende de la carte (S564). Muet : le libellé est à côté. */
export function Picto({ cat }: { cat: Categorie | 'fermee' }) {
  const { plein, trait } = PICTOS[cat]
  return (
    <svg className="picto" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {plein !== undefined && <path className="picto-plein" d={plein} />}
      <path d={trait} />
    </svg>
  )
}
