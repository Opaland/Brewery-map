import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Bieres } from '../../src/Bieres'
import type { Brasserie } from '../../src/core/schema'
import { choisirLangue, poserAnglais } from '../../src/i18n'
import { EN } from '../../src/textes/en'
import { LIGNES_REELLES } from './lignes-reelles'

/** Aucune ligne de `data/` n'a encore de bière : l'exemple vit dans le test. */
const base = LIGNES_REELLES[0] as unknown as Brasserie
const rendu = (b: Brasserie) => renderToStaticMarkup(createElement(Bieres, { brasserie: b }))

describe('les bières de la fiche', () => {
  it('sans bière : rien (dit en tête de fiche, avec la recherche Untappd, S308)', () => {
    expect(rendu(base)).toBe('')
  })

  it('page produit, fiche d’annuaire, ou « pas de page à lier » — dans cet ordre', () => {
    const html = rendu({
      ...base,
      directoryUrl: 'https://annuaire.example/caribrew',
      beers: [
        { type: 'ipa', url: 'https://caribrew.example/ipa' },
        { type: 'blonde' },
        { type: 'autre', libelle: 'Saison' },
      ],
    })
    expect(html).toContain('<a href="https://caribrew.example/ipa"')
    expect(html).toContain('>IPA<span class="lecteur-seul"> (nouvel onglet)</span></a>')
    expect(html).toContain('Blonde (page de la brasserie dans un annuaire, pas de cette bière)<span class="lecteur-seul"> (nouvel onglet)</span></a>')
    expect(html).toContain('Saison (page de la brasserie dans un annuaire, pas de cette bière)<span class="lecteur-seul"> (nouvel onglet)</span></a>')
    expect(html).toContain(' — très houblonnée, souvent amère')
  })

  it('sans annuaire, une bière sans page dit « pas de page à lier »', () => {
    const html = rendu({ ...base, beers: [{ type: 'stout' }] })
    expect(html).toContain('Stout <span class="fiche-aide-inline">(pas de page à lier)</span>')
    // Une piste pour la trouver ailleurs (S295, Karim).
    expect(html).toContain('Chercher ses bières sur Untappd')
    expect(html.match(/href=/g)).toHaveLength(1)
  })

  it('toutes à la même adresse : un seul lien, la page des bières de la brasserie (S295, Karim)', () => {
    const page = 'https://caribrew.example/nos-bieres'
    const html = rendu({ ...base, beers: [{ type: 'ipa', url: page }, { type: 'blonde', url: page }] })
    expect(html).toContain('La page des bières de la brasserie')
    expect(html.match(/href=/g)).toHaveLength(1)
  })

  it('S572 : une page d’accueil n’est pas « la page des bières » (Karim)', () => {
    const accueil = 'https://caribrew.example/'
    const html = rendu({ ...base, beers: [{ type: 'ipa', url: accueil }, { type: 'blonde', url: accueil }] })
    expect(html).toContain('Le site de la brasserie, où elle présente ses bières')
    expect(html).not.toContain('La page des bières de la brasserie')
  })

  it('S572 : une page d’accueil partagée par une partie des bières est dite comme telle (La Furieuse)', () => {
    const accueil = 'https://caribrew.example/'
    const html = rendu({ ...base, beers: [{ type: 'ipa', url: accueil }, { type: 'blonde', url: accueil }, { type: 'stout', url: 'https://caribrew.example/stout' }] })
    expect(html).toContain('(page d’accueil de la brasserie, pas de cette seule bière)')
    expect(html).not.toContain('page des bières de la brasserie')
  })

  it('S818 : une page Untappd partagée par toutes est nommée, annuaire tenu par ses utilisateurs (#670)', () => {
    const page = 'https://untappd.com/AzimutBrasserie/beer'
    const b = { ...base, beers: [{ type: 'ipa', url: page }, { type: 'blonde', url: page }] } as Brasserie
    const html = rendu(b)
    expect(html).toContain('Les bières de la brasserie sur Untappd, un annuaire tenu par ses utilisateurs')
    expect(html).not.toContain('La page des bières de la brasserie')
    poserAnglais(EN)
    choisirLangue('en')
    try {
      expect(rendu(b)).toContain('The brewery’s beers on Untappd, a directory kept by its users')
    } finally {
      choisirLangue('fr')
    }
  })

  it('S818 : partagée par une partie des bières, ou sous une seule, la page Untappd de la brasserie est nommée', () => {
    const mention = '(page Untappd de la brasserie, un annuaire tenu par ses utilisateurs, pas de cette seule bière)'
    const page = 'https://untappd.com/w/brasserie-x/66640/beer'
    expect(rendu({ ...base, beers: [{ type: 'ipa', url: page }, { type: 'blonde', url: page }, { type: 'stout' }] })).toContain(mention)
    expect(rendu({ ...base, beers: [{ type: 'ipa', url: 'https://untappd.com/Paname-Brewing-Company' }] })).toContain(
      'Les bières de la brasserie sur Untappd',
    )
  })

  it('S818 : la page d’une bière sur Untappd reste la sienne, sans mention', () => {
    const html = rendu({ ...base, beers: [{ type: 'ipa', url: 'https://untappd.com/b/brasserie-x-la-une/5612270' }] })
    expect(html).toContain('>IPA<span class="lecteur-seul">')
  })

  it('S572 : un nom qui dit le style ne le répète pas, sa glose reste (Karim)', () => {
    const html = rendu({ ...base, beers: [{ type: 'blonde', libelle: 'La BLONDE' }, { type: 'ipa', libelle: 'La Blanche Neige' }] })
    expect(html).not.toContain('La BLONDE · ')
    expect(html).toContain('claire et légère')
    expect(html).toContain('La Blanche Neige · IPA')
  })

  it('une bière nommée montre aussi son type, sauf « autre » (revue métier S16, Karim)', () => {
    const html = rendu({
      ...base,
      beers: [
        { type: 'blonde', libelle: 'Cluny 4' },
        { type: 'autre', libelle: 'Baye (rouge)' },
      ],
    })
    expect(html).toContain(
      'Cluny 4 · Blonde <span class="fiche-aide-inline">(pas de page à lier)</span>',
    )
    expect(html).toContain(' — claire et légère')
    expect(html).toContain('Baye (rouge) <span class="fiche-aide-inline">(pas de page à lier)</span>')
    expect(html).not.toContain('Baye (rouge) · ')
  })
})

describe('S316 : les bières se lisent sans jargon', () => {
  it('CA2 : deux blondes, la glose de leur type une seule fois', () => {
    const html = rendu({ ...base, beers: [{ type: 'blonde', libelle: 'La Manu' }, { type: 'blonde', libelle: 'La Dorée' }] })
    expect(html.split('claire et légère').length - 1).toBe(1)
  })

  it('CA3 : un style nommé est expliqué sous la liste ; sans style nommé, aucun lexique', () => {
    const html = rendu({ ...base, beers: [{ type: 'autre', libelle: 'L’Ébariole (tourbée)' }] })
    expect(html).toContain('data-testid="bieres-lexique"')
    expect(html).toContain('au goût fumé de la tourbe, comme certains whiskys')
    expect(rendu({ ...base, beers: [{ type: 'blonde', libelle: 'La Manu' }] })).not.toContain('bieres-lexique')
  })

  it('revue adverse : une IPA nommée « India Pale Ale » garde sa glose, sans « pale ale » qui la contredirait', () => {
    const html = rendu({ ...base, beers: [{ type: 'ipa', libelle: 'CerviraBilis India Pale Ale' }] })
    expect(html).toContain('très houblonnée, souvent amère')
    expect(html).not.toContain('bieres-lexique')
  })

  it('revue adverse : une « autre » à libellé ne prive pas de sa glose une « autre » sans libellé', () => {
    const html = rendu({ ...base, beers: [{ type: 'autre', libelle: 'Spéciale' }, { type: 'autre' }] })
    expect(html).toContain('un autre style, ou un style que la brasserie ne dit pas')
  })
})

it('S572 : en anglais, un style traduit se dit même quand le nom français le dit', () => {
  poserAnglais(EN)
  choisirLangue('en')
  try {
    const html = rendu({ ...base, beers: [{ type: 'blanche', libelle: 'La Blanche' }, { type: 'ipa', libelle: 'Paris IPA' }] })
    expect(html).toContain('La Blanche · Wheat beer')
    expect(html).not.toContain('Paris IPA · ')
  } finally {
    choisirLangue('fr')
  }
})
