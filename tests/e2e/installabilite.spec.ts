import { expect, test } from './position'
import { sansTuiles } from './reseau'

/** S751 : ce que Chromium lui-même reproche à l'installation, sur la page construite. */
test.use({ serviceWorkers: 'allow' })

test('Chromium ne trouve aucun obstacle à l’installation', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'le protocole de développement est celui de Chromium')
  await sansTuiles(page)
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  const session = await page.context().newCDPSession(page)
  const manifeste = await session.send('Page.getAppManifest')
  expect(manifeste.errors).toEqual([])
  const { installabilityErrors } = await session.send('Page.getInstallabilityErrors')
  // Un contexte de test est privé : Chromium le dit, et ce n'est pas un défaut de la page.
  expect(installabilityErrors.filter((e) => e.errorId !== 'in-incognito')).toEqual([])
})
