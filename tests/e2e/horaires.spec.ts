import { expect, test } from './position'
import { sansTuiles } from './reseau'

/**
 * S295, Hugo : l'état « maintenant » d'une fiche restée ouverte suit
 * l'heure ; quand c'est fermé, la fiche dit quand ça rouvre (la fiche face
 * à la concurrence, RF3). Brasserie Stéphanoise : vente vendredi et samedi,
 * 14 h – 18 h 30, avec une remarque.
 */
test('une fiche restée ouverte passe d’« ouvert » à « fermé » à l’heure dite', async ({ page }) => {
  await sansTuiles(page)
  // Vendredi 16/10, 18 h 29 à Paris.
  await page.clock.install({ time: new Date('2026-10-16T16:29:00Z') })
  await page.goto('/')
  await page.getByTestId('recherche').fill('stéphanoise')
  await page.locator('button.ligne', { hasText: 'Brasserie Stéphanoise' }).click()
  // L'état du moment est dit une fois, en tête de fiche (S312) : le
  // tableau ne le redit pas pour la seule nature de la fiche.
  const etat = page.getByTestId('en-bref-maintenant')
  await expect(etat).toContainText('À 18 h 29 (heure de Paris), vente : ouvert jusqu’à 18 h 30')
  await expect(page.getByTestId('horaires-maintenant')).toHaveCount(0)
  // La ligne le dit aussi, sans ouvrir la fiche (S295, Hugo).
  const surLaLigne = page.locator('button.ligne', { hasText: 'Brasserie Stéphanoise' }).getByTestId('ligne-ouvert')
  await expect(surLaLigne).toHaveText('Vente ouverte maintenant, jusqu’à 18 h 30')
  await page.clock.runFor('02:00')
  await expect(surLaLigne).toHaveText('Vente fermée maintenant · ouvre demain à 14 h')
  await expect(etat).toContainText('À 18 h 31 (heure de Paris), vente : fermé')
  // Et quand ça rouvre (RF3).
  await expect(etat).toHaveText(
    'À 18 h 31 (heure de Paris), vente : fermé, d’après les horaires publiés. Prochaine ouverture : demain à 14 h.',
  )
})

/** S767 (#552) : la remarque relue se lit toujours ; celle qui doute garde « sous réserve ». */
test('« sous réserve » ne s’affiche que si la remarque met les heures en doute', async ({ page }) => {
  await sansTuiles(page)
  // Vendredi 16/10, 18 h à Paris.
  await page.clock.setFixedTime(new Date('2026-10-16T16:00:00Z'))
  await page.goto('/')
  const recherche = page.getByTestId('recherche')
  await recherche.fill('caribrew')
  const caribrew = page.locator('button.ligne', { hasText: 'Caribrew' })
  await expect(caribrew.getByTestId('ligne-ouvert')).toHaveText('Ouvert au public maintenant, jusqu’à 22 h 30')
  await caribrew.click()
  const remarque = page.getByTestId('horaires-remarque').filter({ hasText: 'Horaires du brewpub.' })
  await remarque.scrollIntoViewIfNeeded()
  await expect(remarque).toBeInViewport()
  await recherche.fill('GreDam')
  await expect(page.locator('button.ligne', { hasText: 'GreDam' }).getByTestId('ligne-ouvert')).toHaveText(/, sous réserve$/)
})

test('« En bref » dit ce qu’on peut y faire ; ce qui manque est dit une fois, juste dessous (S308)', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill('oullins')
  await page.locator('button.ligne', { hasText: 'Bulles d’Orge' }).or(page.locator('button.ligne', { hasText: "Bulles d'Orge" })).first().click()
  const bref = page.getByTestId('fiche-en-bref')
  // La catégorie est dite par la ligne, pas répétée dans la fiche (S399).
  await expect(bref.getByTestId('en-bref-categorie')).toHaveCount(0)
  await expect(page.locator('li.ouverte .badge')).toContainText('À confirmer')
  // Ni adresse ni horaires : pas de ligne vide dans « En bref ».
  await expect(bref.getByTestId('en-bref-ou')).toHaveCount(0)
  await expect(bref.getByTestId('en-bref-maintenant')).toHaveCount(0)
  await expect(page.getByTestId('fiche-manque')).toContainText('Pas encore dans la fiche : son adresse, son téléphone, ses horaires')
  // Sans adresse ni horaires, « En bref » n'a plus rien à dire et se tait
  // (S399 : la catégorie est sur la ligne). Les actions, puis ce qui manque,
  // viennent avant la note pour soi.
  await expect(page.getByTestId('fiche-en-bref')).toHaveCount(0)
  const ordre = await page.getByTestId('fiche').evaluate((f) =>
    ['fiche-actions', 'fiche-manque', 'ma-note'].map((id) => [...f.querySelectorAll('[data-testid]')].findIndex((e) => e.getAttribute('data-testid') === id)),
  )
  expect(ordre).toEqual([...ordre].sort((a, b) => a - b))
  expect(ordre.every((i) => i >= 0)).toBe(true)
})

