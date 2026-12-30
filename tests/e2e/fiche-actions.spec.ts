import { readFileSync } from 'node:fs'
import { type Locator, type Page } from '@playwright/test'
import { expect, test } from './position'
import { sansTuiles, versLeCarnet } from './reseau'

/**
 * S399 (#343, D4) : la fiche commence par ses actions. Sur le trottoir, Hugo
 * trouve « Y aller », « Appeler » et le reste sans faire défiler.
 */
const NOM = 'Brasserie Georges' // un téléphone vérifié et un site (data/breweries.json)

async function ouvrir(page: Page, recherche: string, nom: string) {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill(recherche)
  await page.locator(`button.ligne[data-nom="${nom}"]`).click()
  await expect(page.getByTestId('fiche')).toBeVisible()
}

/** Pour chaque élément : son centre est-il dans l'écran, et peint par lui ? */
const peints = (l: Locator) =>
  l.evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect()
      const x = r.left + r.width / 2
      const y = r.top + r.height / 2
      if (y <= 0 || y >= window.innerHeight || x <= 0 || x >= window.innerWidth) return false
      const p = document.elementFromPoint(x, y)
      return p !== null && e.contains(p)
    }),
  )

test.describe('à 390 × 844', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('S399 : six actions en tête de fiche, dans l’ordre, peintes dans le premier écran', async ({ page }) => {
    await ouvrir(page, 'georges', NOM)
    const rangee = page.getByTestId('fiche-actions')
    await expect(rangee).toHaveAttribute('role', 'group')
    await expect(rangee).toHaveAccessibleName(`Actions pour ${NOM}`)
    const actions = rangee.locator(':scope > a, :scope > button')
    await expect(actions).toHaveText([
      /^Y aller/,
      /^Appeler le /,
      /^Site/,
      /^Favori : ajouter/,
      /^J’y suis allé·e/,
      /^Partager/,
    ])
    // La rangée vient avant tout le reste de la fiche.
    expect(await page.getByTestId('fiche').evaluate((f) => f.querySelector('[data-testid="fiche-actions"]') === f.querySelector(':scope > :not(h3)'))).toBe(true)
    await expect.poll(() => peints(actions)).toEqual([true, true, true, true, true, true])
    // Et l'état du moment reste dans ce premier écran, sous les actions (revue Hugo S399).
    await expect.poll(() => peints(page.getByTestId('en-bref-maintenant'))).toEqual([true])
  })

  test('S399 : la catégorie n’est dite qu’une fois dans le premier écran de la fiche', async ({ page }) => {
    await ouvrir(page, 'georges', NOM)
    await expect(page.getByTestId('fiche-en-bref').getByTestId('en-bref-categorie')).toHaveCount(0)
    const ouverte = page.locator('li.ouverte')
    await expect(ouverte.getByText('Acheter et consommer sur place', { exact: false })).toHaveCount(1)
  })
})

/** Les boîtes des actions, dans l'ordre du document. */
const boites = (page: Page) =>
  page.getByTestId('fiche-actions').locator(':scope > a, :scope > button').evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect()
      // Un mot coupé tient sur deux lignes, sans que rien ne déborde (Emma : « favourite / s »).
      const coupes: string[] = []
      for (const n of [...e.childNodes].flatMap((c) => (c instanceof Element && c.getAttribute('aria-hidden') === 'true' && c.tagName === 'SPAN' ? [...c.childNodes] : [c])).filter((c) => c instanceof Text)) {
        for (const m of (n.textContent).matchAll(/\S+/g)) {
          const mot = document.createRange()
          mot.setStart(n, m.index)
          mot.setEnd(n, m.index + m[0].length)
          if (new Set([...mot.getClientRects()].map((c) => Math.round(c.top))).size > 1) coupes.push(m[0])
        }
      }
      return { coupes, gauche: Math.round(r.left), droite: Math.round(r.right), haut: Math.round(r.top), bas: Math.round(r.bottom), deborde: e.scrollWidth > e.clientWidth + 1 }
    }),
  )

test.describe('S646 : deux rangées', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('CA1 : « Y aller » et « Appeler », puis quatre tuiles, sous 150 px', async ({ page }) => {
    await ouvrir(page, 'georges', NOM)
    const b = await boites(page)
    expect(b).toHaveLength(6)
    expect(new Set(b.slice(0, 2).map((x) => x.haut)).size).toBe(1)
    expect(new Set(b.slice(2).map((x) => x.haut)).size).toBe(1)
    expect(b[2].haut).toBeGreaterThan(b[0].bas)
    // La rangée des tuiles va jusqu'au même bord que la première.
    expect(Math.abs(b[5].droite - b[1].droite)).toBeLessThanOrEqual(1)
    expect((await page.getByTestId('fiche-actions').boundingBox())?.height).toBeLessThan(150)
    // Une tuile « Site » est un lien, « Partager » un bouton : la même forme.
    const rayons = await page.locator('.fiche-tuile').evaluateAll((els) => els.map((e) => getComputedStyle(e).borderRadius))
    expect(new Set(rayons).size).toBe(1)
  })

  test('CA4 : sans téléphone, « Y aller » est seul sur sa rangée', async ({ page }) => {
    await ouvrir(page, 'oullins', "Bulles d'Orge")
    const b = await boites(page)
    expect(b[1].haut).toBeGreaterThan(b[0].bas)
    expect(new Set(b.slice(1).map((x) => x.haut)).size).toBe(1)
  })

  for (const langue of ['fr-FR', 'en-US']) {
    for (const largeur of [360, 375, 390]) {
      test.describe(`${langue}, ${String(largeur)} px`, () => {
        test.use({ locale: langue, langue: langue === 'en-US' ? 'en' : 'fr', viewport: { width: largeur, height: 844 } })
        test('CA1 : deux rangées, avant et après favori, visite et partage ; aucun mot coupé, rien ne saute', async ({ page }) => {
          await page.addInitScript(() => {
            Object.defineProperty(navigator, 'share', { value: undefined })
            Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve() } })
          })
          await ouvrir(page, 'georges', NOM)
          const releve = async () => {
            const b = await boites(page)
            expect(b.flatMap((x) => x.coupes)).toEqual([])
            expect([...new Set(b.map((x) => x.haut))]).toHaveLength(2)
            return b.map((x) => ({ gauche: x.gauche, haut: x.haut - b[0].haut }))
          }
          const avant = await releve()
          expect((await page.getByTestId('fiche-actions').boundingBox())?.height).toBeLessThan(150)
          await page.getByTestId('bouton-favori').click()
          await page.getByTestId('bouton-visite').click()
          await page.getByTestId('bouton-partager').click()
          const etat = page.getByTestId('partage-etat')
          await expect(etat).not.toBeEmpty()
          expect((await releve()).map((x) => x.haut)).toEqual(avant.map((x) => x.haut))
          // L'état du partage vient sous les tuiles, il ne les tasse pas.
          const bas = Math.max(...(await boites(page)).map((x) => x.bas))
          expect((await etat.boundingBox())?.y).toBeGreaterThanOrEqual(bas)
        })
      })
    }
  }

  test('une visite touchée par erreur se remet, à son jour', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-03-10T12:00:00'))
    await ouvrir(page, 'georges', NOM)
    await page.getByTestId('bouton-visite').click()
    await expect(page.getByTestId('visite-jour')).toHaveText('Visitée le 10 mars 2026')
    await page.clock.setFixedTime(new Date('2026-12-27T12:00:00'))
    await page.getByTestId('bouton-visite').click()
    await expect(page.getByTestId('visite-retiree')).toContainText('Visite du 10 mars 2026 retirée.')
    await page.getByTestId('visite-remettre').click()
    await expect(page.getByTestId('visite-jour')).toHaveText('Visitée le 10 mars 2026')
    await expect(page.getByTestId('visite-retiree')).toHaveCount(0)
    // Le bouton touché a disparu : le focus revient à la tuile.
    await expect(page.getByTestId('bouton-visite')).toBeFocused()
  })

  test('Léa : « Tout effacer » efface aussi le jour d’une visite retirée', async ({ page, context }) => {
    await ouvrir(page, 'georges', NOM)
    await page.getByTestId('bouton-visite').click()
    await page.getByTestId('bouton-visite').click()
    await expect(page.getByTestId('visite-retiree')).toBeVisible()
    const autre = await context.newPage()
    await sansTuiles(autre)
    await autre.goto('/')
    await versLeCarnet(autre)
    await autre.getByTestId('stockage-details').locator('summary').click()
    await autre.getByTestId('tout-effacer').click()
    await autre.getByTestId('confirmer-effacer').click()
    await expect(page.getByTestId('visite-retiree')).toHaveCount(0)
  })

  for (const couleurs of ['none', 'active'] as const) {
    test(`S670, CA1 : favorite et visitée, les tuiles ont un bord épaissi, sans bouger (couleurs forcées : ${couleurs})`, async ({ page }) => {
      await page.emulateMedia({ forcedColors: couleurs })
      await ouvrir(page, 'georges', NOM)
      const lu = () =>
        page.locator('.fiche-tuile').evaluateAll((els) =>
          els.map((e) => {
            const r = e.getBoundingClientRect()
            // Depuis la rangée : le clic, lui, fait défiler la page.
            const haut = e.parentElement?.getBoundingClientRect().top ?? 0
            // Au pixel : à sa densité, WebKit dessine le bord de 1 px à 1,33 px (S720, #250).
            return { bord: `${String(Math.round(parseFloat(getComputedStyle(e).borderTopWidth)))}px`, boite: [r.left, r.top - haut, r.width, r.height].map(Math.round) }
          }),
        )
      const avant = await lu()
      expect(avant.map((x) => x.bord)).toEqual(['1px', '1px', '1px', '1px'])
      await page.getByTestId('bouton-favori').click()
      // Le favori seul : le mot ne change pas, rien d'autre que le bord non plus.
      const favori = await lu()
      expect(favori.map((x) => x.bord)).toEqual(['1px', '3px', '1px', '1px'])
      // À un pixel près : WebKit arrondit 74,5 px d'un côté ou de l'autre ; un bord de 3 px qui pousserait en prendrait deux ou quatre.
      const ecart = Math.max(...favori.flatMap((x, i) => x.boite.map((v, k) => Math.abs(v - (avant[i]?.boite[k] ?? NaN)))))
      expect(ecart).toBeLessThanOrEqual(1)
      await page.getByTestId('bouton-visite').click()
      const deux = await lu()
      expect(deux.map((x) => x.bord)).toEqual(['1px', '3px', '3px', '1px'])
      // Toutes sur une ligne : la tuile la plus haute est alors celle au bord épais.
      await page.getByTestId('bouton-visite').click()
      await page.addStyleTag({ content: '[data-testid="bouton-visite"] { display: none !important }' })
      const avec = (await lu()).map((x) => x.boite[3])
      await page.getByTestId('bouton-favori').click()
      expect((await lu()).map((x) => x.boite[3])).toEqual(avec)
    })
  }

  test('S670, CA3 : la note prévient à 50 caractères de sa fin', async ({ page }) => {
    await ouvrir(page, 'georges', NOM)
    const note = page.getByTestId('ma-note')
    const reste = page.getByTestId('note-reste')
    await note.fill('a'.repeat(449))
    await expect(reste).toHaveCount(0)
    // La région est là avant de parler : née avec son texte, elle ne se lirait pas.
    const annonce = page.getByTestId('note-annonce')
    await expect(annonce).toBeEmpty()
    await note.press('End')
    await note.pressSequentially('b')
    await expect(annonce).toHaveText('Votre note approche de sa fin.')
    await expect(reste).toHaveText('Encore 50 caractères.')
    await expect(note).toHaveAccessibleDescription('Encore 50 caractères.')
    await note.fill('a'.repeat(499))
    await expect(reste).toHaveText('Encore 1 caractère.')
    // La même phrase : rien de relu entre le seuil et la fin.
    await expect(annonce).toHaveText('Votre note approche de sa fin.')
    await note.press('End')
    await note.pressSequentially('bc')
    await expect(note).toHaveValue(`${'a'.repeat(499)}b`)
    await expect(reste).toHaveText('Votre note est pleine : la suite n’est pas gardée.')
    await expect(annonce).toHaveText('Votre note est pleine : la suite n’est pas gardée.')
  })

  test('copiée, la rangée ne rend pas deux fois ses mots', async ({ page }) => {
    await ouvrir(page, 'georges', NOM)
    const copie = await page.getByTestId('fiche-actions').evaluate((e) => {
      const s = window.getSelection()
      s?.selectAllChildren(e)
      return s?.toString() ?? ''
    })
    expect(copie).toContain('04 72 56 54 54')
    expect(copie.split('04 72 56 54 54')).toHaveLength(2)
    expect(copie).not.toContain('Favori : ajouter')
  })

  test('le nom lu contient le mot affiché (WCAG 2.5.3), favori et visite compris', async ({ page }) => {
    await ouvrir(page, 'georges', NOM)
    for (let i = 0; i < 2; i++) {
      const noms = await page.getByTestId('fiche-actions').locator('.lecteur-seul + span[aria-hidden]').evaluateAll((els) => els.map((e) => [e.previousElementSibling?.textContent ?? '', e.textContent]))
      expect(noms.length).toBe(2 + i)
      // En entier : « favoris » ne contient pas le mot « Favori » pour une commande vocale (S670).
      for (const [nom, mot] of noms) expect(` ${nom} `.toLowerCase()).toContain(` ${mot.toLowerCase()} `)
      await page.getByTestId('bouton-favori').click()
      await page.getByTestId('bouton-visite').click()
    }
  })

  for (const [cas, largeur, taille] of [['320 px', 320, '100%'], ['390 px à 200 %', 390, '200%'], ['320 px à 200 %', 320, '200%']] as const) {
    test(`CA2, CA3 : ${cas}, rien ne déborde ni ne se recouvre, l’ordre peint est celui de la lecture`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 844 })
      await ouvrir(page, 'georges', NOM)
      await page.addStyleTag({ content: `html { font-size: ${taille} !important }` })
      const b = await boites(page)
      for (const [i, x] of b.entries()) {
        expect(x.deborde, String(i)).toBe(false)
        expect(x.coupes, String(i)).toEqual([])
        // À la largeur posée : la rangée, elle, s'élargit avec ce qui déborde (§1bis).
        expect(x.droite, String(i)).toBeLessThanOrEqual(largeur)
        expect(Math.min(x.droite - x.gauche, x.bas - x.haut), String(i)).toBeGreaterThanOrEqual(44)
        const avant = b[i - 1]
        if (i > 0) expect(x.haut >= avant.bas || (x.haut === avant.haut && x.gauche >= avant.droite), String(i)).toBe(true)
      }
    })
  }
})

test('S399 : « Y aller » mène à la partie Y aller, qui garde le choix de l’application', async ({ page }) => {
  await ouvrir(page, 'georges', NOM)
  const avant = await page.getByTestId('fiche-y-aller').locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
  await page.getByTestId('fiche-actions').getByRole('link', { name: /^Y aller/ }).click()
  await expect(page.getByTestId('fiche-y-aller-titre')).toBeFocused()
  // Focalisé, et peint dans l'écran (§1bis, revue adverse S399).
  await expect.poll(() => peints(page.getByTestId('fiche-y-aller-titre'))).toEqual([true])
  await expect(page.getByTestId('y-aller-confidentialite')).toBeVisible()
  // S410 (#379) : penser au retour, peint avant les liens d'itinéraire.
  const retour = page.getByTestId('y-aller-retour')
  await expect(retour).toHaveText('Pensez au retour : prévoyez qui conduit, ou prenez les transports.')
  await expect(retour).toBeInViewport()
  // Les deux positions dans la même image : lues l'une après l'autre pendant le
  // défilement animé, elles se croisaient (6 échecs sur 8, vu le 27/12).
  const ecart = await page.getByTestId('fiche-y-aller').evaluate((partie) => {
    const haut = (e: Element | null | undefined) => e?.getBoundingClientRect().top ?? NaN
    return haut(partie.querySelector('a')) - haut(document.querySelector('[data-testid="y-aller-retour"]'))
  })
  expect(ecart).toBeGreaterThan(0)
  const apres = await page.getByTestId('fiche-y-aller').locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
  expect(apres).toEqual(avant)
  expect(apres.length).toBeGreaterThan(1)
})

test('S405 (#374) : « En transports » change les liens, et rien d’autre que la destination ne part', async ({ page }) => {
  await ouvrir(page, 'georges', NOM)
  const partie = page.getByTestId('fiche-y-aller')
  const choix = partie.getByRole('combobox', { name: 'Trajet' })
  await choix.focus()
  await choix.selectOption({ label: 'En transports' })
  await expect(choix).toBeFocused()
  const google = partie.getByRole('link', { name: /^Google Maps/ })
  await expect(google).toHaveAttribute('href', /&travelmode=transit$/)
  expect([...new URL((await google.getAttribute('href')) ?? '').searchParams.keys()]).toEqual(['api', 'destination', 'travelmode'])
  await expect(partie.getByRole('link', { name: /^Waze/ })).toHaveCount(0)
  await expect(page.getByTestId('y-aller-confidentialite')).toHaveText('Le lien ne contient que la destination et le trajet choisi, pas votre position.')
})

test('S399 : rien en double, et la provenance dans un repli final', async ({ page }) => {
  await ouvrir(page, 'georges', NOM)
  const fiche = page.getByTestId('fiche')
  await expect(fiche.getByTestId('bouton-favori')).toHaveCount(1)
  await expect(fiche.getByTestId('bouton-visite')).toHaveCount(1)
  await expect(fiche.getByTestId('bouton-partager')).toHaveCount(1)
  await expect(fiche.locator('a[href^="tel:"]')).toHaveCount(1)
  await expect(fiche.getByRole('link', { name: /^Site de la brasserie/ })).toHaveCount(1)
  const repli = page.getByTestId('fiche-repli-final')
  await expect(repli.locator('summary')).toHaveText('D’où vient cette fiche, la signaler, l’imprimer')
  await expect(repli).not.toHaveAttribute('open')
  // La confiance reste à la vue, hors du repli fermé (revue adverse S399).
  // Amenée dans l'écran d'abord : sa hauteur dépend de l'heure (« Maintenant »,
  // horaires du jour), le premier écran n'est pas ce qu'on prouve ici.
  const confiance = fiche.getByTestId('fiche-confiance')
  await confiance.evaluate((e) => {
    e.scrollIntoView({ block: 'center' })
  })
  await expect.poll(() => peints(confiance)).toEqual([true])
  await expect(repli.getByTestId('fiche-confiance')).toHaveCount(0)
  for (const id of ['fiche-provenance', 'fiche-signaler', 'imprimer-affichette']) {
    await expect(repli.getByTestId(id)).toHaveCount(1)
  }
})

test('S399 : sans téléphone ni site, ni « Appeler » ni « Site »', async ({ page }) => {
  await ouvrir(page, 'oullins', "Bulles d'Orge")
  const actions = page.getByTestId('fiche-actions').locator(':scope > a, :scope > button')
  await expect(actions).toHaveText([/^Y aller/, /^Favori : ajouter/, /^J’y suis allé·e/, /^Partager/])
})

test.describe('en anglais', () => {
  test.use({ locale: 'en-US', langue: 'en' })
  test('S399 : the same actions', async ({ page }) => {
    await ouvrir(page, 'georges', NOM)
    await expect(page.getByTestId('fiche-actions')).toHaveAccessibleName(`Actions for ${NOM}`)
    await expect(page.getByTestId('fiche-actions').locator(':scope > a, :scope > button')).toHaveText([
      /^Get there/,
      /^Call /,
      /^Website/,
      /^Favourite: add/,
      /^I’ve been/,
      /^Share/,
    ])
    // S410 (revue adverse) : la phrase du retour est affichée traduite, pas seulement traduisible.
    await expect(page.getByTestId('y-aller-retour')).toHaveText('Plan your way back: decide who drives, or go by public transport.')
  })
})

test('S500 (#412) : une fiche « À confirmer » invite la brasserie à la compléter, sans rien déplier', async ({ page }) => {
  const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { n: string; cat: number; d: string; fermee?: unknown }[]
  const aConfirmer = fiches.find((b) => b.cat === 0 && b.fermee === undefined && b.d === '69')
  expect(aConfirmer).toBeDefined()
  if (aConfirmer === undefined) return
  await ouvrir(page, aConfirmer.n, aConfirmer.n)
  // Le repli final reste fermé : l'invitation est dehors.
  await expect(page.getByTestId('fiche-repli-final')).not.toHaveAttribute('open', '')
  const lien = page.getByTestId('fiche-inviter')
  await lien.scrollIntoViewIfNeeded()
  await expect.poll(async () => (await peints(lien))[0]).toBe(true)
  await expect(page.getByTestId('fiche-invitation')).toContainText('Vous êtes cette brasserie ?')
  const url = new URL((await lien.getAttribute('href')) ?? '')
  expect(url.origin + url.pathname).toBe('https://github.com/Opaland/Brewery-map/issues/new')
  expect(url.searchParams.get('title')).toContain(aConfirmer.n)
  expect(url.searchParams.get('body')).toContain('- Bières : ')
  expect(url.searchParams.get('body')).toContain('- Téléphone : ')
})

test('S808 (#439) : une fiche établie dit aussi comment la corriger, sans rien déplier', async ({ page }) => {
  await ouvrir(page, 'georges', NOM)
  await expect(page.getByTestId('fiche-repli-final')).not.toHaveAttribute('open', '')
  const lien = page.getByTestId('fiche-inviter')
  await lien.scrollIntoViewIfNeeded()
  await expect.poll(async () => (await peints(lien))[0]).toBe(true)
  await expect(lien).toContainText('Corriger cette fiche')
  await expect(page.getByTestId('fiche-invitation')).toContainText('Vous êtes cette brasserie ?')
  const url = new URL((await lien.getAttribute('href')) ?? '')
  expect(url.searchParams.get('title')).toContain(NOM)
  expect(url.searchParams.get('body')).toContain('## La fiche telle qu’affichée')
})
