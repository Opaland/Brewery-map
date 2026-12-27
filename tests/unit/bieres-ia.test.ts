import type Anthropic from '@anthropic-ai/sdk'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  BIERES_PAR_FICHE,
  defautsBieresSurLaPage,
  defautsDesBieres,
  erreursDuFichierDeBieres,
  fichesSansBieres,
  nomDuLotDeBieres,
  PAR_LANCEMENT,
  typeDuPassage,
  type FicheSansBieres,
  type FichierDeBieres,
} from '../../src/core/bieres-ia'
import { lireLot } from '../../src/core/curation'
import { MODELE, type Creer } from '../../outils/claude'
import { proposerBieres } from '../../outils/relecture-ia-redaction'
import { VALIDATEURS_IA, validerBieres } from '../../outils/validateurs-ia'

/** S428 (#328, partie 2 de S403) : les bières des fiches qui n'en ont aucune, proposées par Claude. */

const SITE = 'https://www.brasserie-exemple.fr/'
const PAGE = 'https://www.brasserie-exemple.fr/nos-bieres'
const TEXTE_PAGE = [
  'Nos bières.',
  'La Gueuleton, une blonde légère à 5 %, brassée toute l’année.',
  'La Nuit Noire, stout au café, pour les soirs d’hiver.',
  'La Rêveuse, bière de saison aux fleurs de sureau.',
].join('\n')
const GUEULETON = { nom: 'La Gueuleton', type: 'blonde', extrait: 'La Gueuleton, une blonde légère à 5 %, brassée toute l’année.' }
const NUIT = { nom: 'La Nuit Noire', type: 'stout', extrait: 'La Nuit Noire, stout au café, pour les soirs d’hiver.' }
const REVEUSE = { nom: 'La Rêveuse', type: 'autre', extrait: 'La Rêveuse, bière de saison aux fleurs de sureau.' }

const fiche = (n: string, plus: Partial<FicheSansBieres> = {}): FicheSansBieres => ({ n, c: 'Lyon', src: SITE, beers: [], ...plus })

describe('CA1 : fichesSansBieres', () => {
  it('ne prend que les fiches ouvertes, sans bière, avec un lien web, les plus anciennes d’abord', () => {
    const fiches = [
      fiche('Récente', { verifieLe: '2026-12-01' }),
      fiche('Pourvue', { beers: [{ type: 'blonde' }] }),
      fiche('Fermée', { fermee: { source: SITE, verifieLe: '2026-01-01' } }),
      fiche('Sans lien', { src: 'SIRENE' }),
      fiche('Ancienne', { verifieLe: '2026-10-15' }),
      fiche('Jamais vue'),
    ]
    expect(fichesSansBieres(fiches).map((b) => b.n)).toEqual(['Jamais vue', 'Ancienne', 'Récente'])
  })

  it('au plus PAR_LANCEMENT', () => {
    const beaucoup = Array.from({ length: PAR_LANCEMENT + 3 }, (_, i) => fiche(`F${String(i).padStart(2, '0')}`))
    expect(fichesSansBieres(beaucoup)).toHaveLength(PAR_LANCEMENT)
  })
})

describe('CA2 : typeDuPassage', () => {
  it('un mot de style donne son type, aucun donne « autre », plusieurs rendent le passage ambigu', () => {
    expect(typeDuPassage('La Gueuleton, une blonde légère')).toBe('blonde')
    expect(typeDuPassage('Une India Pale Ale très houblonnée')).toBe('ipa')
    expect(typeDuPassage('Notre PILS de printemps')).toBe('lager')
    expect(typeDuPassage('Une Weizen trouble')).toBe('blanche')
    expect(typeDuPassage('Un porter fumé')).toBe('brune')
    expect(typeDuPassage('Une AMBRÉE ronde')).toBe('ambree')
    expect(typeDuPassage('La Rêveuse, bière de saison')).toBe('autre')
    expect(typeDuPassage('Une IPA ambrée')).toBeNull()
    expect(typeDuPassage('Une blonde sans alcool')).toBe('sans-alcool')
    expect(typeDuPassage('La Rousse de Noël')).toBe('ambree')
  })

  it('une couleur de mousse ou de robe n’est pas un style, ni le verbe « porter » (persona Karim)', () => {
    expect(typeDuPassage('Robe cuivrée, mousse blanche et fine')).toBe('autre')
    expect(typeDuPassage('Une blonde à la mousse blanche')).toBe('blonde')
    expect(typeDuPassage('Notre bière à porter en soirée')).toBe('autre')
    expect(typeDuPassage('Un porter fumé')).toBe('brune')
  })
})

describe('CA3 : defautsDesBieres', () => {
  const pages = new Map([[PAGE, TEXTE_PAGE]])
  const juge = (bieres: unknown, source: unknown = PAGE, b = fiche('X'), partages: Set<string> = new Set()) => defautsDesBieres({ source, bieres }, b, pages, partages)

  it('accepte des bières dont le nom et le style sont dans leur extrait, lu sur la page', () => {
    expect(juge([GUEULETON, NUIT, REVEUSE])).toEqual([])
  })

  it('refuse un nom absent de son extrait, un type que l’extrait ne dit pas, un nom en double', () => {
    expect(juge([{ ...GUEULETON, nom: 'La Gourmande' }]).join()).toContain('nom absent de son extrait')
    expect(juge([{ ...GUEULETON, type: 'ipa' }]).join()).toContain('type « ipa » quand l’extrait dit « blonde »')
    expect(juge([{ ...REVEUSE, type: 'blanche' }]).join()).toContain('quand l’extrait dit « autre »')
    expect(juge([GUEULETON, { ...GUEULETON }]).join()).toContain('nom en double')
  })

  it('refuse un extrait qui nomme plusieurs styles, ou absent de la page', () => {
    const p = new Map([[PAGE, `${TEXTE_PAGE}\nLa Rousse, une ambrée façon IPA.`]])
    expect(defautsDesBieres({ source: PAGE, bieres: [{ nom: 'La Rousse', type: 'ambree', extrait: 'La Rousse, une ambrée façon IPA.' }] }, fiche('X'), p).join()).toContain('plusieurs styles')
    expect(juge([{ ...NUIT, extrait: 'La Nuit Noire, stout au chocolat, pour les soirs.' }]).join()).toContain('extrait absent de la page lue')
  })

  it('refuse une source hors des sites de la fiche, partagée sans être un de ses liens, ou non lue', () => {
    expect(juge([GUEULETON], 'https://annuaire.fr/x').join()).toContain('hors des sites de la fiche')
    expect(juge([GUEULETON], PAGE, fiche('X'), new Set(['brasserie-exemple.fr'])).join()).toContain('site partagé')
    // Même un lien exact de la fiche, sur un site partagé (persona Karim).
    const office = 'https://www.tourisme-exemple.fr/la-brasserie'
    const p = new Map([[office, TEXTE_PAGE]])
    expect(defautsDesBieres({ source: office, bieres: [GUEULETON, NUIT] }, fiche('X', { src: office }), p, new Set(['tourisme-exemple.fr'])).join()).toContain('seul le site de la brasserie compte')
    expect(juge([GUEULETON], SITE).join()).toContain('aucune page lue à cette adresse')
  })

  it('lit le style hors du nom : un style que seul le nom porte ne compte pas (revue adverse S428)', () => {
    const p = new Map([[PAGE, `${TEXTE_PAGE}\nLa Blanche Neige, bière au gingembre.`]])
    const neige = { nom: 'La Blanche Neige', type: 'blanche', extrait: 'La Blanche Neige, bière au gingembre.' }
    expect(defautsDesBieres({ source: PAGE, bieres: [GUEULETON, neige] }, fiche('X'), p).join()).toContain('quand l’extrait dit « autre »')
    expect(defautsDesBieres({ source: PAGE, bieres: [GUEULETON, { ...neige, type: 'autre' }] }, fiche('X'), p)).toEqual([])
  })

  it('retire le nom à chaque fois qu’il revient dans l’extrait (code review du 21/12)', () => {
    const extrait = 'La Blanche Neige, bière au gingembre. La Blanche Neige se boit fraîche.'
    const p = new Map([[PAGE, `${TEXTE_PAGE}\n${extrait}`]])
    const neige = { nom: 'La Blanche Neige', type: 'blanche', extrait }
    expect(defautsDesBieres({ source: PAGE, bieres: [GUEULETON, neige] }, fiche('X'), p).join()).toContain('quand l’extrait dit « autre »')
    // Un nom sans lettre ni chiffre ne se retire pas de l'extrait : il est vide.
    expect(defautsDesBieres({ source: PAGE, bieres: [GUEULETON, { ...neige, nom: '« »' }] }, fiche('X'), p)).toContain('« » : nom vide')
  })

  it('refuse une bière seule : la page de la gamme serait dite la sienne (revue adverse S428)', () => {
    expect(juge([GUEULETON])).toEqual(['moins de 2 bières lues sur la page'])
  })

  it('refuse une liste vide ou trop longue', () => {
    expect(juge([])).toContain('aucune bière')
    expect(juge(Array.from({ length: BIERES_PAR_FICHE + 1 }, () => GUEULETON)).join()).toContain(`plus de ${String(BIERES_PAR_FICHE)} bières`)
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
      retrieved_at: '2026-12-21T12:00:00Z',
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

const reponse = (bieres: unknown[] = [GUEULETON, NUIT]) => JSON.stringify({ source: PAGE, bieres, raison: 'page des bières' })

describe('CA4 : proposerBieres, avec un faux client', () => {
  it('limite web_fetch aux hôtes de la fiche, sans la note, et ne change que les bières, page lue pour adresse', async () => {
    const fiches = [fiche('Juste', { note: 'Note privée de la fiche.' } as Partial<FicheSansBieres>), fiche('Inventée'), fiche('Vide')]
    const { creer, appels } = fauxClient(
      message([lue(PAGE, TEXTE_PAGE)], reponse()),
      message([lue(PAGE, TEXTE_PAGE)], reponse([{ ...GUEULETON, nom: 'La Gourmande' }])),
      message([lue(PAGE, TEXTE_PAGE)], JSON.stringify({ source: '', bieres: [], raison: 'aucune bière sur la page' })),
    )
    const r = await proposerBieres(creer, fiches, '2026-12-21')

    const outil = appels[0]?.tools?.[0] as { allowed_domains?: string[] } | undefined
    expect(outil?.allowed_domains).toEqual(['brasserie-exemple.fr'])
    const envoye = JSON.stringify(appels[0]?.messages)
    expect(envoye).toContain(SITE)
    expect(envoye).not.toContain('Note privée')
    expect(envoye).not.toMatch(/lat|lon|position/)

    expect(r.propositions).toEqual([
      expect.objectContaining({
        n: 'Juste',
        changements: {
          beers: [
            { type: 'blonde', libelle: 'La Gueuleton', url: PAGE },
            { type: 'stout', libelle: 'La Nuit Noire', url: PAGE },
          ],
        },
        sources: [PAGE],
        extrait: GUEULETON.extrait,
        verifieLe: '2026-12-21',
      }),
    ])
    expect(r.propositions[0]?.choix).toContain(`« ${NUIT.extrait} »`)
    expect(r.lectures).toEqual([{ n: 'Juste', bieres: [GUEULETON, NUIT] }])
    expect(r.refus.map((x) => [x.n, x.raison.split(' :')[0]])).toEqual([
      ['Inventée', 'lecture refusée par le code'],
      ['Vide', 'refus de Claude'],
    ])
  })
})

describe('CA5 : validerBieres', () => {
  const DATE = '2026-12-21'
  const fiches = [fiche('Juste'), fiche('Autre', { src: 'https://autre-brasserie.fr/' })]

  async function fichierJuste(): Promise<FichierDeBieres> {
    const { creer } = fauxClient(message([lue(PAGE, TEXTE_PAGE)], reponse()), message([], JSON.stringify({ source: '', bieres: [], raison: 'flou' })))
    const r = await proposerBieres(creer, fiches, DATE)
    return { date: DATE, modele: r.modele, usage: r.usage, lot: { lot: nomDuLotDeBieres(DATE), propositions: r.propositions }, lectures: r.lectures, refus: r.refus }
  }

  it('le fichier écrit passe, son motif est enregistré, et son lot est un lot de curation', async () => {
    const f = await fichierJuste()
    const d = mkdtempSync(join(tmpdir(), 'bieres-'))
    try {
      mkdirSync(join(d, 'data'))
      mkdirSync(join(d, 'curation/ia'), { recursive: true })
      writeFileSync(join(d, 'data/breweries.json'), JSON.stringify(fiches))
      const chemin = join(d, `curation/ia/bieres-${DATE}.json`)
      writeFileSync(chemin, JSON.stringify(f))
      expect(validerBieres(chemin, 'redaction', d)).toEqual([])
      writeFileSync(chemin, JSON.stringify({ ...f, date: '2026-12-20' }))
      expect(validerBieres(chemin, 'redaction', d)).toEqual(['la date du fichier ne correspond pas à son nom'])
      expect(VALIDATEURS_IA.find((v) => v.motif.test(`bieres-${DATE}.json`))?.valider).toBe(validerBieres)
      expect(lireLot(f.lot, DATE).ok).toBe(true)
    } finally {
      rmSync(d, { recursive: true, force: true })
    }
  })

  it('refuse une fiche déjà pourvue, un champ de plus, une bière sans sa lecture, un type changé', async () => {
    const f = await fichierJuste()
    const p = f.lot.propositions.at(0)
    if (p === undefined) throw new Error('proposition attendue')
    const avec = (changements: Record<string, unknown>) => ({ ...f, lot: { ...f.lot, propositions: [{ ...p, changements: { ...p.changements, ...changements } }] } })
    expect(erreursDuFichierDeBieres(f, fiches)).toEqual([])
    expect(erreursDuFichierDeBieres(f, [fiche('Juste', { beers: [{ type: 'ipa' }] })]).join()).toContain('déjà des bières')
    expect(erreursDuFichierDeBieres(avec({ note: 'Réécrite.' }), fiches).join()).toContain('ne change que les bières')
    const plus = [...(p.changements.beers ?? []), { type: 'ipa', libelle: 'La Fantôme', url: PAGE }]
    expect(erreursDuFichierDeBieres(avec({ beers: plus }), fiches).join()).toContain('ne sont pas celles des lectures')
    const typeChange = { ...f, lectures: [{ n: 'Juste', bieres: [{ ...GUEULETON, type: 'ipa' }, NUIT] }] }
    expect(erreursDuFichierDeBieres(typeChange, fiches).join()).toContain('quand l’extrait dit « blonde »')
  })
})

describe('CA6 : controler relit les bières d’un lot de bières sur sa page', () => {
  const p = {
    changements: { beers: [{ type: 'blonde' as const, libelle: 'La Gueuleton', url: PAGE }] },
    extrait: GUEULETON.extrait,
  }
  it('un nom absent de la page est un écart ; les autres lots ne sont pas jugés ainsi', () => {
    expect(defautsBieresSurLaPage('ia-bieres-2026-12-21', p, TEXTE_PAGE)).toEqual([])
    expect(defautsBieresSurLaPage('ia-bieres-2026-12-21', p, 'Une autre page.')).toEqual(['extrait ABSENT de la page', 'bière « La Gueuleton » ABSENTE de la page'])
    const ailleurs = { ...p, changements: { beers: [{ type: 'blonde' as const, libelle: 'La Fantôme', url: PAGE }] } }
    expect(defautsBieresSurLaPage('ia-bieres-2026-12-21', ailleurs, TEXTE_PAGE)).toEqual(['bière « La Fantôme » ABSENTE de la page'])
    expect(defautsBieresSurLaPage('s572-bieres', ailleurs, TEXTE_PAGE), 'S572 : le lot d’un sprint aussi').toEqual(['bière « La Fantôme » ABSENTE de la page'])
    expect(defautsBieresSurLaPage('dep-54-r2', ailleurs, 'rien')).toEqual([])
  })
})

describe('S451 (#425) : une fiche refusée passe après les autres', () => {
  it('la fiche refusée vient après celle jamais relue', () => {
    const f = (n: string) => ({ n, c: 'X', src: `https://${n.toLowerCase()}.fr/`, beers: [], fermee: undefined, contact: undefined, verifieLe: undefined })
    expect(fichesSansBieres([f('Alpha'), f('Beta')], 8, new Map([['Alpha', '2026-12-25']])).map((b) => b.n)).toEqual(['Beta', 'Alpha'])
  })
})

