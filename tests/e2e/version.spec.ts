import { expect, test } from './position'
import { RELEASES } from '../../src/core/releases'

test('le pied de page dit la version, et ses trois points au clic (S724)', async ({ page }) => {
  await page.goto('./')
  const bloc = page.getByTestId('version')
  await expect(bloc.locator('summary')).toHaveText(`Version ${RELEASES[0].version}`)
  await expect(bloc.locator('li').first()).toBeHidden()
  await bloc.locator('summary').click()
  await expect(bloc.locator('li')).toHaveCount(3)
  await expect(bloc.locator('li').first()).toBeVisible()
})
