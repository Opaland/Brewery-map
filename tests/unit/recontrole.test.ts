import { describe, expect, it } from 'vitest'
import { aRelire, hoteDe, motsPropres, nommeLaBrasserie, pagesDesBlocs, rapport, rapportDesBlocs, verdictDe, type Relecture } from '../../outils/recontrole-regles'

/** S550 : les sources déjà notées, relues sans agent. */
describe('le verdict d’une source relue (CA1)', () => {
  it.each([
    [404, 'introuvable'],
    [410, 'introuvable'],
    [401, 'refusee'],
    [403, 'refusee'],
    [429, 'refusee'],
    [500, 'en-panne'],
    [503, 'en-panne'],
  ] as const)('un statut %i se classe « %s »', (status, attendu) => {
    expect(verdictDe('Brasserie du Pont', { status, ok: false, texte: '' })).toBe(attendu)
  })

  it('une erreur de réseau se classe « injoignable »', () => {
    expect(verdictDe('Brasserie du Pont', null)).toBe('injoignable')
  })

  it('une page servie mais non lue (vérification de l’âge non passée) se classe « refusée »', () => {
    expect(verdictDe('Brasserie du Pont', { status: 200, ok: false, texte: '', raison: 'vérification de l’âge non passée' })).toBe('refusee')
  })

  it('une page lue qui nomme la brasserie se classe « lue »', () => {
    expect(verdictDe('Brasserie du Pont', { status: 200, ok: true, texte: '<h1>La brasserie du PONT</h1>' })).toBe('lue')
  })
})

describe('la page nomme-t-elle encore la brasserie ? (CA2)', () => {
  it('ne garde du nom que ses mots propres, sans accents ni casse', () => {
    expect(motsPropres('Brasserie Artisanale de l’Été')).toEqual(['ete'])
    expect(motsPropres('Les Brasseurs de l’Adour')).toEqual(['adour'])
    expect(motsPropres('La Micro-Brasserie')).toEqual([])
  })

  it('un mot propre suffit, même collé ou accentué autrement', () => {
    expect(nommeLaBrasserie('Brasserie La Singulière', '<title>lasinguliere7</title>')).toBe(true)
    expect(nommeLaBrasserie('Brasserie de l’Été', '<p>Brasserie de l&#39;ETE</p><p>été</p>')).toBe(true)
  })

  it('une page qui ne porte aucun mot propre ne la nomme plus', () => {
    expect(nommeLaBrasserie('Brasserie des Anges Déchus', '<p>Bienvenue à la brasserie, nos bières artisanales</p>')).toBe(false)
    expect(verdictDe('Brasserie des Anges Déchus', { status: 200, ok: true, texte: '<p>Domaine à vendre</p>' })).toBe('sans-le-nom')
  })

  it('le texte d’un script ou d’un style ne compte pas', () => {
    expect(nommeLaBrasserie('Brasserie Zoulou', '<script>var zoulou = 1</script><style>.zoulou{}</style><p>Accueil</p>')).toBe(false)
  })

  it('un nom sans mot propre ne se juge pas : la page lue est « lue »', () => {
    expect(verdictDe('La Micro-Brasserie', { status: 200, ok: true, texte: '<p>Rien</p>' })).toBe('lue')
  })
})

const FICHES = [
  { n: 'Brasserie du Pont', c: 'Lyon', d: '69', src: 'https://pont.example/', verifieLe: '2026-10-18' },
  { n: 'Le Pont Bis', c: 'Lyon', d: '69', src: 'https://pont.example/', verifieLe: '2026-10-19' },
  { n: 'Brasserie Zoulou', c: 'Ajaccio', d: '2A', src: 'https://zoulou.example/', verifieLe: '2026-10-27' },
  { n: 'Brasserie Fermée', c: 'Brest', d: '29', src: 'https://fermee.example/', fermee: { le: '2026-01-01' } },
  { n: 'Brasserie Sans Source', c: 'Brest', d: '29', src: '' },
]

describe('revue adverse S550', () => {
  it('une entité hors d’Unicode ne fait pas tomber le relevé', () => {
    expect(verdictDe('Brasserie Zoulou', { status: 200, ok: true, texte: '<p>&#9999999999; Zoulou</p>' })).toBe('lue')
  })

  it('lit les entités nommées et hexadécimales, et les textes de remplacement', () => {
    expect(nommeLaBrasserie('Brasserie Délice', '<p>D&eacute;lice</p>')).toBe(true)
    expect(nommeLaBrasserie('Brasserie du Médoc', '<p>M&#xE9;doc</p>')).toBe(true)
    expect(nommeLaBrasserie('Brasserie Castelain', '<img src="a.png" alt="Brasserie Castelain">')).toBe(true)
  })

  it('un mot court ne se lit pas dans un autre mot', () => {
    expect(nommeLaBrasserie('Brasserie du Roi', '<p>Tous droits réservés</p>')).toBe(false)
    expect(nommeLaBrasserie('Co-Hop', '<p>Notre e-shop</p>')).toBe(false)
    expect(nommeLaBrasserie('Brasserie du Roi', '<p>Le roi du malt</p>')).toBe(true)
  })

  it('le nom sans ses mots communs, collé, nomme la brasserie', () => {
    expect(nommeLaBrasserie('Brasserie Kiss’Wing', '<p>Bienvenue chez KissWing</p>')).toBe(true)
    expect(nommeLaBrasserie('Beer’Berry', '<p>BeerBerry, le brewpub</p>')).toBe(true)
  })

  it('un PDF ne se juge pas ; une réponse 202 n’est ni lue ni accusée', () => {
    expect(verdictDe('La Canute Lyonnaise', { status: 200, ok: true, texte: '%PDF-1.7 …' })).toBe('lue')
    expect(verdictDe('Filitosa', { status: 202, ok: true, texte: '' })).toBe('autre')
  })

  it('« www. » ou non, c’est le même hôte', () => {
    expect(hoteDe('https://www.pont.example/a')).toBe(hoteDe('http://pont.example/b'))
  })

  it('le rapport dit combien de fiches « lues » ne sont pas jugées, et échappe ses cellules', () => {
    const fiches = [{ n: 'La N’O', c: 'Lyon | 3e', d: '69', src: 'https://no.example/' }]
    expect(rapport(fiches, [{ src: 'https://no.example/', page: { status: 200, ok: true, texte: 'x' } }], '2026-12-27')).toContain('(dont 1 non jugées')
    expect(rapport(fiches, [{ src: 'https://no.example/', page: { status: 404, ok: false, texte: '' } }], '2026-12-27')).toContain('Lyon \\| 3e (69)')
  })
})

describe('ce qui se relit (CA4)', () => {
  it('ni fiche fermée, ni fiche sans source ; une source partagée une seule fois', () => {
    expect(aRelire(FICHES)).toEqual(['https://pont.example/', 'https://zoulou.example/'])
  })
})

describe('le rapport (CA3)', () => {
  const relectures: Relecture[] = [
    { src: 'https://pont.example/', page: { status: 200, ok: true, texte: 'Le Pont' } },
    { src: 'https://zoulou.example/', page: { status: 404, ok: false, texte: '' } },
  ]

  it('dit sa date, ses comptes, et les fiches par verdict, sans rien proposer', () => {
    const texte = rapport(FICHES, relectures, '2026-12-27')
    expect(texte).toContain('Relu le 27/12/2026')
    expect(texte).toContain('2 sources relues pour 3 fiches')
    expect(texte).toContain('## Introuvable (404, 410) : 1')
    expect(texte).toContain('| Brasserie Zoulou | Ajaccio (2A) | https://zoulou.example/ | 404 | 27/10/2026 |')
    expect(texte).not.toContain('Brasserie du Pont |')
    expect(texte).not.toContain('Brasserie Fermée')
  })

  it('une rubrique vide ne s’écrit pas', () => {
    expect(rapport(FICHES, relectures, '2026-12-27')).not.toContain('## En panne')
  })

  it('une source sans relecture est dite « non relue »', () => {
    expect(rapport(FICHES, [relectures[0]], '2026-12-27')).toContain('## Non relue : 1')
  })
})

describe('S804 CA8 (#620) : les pages des horaires et du contact', () => {
  const v = (source: string, verifieLe = '2026-11-12') => ({ source, verifieLe })
  const fiche = { n: 'Brasserie Zoulou', c: 'Ajaccio', d: '2A', src: 'https://zoulou.example/' }

  it('une ligne par page autre que la source, avec ce qu’elle porte ; ni fiche fermée, ni page déjà lue', () => {
    const fiches = [
      { ...fiche, contact: v('https://office.example/z'), horaires: [v('https://office.example/z', '2026-11-10'), v('https://zoulou.example/')] },
      { ...fiche, n: 'Fermée', fermee: {}, contact: v('https://ferme.example/') },
      { ...fiche, n: 'Sans source', src: '', contact: v('https://seule.example/') },
    ]
    expect(pagesDesBlocs(fiches).map((p) => [p.f.n, p.src, p.porte, p.verifieLe])).toEqual([
      ['Brasserie Zoulou', 'https://office.example/z', 'horaires, contact', '2026-11-10'],
      ['Sans source', 'https://seule.example/', 'contact', '2026-11-12'],
    ])
  })

  it('le rapport classe chaque page par verdict, et tait celles qui se lisent', () => {
    const fiches = [
      { ...fiche, horaires: [v('https://office.example/z')] },
      { ...fiche, n: 'Le Pont', contact: v('https://pont.example/') },
      { ...fiche, n: 'La Rive', contact: v('https://rive.example/') },
    ]
    const texte = rapportDesBlocs(fiches, [
      { src: 'https://office.example/z', page: { status: 404, ok: false, texte: '' } },
      { src: 'https://pont.example/', page: { status: 200, ok: true, texte: 'Le Pont' } },
    ])
    expect(texte).toContain('3 pages pour 3 fiches ; 1 lignes sur 3')
    expect(texte).toContain('## Introuvable (404, 410) : 1')
    expect(texte).toContain('| Brasserie Zoulou | Ajaccio (2A) | horaires | https://office.example/z | 404 | 12/11/2026 |')
    expect(texte).toContain('## Non relue : 1')
    expect(texte).not.toContain('| Le Pont |')
  })
})
