import { readFileSync } from 'node:fs'
import { type Locator, type Page } from '@playwright/test'
import { expect, test } from './position'
import { choisirCommune, ouvrirFiltres, sansTuiles } from './reseau'

/**
 * S487 (#468, choix de Cédric du 26/12) : « Quand ? », un seul choix de
 * moment (Peu importe, Maintenant, Ce soir, Samedi, Dimanche) à la place des
 * cases « Ouvertes maintenant » (S436) et « Ouvertes ce week-end » (S70). Il
 * n'écarte que les brasseries dites fermées à ce moment ; les autres se
 * rangent sous trois titres. Les cas de `week-end.spec.ts`,
 * `maintenant.spec.ts` et `accueil-seul.spec.ts` sont repris ici.
 *
 * Les brasseries des cas, lues dans `data/` :
 * - Caribrew (Soucieu-en-Jarrest) : accueil jeudi et vendredi 18 h – 22 h 30,
 *   samedi 15 h – 22 h 30, avec une remarque ;
 * - Brasserie Stéphanoise : vente vendredi et samedi, 14 h – 18 h 30, avec
 *   une remarque ;
 * - La Bière des Loups : aucun horaire publié ;
 * - Brasserie de Chanaz : vente dite fermée samedi et dimanche ;
 * - Skumenn : accueil dit fermé le dimanche ;
 * - Brasserie La Rochoise : accueil du lundi au vendredi, boutique le samedi.
 */

// Lundi 19/10/2026, midi à Paris : samedi est le 24 octobre, dimanche le 25.
const LUNDI_MIDI = new Date('2026-10-19T10:00:00Z')
// Vendredi 23/10/2026, midi à Paris.
const VENDREDI_MIDI = new Date('2026-10-23T10:00:00Z')
// Samedi 24/10/2026, 16 h à Paris.
const SAMEDI_16H = new Date('2026-10-24T14:00:00Z')

/** Peint, et non seulement présent : ce qui est au centre de l'élément lui appartient (AGENTS.md §1bis). */
const peint = (cible: Locator) =>
  cible.evaluate((e) => {
    e.scrollIntoView({ block: 'center', behavior: 'instant' })
    const r = e.getBoundingClientRect()
    const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return r.width > 0 && r.height > 0 && dessus !== null && (e.contains(dessus) || dessus.contains(e))
  })

/** Les lignes rangées sous le titre d'un groupe. */
const lignesDu = (page: Page, titre: 'groupe-ouvertes' | 'groupe-inconnus' | 'groupe-a-confirmer' | 'groupe-fermees') => {
  const partie = {
    'groupe-ouvertes': page.locator('section').filter({ has: page.getByTestId('groupe-ouvertes') }),
    'groupe-inconnus': page.locator('section').filter({ has: page.getByTestId('groupe-inconnus') }),
    'groupe-a-confirmer': page.locator('section').filter({ has: page.getByTestId('groupe-a-confirmer') }),
    'groupe-fermees': page.locator('section').filter({ has: page.getByTestId('groupe-fermees') }),
  }[titre]
  return partie.locator('button.ligne')
}

async function ouvrir(page: Page, instant: Date): Promise<void> {
  await sansTuiles(page)
  await page.clock.setFixedTime(instant)
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await ouvrirFiltres(page)
}

test('CA5 : « Quand ? » est un groupe de boutons radio, « Peu importe » par défaut, à la place des deux cases', async ({ page }) => {
  await ouvrir(page, LUNDI_MIDI)
  const groupe = page.getByRole('group', { name: 'Quand ?' })
  await expect(groupe).toBeVisible()
  await expect(groupe.getByRole('radio')).toHaveCount(5)
  await expect(groupe.locator('label')).toHaveText(['Peu importe', 'Maintenant', 'Ce soir', 'Samedi', 'Dimanche'])
  await expect(page.getByTestId('moment-tout')).toBeChecked()
  // Un seul groupe : le même `name` pour les cinq.
  expect(await groupe.getByRole('radio').evaluateAll((rs) => new Set(rs.map((r) => (r as HTMLInputElement).name)).size)).toBe(1)
  // Les deux cases d'avant ont disparu, et leurs mots avec elles.
  await expect(page.getByRole('checkbox', { name: /Ouvertes/ })).toHaveCount(0)
  await expect(page.locator('section.filtres')).not.toContainText(/Ouvertes ce week-end|Ouvertes maintenant/)
  // Chaque choix est peint, et sa cible fait au moins 44 px (la puce entière se touche).
  for (const id of ['moment-tout', 'moment-maintenant', 'moment-soir', 'moment-sam', 'moment-dim']) {
    const puce = page.getByTestId('moment').locator('label').filter({ has: page.getByTestId(id) })
    await expect.poll(() => peint(puce)).toBe(true)
    const boite = await puce.boundingBox()
    expect(boite?.height ?? 0).toBeGreaterThanOrEqual(44)
    expect(boite?.width ?? 0).toBeGreaterThanOrEqual(44)
  }
  // En tête de « Plus de filtres » (Hugo) : avant « Ce qu'on peut y faire », juste après le département.
  expect(
    await page.getByTestId('moment').evaluate((m) => {
      const avant = (e: Element | null) => e !== null && (m.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_PRECEDING) !== 0
      const apres = (e: Element | null) => e !== null && (m.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
      return [avant(document.querySelector('[data-testid="departement"]')), apres(document.querySelector('[data-testid="categorie-1"]'))]
    }),
  ).toEqual([true, true])
  // Sans moment : la liste d'avant, sans titre de groupe.
  await expect(page.getByTestId('liste').getByRole('heading')).toHaveCount(0)
  await expect(page.getByTestId('compte-moment')).toHaveCount(0)
})

test('CA5 : au clavier, un seul arrêt de tabulation, et les flèches changent le choix', async ({ page }) => {
  await ouvrir(page, LUNDI_MIDI)
  // Depuis le département, une tabulation mène au choix en cours, la suivante en sort.
  await page.getByTestId('departement').focus()
  await page.keyboard.press('Tab')
  await expect(page.getByTestId('moment-tout')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByTestId('moment-maintenant')).toBeChecked()
  await expect(page.getByTestId('moment-maintenant')).toBeFocused()
  await expect(page.getByTestId('groupe-ouvertes')).toContainText('Ouvertes maintenant')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByTestId('moment-sam')).toBeChecked()
  await expect(page.getByTestId('moment-maintenant')).not.toBeChecked()
  await expect(page.getByTestId('groupe-ouvertes')).toContainText('Ouvertes samedi 24 octobre')
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByTestId('moment-soir')).toBeChecked()
  // Tab quitte le groupe d'un coup : le focus n'est plus sur un de ses boutons.
  await page.keyboard.press('Tab')
  await expect.poll(() => page.evaluate(() => document.activeElement?.closest('[data-testid="moment"]') === null)).toBe(true)
  // Et y revient sur le choix en cours, pas sur le premier.
  await page.keyboard.press('Shift+Tab')
  await expect(page.getByTestId('moment-soir')).toBeFocused()
})

test('CA6 : avec un moment, un titre par groupe non vide, avec son nombre et le jour nommé', async ({ page }) => {
  await ouvrir(page, LUNDI_MIDI)
  await page.getByTestId('moment-sam').check()
  const liste = page.getByTestId('liste')
  // De vrais titres pour le lecteur d'écran, dans l'ordre de lecture.
  const titres = liste.getByRole('heading', { level: 3 }).filter({ hasText: /\(\d+\)$/ })
  await expect(titres).toHaveText([/^Ouvertes samedi 24 octobre, accueil ou vente \(\d+\)$/, /^Horaires inconnus pour ce moment \(\d+\)$/, /^À confirmer \(\d+\)$/])
  // L'ordre, dit à qui ne voit pas les distances : il ne vaut que dans chaque groupe (Inès).
  await expect(page.getByTestId('liste-ordre')).toHaveText('Dans chaque groupe, de la plus proche à la plus lointaine.')
  expect(
    await page.getByTestId('liste-ordre').evaluate((p) => {
      const titre = document.querySelector('[data-testid="groupe-ouvertes"]')
      return titre !== null && (p.compareDocumentPosition(titre) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
    }),
  ).toBe(true)
  let total = 0
  for (const id of ['groupe-ouvertes', 'groupe-inconnus', 'groupe-a-confirmer'] as const) {
    const titre = page.getByTestId(id)
    await expect.poll(() => peint(titre)).toBe(true)
    // Le nombre du titre est celui des lignes rangées dessous.
    const annonce = Number(/\((\d+)\)$/.exec((await titre.textContent()) ?? '')?.[1])
    await expect(lignesDu(page, id)).toHaveCount(annonce)
    expect(annonce).toBeGreaterThan(0)
    total += annonce
  }
  // Rien n'est rangé hors d'un groupe : le compte dit ce total.
  await expect(liste.locator('button.ligne')).toHaveCount(total)
  await expect(page.getByTestId('compte')).toContainText(new RegExp(`^${String(total)} brasseries `))
  // Dans un groupe, de la plus proche à la plus lointaine.
  const distances = await lignesDu(page, 'groupe-ouvertes').locator('.ligne-distance').allTextContents()
  const km = distances.map((d) => Number(/[\d,]+/.exec(d.replace(/\s/g, ''))?.[0].replace(',', '.')))
  expect(km).toEqual([...km].sort((a, b) => a - b))
  // Les « À confirmer » sont tous sous leur titre, et nulle part ailleurs.
  await expect(lignesDu(page, 'groupe-ouvertes').locator('.badge.cat-0')).toHaveCount(0)
  await expect(lignesDu(page, 'groupe-inconnus').locator('.badge.cat-0')).toHaveCount(0)
  expect(await lignesDu(page, 'groupe-a-confirmer').evaluateAll((ls) => ls.every((l) => l.querySelector('.badge.cat-0') !== null))).toBe(true)

  // Dimanche : le jour change dans le titre. Ce soir, maintenant : sans date.
  await page.getByTestId('moment-dim').check()
  await expect(page.getByTestId('groupe-ouvertes')).toHaveText(/^Ouvertes dimanche 25 octobre, accueil ou vente \(\d+\)$/)
  // Un groupe vide n'a pas de titre : une fiche sans horaires seule ne laisse que le sien.
  await page.getByTestId('recherche').fill('bière des loups')
  await expect(liste.getByRole('heading', { level: 3 })).toHaveText([/^Horaires inconnus pour ce moment \(1\)$/])
  await expect(page.getByTestId('groupe-ouvertes')).toHaveCount(0)
  await expect(page.getByTestId('groupe-a-confirmer')).toHaveCount(0)
})

test('CA7 : avec « Samedi » ou « Ce soir », la ligne dit les horaires de ce moment, à la place de l’état de maintenant', async ({ page }) => {
  await ouvrir(page, VENDREDI_MIDI)
  const recherche = page.getByTestId('recherche')
  await recherche.fill('caribrew')
  const caribrew = page.locator('button.ligne', { hasText: 'Caribrew' })
  const etat = caribrew.getByTestId('ligne-ouvert')
  // Sans moment : l'état de maintenant.
  await expect(etat).toHaveText(/^Fermé au public maintenant/)
  await page.getByTestId('moment-sam').check()
  await expect(etat).toHaveText('Samedi : 15 h – 22 h 30')
  await expect.poll(() => peint(etat)).toBe(true)
  await expect(lignesDu(page, 'groupe-ouvertes')).toHaveText([/Caribrew/])
  await page.getByTestId('moment-soir').check()
  await expect(etat).toHaveText('Ce soir : 18 h – 22 h 30')
  await expect(page.getByTestId('groupe-ouvertes')).toHaveText('Ouvertes ce soir, vendredi 23 octobre (1)')
  // Dimanche : la source n'en dit rien, la ligne non plus, et elle passe sous « Horaires inconnus ».
  await page.getByTestId('moment-dim').check()
  await expect(lignesDu(page, 'groupe-inconnus')).toHaveText([/Caribrew/])
  await expect(etat).toHaveCount(0)
  // « Maintenant » garde l'état de maintenant ; fermée à midi, elle sort de la liste.
  await page.getByTestId('moment-maintenant').check()
  await expect(caribrew).toHaveCount(0)
  await page.getByTestId('moment-tout').check()
  await expect(etat).toHaveText(/^Fermé au public maintenant/)

  // La vente est nommée quand elle seule est dite (Brasserie Stéphanoise).
  await recherche.fill('stéphanoise')
  await page.getByTestId('moment-sam').check()
  await expect(page.locator('button.ligne', { hasText: 'Brasserie Stéphanoise' }).getByTestId('ligne-ouvert')).toHaveText(
    'Samedi, vente : 14 h – 18 h 30',
  )
})

test('CA3, CA8 : « Samedi » garde une brasserie ouverte et une fiche sans horaires, écarte une fermée, et le compte le dit', async ({ page }) => {
  const communes = page.waitForResponse(/communes-france/)
  await ouvrir(page, LUNDI_MIDI)
  const recherche = page.getByTestId('recherche')
  const compte = page.getByTestId('compte')
  await page.getByTestId('moment-sam').check()
  // Le résumé des filtres nomme le moment.
  await expect(page.getByTestId('plus-de-filtres-resume')).toContainText('1 filtre actif : quand : samedi')
  // Le compte dit combien s'annoncent ouvertes : le nombre du premier titre.
  const ouvertes = Number(/\((\d+)\)$/.exec((await page.getByTestId('groupe-ouvertes').textContent()) ?? '')?.[1])
  expect(ouvertes).toBeGreaterThan(1)
  await expect(page.getByTestId('compte-moment')).toHaveText(new RegExp(`^, dont ${String(ouvertes)} ouvertes samedi(, et \\d+ à confirmer qui annoncent? ouvrir)?$`))
  await expect.poll(() => peint(page.getByTestId('compte-moment'))).toBe(true)

  // Ouverte le samedi (vente) : gardée, parmi les ouvertes.
  await recherche.fill('stéphanoise')
  await expect(lignesDu(page, 'groupe-ouvertes')).toHaveText([/Brasserie Stéphanoise/])
  await expect(compte).toContainText('dont 1 ouverte samedi')
  // Sans horaires : gardée, sous « Horaires inconnus » (S70 l'écartait).
  await recherche.fill('bière des loups')
  await expect(lignesDu(page, 'groupe-inconnus')).toHaveText([/La Bière des Loups/])
  await expect(compte).toContainText('aucune annoncée ouverte samedi')
  // Dite fermée le samedi : écartée ; le compte dit pourquoi, et comment en sortir.
  await recherche.fill('brasserie de chanaz')
  await expect(page.locator('button.ligne')).toHaveCount(0)
  await expect(compte).toContainText(
    'Toutes ces brasseries sont dites fermées samedi par leurs horaires publiés. Choisissez « Peu importe » sous « Quand ? » pour les revoir.',
  )
  await expect(compte).not.toContainText('Plus de filtres'
  )
  await expect(compte).not.toContainText(/Décochez|week-end/)
  // « Recherche dans toute la France… » s'efface à l'arrivée du fichier, et les
  // cases remontent de 24 px : un clic à cheval n'en touchait aucune (Firefox, #595).
  await (await communes).finished()
  await expect(page.getByTestId('commune-statut')).toHaveText('')
  await page.getByTestId('moment-tout').check()
  await expect(page.locator('button.ligne', { hasText: 'Brasserie de Chanaz' })).toHaveCount(1)
  await expect(page.getByTestId('plus-de-filtres-resume')).not.toContainText('quand')
})

/** Relecture adverse S487 : la décision #35 montre une fiche fermée à qui la cherche par son nom ; le moment ne l'écarte pas. */
test('une brasserie fermée définitivement, cherchée par son nom, reste avec un moment, sous « Fermées définitivement »', async ({ page }) => {
  await ouvrir(page, LUNDI_MIDI)
  await page.getByTestId('recherche').fill('voie maltée')
  const voie = page.locator('button.ligne', { hasText: 'La Voie Maltée' })
  await expect(voie).toHaveCount(1)
  for (const id of ['moment-sam', 'moment-maintenant', 'moment-soir', 'moment-dim'] as const) {
    await page.getByTestId(id).check()
    await expect(page.getByTestId('liste').getByRole('heading', { level: 3 })).toHaveText(['Fermées définitivement (1)'])
    await expect(lignesDu(page, 'groupe-fermees')).toHaveText([/La Voie Maltée/])
    await expect(voie.getByTestId('badge-fermee')).toHaveCount(1)
    // Le compte ne dit pas d'elle ce que ses horaires ne disent pas, et ne la compte pas ouverte.
    await expect(page.getByTestId('compte')).not.toContainText(/dites? fermée|Peu importe/)
    await expect(page.getByTestId('compte')).toContainText(/^1 brasserie .*, aucune annoncée ouverte /)
  }
  await expect.poll(() => peint(page.getByTestId('groupe-fermees'))).toBe(true)
})

/** Une « À confirmer » ouverte au public le samedi, en un créneau à l'heure pile, et dite fermée le dimanche. */
function aConfirmerDuSamedi(): { n: string; creneau: string } {
  type Bloc = { nature: string; periode?: unknown; jusquau?: string; sam?: string[][]; dim?: string[][] }
  type Fiche = { n: string; cat: number; fermee?: unknown; horaires?: Bloc[] }
  const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Fiche[]
  for (const b of fiches.filter((x) => x.cat === 0 && x.fermee === undefined && /^[\p{L} '’-]+$/u.test(x.n))) {
    const blocs = b.horaires ?? []
    const h = blocs.find((x) => x.nature === 'accueil' && x.periode === undefined && x.jusquau === undefined)
    const samedi = h?.sam ?? []
    if (blocs.length !== 1 || samedi.length !== 1 || h?.dim?.length !== 0) continue
    const heures = samedi.flat()
    if (heures.every((x) => /^\d\d:00$/.test(x))) return { n: b.n, creneau: heures.map((x) => `${String(Number(x.slice(0, 2)))} h`).join(' – ') }
  }
  throw new Error('Aucune « À confirmer » ouverte le samedi et fermée le dimanche dans data/')
}

/** Relectures S487 (adverse, Inès, Hugo) : le compte ne contredit pas la ligne. */
test('un « À confirmer » dont les horaires annoncent une ouverture : le compte le dit, sans le ranger parmi les ouvertes', async ({ page }) => {
  // Cherchée dans `data/` et non nommée : St Rieul, puis d'autres, ont quitté
  // « À confirmer » (S573), et le test tombait avec elles.
  const { n, creneau } = aConfirmerDuSamedi()
  await ouvrir(page, LUNDI_MIDI)
  await page.getByTestId('recherche').fill(n)
  await page.getByTestId('moment-sam').check()
  await expect(lignesDu(page, 'groupe-a-confirmer')).toHaveText([new RegExp(n)])
  await expect(page.getByTestId('groupe-ouvertes')).toHaveCount(0)
  await expect(page.locator('button.ligne', { hasText: n }).getByTestId('ligne-ouvert')).toHaveText(`Samedi : ${creneau}`)
  await expect(page.getByTestId('compte-moment')).toHaveText(', dont 1 à confirmer qui annonce ouvrir samedi')
  // Dimanche, son accueil est dit fermé : écartée, et le compte ne promet plus rien.
  await page.getByTestId('moment-dim').check()
  await expect(page.locator('button.ligne')).toHaveCount(0)
  await expect(page.getByTestId('compte')).toContainText('sont dites fermées dimanche')
})

/** Hugo, relecture S487 : après minuit, « ce soir » est le soir qui vient ; le titre le date. */
test('« Ce soir » porte sa date, avant comme après minuit', async ({ page }) => {
  // Samedi 24/10/2026, 0 h 30 à Paris : « ce soir » est celui du samedi.
  await ouvrir(page, new Date('2026-10-23T22:30:00Z'))
  await page.getByTestId('recherche').fill('caribrew')
  await page.getByTestId('moment-soir').check()
  await expect(page.getByTestId('groupe-ouvertes')).toHaveText('Ouvertes ce soir, samedi 24 octobre (1)')
  await expect(page.locator('button.ligne', { hasText: 'Caribrew' }).getByTestId('ligne-ouvert')).toHaveText('Ce soir : 15 h – 22 h 30')
})

/** S303 (A11) : le moment n'est accusé que s'il vide la liste à lui seul. */
test('une liste vide pour une autre raison ne parle pas du moment', async ({ page }) => {
  await ouvrir(page, LUNDI_MIDI)
  await page.getByTestId('moment-sam').check()
  await page.getByTestId('recherche').fill('zzzzqx')
  await expect(page.locator('button.ligne')).toHaveCount(0)
  await expect(page.getByTestId('compte')).toHaveText(/Aucune brasserie/)
  await expect(page.getByTestId('compte')).not.toContainText(/samedi|Peu importe/)
})

/** S436, Hugo : « maintenant » juge la minute en cours. */
test('« Maintenant » : les ouvertes à cette heure en tête, une fiche sans horaires reste, et le choix n’est pas gardé', async ({ page }) => {
  await ouvrir(page, SAMEDI_16H)
  await page.getByTestId('moment-maintenant').check()
  await expect(page.getByTestId('plus-de-filtres-resume')).toContainText('1 filtre actif : quand : maintenant')
  await expect(page.getByTestId('groupe-ouvertes')).toHaveText(/^Ouvertes maintenant, accueil ou vente \(\d+\)$/)
  await expect(page.getByTestId('compte-moment')).toHaveText(/^, dont \d+ ouvertes maintenant(, et \d+ à confirmer qui annoncent? ouvrir)?$/)
  // Chaque ligne du premier groupe dit qu'elle est ouverte : le juge et la ligne lisent la même règle.
  const ouvertes = lignesDu(page, 'groupe-ouvertes')
  await expect(ouvertes.first()).toBeVisible()
  await expect
    .poll(() => ouvertes.evaluateAll((ls) => ls.length > 0 && ls.every((l) => /ouverte? (au public )?maintenant/i.test(l.textContent))))
    .toBe(true)
  // Et aucune ligne des autres groupes ne le dit.
  expect(await lignesDu(page, 'groupe-inconnus').evaluateAll((ls) => ls.some((l) => /ouverte? (au public )?maintenant/i.test(l.textContent)))).toBe(false)
  const recherche = page.getByTestId('recherche')
  await recherche.fill('stéphanoise')
  await expect(lignesDu(page, 'groupe-ouvertes')).toHaveText([/Brasserie Stéphanoise/])
  await recherche.fill('bière des loups')
  await expect(lignesDu(page, 'groupe-inconnus')).toHaveText([/La Bière des Loups/])
  // Pas gardé d'une visite à l'autre : le moment change (S436 CA4).
  await page.reload()
  await ouvrirFiltres(page)
  await expect(page.getByTestId('moment-tout')).toBeChecked()
  await expect(page.getByTestId('moment-maintenant')).not.toBeChecked()
})

/** Revue adverse S436 : au tic de la minute, la fiche qu'on lit ne disparaît pas. */
test('la brasserie dont la fiche est ouverte reste à l’écran quand elle ferme ; refermée, elle sort', async ({ page }) => {
  await sansTuiles(page)
  // Samedi 24/10, 18 h 29 à Paris : la vente de la Stéphanoise ferme à 18 h 30.
  await page.clock.install({ time: new Date('2026-10-24T16:29:00Z') })
  await page.goto('/')
  await ouvrirFiltres(page)
  await page.getByTestId('recherche').fill('stéphanoise')
  await page.getByTestId('moment-maintenant').check()
  const ligne = page.locator('button.ligne', { hasText: 'Brasserie Stéphanoise' })
  await expect(ligne).toHaveCount(1)
  await ligne.click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await page.clock.runFor(2 * 60_000)
  await expect(page.getByTestId('fiche')).toBeVisible()
  await expect(ligne).toContainText('Vente fermée maintenant')
  await page.getByTestId('refermer-fiche').click()
  await expect(ligne).toHaveCount(0)
})

test('une brasserie fermée à cette heure sort de la liste ; une liste vide pour une autre raison n’accuse pas le moment', async ({ page }) => {
  // Samedi 24/10, 20 h à Paris : la vente de la Stéphanoise a fermé à 18 h 30.
  await ouvrir(page, new Date('2026-10-24T18:00:00Z'))
  const recherche = page.getByTestId('recherche')
  await recherche.fill('stéphanoise')
  await expect(page.locator('button.ligne', { hasText: 'Brasserie Stéphanoise' })).toHaveCount(1)
  await page.getByTestId('moment-maintenant').check()
  await expect(page.locator('button.ligne')).toHaveCount(0)
  await expect(page.getByTestId('compte')).toContainText('Toutes ces brasseries sont dites fermées maintenant par leurs horaires publiés. Touchez de nouveau « Ouvert » pour les revoir.')
  // « Ce soir », passé 18 h, commence à l'heure qu'il est : fermée à 18 h 30, elle n'est plus « ouverte ce soir ».
  await page.getByTestId('moment-soir').check()
  await expect(page.locator('button.ligne')).toHaveCount(0)
  await expect(page.getByTestId('compte')).toContainText('sont dites fermées ce soir')
  await recherche.fill('zzzzqx')
  await expect(page.getByTestId('compte')).toHaveText(/Aucune brasserie/)
  await expect(page.getByTestId('compte')).not.toContainText(/ce soir|Peu importe/)
})

/**
 * S468 (#467, choix de Cédric du 26/12 : « Accueil seul »). Avec « Boire sur
 * place », le moment se juge sur l'accueil seul.
 */
test('CA9 : Annecy, « Boire sur place », « Samedi » : La Rochoise n’est pas parmi les ouvertes, les fiches sans horaires restent', async ({ page }) => {
  await ouvrir(page, LUNDI_MIDI)
  await choisirCommune(page, 'annecy', 'Annecy (74)')
  await expect(page.getByTestId('compte')).toContainText('km de Annecy (74)')
  await ouvrirFiltres(page)
  await page.getByTestId('moment-sam').check()
  const rochoise = page.locator('button.ligne', { hasText: 'Brasserie La Rochoise' })
  // Toutes les cases : la boutique du samedi la range parmi les ouvertes, comme avant.
  await expect(lignesDu(page, 'groupe-ouvertes').filter({ hasText: 'Brasserie La Rochoise' })).toHaveCount(1)
  const avant = await lignesDu(page, 'groupe-ouvertes').count()

  await page.getByTestId('raccourci-surPlace').click()
  // L'accueil ne dit rien du samedi : elle reste, sous « Horaires inconnus », et sa ligne nomme la vente.
  await expect(lignesDu(page, 'groupe-inconnus').filter({ hasText: 'Brasserie La Rochoise' })).toHaveCount(1)
  await expect(lignesDu(page, 'groupe-ouvertes').filter({ hasText: 'Brasserie La Rochoise' })).toHaveCount(0)
  await expect(rochoise.getByTestId('ligne-ouvert')).toHaveText('Samedi, vente : 10 h – 12 h 30, 13 h 30 – 19 h')
  await expect.poll(() => peint(rochoise)).toBe(true)
  expect(await lignesDu(page, 'groupe-ouvertes').count()).toBeLessThan(avant)
  // S743 : ici tout le groupe est jugé sur l'accueil, le titre ne dit pas « vente ».
  await expect(page.getByTestId('groupe-ouvertes')).toHaveText(/^Ouvertes samedi 24 octobre \(\d+\)$/)
  // Les fiches sans horaires ne sont pas retirées (S70 les écartait toutes) : elles sont sous le même titre.
  const sansHoraires = lignesDu(page, 'groupe-inconnus').filter({ hasNot: page.getByTestId('ligne-ouvert') })
  expect(await sansHoraires.count()).toBeGreaterThan(0)
  await expect.poll(() => peint(sansHoraires.first())).toBe(true)

  // Seule dans la liste : le compte ne dit pas « aucune ouverte » au-dessus de « Samedi, vente : … », il parle d'accueil.
  await page.getByTestId('recherche').fill('La Rochoise')
  await expect(page.locator('button.ligne')).toHaveCount(1)
  await expect(rochoise.getByTestId('ligne-ouvert')).toHaveText('Samedi, vente : 10 h – 12 h 30, 13 h 30 – 19 h')
  await expect(page.getByTestId('compte-moment')).toHaveText(', aucun accueil annoncé ouvert samedi')
  await page.getByTestId('recherche').fill('')
  await expect(page.getByTestId('compte-moment')).toHaveText(/^, dont \d+ accueils? ouverts? samedi$/)

  // Une case d'achat en plus : la règle d'avant revient.
  await page.getByTestId('raccourci-surPlace').click()
  await expect(lignesDu(page, 'groupe-ouvertes').filter({ hasText: 'Brasserie La Rochoise' })).toHaveCount(1)
  await expect(page.getByTestId('compte-moment')).toHaveText(/^, dont \d+ ouvertes samedi/)
})

test('« Boire sur place » : un accueil dit fermé le dimanche écarte la brasserie, et l’écran dit « accueil »', async ({ page }) => {
  await ouvrir(page, LUNDI_MIDI)
  await page.getByTestId('recherche').fill('skumenn')
  await expect(page.locator('button.ligne', { hasText: 'Skumenn' })).toHaveCount(1)
  await page.getByTestId('raccourci-surPlace').click()
  await page.getByTestId('moment-dim').check()
  await expect(page.locator('button.ligne')).toHaveCount(0)
  await expect(page.getByTestId('compte')).toContainText('L’accueil de toutes ces brasseries est dit fermé dimanche par leurs horaires publiés. Choisissez « Peu importe »')
  // Le samedi, son accueil ouvre : elle revient, parmi les ouvertes.
  await page.getByTestId('moment-sam').check()
  await expect(lignesDu(page, 'groupe-ouvertes')).toHaveText([/Skumenn/])
  await expect(page.locator('button.ligne', { hasText: 'Skumenn' }).getByTestId('ligne-ouvert')).toHaveText('Samedi : 14 h 30 – 21 h')
})

test('avec un moment, une fiche s’ouvre et se referme comme dans la liste simple, et le focus revient sur sa ligne', async ({ page }) => {
  await ouvrir(page, LUNDI_MIDI)
  await page.getByTestId('moment-sam').check()
  const ligne = lignesDu(page, 'groupe-inconnus').first()
  await ligne.click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await expect(ligne).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByTestId('liste').locator('li.ouverte')).toHaveCount(1)
  await page.getByTestId('refermer-fiche').click()
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  await expect(ligne).toBeFocused()
})

/** S303 (A10) : la case longue prend la ligne entière de la grille. */
test('la case longue (couche OSM) prend toute la largeur', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await ouvrirFiltres(page)
  const cas = page.getByTestId('case-osm')
  await expect(cas).toBeVisible()
  await expect
    .poll(() =>
      cas.evaluate((c) => {
        const grille = c.closest('[role="group"]')
        if (grille === null) return null
        const g = getComputedStyle(grille)
        const interieur =
          grille.getBoundingClientRect().width -
          parseFloat(g.paddingLeft) -
          parseFloat(g.paddingRight) -
          parseFloat(g.borderLeftWidth) -
          parseFloat(g.borderRightWidth)
        return Math.abs(c.getBoundingClientRect().width - interieur) <= 1
      }),
    )
    .toBe(true)
})

test.describe('en anglais', () => {
  test.use({ locale: 'en-US', langue: 'en' })
  test('CA10 : le choix, les titres et le compte sont traduits', async ({ page }) => {
    await ouvrir(page, LUNDI_MIDI)
    await expect(page.getByRole('group', { name: 'When?' }).locator('label')).toHaveText(['Any time', 'Now', 'Tonight', 'Saturday', 'Sunday'])
    await page.getByTestId('moment-sam').check()
    await expect(page.getByTestId('groupe-ouvertes')).toHaveText(/^Open on Saturday 24 October, visits or sales \(\d+\)$/)
    await expect(page.getByTestId('groupe-inconnus')).toHaveText(/^Hours unknown for this time \(\d+\)$/)
    await expect(page.getByTestId('compte-moment')).toHaveText(/^, \d+ of them open on Saturday(, and \d+ to be confirmed that lists? opening hours)?$/)
    await expect(page.getByTestId('plus-de-filtres-resume')).toContainText('when: on Saturday')
  })
})
