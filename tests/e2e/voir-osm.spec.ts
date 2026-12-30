import { readFileSync } from 'node:fs'
import { expect, test } from './position'
import { ouvrirRepliFinal } from './reseau'

/** S412 (#381) : le lien se charge avec la fiche ouverte, dans la page construite. */
const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { n: string; c: string; osm?: string }[]
const avec = fiches.find((b) => b.n === 'Brasserie Georges')

test('la fiche mène à son objet sur OpenStreetMap', async ({ page }) => {
  await page.goto(`/#fiche=${encodeURIComponent(avec?.n ?? '')}`)
  await ouvrirRepliFinal(page)
  await expect(page.getByTestId('voir-osm').getByRole('link')).toHaveAttribute('href', `https://www.openstreetmap.org/${avec?.osm ?? '?'}`)
  await expect(page.getByTestId('voir-osm')).toBeVisible()
})
