import { expect, test } from './position'
import { ouvrirRepliFinal, sansTuiles } from './reseau'

/** S745 (#257, Cédric le 28/12 : « Dans la source »). */
const NOM = 'Brasserie de Sulauze'

test('une fiche dont le numéro vient d’un office de tourisme le dit avec sa source', async ({ page }) => {
  await sansTuiles(page)
  await page.goto(`/#fiche=${encodeURIComponent(NOM)}`)
  const fiche = page.getByTestId('fiche')
  await expect(fiche.getByTestId('origine-du-numero')).toHaveText('Numéro lu sur provence-alpes-cotedazur.com, un office de tourisme.')
  // La provenance est dans le repli final (S399).
  await ouvrirRepliFinal(page)
  const source = fiche.getByTestId('fiche-source')
  await expect(source).toBeVisible()
  await expect(source).toContainText('(office de tourisme)')
})
