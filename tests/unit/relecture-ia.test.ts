import type Anthropic from '@anthropic-ai/sdk'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  CATEGORIES_PROPOSABLES,
  defautsDeLecture,
  defautsDeSens,
  defautsSurLaPage,
  erreursDuFichierDeRelecture,
  datesDeRefus,
  fichesARelire,
  hotesDeLaFiche,
  hotesPartages,
  nomDuLotDeRelecture,
  PAR_LANCEMENT,
  type FicheARelire,
  type FichierDeRelecture,
} from '../../src/core/relecture-ia'
import { lireLot } from '../../src/core/curation'
import { MODELE, type Creer } from '../../outils/claude'
import { OUTIL_LECTURE, pagesDe, proposerCategories, RAISON_MAX, raisonCourte } from '../../outils/relecture-ia-redaction'
import { VALIDATEURS_IA, validerRelecture } from '../../outils/validateurs-ia'

/** S403 (#328), partie 1 : la catégorie des « À confirmer », proposée par Claude après lecture de leur site. */

const SITE = 'https://www.brasserie-exemple.fr/'
const PAGE = 'https://www.brasserie-exemple.fr/la-boutique'
const TEXTE_PAGE = 'Notre boutique est ouverte le samedi. Vente directe à la brasserie de toutes nos bières.\n  Bar fermé.'
const EXTRAIT = 'Vente directe à la brasserie de toutes nos bières.'

const fiche = (n: string, plus: Partial<FicheARelire> = {}): FicheARelire => ({
  n,
  c: 'Lyon',
  cat: 0,
  note: 'Brasserie lue sur SIRENE ; ce qu’on peut y faire reste à lire.',
  src: SITE,
  ...plus,
})

describe('CA1 : fichesARelire', () => {
  it('prend les « À confirmer » ouvertes avec un lien web, jamais vérifiées puis les plus anciennes, au plus PAR_LANCEMENT', () => {
    const fiches: FicheARelire[] = [
      fiche('Classée', { cat: 1, conf: 'moyenne' } as Partial<FicheARelire>),
      fiche('Fermée', { fermee: { source: SITE, verifieLe: '2026-11-01' } }),
      fiche('Sans lien', { src: undefined }),
      fiche('Lien pas web', { src: 'javascript:alert(1)' }),
      fiche('Récente', { verifieLe: '2026-12-01' }),
      fiche('Ancienne', { verifieLe: '2026-10-20' }),
      fiche('Jamais'),
      fiche('Par le contact', { src: undefined, contact: { site: SITE, source: SITE, verifieLe: '2026-11-01' } }),
    ]
    expect(fichesARelire(fiches).map((b) => b.n)).toEqual(['Jamais', 'Par le contact', 'Ancienne', 'Récente'])
    const beaucoup = Array.from({ length: PAR_LANCEMENT + 3 }, (_, i) => fiche(`F${String(i).padStart(2, '0')}`))
    expect(fichesARelire(beaucoup)).toHaveLength(PAR_LANCEMENT)
  })

  it('les hôtes lisibles sont ceux des liens de la fiche, sans « www. »', () => {
    expect(hotesDeLaFiche({ src: 'https://WWW.Exemple.fr/a', contact: { site: 'http://autre.fr', source: 'https://www.exemple.fr/b', verifieLe: '2026-11-01' } })).toEqual([
      'exemple.fr',
      'autre.fr',
    ])
  })
})

describe('CA2 : defautsDeLecture', () => {
  const pages = new Map([[PAGE, TEXTE_PAGE]])
  const b = fiche('Exemple')
  const lecture = (plus: Record<string, unknown> = {}) => ({ cat: 2, source: PAGE, extrait: EXTRAIT, ...plus })

  it('accepte un extrait retrouvé dans la page lue, espaces et apostrophes comprises', () => {
    expect(defautsDeLecture(lecture(), b, pages)).toEqual([])
    expect(defautsDeLecture(lecture({ extrait: 'samedi.  Vente   directe à la brasserie' }), b, pages)).toEqual([])
    expect(defautsDeLecture(lecture({ source: `${PAGE}/` }), b, pages)).toEqual([])
    const apostrophe = new Map([[PAGE, 'Venez boire l’apéro au bar de la brasserie.']])
    expect(defautsDeLecture(lecture({ cat: 4, extrait: "boire l'apéro au bar de la brasserie" }), b, apostrophe)).toEqual([])
  })

  it('refuse un extrait absent de la page, une page non lue, un autre site, une catégorie hors de 1, 2 et 4', () => {
    expect(defautsDeLecture(lecture({ extrait: 'Bar ouvert tous les soirs de la semaine.' }), b, pages)).toEqual(['extrait absent de la page lue'])
    expect(defautsDeLecture(lecture({ source: `${SITE}contact` }), b, pages)).toEqual(['aucune page lue à cette adresse dans la réponse'])
    expect(defautsDeLecture(lecture({ source: 'https://annuaire.fr/exemple' }), b, new Map([['https://annuaire.fr/exemple', TEXTE_PAGE]]))).toEqual([
      'source hors des sites de la fiche (annuaire.fr)',
    ])
    expect(defautsDeLecture(lecture({ cat: 0 }), b, pages)).toContain('catégorie hors de 1, 2 et 4')
    expect(defautsDeLecture(lecture({ cat: '2' }), b, pages)).toContain('catégorie hors de 1, 2 et 4')
    expect(defautsDeLecture(lecture({ source: 'javascript:alert(1)' }), b, pages)).toEqual(['source qui n’est pas une adresse web'])
    expect(defautsDeLecture(lecture({ extrait: 'Bar fermé.' }), b, pages)).toContain('extrait de moins de 15 caractères')
    expect(defautsDeLecture(lecture({ extrait: 'x'.repeat(301) }), b, new Map([[PAGE, 'x'.repeat(400)]]))).toContain('extrait de plus de 300 caractères')
  })

  it('« Pas de vente » (3) ne se propose pas : une absence ne se prouve pas par un extrait', () => {
    expect(CATEGORIES_PROPOSABLES).not.toContain(3)
    const muette = new Map([[PAGE, 'La brasserie ne vend rien sur place, uniquement aux cavistes.']])
    expect(defautsDeLecture(lecture({ cat: 3, extrait: 'ne vend rien sur place, uniquement aux cavistes' }), b, muette)).toContain('catégorie hors de 1, 2 et 4')
  })

  it('sur un site partagé par plusieurs fiches, seule l’adresse exacte d’un lien de la fiche est recevable', () => {
    const OFFICE = 'https://www.tourisme-exemple.com/fiche/brasserie-a'
    const AUTRE = 'https://www.tourisme-exemple.com/fiche/brasserie-b'
    const a = fiche('A', { src: OFFICE })
    const partages = hotesPartages([a, fiche('B', { src: AUTRE }), fiche('C', { src: 'https://c.fr/' })])
    expect([...partages]).toEqual(['tourisme-exemple.com'])
    const vente = 'Vente à la brasserie le samedi de 10h à 12h.'
    expect(defautsDeLecture({ cat: 2, source: OFFICE, extrait: vente }, a, new Map([[OFFICE, vente]]), partages)).toEqual([])
    expect(defautsDeLecture({ cat: 2, source: AUTRE, extrait: vente }, a, new Map([[AUTRE, vente]]), partages)).toEqual([
      "page d'un site partagé par plusieurs fiches qui n'est pas un lien de la fiche (tourisme-exemple.com)",
    ])
  })

  it('l’extrait dit la catégorie, sans négation ni juste avant lui', () => {
    expect(defautsDeSens(2, 'Vente directe à la brasserie')).toEqual([])
    expect(defautsDeSens(4, 'Dégustation au bar le vendredi soir')).toEqual([])
    expect(defautsDeSens(1, 'Boutique et bar ouverts le samedi')).toEqual([])
    expect(defautsDeSens(2, 'Nos bières, notre histoire, nos valeurs')).toEqual(['extrait qui ne dit pas la vente'])
    expect(defautsDeSens(1, 'Vente directe à la brasserie')).toEqual(['extrait qui ne dit pas à la fois la vente et la consommation sur place'])
    expect(defautsDeSens(4, 'Boutique ouverte le samedi')).toEqual(['extrait qui ne dit pas la consommation sur place'])
    expect(defautsDeSens(2, 'Aucune vente à la brasserie')).toEqual(['négation dans la phrase de l’extrait'])
    const page = 'Pas de vente à la brasserie le samedi, ni en semaine.'
    expect(defautsDeLecture({ cat: 2, source: PAGE, extrait: 'vente à la brasserie le samedi' }, b, new Map([[PAGE, page]]))).toEqual([
      'négation dans la phrase de l’extrait',
    ])
  })
})

describe('code review du 15/12', () => {
  it('« vente sur place » ne dit pas qu’on boit sur place ; une dégustation sur rendez-vous non plus', () => {
    expect(defautsDeSens(1, 'Vente sur place à la brasserie le samedi')).toEqual(['extrait qui ne dit pas à la fois la vente et la consommation sur place'])
    expect(defautsDeSens(2, 'Vente sur place à la brasserie le samedi')).toEqual([])
    expect(defautsDeSens(4, 'Dégustation sur rendez-vous pour les groupes')).toEqual(['consommation sur rendez-vous ou en visite seulement'])
    expect(defautsDeSens(2, 'Visitez nos caves voûtées')).toEqual(['extrait qui ne dit pas la vente'])
  })

  it('une négation après l’extrait, dans sa phrase, ou sous une forme courante, retourne le sens', () => {
    const nie = ['négation dans la phrase de l’extrait']
    expect(defautsDeSens(2, 'Nous ne vendons plus à la brasserie')).toEqual(nie)
    expect(defautsDeSens(2, 'Boutique sans vente directe')).toEqual(nie)
    expect(defautsDeSens(1, 'Boutique ouverte le samedi, bar fermé')).toEqual(nie)
    expect(defautsDeSens(2, 'Vente directe à la brasserie', 'Vente directe à la brasserie : non disponible cet hiver.')).toEqual(nie)
    // La phrase suivante ne compte pas.
    expect(defautsDeSens(2, 'Vente directe à la brasserie.', 'Vente directe à la brasserie. Pas de carte bancaire.')).toEqual([])
    expect(defautsDeSens(4, 'Bar ouvert le vendredi', 'Pas de livraison. Bar ouvert le vendredi')).toEqual([])
  })

  it('lit l’objet JSON quand Claude écrit une phrase avant l’appel de l’outil', async () => {
    const m = message([lue(PAGE, TEXTE_PAGE)], reponse())
    m.content.unshift({ type: 'text', text: 'Je lis la page de la boutique.', citations: null } as unknown as Bloc)
    const { creer } = fauxClient(m)
    const r = await proposerCategories(creer, [fiche('Juste')], '2026-12-15')
    expect(r.refus).toEqual([])
    expect(r.propositions).toHaveLength(1)
  })

  it('la raison de Claude entre courte, sans lien ni caractère de contrôle', () => {
    expect(raisonCourte('Voir https://evil.example/x et www.autre.fr\u0007 ici')).toBe('Voir [lien] et [lien] ici')
    expect(raisonCourte('x'.repeat(500))).toHaveLength(RAISON_MAX)
    expect(raisonCourte(42)).toBe('')
  })
})

describe('CA6 : controler relit la catégorie d’un lot de relecture sur sa page', () => {
  const p = { changements: { cat: 2 as const, conf: 'moyenne' as const, src: PAGE }, extrait: EXTRAIT }
  it('trouve l’extrait et son sens, ou dit ce qui manque', () => {
    expect(defautsSurLaPage('ia-relecture-2026-12-15', p, `<p>${TEXTE_PAGE}</p>`)).toEqual([])
    expect(defautsSurLaPage('ia-relecture-2026-12-15', p, '<p>Bienvenue.</p>')).toEqual(['extrait ABSENT de la page'])
    expect(defautsSurLaPage('ia-relecture-2026-12-15', p, '<p>Pas de Vente directe à la brasserie de toutes nos bières.</p>')).toEqual([
      'négation dans la phrase de l’extrait',
    ])
  })
  it('ne juge pas les autres lots, ni une proposition qui ne change pas la catégorie', () => {
    expect(defautsSurLaPage('s403-a-la-main', p, '<p>Bienvenue.</p>')).toEqual([])
    expect(defautsSurLaPage('ia-relecture-2026-12-15', { ...p, changements: { src: PAGE } }, '<p>Bienvenue.</p>')).toEqual([])
  })
})

type Bloc = Anthropic.Beta.BetaMessage['content'][number]

const lue = (url: string, texte: string) =>
  ({
    type: 'web_fetch_tool_result',
    tool_use_id: 'srvtoolu_1',
    content: {
      type: 'web_fetch_result',
      url,
      retrieved_at: '2026-12-15T12:00:00Z',
      content: { type: 'document', citations: null, title: null, source: { type: 'text', media_type: 'text/plain', data: texte } },
    },
  }) as unknown as Bloc

const message = (blocs: Bloc[], texte: string, stop: Anthropic.Beta.BetaStopReason = 'end_turn') =>
  ({
    model: MODELE,
    stop_reason: stop,
    stop_details: null,
    content: [...blocs, { type: 'text', text: texte, citations: null }],
    usage: { input_tokens: 3000, output_tokens: 300, cache_read_input_tokens: 0 },
  }) as unknown as Anthropic.Beta.BetaMessage

function fauxClient(...reponses: Anthropic.Beta.BetaMessage[]) {
  const appels: Anthropic.Beta.MessageCreateParamsNonStreaming[] = []
  const creer: Creer = (p) => {
    appels.push(structuredClone(p))
    const r = reponses.shift()
    return r ? Promise.resolve(r) : Promise.reject(new Error('plus de réponse'))
  }
  return { creer, appels }
}

const reponse = (plus: Record<string, unknown> = {}) => JSON.stringify({ cat: 2, source: PAGE, extrait: EXTRAIT, raison: 'vente directe écrite', ...plus })

describe('CA3 : proposerCategories, avec un faux client', () => {
  it('limite web_fetch aux hôtes de la fiche, et ne propose que ce que la page lue dit', async () => {
    const fiches = [fiche('Juste'), fiche('Inventée'), fiche('Déclinée'), fiche('Par Claude')]
    const { creer, appels } = fauxClient(
      message([lue(PAGE, TEXTE_PAGE)], '```json\n' + reponse() + '\n```'),
      message([lue(PAGE, TEXTE_PAGE)], reponse({ cat: 1, extrait: 'Bar ouvert du jeudi au samedi soir.' })),
      message([], 'non', 'refusal'),
      message([lue(PAGE, TEXTE_PAGE)], JSON.stringify({ cat: null, source: '', extrait: '', raison: 'la page ne dit rien' })),
    )
    const r = await proposerCategories(creer, fiches, '2026-12-15')

    expect(appels).toHaveLength(4)
    const outil = appels[0]?.tools?.[0] as { type: string; allowed_domains?: string[]; max_uses?: number } | undefined
    expect(outil?.type).toBe(OUTIL_LECTURE)
    expect(outil?.allowed_domains).toEqual(['brasserie-exemple.fr'])
    expect(outil?.max_uses).toBeGreaterThan(0)
    const envoye = JSON.stringify(appels[0]?.messages)
    expect(envoye).toContain(SITE)
    expect(envoye).not.toMatch(/lat|lon|position/)

    expect(r.propositions).toEqual([
      expect.objectContaining({
        n: 'Juste',
        changements: { cat: 2, conf: 'moyenne', src: PAGE },
        sources: [PAGE],
        extrait: EXTRAIT,
        verifieLe: '2026-12-15',
      }),
    ])
    expect(r.propositions[0]?.choix).toContain('Note actuelle, à relire face à cette catégorie : « Brasserie lue sur SIRENE')
    expect(r.refus.map((x) => [x.n, x.raison.split(' :')[0]])).toEqual([
      ['Inventée', 'lecture refusée par le code'],
      ['Déclinée', 'réponse illisible ou déclinée'],
      ['Par Claude', 'refus de Claude'],
    ])
    expect(r.usage.requetes).toBe(4)
    expect(r.usage.coutUsd).toBeGreaterThan(0)
  })

  it('reprend un tour mis en pause en renvoyant la réponse telle quelle, et garde les pages des deux tours', async () => {
    const enPause = message([lue(PAGE, TEXTE_PAGE)], '', 'pause_turn')
    const { creer, appels } = fauxClient(enPause, message([], reponse()))
    const r = await proposerCategories(creer, [fiche('Juste')], '2026-12-15')
    expect(r.propositions).toHaveLength(1)
    expect(appels).toHaveLength(2)
    expect(appels[1]?.messages.at(-1)).toEqual({ role: 'assistant', content: enPause.content })
  })

  it('une panne arrête la boucle : les fiches restantes vont aux refus, la proposition déjà faite reste', async () => {
    const { creer } = fauxClient(message([lue(PAGE, TEXTE_PAGE)], reponse()))
    const r = await proposerCategories(creer, [fiche('Juste'), fiche('Deux'), fiche('Trois')], '2026-12-15')
    expect(r.propositions.map((p) => p.n)).toEqual(['Juste'])
    expect(r.refus.map((x) => x.n)).toEqual(['Deux', 'Trois'])
    expect(r.refus[0]?.raison).toContain('appel interrompu')
  })

  it('une page en erreur n’est pas une page lue', () => {
    const erreur = { type: 'web_fetch_tool_result', tool_use_id: 'x', content: { type: 'web_fetch_tool_result_error', error_code: 'url_not_accessible' } } as unknown as Bloc
    expect([...pagesDe(message([erreur, lue(PAGE, 'ok')], '')).keys()]).toEqual([PAGE])
  })
})

describe('CA4 : validerRelecture', () => {
  const DATE = '2026-12-15'
  const fiches = [fiche('Juste'), fiche('Autre', { src: 'https://autre-brasserie.fr/' })]

  async function fichierJuste(): Promise<FichierDeRelecture> {
    const { creer } = fauxClient(message([lue(PAGE, TEXTE_PAGE)], reponse()), message([], JSON.stringify({ cat: null, raison: 'flou' })))
    const r = await proposerCategories(creer, fiches, DATE)
    return { date: DATE, modele: r.modele, usage: r.usage, lot: { lot: nomDuLotDeRelecture(DATE), propositions: r.propositions }, refus: r.refus }
  }

  function depot(f: unknown, donnees: unknown = fiches) {
    const d = mkdtempSync(join(tmpdir(), 'relecture-'))
    mkdirSync(join(d, 'data'))
    mkdirSync(join(d, 'curation/ia'), { recursive: true })
    writeFileSync(join(d, 'data/breweries.json'), JSON.stringify(donnees))
    const chemin = join(d, `curation/ia/relecture-a-confirmer-${DATE}.json`)
    writeFileSync(chemin, JSON.stringify(f))
    return { d, chemin }
  }

  it('le fichier écrit passe, son motif est enregistré, et son lot est un lot de curation', async () => {
    const f = await fichierJuste()
    const { d, chemin } = depot(f)
    try {
      expect(validerRelecture(chemin, 'redaction', d)).toEqual([])
      expect(VALIDATEURS_IA.find((v) => v.motif.test(`relecture-a-confirmer-${DATE}.json`))?.valider).toBe(validerRelecture)
      expect(lireLot(f.lot, DATE).ok).toBe(true)
    } finally {
      rmSync(d, { recursive: true, force: true })
    }
  })

  it('refuse une fiche déjà classée, un champ de plus, une confiance montée, une source d’un autre site', async () => {
    const f = await fichierJuste()
    const p = f.lot.propositions.at(0)
    if (p === undefined) throw new Error('proposition attendue')
    const avec = (changements: Record<string, unknown>, plus: Record<string, unknown> = {}) => ({
      ...f,
      lot: { ...f.lot, propositions: [{ ...p, ...plus, changements: { ...p.changements, ...changements } }] },
    })
    expect(erreursDuFichierDeRelecture(f, [fiche('Juste', { cat: 2, conf: 'moyenne' } as Partial<FicheARelire>)]).join()).toContain("n'est plus « À confirmer »")
    expect(erreursDuFichierDeRelecture(avec({ note: 'Une note réécrite par Claude.' }), fiches).join()).toContain('ne change que la catégorie, la confiance et la source')
    expect(erreursDuFichierDeRelecture(avec({ conf: 'solide' }), fiches).join()).toContain('« moyenne »')
    const ailleurs = 'https://annuaire.fr/exemple'
    expect(erreursDuFichierDeRelecture(avec({ src: ailleurs }, { sources: [ailleurs] }), fiches).join()).toContain('lien de la fiche ou page d')
    expect(erreursDuFichierDeRelecture(avec({ src: SITE }), fiches).join()).toContain('devient celle de la proposition')
    expect(erreursDuFichierDeRelecture(avec({}, { extrait: 'Notre boutique est ouverte le samedi.' }), fiches).join()).toBe('')
    expect(erreursDuFichierDeRelecture(avec({ cat: 4 }), fiches).join()).toContain('ne dit pas la consommation sur place')
    expect(erreursDuFichierDeRelecture(avec({ cat: 3 }), fiches).join()).toContain('catégorie hors de 1, 2 et 4')
  })

  it('refuse un fichier dont la date ne suit pas son nom', async () => {
    const f = await fichierJuste()
    const { d, chemin } = depot({ ...f, date: '2026-12-14' })
    try {
      expect(validerRelecture(chemin, 'redaction', d)).toEqual(['la date du fichier ne correspond pas à son nom'])
    } finally {
      rmSync(d, { recursive: true, force: true })
    }
  })
})

describe('S430 (#453) : les liens Markdown et le sens d’un extrait', () => {
  it('l’adresse d’un lien ne prouve pas la catégorie (revue adverse)', () => {
    expect(defautsDeSens(1, '[Notre histoire](https://x.fr/bar-boutique/) commence en 2015')).not.toEqual([])
  })

  it('une négation autour d’un lien se lit toujours', () => {
    const page = '<p>Il n’y a pas de <a href="/v">vente à emporter</a> le samedi.</p>'
    expect(defautsDeSens(2, '[vente à emporter](/v) le samedi', page)).toContain('négation dans la phrase de l’extrait')
  })
})

describe('S451 (#425) : une fiche refusée passe après les autres', () => {
  const f = (n: string) => ({ n, c: 'X', note: '', cat: 0 as const, src: `https://${n.toLowerCase()}.fr/`, fermee: undefined, contact: undefined, verifieLe: undefined })
  const fiches = [f('Alpha'), f('Beta'), f('Gamma')]

  it('jamais refusées d’abord, puis la plus anciennement refusée', () => {
    const refus = datesDeRefus([
      { date: '2026-11-01', refus: [{ n: 'Beta', raison: 'refus de Claude : rien' }] },
      { date: '2026-12-01', refus: [{ n: 'Alpha', raison: 'refus de Claude : rien' }] },
    ])
    expect(fichesARelire(fiches, 8, refus).map((b) => b.n)).toEqual(['Gamma', 'Beta', 'Alpha'])
  })

  it('un appel interrompu n’est pas un refus', () => {
    const refus = datesDeRefus([{ date: '2026-12-01', refus: [{ n: 'Alpha', raison: 'appel interrompu : Plafond de dépense atteint' }] }])
    expect([...refus]).toEqual([])
  })

  it('un fichier sans proposition mais avec des refus est valide', () => {
    const fichier = { date: '2026-12-25', modele: 'm', usage: { requetes: 1, jetonsEntree: 1, jetonsSortie: 1, jetonsCacheLus: 0, coutUsd: 0.1 }, lot: { lot: 'ia-relecture-2026-12-25', propositions: [] }, refus: [{ n: 'Alpha', raison: 'refus de Claude : rien' }] }
    expect(erreursDuFichierDeRelecture(fichier, fiches)).toEqual([])
    expect(erreursDuFichierDeRelecture({ ...fichier, refus: [] }, fiches)).toContain('aucune proposition : rien à relire')
  })
})

