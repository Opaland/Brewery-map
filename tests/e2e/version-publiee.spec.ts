import { expect, test } from './position'
import { ouvrirDepart, sansTuiles } from './reseau'

/** S722 (#277) : l'aide nomme le commit publié, quand la page le porte. */
for (const [cas, corps, attendu] of [
  ['publiée', { commit: '0123456789abcdef', date: '2026-12-27T22:00:00Z' }, 1],
  ['sans build.json', undefined, 0],
] as const) {
  test(`page ${cas} : « Votre vie privée » nomme la version, ou se tait`, async ({ page }) => {
    await sansTuiles(page)
    await page.route('**/build.json', (route) => (corps === undefined ? route.fulfill({ status: 404, body: '' }) : route.fulfill({ json: corps })))
    await page.goto('/')
    await ouvrirDepart(page)
    await page.getByTestId('voir-vie-privee').click()
    await expect(page.getByTestId('confidentialite')).toBeVisible()
    await expect(page.getByTestId('version-publiee')).toHaveCount(attendu)
    if (attendu === 1) await expect(page.getByTestId('version-publiee')).toContainText('0123456')
  })
}
