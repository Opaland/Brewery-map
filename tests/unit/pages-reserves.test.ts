import { readFileSync } from 'node:fs'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Acces } from '../../src/Acces'
import { Bieres } from '../../src/Bieres'
import { AideAchatSeulement, CeQuiManque } from '../../src/Fiche'
import { enActivite } from '../../src/core/activite'
import { ceQuiManque, phraseConfiance, phraseDuManque } from '../../src/core/fiche'
import { cheminDeBrasserie, donneesStructurees, pageDeBrasserie } from '../../src/core/pages'
import type { Brasserie } from '../../src/core/schema'
import { lienSignalement, mentionSignalement, SANS_COMPTE, SUITE_SIGNALEMENT } from '../../src/core/signalement'

/** S791 (#604) : la page d'une brasserie dit les mêmes réserves que la fiche. */
const fiche = (plus: Partial<Brasserie> = {}): Brasserie => ({
  id: '29-quimper-essai', n: 'Essai', c: 'Quimper', d: '29', lat: 47.991, lon: -4.123, cat: 1, conf: 'solide', note: 'Bar et boutique.',
  addr: '3 rue du Port, 29000 Quimper', src: 'https://www.exemple.fr/venir', coordPrecision: 'address', beers: [], verifieLe: '2026-12-01', ...plus,
})
const page = (plus: Partial<Brasserie> = {}) => pageDeBrasserie(fiche(plus), 'x')
/** Le texte que lit une personne, sans l'en-tête `<head>`. */
const texte = (html: string) =>
  html.replace(/^[\s\S]*<body>/, '').replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const fermee = { source: 'https://annuaire.exemple.fr/x', verifieLe: '2026-11-02' }
const semaine = { lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [], dim: [] }
const preuve = { source: 'https://www.exemple.fr/venir', verifieLe: '2026-12-01' }
const contact = { site: 'https://www.exemple.fr/', ...preuve }
const FAIBLE = 'Ce qu’on peut y faire est probable, pas établi par la source : lisez-la avant d’y aller.'

describe('CA1 : la confiance', () => {
  it('sa phrase suit la catégorie ; ni en catégorie 0, qui le dit déjà, ni pour une fermée', () => {
    expect(page({ conf: 'faible' })).toMatch(new RegExp(`</strong></p>\\s*<p class="aide">${FAIBLE}</p>`))
    expect(page()).toContain('La source décrit précisément ce qu’on peut faire sur place.')
    expect(page({ cat: 0, conf: '' })).not.toContain('Ce qu’on peut y faire reste à confirmer : ')
    expect(page({ conf: 'faible', fermee })).not.toContain('est probable')
  })

  it('la description d’un moteur n’affirme pas une catégorie de confiance faible', () => {
    const descriptions = [...page({ conf: 'faible' }).matchAll(/<meta (?:name|property)="(?:og:)?description" content="([^"]*)"/g)].map((m) => m[1])
    expect(descriptions).toEqual(Array(2).fill('Essai, brasserie à Quimper (29) : acheter et consommer sur place, probable mais pas établi par sa source.'))
    expect(page()).toContain('acheter et consommer sur place, d’après sa source.')
    // Les données structurées ne disent pas la catégorie : rien n'y est affirmé.
    expect(JSON.stringify(donneesStructurees(fiche({ conf: 'faible' }), 'u'))).not.toMatch(/consommer|acheter|amenityFeature/i)
  })
})

it('S806 (#630) : « Acheter seulement » est nuancé dans les mots de la fiche, avant la note ; rien ailleurs', () => {
  const phrase = 'Cette catégorie n’exclut ni une visite, ni une dégustation, ni un bar ouvert de temps en temps : voyez ce que dit la source.'
  const html = page({ cat: 2 })
  expect(html.split(phrase)).toHaveLength(2)
  expect(html.indexOf(phrase)).toBeGreaterThan(html.indexOf('Acheter seulement</strong>'))
  expect(html.indexOf(phrase)).toBeLessThan(html.indexOf('<h2>Ce que dit la source</h2>'))
  for (const cat of [0, 1, 3, 4] as const) expect(page({ cat }), String(cat)).not.toContain(phrase)
  expect(page({ cat: 2, fermee })).not.toContain(phrase)
})

describe('CA2 : les horaires inconnus', () => {
  it('ce qui manque est dit, et « ouvert maintenant » n’est plus promis', () => {
    const html = page()
    expect(html).toContain('Pas encore dans la fiche : son téléphone, ses horaires et ses bières.')
    expect(html).not.toContain('« ouvert maintenant »')
    expect(page({ note: 'Bar le samedi de 15 h à 20 h.' })).toContain('ses horaires en tableau (la note en cite)')
  })

  it('une fermeture datée seule ne fait pas des horaires', () => {
    const html = page({ horaires: [{ nature: 'accueil', ...semaine, periode: { du: '12-24', au: '01-03' }, ...preuve }] })
    expect(html).toContain('ses horaires')
    expect(html).not.toContain('« ouvert maintenant »')
  })

  it('avec une grille, elle ne manque plus ; une fermée n’a rien à compléter', () => {
    const html = page({ horaires: [{ nature: 'accueil', ...semaine, sam: [['15:00', '20:00']], ...preuve }] })
    expect(html).toContain('Pas encore dans la fiche : son téléphone et ses bières.')
    expect(html).toContain('« ouvert maintenant »')
    expect(page({ fermee })).not.toContain('Pas encore dans la fiche')
  })
})

it('CA3 : l’entrée et les toilettes inconnues sont dites ; pas en catégorie 0, ni fermée, ni connues', () => {
  const phrase = 'L’entrée et les toilettes : à confirmer auprès de la brasserie.'
  expect(page({ contact })).toContain(phrase)
  expect(page({ cat: 0, conf: '' })).not.toContain(phrase)
  expect(page({ fermee })).not.toContain(phrase)
  expect(page({ acces: { entree: 'plain-pied', source: 'https://acceslibre.beta.gouv.fr/x/', verifieLe: '2026-12-01' } })).not.toContain(phrase)
})

it('S805 CA6 : ni téléphone ni site : la page le dit au lieu de renvoyer à la brasserie', () => {
  const rien = 'Ni téléphone ni site dans la fiche : voyez sa source.'
  const acces = { entree: 'plain-pied' as const, source: 'https://acceslibre.beta.gouv.fr/x/', verifieLe: '2026-12-01' }
  expect(page()).toContain(`L’entrée et les toilettes : à confirmer. ${rien}`)
  expect(page({ acces })).toContain(`ne l’avons pas vérifié sur place. ${rien}`)
  expect(page({ acces, contact })).toContain('en cas de doute, demandez à la brasserie.')
  for (const html of [page({ contact }), page({ acces, contact }), page({ fermee }), page({ cat: 0, conf: '' })]) expect(html).not.toContain(rien)
})

describe('CA4 : les bières', () => {
  it('sans page : « pas de page à lier »', () => {
    expect(texte(page({ beers: [{ type: 'ipa' }] }))).toContain('IPA (pas de page à lier)')
  })
  it('une page d’accueil, une page partagée, un annuaire sont dits ; la page de la bière, sans mention', () => {
    const bieres = texte(page({
      directoryUrl: 'https://annuaire.exemple.fr/essai',
      beers: [
        { type: 'blonde', libelle: 'La Une', url: 'https://www.exemple.fr/' },
        { type: 'brune', libelle: 'La Deux', url: 'https://www.exemple.fr/gamme' },
        { type: 'stout', libelle: 'La Trois', url: 'https://www.exemple.fr/gamme' },
        { type: 'ipa', libelle: 'La Quatre', url: 'https://www.exemple.fr/quatre' },
        { type: 'sour', libelle: 'La Cinq' },
      ],
    }))
    expect(bieres).toContain('La Une (Blonde) (page d’accueil de la brasserie, pas de cette seule bière)')
    expect(bieres).toContain('La Deux (Brune) (page des bières de la brasserie, pas de cette seule bière)')
    expect(bieres).toContain('La Quatre (IPA)La Cinq')
    expect(bieres).toContain('La Cinq (Sour) (page de la brasserie dans un annuaire, pas de cette bière)')
  })
  it('S818 : un lien untappd.com est nommé, jamais « la page des bières de la brasserie » (#670)', () => {
    const url = 'https://untappd.com/AzimutBrasserie/beer'
    const html = page({ beers: [{ type: 'blonde', url }, { type: 'ipa', url }] })
    expect(html).toContain('>Les bières de la brasserie sur Untappd, un annuaire tenu par ses utilisateurs</a>')
    expect(html).not.toContain('La page des bières de la brasserie')
  })
  it('toutes à la même adresse : un seul lien, dit pour ce qu’il est', () => {
    const url = 'https://www.exemple.fr/gamme'
    const html = page({ beers: [{ type: 'blonde', url }, { type: 'ipa', url }] })
    expect(html).toContain('>La page des bières de la brasserie</a>')
    expect(html.match(/href="https:\/\/www\.exemple\.fr\/gamme"/g)).toHaveLength(1)
    expect(page({ beers: [{ type: 'blonde', url: 'https://www.exemple.fr/' }] })).toContain('>Le site de la brasserie, où elle présente ses bières</a>')
  })
})

describe('CA5 : signaler une erreur', () => {
  const lien = (html: string) => /<a href="([^"]*)" rel="([^"]*)">Signaler une erreur sur cette fiche<\/a>/.exec(html)

  it('le lien de la fiche, fermée comprise, et sa mention', () => {
    for (const plus of [{}, { fermee }]) {
      const [, href = '', rel] = lien(page(plus)) ?? []
      expect(href.replaceAll('&amp;', '&')).toBe(lienSignalement(fiche(plus)))
      // GitHub ne reçoit pas l'adresse de la page d'où l'on vient.
      expect(rel).toBe('noopener noreferrer nofollow')
    }
    expect(texte(page())).toContain(mentionSignalement(false))
    for (const mot of ['compte GitHub', 'public, sous votre nom de compte', SANS_COMPTE, SUITE_SIGNALEMENT]) expect(mentionSignalement(false)).toContain(mot)
    // Le lien reste dans l'onglet : la mention ne promet pas le contraire.
    expect(mentionSignalement(false)).not.toContain('nouvel onglet')
    expect(mentionSignalement(true)).toContain('dans un nouvel onglet')
  })

  it('aucune position dans le lien, aucun script de plus sur la page', () => {
    const href = decodeURIComponent(lien(page())?.[1] ?? '')
    expect(href).toContain('Essai')
    expect(href).not.toMatch(/47[.,]99|4[.,]12|612/)
    expect(page().match(/<script/g)).toHaveLength(1)
  })
})

describe('CA6 : page et fiche d’accord, sur toutes les fiches de data/', () => {
  const FICHES = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
  const rendu = (c: ComponentType<{ brasserie: Brasserie }>, b: Brasserie) => renderToStaticMarkup(createElement(c, { brasserie: b }))

  it('ce que disent les composants de la fiche est dans la page', () => {
    const vus = { achat: 0, confiance: 0, manque: 0, entree: 0, releve: 0, mentions: 0 }
    for (const b of FICHES) {
      const lue = texte(pageDeBrasserie(b, cheminDeBrasserie(b)))
      if (enActivite(b) && b.cat !== 0) {
        expect(lue, b.n).toContain(phraseConfiance(b))
        vus.confiance++
      }
      const achat = /data-testid="fiche-achat-seulement">([^<]*)</.exec(rendu(AideAchatSeulement, b))?.[1]
      if (achat !== undefined) {
        expect(lue, b.n).toContain(achat)
        vus.achat++
      }
      const manque = phraseDuManque(ceQuiManque(b))
      if (manque !== '') {
        expect(texte(rendu(CeQuiManque, b)), b.n).toContain(manque)
        expect(lue, b.n).toContain(manque)
        vus.manque++
      }
      const bloc = rendu(Acces, b)
      const releve = /data-testid="fiche-acces".*?<\/h\d>(.*)<\/div>$/.exec(bloc)?.[1]
      if (releve !== undefined) {
        // Sans l'avis « nouvel onglet » des liens de la fiche.
        for (const phrase of texte(releve).split(/(?<=\.) /).slice(-1)) expect(lue, b.n).toContain(phrase)
        vus.releve++
      }
      const inconnu = /data-testid="fiche-acces-inconnu">([^<]*)</.exec(bloc)?.[1]
      if (inconnu !== undefined) {
        expect(lue, b.n).toContain(inconnu)
        vus.entree++
      }
      const mentions = /\((?:pas de page à lier|page [^)]*bière)\)|La page des bières de la brasserie|Les bières de la brasserie sur Untappd|Le site de la brasserie, où elle présente ses bières/g
      const deLaFiche = texte(rendu(Bieres, b)).match(mentions) ?? []
      const debut = lue.indexOf('Bières')
      expect((debut < 0 ? '' : lue).match(mentions) ?? [], b.n).toEqual(deLaFiche)
      vus.mentions += deLaFiche.length
    }
    // La garde a regardé quelque chose.
    for (const [quoi, n] of Object.entries(vus)) expect(n, quoi).toBeGreaterThan(50)
  })
})
