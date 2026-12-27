import { readFileSync } from 'node:fs'
import { validerBrasseries } from '../../src/core/schema'
import { expect, test } from './position'

const lues = validerBrasseries(JSON.parse(readFileSync('data/breweries.json', 'utf8')))
const FICHES = lues.ok ? lues.brasseries : []

// S661 (#383) : sur de vraies fiches, une qui le sait et une qui ne le sait pas.
test('la fiche dit l’entrée d’après sa source ; sans source, « à confirmer »', async ({ page }) => {
  const avec = FICHES.find((b) => b.acces?.entree === 'plain-pied' && b.acces.toilettes === 'adaptees' && b.fermee === undefined)
  const sans = FICHES.find((b) => b.acces === undefined && b.cat !== 0 && b.fermee === undefined)
  if (avec?.acces === undefined || sans === undefined) throw new Error('aucune fiche pour ce test')
  await page.goto(`/#fiche=${encodeURIComponent(avec.n)}`)
  const bloc = page.getByTestId('fiche-acces')
  await expect(bloc).toContainText('Entrée de plain-pied. Toilettes adaptées.')
  await expect(bloc.getByRole('link')).toHaveAttribute('href', avec.acces.source)
  await page.goto('about:blank')
  await page.goto(`/#fiche=${encodeURIComponent(sans.n)}`)
  await expect(page.getByTestId('fiche-y-aller-titre')).toBeVisible()
  await expect(page.getByTestId('fiche-acces')).toHaveCount(0)
  await expect(page.getByTestId('fiche-acces-inconnu')).toBeVisible()
})
