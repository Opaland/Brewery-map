import { BlocCite } from './BlocCite'
import { enActivite } from './core/activite'
import type { Brasserie } from './core/schema'
import { t } from './i18n'

/** On y mange, dans les mots du site de la brasserie (S780, #61) ; sinon, rien. */
export function Cuisine({ brasserie }: { brasserie: Brasserie }) {
  const { cuisine } = brasserie
  if (cuisine === undefined || !enActivite(brasserie)) return null
  return <BlocCite testid="fiche-cuisine" titre={t('Cuisine sur place')} bloc={cuisine} />
}
