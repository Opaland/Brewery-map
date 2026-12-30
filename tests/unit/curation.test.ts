import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  appliquerLot,
  diffLisible,
  ficheDuSignalement,
  formaterDonnees,
  lireLot,
  lotSuivant,
  numeroSurLaPage,
  extraitSurLaPage,
  ecartDExtrait,
  extraitSurUneDesPages,
  texteComparable,
  ajoutSchema,
  contactSurLaPage,
  horairesSurLaPage,
  revuesDesFichiers,
  type Lot,
} from '../../src/core/curation'
import { centreConfirme } from '../../src/core/candidats'
import { BRIGNAIS } from '../../src/core/distance'
import type { Brasserie } from '../../src/core/schema'
import { LIGNES_REELLES } from './lignes-reelles'

const TOUTES = LIGNES_REELLES as unknown as Brasserie[]
const A_CONFIRMER = TOUTES.find((b) => b.cat === 0)
if (A_CONFIRMER === undefined) throw new Error('lignes-reelles doit contenir une catégorie 0')
const NOM = A_CONFIRMER.n

const proposition = {
  n: NOM,
  changements: {
    contact: {
      tel: '04 72 50 88 53',
      source: 'https://exemple.fr/contact',
      verifieLe: '2026-10-16',
    },
  },
  verifieLe: '2026-10-16',
  sources: ['https://exemple.fr/contact'],
  extrait: 'Téléphone : 04 72 50 88 53',
}

const lot: Lot = { lot: 'essai', propositions: [proposition] }
const AUJOURDHUI = '2026-10-16'

describe('lire un lot de propositions', () => {
  it('accepte une proposition sourcée et datée', () => {
    expect(lireLot(lot, AUJOURDHUI).ok).toBe(true)
  })

  it('refuse une proposition sans source, sans date ou sans extrait', () => {
    for (const manque of ['sources', 'verifieLe', 'extrait'] as const) {
      const sans: Record<string, unknown> = { ...proposition }
      Reflect.deleteProperty(sans, manque)
      expect(lireLot({ lot: 'x', propositions: [sans] }, AUJOURDHUI).ok).toBe(false)
    }
    expect(lireLot({ lot: 'x', propositions: [{ ...proposition, sources: [] }] }, AUJOURDHUI).ok).toBe(false)
  })

  it('refuse un champ qui n’existe pas dans une fiche, et un changement vide', () => {
    // Un champ valide à côté : sans lui, le refus pourrait venir du « changement vide ».
    const inconnu = { ...proposition, changements: { note: 'Une note', horairesDuBar: 'tous les jours' } }
    expect(lireLot({ lot: 'x', propositions: [inconnu] }, AUJOURDHUI).ok).toBe(false)
    expect(lireLot({ lot: 'x', propositions: [{ ...proposition, changements: {} }] }, AUJOURDHUI).ok).toBe(false)
  })

  it('refuse de changer le nom : une proposition vise une fiche, elle ne la renomme pas', () => {
    const renomme = { ...proposition, changements: { n: 'Autre nom' } }
    expect(lireLot({ lot: 'x', propositions: [renomme] }, AUJOURDHUI).ok).toBe(false)
  })
})

describe('ce qu’une proposition ne peut pas changer (revue code S11)', () => {
  it('ni l’identité, ni un morceau de position : nom, commune, département, km, coordonnée seule', () => {
    for (const changements of [
      { n: 'Autre' },
      { c: 'Ailleurs' },
      { d: '01' },
      { lat: 45 },
      { lon: 4 },
      { km: 3 },
      { coordPrecision: 'address' },
      { lat: 45, lon: 4 },
    ]) {
      expect(lireLot({ lot: 'x', propositions: [{ ...proposition, changements }] }, AUJOURDHUI).ok).toBe(
        false,
      )
    }
  })

  it('ni sa date de vérification à part : c’est celle de la proposition qui s’écrit', () => {
    const date = { ...proposition, changements: { note: 'x', verifieLe: '2020-01-01' } }
    expect(lireLot({ lot: 'x', propositions: [date] }, AUJOURDHUI).ok).toBe(false)
  })

  it('une source écrite dans la fiche est une des sources lues, à la date lue', () => {
    const autreSource = {
      ...proposition,
      changements: { contact: { ...proposition.changements.contact, source: 'https://autre.fr/' } },
    }
    const autreDate = {
      ...proposition,
      changements: { contact: { ...proposition.changements.contact, verifieLe: '2001-01-01' } },
    }
    const srcAilleurs = { ...proposition, changements: { src: 'https://ailleurs.fr/' } }
    for (const p of [autreSource, autreDate, srcAilleurs]) {
      expect(lireLot({ lot: 'x', propositions: [p] }, AUJOURDHUI).ok).toBe(false)
    }
    const srcLue = { ...proposition, changements: { src: 'https://exemple.fr/contact' } }
    expect(lireLot({ lot: 'x', propositions: [srcLue] }, AUJOURDHUI).ok).toBe(true)
  })

  it('pas de vérification datée du futur', () => {
    expect(lireLot(lot, '2026-10-15').ok).toBe(false)
  })
})

describe('proposer une position (S52, Cédric le 17/10 : « la localisation ne correspond pas à l’adresse »)', () => {
  const POSITION = { lat: 45.7, lon: 4.8, coordPrecision: 'address' as const }
  const GEOCODEUR = 'https://data.geopf.fr/geocodage/search?limit=1&q=1%20rue%20Exemple'
  const deplacement = { ...proposition, changements: POSITION, sources: [GEOCODEUR] }

  it('accepte les trois ensemble : latitude, longitude, précision', () => {
    expect(lireLot({ lot: 'x', propositions: [deplacement] }, AUJOURDHUI).ok).toBe(true)
  })

  // S54 la réservait à la couche OSM ; S557 (décision #36 de Cédric) l'ouvre à l'objet nommé.
  it('« osm » : seulement avec l’objet OpenStreetMap parmi les sources, et la position seule', () => {
    const OBJET = 'https://api.openstreetmap.org/api/0.6/node/12.json'
    const osm = { ...proposition, changements: { ...POSITION, coordPrecision: 'osm' }, sources: [OBJET] }
    const lu = (p: unknown) => lireLot({ lot: 'x', propositions: [p] }, AUJOURDHUI).ok
    expect(lu(osm)).toBe(true)
    expect(lu({ ...osm, sources: [GEOCODEUR] })).toBe(false)
    expect(lu({ ...osm, sources: ['https://www.openstreetmap.org/node/12'] })).toBe(false)
    expect(lu({ ...osm, changements: { ...osm.changements, note: 'Une autre affirmation.' } })).toBe(false)
  })

  it('accepte le centre IGN de la commune, s’il cite une requête de commune au géocodeur (S268)', () => {
    const MAIRIE = 'https://data.geopf.fr/geocodage/search?q=Maizilly&type=municipality&limit=5'
    const centre = { ...proposition, changements: { ...POSITION, coordPrecision: 'centre' }, sources: [MAIRIE] }
    expect(lireLot({ lot: 'x', propositions: [centre] }, AUJOURDHUI).ok).toBe(true)
    const parAdresse = { ...centre, sources: [GEOCODEUR] }
    expect(lireLot({ lot: 'x', propositions: [parAdresse] }, AUJOURDHUI).ok).toBe(false)
  })

  it('« address » exige le géocodeur parmi les sources lues (revue adverse S54)', () => {
    const sansGeocodeur = { ...deplacement, sources: ['https://example.com/'] }
    expect(lireLot({ lot: 'x', propositions: [sansGeocodeur] }, AUJOURDHUI).ok).toBe(false)
  })

  it('refuse de ramener une fiche à une position communale', () => {
    const recul = { ...proposition, changements: { ...POSITION, coordPrecision: 'commune' } }
    expect(lireLot({ lot: 'x', propositions: [recul] }, AUJOURDHUI).ok).toBe(false)
  })

  it('écrit la position entière dans la fiche', () => {
    const r = appliquerLot(TOUTES, { lot: 'x', propositions: [deplacement] }, new Set([1]))
    if (!r.ok) throw new Error(r.erreurs.join('\n'))
    const fiche = r.brasseries.find((b) => b.n === NOM)
    expect(fiche?.lat).toBe(45.7)
    expect(fiche?.lon).toBe(4.8)
    expect(fiche?.coordPrecision).toBe('address')
  })

  it('une position seule ne date pas la fiche : sa catégorie n’a pas été revue', () => {
    const r = appliquerLot(TOUTES, { lot: 'x', propositions: [deplacement] }, new Set([1]))
    if (!r.ok) throw new Error(r.erreurs.join('\n'))
    expect(r.brasseries.find((b) => b.n === NOM)?.verifieLe).toBe(A_CONFIRMER.verifieLe)
  })

  it('le diff dit de combien la fiche bouge sur la carte', () => {
    const texte = diffLisible(TOUTES, { lot: 'x', propositions: [deplacement] })
    expect(texte).toMatch(/déplacement sur la carte : \d+,\d km/)
  })
})

describe('déménager une fiche (S322, Cédric le 20/10 : « OK »)', () => {
  const ADRESSE = 'https://data.geopf.fr/geocodage/search?q=4215+route+de+Jonzieux%2C+42660+Marlhes&limit=5'
  const MAIRIE = 'https://data.geopf.fr/geocodage/search?q=Marlhes&type=municipality&limit=5'
  const demenagement = {
    ...proposition,
    changements: { c: 'Marlhes', d: '42', addr: '4215 route de Jonzieux, 42660 Marlhes', lat: 45.302684, lon: 4.371627, coordPrecision: 'address' as const },
    sources: [ADRESSE],
  }
  const lu = (p: object) => lireLot({ lot: 'x', propositions: [p] }, AUJOURDHUI)

  it('commune, département, adresse et position entière, ensemble : accepté', () => {
    expect(lu(demenagement).ok).toBe(true)
    const auCentre = { ...demenagement, changements: { ...demenagement.changements, coordPrecision: 'centre' as const }, sources: [MAIRIE] }
    expect(lu(auCentre).ok).toBe(true)
  })

  it('refuse un morceau de déménagement, avec sa raison', () => {
    const { c, d, addr, lat, lon, coordPrecision } = demenagement.changements
    for (const changements of [
      { c, addr, lat, lon, coordPrecision },
      { d, addr, lat, lon, coordPrecision },
      { c, d, lat, lon, coordPrecision },
      { c, d, addr },
      { c, d, addr, lat, lon, coordPrecision: 'commune' },
      // Revue adverse S322 : le département suit le code postal, et l'adresse
      // est une rue, pas le nom de la commune.
      { c, d: '69', addr, lat, lon, coordPrecision },
      { c, d, addr: 'Marlhes', lat, lon, coordPrecision },
      { c, d, addr: '4215 route de Jonzieux, Marlhes', lat, lon, coordPrecision },
    ]) {
      const r = lu({ ...demenagement, changements })
      expect(r.ok).toBe(false)
    }
    const r = lu({ ...demenagement, changements: { c, d, addr } })
    expect(r.ok ? '' : r.erreurs.join(' ')).toContain('déménagement')
  })

  // S331 : la Corse, que la règle de S322 laissait passer sous les deux codes.
  it('un code postal de Haute-Corse refuse la Corse-du-Sud, et l’inverse', () => {
    const vers = (d: string, addr: string) =>
      lu({ ...demenagement, changements: { ...demenagement.changements, c: 'Bastia', d, addr } }).ok
    expect(vers('2B', '1 rue Napoléon, 20200 Bastia')).toBe(true)
    expect(vers('2A', '1 rue Napoléon, 20200 Bastia')).toBe(false)
    expect(vers('2A', '1 cours Napoléon, 20000 Ajaccio')).toBe(true)
    expect(vers('2B', '1 cours Napoléon, 20000 Ajaccio')).toBe(false)
  })

  it('le nom reste exclu : c’est la clé des favoris et du carnet', () => {
    expect(lu({ ...demenagement, changements: { ...demenagement.changements, n: 'Autre' } }).ok).toBe(false)
  })

  it('appliqué, la fiche change de commune, et sa position avec', () => {
    const r = appliquerLot(TOUTES, { lot: 'x', propositions: [demenagement] }, new Set([1]))
    if (!r.ok) throw new Error(r.erreurs.join('\n'))
    const fiche = r.brasseries.find((b) => b.n === NOM)
    expect(fiche?.c).toBe('Marlhes')
    expect(fiche?.d).toBe('42')
    expect(fiche?.addr).toBe('4215 route de Jonzieux, 42660 Marlhes')
    expect([fiche?.lat, fiche?.lon]).toEqual([45.302684, 4.371627])
  })
})

describe('appliquer les propositions acceptées, et elles seules', () => {
  it('n’applique que les numéros acceptés', () => {
    const r = appliquerLot(TOUTES, lot, new Set())
    expect(r.ok && r.brasseries).toEqual(TOUTES)
    const r1 = appliquerLot(TOUTES, lot, new Set([1]))
    expect(r1.ok).toBe(true)
    const apres = r1.ok ? r1.brasseries.find((b) => b.n === NOM) : undefined
    expect(apres?.contact?.tel).toBe('04 72 50 88 53')
    expect(apres?.contact?.verifieLe).toBe('2026-10-16')
  })

  it('une proposition de contact seul ne date pas toute la fiche : le contact porte sa date (revue S11)', () => {
    const r = appliquerLot(TOUTES, lot, new Set([1]))
    const apres = r.ok ? r.brasseries.find((b) => b.n === NOM) : undefined
    expect(apres?.contact?.verifieLe).toBe('2026-10-16')
    expect(apres?.verifieLe).toBe(A_CONFIRMER.verifieLe)
  })

  it('une proposition qui touche le statut ou la note date la fiche', () => {
    const note = { lot: 'x', propositions: [{ ...proposition, changements: { note: 'Nouvelle note' } }] }
    const r = appliquerLot(TOUTES, note, new Set([1]))
    expect(r.ok ? r.brasseries.find((b) => b.n === NOM)?.verifieLe : undefined).toBe('2026-10-16')
  })

  it('ne touche à aucune autre ligne, et garde l’ordre du fichier', () => {
    const r = appliquerLot(TOUTES, lot, new Set([1]))
    if (!r.ok) throw new Error(r.erreurs.join('\n'))
    expect(r.brasseries.map((b) => b.n)).toEqual(TOUTES.map((b) => b.n))
    r.brasseries.forEach((b, i) => {
      if (b.n !== NOM) expect(b).toBe(TOUTES[i])
    })
  })

  it('refuse une fiche inconnue et un numéro accepté qui n’existe pas', () => {
    const inconnue = { lot: 'x', propositions: [{ ...proposition, n: 'Personne' }] }
    expect(appliquerLot(TOUTES, inconnue, new Set([1])).ok).toBe(false)
    expect(appliquerLot(TOUTES, lot, new Set([2])).ok).toBe(false)
  })

  it('refuse deux propositions acceptées sur la même fiche : la seconde écraserait la première', () => {
    const double = { lot: 'x', propositions: [proposition, { ...proposition, extrait: 'autre' }] }
    expect(appliquerLot(TOUTES, double, new Set([1, 2])).ok).toBe(false)
    expect(appliquerLot(TOUTES, double, new Set([2])).ok).toBe(true)
  })

  it('refuse un résultat que le schéma refuserait : catégorie affirmée sans source', () => {
    const sansSource = {
      lot: 'x',
      propositions: [{ ...proposition, changements: { cat: 1 as const, conf: 'moyenne' as const, src: '' } }],
    }
    const r = appliquerLot(TOUTES, sansSource, new Set([1]))
    expect(r.ok).toBe(false)
  })
})

describe('le diff lisible, pour la décision de Cédric', () => {
  it('nomme chaque champ changé, l’avant, l’après, la source et l’extrait', () => {
    const texte = diffLisible(TOUTES, lot)
    expect(texte).toContain(`### 1. ${NOM}`)
    expect(texte).toContain('contact.tel : (vide) → 04 72 50 88 53')
    expect(texte).toContain('https://exemple.fr/contact')
    expect(texte).toContain('« Téléphone : 04 72 50 88 53 »')
    expect(texte).toContain('vérifiée le 2026-10-16')
  })

  it('nomme les catégories en clair, pas seulement par leur code (revue S12)', () => {
    const cat = { lot: 'x', propositions: [{ ...proposition, changements: { cat: 2 as const, conf: 'faible' as const, src: 'https://exemple.fr/contact' } }] }
    expect(diffLisible(TOUTES, cat)).toContain('cat : 0 (À confirmer) → 2 (Acheter seulement)')
  })

  it('garde la numérotation du lot quand on n’en montre qu’une partie (revue S12)', () => {
    const deux = { lot: 'x', propositions: [proposition, { ...proposition, n: TOUTES[0].n }] }
    const texte = diffLisible(TOUTES, deux, new Set([2]))
    expect(texte).toContain(`### 2. ${TOUTES[0].n}`)
    expect(texte).not.toContain('### 1.')
  })

  it('S300 CA3 : place l’aperçu donné sous les champs de chaque numéro, jamais sous un retrait', () => {
    const avecRetrait: Lot = {
      lot: 'x',
      propositions: [proposition],
      retraits: [{ n: TOUTES[0].n, raison: 'aucune trace', sources: ['https://exemple.fr/r'], verifieLe: AUJOURDHUI }],
    }
    const vus: number[] = []
    const texte = diffLisible(TOUTES, avecRetrait, undefined, (k) => {
      vus.push(k)
      return `APERÇU ${String(k)}`
    })
    expect(vus).toEqual([1])
    expect(texte.indexOf('APERÇU 1')).toBeGreaterThan(texte.indexOf('contact.tel : (vide)'))
    expect(texte.indexOf('APERÇU 1')).toBeLessThan(texte.indexOf('### 2.'))
    // Sans aperçu, le diff reste celui d'avant.
    expect(diffLisible(TOUTES, avecRetrait)).not.toContain('APERÇU')
  })

  it('montre le choix du vérificateur et le signalement d’origine quand il y en a', () => {
    const avecChoix = {
      lot: 'x',
      propositions: [{ ...proposition, choix: 'Fixe retenu ; mobile 06 00 00 00 00 écarté.', signalement: 12 }],
    }
    expect(lireLot(avecChoix, AUJOURDHUI).ok).toBe(true)
    const texte = diffLisible(TOUTES, avecChoix)
    expect(texte).toContain('Choix du vérificateur : Fixe retenu ; mobile 06 00 00 00 00 écarté.')
    expect(texte).toContain('Signalement : https://github.com/Opaland/Brewery-map/issues/12')
  })

  it('ne liste pas un champ dont la valeur ne change pas', () => {
    const memeCat = {
      lot: 'x',
      propositions: [{ ...proposition, changements: { cat: A_CONFIRMER.cat, note: 'Nouvelle note' } }],
    }
    const texte = diffLisible(TOUTES, memeCat)
    expect(texte).not.toMatch(/^- cat :/m)
    expect(texte).toMatch(/^- note : /m)
  })
})

describe('le diff ne cache rien (revue code S11)', () => {
  const avecContact = TOUTES.map((b) =>
    b.n === NOM
      ? { ...b, contact: { tel: '04 00 00 00 00', site: 'https://exemple.fr/', source: 'https://exemple.fr/contact', verifieLe: '2026-01-01' } }
      : b,
  )

  it('montre un champ retiré', () => {
    const texte = diffLisible(avecContact, lot)
    expect(texte).toContain('contact.site : https://exemple.fr/ → (vide)')
  })

  it('montre un tableau élément par élément, et un jour d’horaires comme la fiche l’affiche', () => {
    const horaires = {
      ...proposition,
      changements: {
        horaires: [
          { nature: 'accueil' as const, sam: [['15:00', '20:00'] as [string, string]], source: 'https://exemple.fr/contact', verifieLe: '2026-10-16' },
        ],
      },
    }
    const texte = diffLisible(TOUTES, { lot: 'x', propositions: [horaires] })
    expect(texte).toContain('horaires.0.nature : (vide) → accueil')
    // Un jour se lit comme sur la fiche, en une ligne (revue métier S12).
    expect(texte).toContain('horaires.0.sam : (vide) → 15 h – 20 h')
  })
})

describe('le lot suivant', () => {
  // Trois « À confirmer » à des distances croissantes de Brignais (45,6745 ;
  // 4,7545) : l'échantillon réel n'en a qu'un, l'ordre n'y serait pas testé.
  const pres = { ...A_CONFIRMER, n: 'Près', lat: 45.68, lon: 4.76 }
  const moyen = { ...A_CONFIRMER, n: 'Moyen', lat: 45.8, lon: 4.85 }
  const loin = { ...A_CONFIRMER, n: 'Loin', lat: 46.2, lon: 5.2 }
  const vendue = TOUTES.find((b) => b.cat === 1)
  if (vendue === undefined) throw new Error('il faut une catégorie 1')
  const lignes = [loin, vendue, pres, moyen]

  it('ne prend que les « À confirmer », du plus proche au plus lointain', () => {
    expect(lotSuivant(lignes, 25, BRIGNAIS)).toEqual(['Près', 'Moyen', 'Loin'])
  })

  it('passe les fiches déjà revues dans un lot, même sans proposition (S13)', () => {
    expect(lotSuivant(lignes, 25, BRIGNAIS, new Set(['Près']))).toEqual(['Moyen', 'Loin'])
  })

  it('un lot dit toutes les fiches revues, et elles contiennent celles qu’il propose', () => {
    expect(lireLot({ ...lot, revues: [NOM, 'Autre'] }, AUJOURDHUI).ok).toBe(true)
    expect(lireLot({ ...lot, revues: ['Autre'] }, AUJOURDHUI).ok).toBe(false)
    // Deux propositions, une seule dans « revues » : refusé (revue code S13,
    // « every » remplacé par « some » survivait).
    const deux = { lot: 'x', propositions: [proposition, { ...proposition, n: 'Autre' }] }
    expect(lireLot({ ...deux, revues: [NOM] }, AUJOURDHUI).ok).toBe(false)
    expect(lireLot({ ...deux, revues: [NOM, 'Autre'] }, AUJOURDHUI).ok).toBe(true)
  })

  it('mode normal : une fiche revue reste passée, même datée (revue code S15)', () => {
    const datee = { ...pres, verifieLe: '2026-02-01' }
    expect(lotSuivant([datee, moyen], 25, BRIGNAIS, new Set(['Près']))).toEqual(['Moyen'])
  })

  it('veille (S15) : les catégories 1 à 4 seulement, jamais datées d’abord, catégorie 1 en tête', () => {
    // Les « À confirmer » restent au lot normal : pas de doublon entre les deux
    // (revue métier S15). Sans date, l'ordre est la catégorie (1 : consommer sur
    // place, le critère de Cédric), puis la distance ; ensuite la date.
    const achat = TOUTES.find((b) => b.cat === 2)
    if (achat === undefined) throw new Error('il faut une catégorie 2')
    const verifiee = { ...vendue, n: 'Vendue vérifiée', verifieLe: '2026-01-01' }
    const recente = { ...vendue, n: 'Vendue récente', verifieLe: '2026-10-01' }
    const jamais = { ...vendue, n: 'Vendue jamais vérifiée' }
    const achatProche = { ...achat, n: 'Achat proche', lat: pres.lat, lon: pres.lon }
    const noms = lotSuivant([recente, verifiee, achatProche, jamais, pres], 25, BRIGNAIS, new Set(), { toutes: true })
    expect(noms).toEqual(['Vendue jamais vérifiée', 'Achat proche', 'Vendue vérifiée', 'Vendue récente'])
  })

  it('veille : une fiche revue sans résultat est passée, une fiche datée revient à son tour', () => {
    const datee = { ...vendue, n: 'Datée', verifieLe: '2026-02-01' }
    const sansDate = { ...vendue, n: 'Sans date' }
    expect(lotSuivant([datee, sansDate], 25, BRIGNAIS, new Set(['Datée', 'Sans date']), { toutes: true })).toEqual(['Datée'])
  })

  it('coupe à la taille demandée', () => {
    expect(lotSuivant(lignes, 2, BRIGNAIS)).toEqual(['Près', 'Moyen'])
  })

  it('passe après les jamais vérifiés les fiches déjà vérifiées, la plus ancienne d’abord', () => {
    const verifiees = [
      { ...pres, verifieLe: '2026-09-01' },
      { ...moyen, verifieLe: '2026-01-01' },
      loin,
    ]
    expect(lotSuivant(verifiees, 25, BRIGNAIS)).toEqual(['Loin', 'Moyen', 'Près'])
  })
})

describe('le format du fichier de données', () => {
  it('relire puis réécrire data/breweries.json redonne le fichier à l’octet près', () => {
    const texte = readFileSync('data/breweries.json', 'utf8')
    expect(formaterDonnees(JSON.parse(texte) as Brasserie[])).toBe(texte)
  })

  it('écrit les champs dans l’ordre du schéma, quel que soit l’ordre où ils ont été posés (S266 : la garde rejouait sans relire)', () => {
    const fiche = TOUTES[0]
    const contact = { site: 'https://x.fr/', source: 'https://x.fr/', verifieLe: '2026-10-18' }
    const dansUnOrdre = { ...fiche, verifieLe: '2026-10-18', contact }
    const dansLAutre = { ...fiche, contact, verifieLe: '2026-10-18' }
    expect(formaterDonnees([dansLAutre])).toBe(formaterDonnees([dansUnOrdre]))
  })
})

describe('du signalement à la fiche (revue métier S11)', () => {
  it('retrouve la fiche par le titre de l’issue préremplie', () => {
    expect(ficheDuSignalement(`Signalement : ${NOM} (${A_CONFIRMER.c})`, TOUTES)).toBe(NOM)
  })

  it('S804 : après un déménagement, un nom porté par une seule fiche suffit', () => {
    expect(ficheDuSignalement(`Signalement : ${NOM} (Ailleurs)`, TOUTES)).toBe(NOM)
  })

  it('S804 : deux fiches du même nom ne se départagent que par la commune', () => {
    const deux = [{ ...A_CONFIRMER, c: 'Lyon' }, { ...A_CONFIRMER, c: 'Mende' }]
    expect(ficheDuSignalement(`Signalement : ${NOM} (Ailleurs)`, deux)).toBeNull()
    expect(ficheDuSignalement(`Signalement : ${NOM} (Mende)`, deux)).toBe(NOM)
  })

  it('ne devine pas : titre modifié ou nom inconnu → aucune fiche', () => {
    expect(ficheDuSignalement(`Signalement : ${NOM}`, TOUTES)).toBeNull()
    expect(ficheDuSignalement('Signalement : Personne (Lyon)', TOUTES)).toBeNull()
  })
})

describe('un numéro proposé se lit sur sa source (revue code S11)', () => {
  it('trouve le numéro quelle que soit son écriture sur la page', () => {
    for (const page of [
      'Tél : 04 72 50 88 53',
      'tel:0472508853',
      'Appelez le 04.72.50.88.53 !',
      '+33 4 72 50 88 53',
      // Vu sur la page de Brasserie Kachmar (16/10) : le numéro de rue suit.
      'Tél : 04 72 50 88 53 1932 Route de Villefranche',
      // Vu sur la page de Brasserie Georges (16/10).
      'Tel : +33 (0)4 72 50 88 53',
      // Écritures mesurées par la revue code S12.
      '+33-4-72-50-88-53',
      '+33.4.72.50.88.53',
      '(+33)4 72 50 88 53',
      '00 33 4 72 50 88 53',
      '04  72 50 88 53',
      '+330472508853',
      '+33472508853',
      // S804 : une espace après le « + » (Rabourdin, 77).
      '+ 33 4 72 50 88 53',
      '(+ 33) 4 72 50 88 53',
    ]) {
      expect(numeroSurLaPage('04 72 50 88 53', page)).toBe(true)
    }
  })

  it('ne le trouve pas s’il n’y est pas, même à un chiffre près', () => {
    expect(numeroSurLaPage('04 72 50 88 53', 'Foodtruck : 04 70 50 88 53')).toBe(false)
    expect(numeroSurLaPage('04 72 50 88 53', '')).toBe(false)
  })
})

describe('les fiches déjà revues, lues dans curation/ (revue code S13)', () => {
  const noms = new Set(TOUTES.map((b) => b.n))
  const lotJson = { lot: 'x', propositions: [proposition], revues: [NOM, TOUTES[0].n] }

  it('réunit les « revues » des lots et de revues.json', () => {
    const r = revuesDesFichiers(
      [
        { nom: 'a.json', contenu: lotJson },
        { nom: 'revues.json', contenu: { '_lisez-moi': 'texte', s12: [TOUTES[1].n] } },
      ],
      noms,
    )
    expect(r.ok && [...r.revues].sort()).toEqual([NOM, TOUTES[0].n, TOUTES[1].n].sort())
  })

  it('un lot sans « revues » compte ses propositions', () => {
    const r = revuesDesFichiers([{ nom: 'a.json', contenu: { lot: 'x', propositions: [proposition] } }], noms)
    expect(r.ok && [...r.revues]).toEqual([NOM])
  })

  it('ignore les JSON qui ne sont pas des lots : listes de candidats, étiquettes OSM (vu en S295 : `lot` s’arrêtait)', () => {
    const r = revuesDesFichiers(
      [
        { nom: 'dep-14-candidats.json', contenu: [{ nom: 'X' }] },
        { nom: 's60-etiquettes-osm.json', contenu: { source: 'osm', rapprochees: [] } },
        { nom: 'a.json', contenu: lotJson },
      ],
      noms,
    )
    expect(r.ok && [...r.revues].sort()).toEqual([NOM, TOUTES[0].n].sort())
  })

  it('échoue en nommant le fichier : contenu mal formé, ou nom absent des données', () => {
    const cas: unknown[] = [
      { 'revues.json': { s12: 'oops' } },
      { 'a.json': { ...lotJson, revues: 'une chaîne' } },
      { 'a.json': null },
      { 'revues.json': { s12: ['Brasserie qui n’existe pas'] } },
      { 'a.json': { ...lotJson, revues: [NOM, 'Faute de frappe'] } },
    ]
    for (const c of cas) {
      const [nom, contenu] = Object.entries(c as Record<string, unknown>)[0] ?? ['', null]
      const r = revuesDesFichiers([{ nom, contenu }], noms)
      expect(r.ok).toBe(false)
      expect(r.ok ? '' : r.erreurs.join('\n')).toContain(nom)
    }
  })
})

describe('les ajouts de fiches (S14)', () => {
  const nouvelle: Brasserie = {
    ...A_CONFIRMER,
    n: 'Virage 7',
    c: 'Lozanne',
    note: 'Listée dans OpenStreetMap comme brasserie (craft=brewery, node/1) ; rien d’autre n’est vérifié.',
    coordPrecision: 'address',
  }
  const ajout = {
    fiche: nouvelle,
    verifieLe: '2026-10-16',
    sources: ['https://www.openstreetmap.org/node/1'],
    extrait: 'name=Virage 7 ; craft=brewery',
  }
  const avecAjout: Lot = { lot: 'x', propositions: [proposition], ajouts: [ajout] }

  it('un ajout se numérote après les propositions, et ne s’applique qu’accepté', () => {
    expect(lireLot(avecAjout, AUJOURDHUI).ok).toBe(true)
    const sans = appliquerLot(TOUTES, avecAjout, new Set([1]))
    expect(sans.ok && sans.brasseries).toHaveLength(TOUTES.length)
    const avec = appliquerLot(TOUTES, avecAjout, new Set([2]))
    expect(avec.ok && avec.brasseries.map((b) => b.n)).toEqual([...TOUTES.map((b) => b.n), 'Virage 7'])
    expect(avec.ok ? avec.brasseries.at(-1)?.verifieLe : undefined).toBe('2026-10-16')
  })

  it('S799 : un lot écrit avant le 30/12 porte `km` ; il se lit, et la fiche entre sans lui', () => {
    const l = lireLot({ ...avecAjout, ajouts: [{ ...ajout, fiche: { ...nouvelle, km: 12.5 } }] }, AUJOURDHUI)
    if (!l.ok) throw new Error(l.erreurs.join('\n'))
    const r = appliquerLot(TOUTES, l.lot, new Set([2]))
    if (!r.ok) throw new Error(r.erreurs.join('\n'))
    expect(r.brasseries.at(-1)?.n).toBe(nouvelle.n)
    expect(formaterDonnees(r.brasseries)).not.toContain('"km"')
  })

  it('un ajout qui reprend un nom du fichier est refusé, et le refus cite le numéro du lot', () => {
    const doublon = { ...avecAjout, ajouts: [{ ...ajout, fiche: { ...nouvelle, n: TOUTES[0].n } }] }
    const r = appliquerLot(TOUTES, doublon, new Set([2]))
    expect(r.ok).toBe(false)
    // « 4.n : nom déjà utilisé » ne disait rien à Cédric (revues S14).
    expect(r.ok ? '' : r.erreurs.join('\n')).toContain(`proposition 2 (${TOUTES[0].n})`)
  })

  it('un ajout à la précision « osm » se lit, mais n’entre pas dans data/ (revue d’architecture S295)', () => {
    const osm: Lot = { ...avecAjout, ajouts: [{ ...ajout, fiche: { ...nouvelle, coordPrecision: 'osm' } }] }
    expect(lireLot(osm, AUJOURDHUI).ok).toBe(true)
    const r = appliquerLot(TOUTES, osm, new Set([2]))
    expect(r.ok).toBe(false)
    expect(r.ok ? '' : r.erreurs.join('\n')).toContain('proposition 2 (Virage 7) : « osm » est réservé à la couche OpenStreetMap')
    // Non accepté, il ne gêne rien.
    expect(appliquerLot(TOUTES, osm, new Set([1])).ok).toBe(true)
  })

  it('un ajout porte une fiche entière et valide, sans date à part', () => {
    const invalide = { ...avecAjout, ajouts: [{ ...ajout, fiche: { ...nouvelle, cat: 1 } }] }
    expect(lireLot(invalide, AUJOURDHUI).ok).toBe(false)
    const datee = { ...avecAjout, ajouts: [{ ...ajout, fiche: { ...nouvelle, verifieLe: '2020-01-01' } }] }
    expect(lireLot(datee, AUJOURDHUI).ok).toBe(false)
  })

  it('le diff montre un ajout comme une fiche nouvelle, numérotée après les propositions', () => {
    const texte = diffLisible(TOUTES, avecAjout)
    expect(texte).toContain('### 2. Virage 7 — fiche nouvelle')
    expect(texte).toContain('- c : (vide) → Lozanne')
    expect(texte).toContain('- cat : (vide) → 0 (À confirmer)')
  })

  it('les fiches ajoutées comptent parmi les fiches revues', () => {
    const r = revuesDesFichiers(
      [{ nom: 'a.json', contenu: { ...avecAjout, revues: [NOM] } }],
      new Set(TOUTES.map((b) => b.n)),
    )
    expect(r.ok && [...r.revues].sort()).toEqual([NOM])
  })
})

describe('extraitSurLaPage (S247)', () => {
  // Une fiche nouvelle n'avait aucun contrôle : « controler » ne lisait que
  // les propositions et répondait « sans écart » sur un lot d'ajouts.
  it('trouve l’extrait malgré les balises, les entités, les accents et les espaces', () => {
    const page = '<p>D&eacute;gustation au   bar, <b>vente</b> &agrave; emporter</p>'
    expect(extraitSurLaPage('Dégustation au bar, vente à emporter', page)).toBe(true)
  })
  it('ne le trouve pas s’il n’y est pas', () => {
    expect(extraitSurLaPage('Dégustation au bar', '<p>Vente à emporter</p>')).toBe(false)
  })
  it('un extrait vide ne prouve rien', () => {
    expect(extraitSurLaPage('  ', '<p>tout</p>')).toBe(false)
  })
  it('lit les entités typographiques et confond apostrophes et tirets typographiques (S250)', () => {
    const page = '<p>Ouverte toute l&rsquo;ann&eacute;e (17h &#8211; 20h) &laquo;&nbsp;Bar&nbsp;&raquo; &ndash; cave</p>'
    expect(extraitSurLaPage('Ouverte toute l’année (17h – 20h)', page)).toBe(true)
    expect(extraitSurLaPage("Ouverte toute l'année (17h - 20h)", page)).toBe(true)
    expect(extraitSurLaPage('« Bar » - cave', page)).toBe(true)
  })
})


describe('les contacts d’une fiche nouvelle (S261)', () => {
  // Une vraie ligne du fichier, renommée : valide au schéma par construction.
  // La précision est posée : la ligne réelle peut être au centre IGN (S268),
    // qui exige sa requête de commune (S269).
    const [ligne] = (JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Record<string, unknown>[]).map((b) => ({ ...b, coordPrecision: 'commune' }))
  const fiche = Object.fromEntries(Object.entries({ ...ligne, n: 'Brasserie de test S261' }).filter(([k]) => k !== 'verifieLe' && k !== 'contact' && k !== 'horaires' && k !== 'acces' && k !== 'id'))
  const source = 'https://exemple.fr/contact'
  const ajout = (contact: Record<string, unknown>, sources = ['https://exemple.fr/', source]) => ({
    fiche: { ...fiche, contact },
    verifieLe: '2026-10-17',
    sources,
    extrait: 'Lu sur la page.',
  })

  it('CA2 : un contact lu sur une des sources, à la date de l’ajout, passe', () => {
    expect(ajoutSchema.safeParse(ajout({ tel: '02 98 93 00 70', source, verifieLe: '2026-10-17' })).success).toBe(true)
  })

  it('CA2 : un contact dont la source n’est pas une des sources est refusé', () => {
    const r = ajoutSchema.safeParse(ajout({ tel: '02 98 93 00 70', source: 'https://ailleurs.fr/', verifieLe: '2026-10-17' }))
    expect(r.success).toBe(false)
  })

  it('CA2 : un contact daté d’un autre jour que l’ajout est refusé', () => {
    const r = ajoutSchema.safeParse(ajout({ tel: '02 98 93 00 70', source, verifieLe: '2026-10-16' }))
    expect(r.success).toBe(false)
  })

  const lu = (absents: string[], parLaPageMeme: string[] = []) => ({ absents, parLaPageMeme })

  it('CA2 : les horaires d’une fiche nouvelle suivent la même règle que le contact', () => {
    const horaires = [{ nature: 'vente', ven: [['15:00', '19:00']], source: 'https://ailleurs.fr/', verifieLe: '2026-10-17' }]
    const a = { ...ajout({ tel: '02 98 93 00 70', source, verifieLe: '2026-10-17' }) }
    expect(ajoutSchema.safeParse({ ...a, fiche: { ...a.fiche, horaires } }).success).toBe(false)
    const bonnes = [{ ...horaires[0], source }]
    expect(ajoutSchema.safeParse({ ...a, fiche: { ...a.fiche, horaires: bonnes } }).success).toBe(true)
  })

  it('CA3 : le téléphone et le lien Untappd sont cherchés sur la page du contact', () => {
    const page = '<p>Tél. : +33 (0)2 98 93 00 70</p><a href="https://untappd.com/Arvarus">Untappd</a>'
    expect(contactSurLaPage({ tel: '02 98 93 00 70', untappd: 'https://untappd.com/Arvarus', source }, page)).toEqual(lu([]))
  })

  it('CA3 : un téléphone ou un lien absent de la page est un écart', () => {
    const page = '<p>Tél. : 02 98 93 00 71</p><a href="https://untappd.com/Autre">Untappd</a>'
    expect(contactSurLaPage({ tel: '02 98 93 00 70', untappd: 'https://untappd.com/Arvarus', source }, page)).toEqual(lu(['tel', 'untappd']))
  })

  it('CA3 : un lien Untappd plus long que celui de la page, ou la racine d’Untappd, ne passe pas', () => {
    const page = '<a href="https://untappd.com/Arvarus2">x</a> <a href="https://untappd.com/autre">y</a>'
    expect(contactSurLaPage({ untappd: 'https://untappd.com/Arvarus', source }, page).absents).toEqual(['untappd'])
    expect(contactSurLaPage({ untappd: 'https://untappd.com/', source }, page).absents).toEqual(['untappd'])
  })

  it('CA3 : une page de la brasserie sur Untappd (…/beer) vaut pour la brasserie', () => {
    const page = '<a href="https://untappd.com/w/brasserie-skumenn/240180/beer">x</a>'
    expect(contactSurLaPage({ untappd: 'https://untappd.com/w/brasserie-skumenn/240180', source }, page)).toEqual(lu([]))
  })

  it('CA3 : un lien Untappd lu sur sa propre page vaut, mais se dit « par la page même »', () => {
    expect(contactSurLaPage({ untappd: 'https://untappd.com/brasserie_smash/', source: 'https://untappd.com/Brasserie_Smash' }, '<title>Smash</title>')).toEqual(
      lu([], ['untappd']),
    )
  })

  it('CA3 : le site vaut si la page lue est sur ce site (dit « par la page même »), ou s’il y est cité par son hôte exact', () => {
    expect(contactSurLaPage({ site: 'https://exemple.fr/', source: 'https://exemple.fr/contact' }, '')).toEqual(lu([], ['site']))
    expect(contactSurLaPage({ site: 'https://autre.fr/', source }, '<a href="https://www.autre.fr">site</a>')).toEqual(lu([]))
    expect(contactSurLaPage({ site: 'https://autre.fr/', source }, '<p>exemple</p>').absents).toEqual(['site'])
  })

  it('CA3 : un hôte contenu dans un autre, ou cité en paramètre d’une autre adresse, ne vaut pas le site', () => {
    expect(contactSurLaPage({ site: 'https://bar.fr/', source }, '<a href="https://foobar.fr">x</a>').absents).toEqual(['site'])
    expect(contactSurLaPage({ site: 'https://bar.fr/', source }, '<a href="https://annuaire.com/r?u=bar.fr">x</a>').absents).toEqual(['site'])
  })

  it('CA3 : sur une plateforme partagée, la même plateforme ne prouve pas le site', () => {
    expect(contactSurLaPage({ site: 'https://www.facebook.com/brass', source: 'https://www.facebook.com/autre' }, '').absents).toEqual(['site'])
    expect(contactSurLaPage({ site: 'https://www.facebook.com/brass', source: 'https://www.facebook.com/brass/about' }, '')).toEqual(lu([], ['site']))
  })
})

describe('les horaires d’une fiche nouvelle se relisent sur leur page (S262)', () => {
  it('une heure suivie d’une autre heure, en tableau : « 14:00 19:00 » (S346, L’Once Troy)', () => {
    expect(horairesSurLaPage({ mar: [['14:00', '19:00']] }, 'Mardi 14:00 19:00')).toEqual([])
    // Des minutes, elles, restent refusées.
    expect(horairesSurLaPage({ mar: [['14:00', '19:00']] }, 'Mardi 14h 30 19:00')).toEqual(['mar 14:00'])
    // Des secondes (schema.org) : 14:30:00 n'est pas 14:00 (revue adverse S346).
    expect(horairesSurLaPage({ mar: [['14:00', '19:00']] }, 'Mardi 14:30:00 19:00:00')).toEqual(['mar 14:00'])
  })

  const bloc = (jours: Record<string, unknown>) => ({ nature: 'vente' as const, ...jours, source: 'https://exemple.fr/', verifieLe: '2026-10-17' })

  it('CA2 : chaque heure de chaque créneau est cherchée, sous ses écritures courantes', () => {
    const page = 'Mardi 14h - 18h, vendredi 14:00 – 19:00, samedi 10 h à 12 h 30 et 14h00-18h00'
    const b = bloc({ mar: [['14:00', '18:00']], ven: [['14:00', '19:00']], sam: [['10:00', '12:30'], ['14:00', '18:00']] })
    expect(horairesSurLaPage(b, page)).toEqual([])
  })

  it('CA2 : une heure absente de la page est nommée', () => {
    expect(horairesSurLaPage(bloc({ ven: [['16:00', '22:00']] }), 'vendredi de 16h à 21h')).toEqual(['ven 22:00'])
  })

  it('CA2 : une heure n’est pas lue dans un autre nombre (« 114h », « 2014 »)', () => {
    expect(horairesSurLaPage(bloc({ jeu: [['14:00', '20:00']] }), 'tél. 114h ; en 2014, 20 bières')).toEqual(['jeu 14:00', 'jeu 20:00'])
  })

  it('CA2 : minuit et une heure du matin se lisent « 0h » ou « minuit », « 1h » ou « 01h »', () => {
    expect(horairesSurLaPage(bloc({ sam: [['16:00', '01:00']], ven: [['16:00', '00:00']] }), 'ven 16h-minuit, sam 16h-1h')).toEqual([])
  })

  it('trouve une heure pleine suivie d’un nombre qui n’est pas des minutes (revue adverse S63, Nomade)', () => {
    expect(horairesSurLaPage(bloc({ sam: [['14:30', '19:00']] }), 'Samedi 14h30-19h 388 rue de la Gare')).toEqual([])
    // … mais « 14 h 30 » n'est toujours pas 14:00.
    expect(horairesSurLaPage(bloc({ sam: [['14:00', '19:00']] }), 'Samedi 14 h 30-19h')).toEqual(['sam 14:00'])
  })

  it.each([
    ['<li>le samedi de 15h à 18h</li></ul><p>&nbsp;</p> <img src="logo.svg" alt="Logo"/> <div class="col"> 33, rue Champ Roman<br/>'],
    ['Samedi : 15h<br>18h<br />33 rue Champ Roman'],
    ['<tr><td>15h</td><td>18h</td><td>33</td></tr>'],
    ['<P>15h00</P><P>18h00</P><H2>33 bières</H2>'],
  ])('S812 : une heure ne prend pas ses minutes sur la ligne d’après (Dauphiné) : %s', (page) => {
    expect(horairesSurLaPage(bloc({ sam: [['15:00', '18:00']] }), page)).toEqual([])
    expect(horairesSurLaPage(bloc({ sam: [['15:00', '18:33']] }), page)).toEqual(['sam 18:33'])
  })

  it.each(['14 h 30', '14h<sup>30</sup>', '<b>14</b> h <span class="p">30</span>', '14 h\n      30', '14h<picture></picture>30'])(
    'S812 : sur la même ligne affichée, « %s » reste 14:30',
    (page) => {
      expect(horairesSurLaPage(bloc({ sam: [['14:30', '14:30']] }), page)).toEqual([])
      expect(horairesSurLaPage(bloc({ sam: [['14:00', '14:00']] }), page)).toEqual(['sam 14:00'])
    },
  )

  it('trouve « 22h00 » suivi d’un numéro de téléphone (S297, Estran)', () => {
    expect(horairesSurLaPage(bloc({ ven: [['16:00', '22:00']] }), 'le vendredi : 16h00 -22h00 06 32 70 93 17')).toEqual([])
    // … mais un « 00 » suivi d'un autre nombre n'est toujours pas l'heure pleine (revue adverse S297).
    for (const page of ['Samedi 19 h 00 30', '19h 00 15 rue de la Gare', '19h00 59']) {
      expect(horairesSurLaPage(bloc({ sam: [['10:00', '19:00']] }), `10h ; ${page}`)).toEqual(['sam 19:00'])
    }
  })

  it('CA2 : une plage « 17-22 h » ou « 17 -22 h » vaut pour ses deux heures', () => {
    expect(horairesSurLaPage(bloc({ mar: [['17:00', '22:00']], dim: [['16:00', '21:00']] }), 'Mardi 17 -22 h … Dimanche 16-21h')).toEqual([])
    expect(horairesSurLaPage(bloc({ mar: [['17:00', '22:00']] }), 'Mardi 17 - 22 personnes')).toEqual(['mar 17:00', 'mar 22:00'])
  })

  it('CA2 (revue) : l’heure pleine n’est pas lue dans « 14 h 30 », ni dans un mot en h', () => {
    expect(horairesSurLaPage(bloc({ ven: [['14:00', '15:00']] }), 'ouvert 14 h 30 ; 15 hectolitres')).toEqual(['ven 14:00', 'ven 15:00'])
    expect(horairesSurLaPage(bloc({ ven: [['17:00', '20:00']] }), '17 heures à 20 heures')).toEqual([])
  })

  it('CA2 (revue) : « Midi-Pyrénées » n’est pas midi', () => {
    expect(horairesSurLaPage(bloc({ sam: [['10:00', '12:00']] }), 'samedi 10h, Midi-Pyrénées')).toEqual(['sam 12:00'])
    expect(horairesSurLaPage(bloc({ sam: [['10:00', '12:00']] }), 'samedi de 10h à midi')).toEqual([])
  })

  it('CA2 (revue) : une durée « 2-3 h » ne fabrique pas d’heure ; « de 17 à 22h » se lit', () => {
    expect(horairesSurLaPage(bloc({ sam: [['02:00', '03:00']] }), 'visite 2-3 h')).toEqual(['sam 02:00'])
    expect(horairesSurLaPage(bloc({ ven: [['17:00', '22:00']] }), 'vendredi de 17 à 22h')).toEqual([])
  })

  it.each([
    ['Thu-Fri 4-7pm', '16:00', '19:00'],
    ['Thu-Fri 4 – 7 p.m. 12 rue du Pont', '16:00', '19:00'],
    ['open 9am to 12pm', '09:00', '12:00'],
    ['10H - 12H', '10:00', '12:00'],
    ['from 4:30 PM to 11pm', '16:30', '23:00'],
    ['10-12pm', '10:00', '12:00'],
    ['11-2pm', '11:00', '14:00'],
    ['6pm - 12am', '18:00', '00:00'],
    ['9pm-1 a.m.', '21:00', '01:00'],
    ['4&nbsp;pm<br>7&nbsp;pm', '16:00', '19:00'],
  ])('S804 : « %s » se lit %s et %s', (page, debut, fin) => {
    expect(horairesSurLaPage(bloc({ jeu: [[debut, fin]] }), page)).toEqual([])
  })

  it('S804 : l’autre moitié du jour n’est pas sur la page', () => {
    expect(horairesSurLaPage(bloc({ jeu: [['04:30', '07:00']] }), '4:30-7pm')).toEqual(['jeu 04:30', 'jeu 07:00'])
    expect(horairesSurLaPage(bloc({ jeu: [['12:00', '19:00']] }), '12am-7pm')).toEqual(['jeu 12:00'])
    // Ni un mot en « pm… », ni un nombre plus grand.
    expect(horairesSurLaPage(bloc({ jeu: [['16:00', '19:00']] }), '4-7 pmu, 14pm, 127pm')).toEqual(['jeu 16:00', 'jeu 19:00'])
  })

  it('CA2 : un jour « heures non précisées » ou fermé ne demande rien', () => {
    expect(horairesSurLaPage(bloc({ mer: 'heures-non-precisees', lun: [] }), '')).toEqual([])
  })
})

describe('une fiche nouvelle au centre IGN (S269)', () => {
  it('cite une requête de commune parmi ses sources, sinon le lot est refusé', () => {
    const mairie = 'https://data.geopf.fr/geocodage/search?q=Brignais&type=municipality&limit=5'
    const fiche = Object.fromEntries(
      Object.entries({ ...(TOUTES[0] as unknown as Record<string, unknown>), n: 'Nouvelle', coordPrecision: 'centre', src: 'https://exemple.fr/' }).filter(
        ([k]) => !['verifieLe', 'contact', 'horaires', 'acces'].includes(k),
      ),
    )
    const ajout = { fiche, verifieLe: '2026-10-16', sources: ['https://exemple.fr/', mairie], extrait: 'lu' }
    expect(lireLot({ lot: 'x', propositions: [], ajouts: [ajout] }, AUJOURDHUI).ok).toBe(true)
    expect(lireLot({ lot: 'x', propositions: [], ajouts: [{ ...ajout, sources: ['https://exemple.fr/'] }] }, AUJOURDHUI).ok).toBe(false)
  })
})

describe('le centre IGN se relit au géocodeur (S268)', () => {
  const reponse = {
    features: [
      { geometry: { coordinates: [4.31234, 46.18765] }, properties: { type: 'municipality', city: 'Maizilly', context: '42, Loire, Auvergne-Rhône-Alpes' } },
    ],
  }
  const fiche = { d: '42', c: 'Maizilly' }

  it('confirme le point que l’IGN rend pour la commune de la fiche', () => {
    expect(centreConfirme(reponse, fiche, { lat: 46.18765, lon: 4.31234 })).toBe(true)
  })

  it('refuse un autre point, une autre commune ou un autre département', () => {
    expect(centreConfirme(reponse, fiche, { lat: 46.2, lon: 4.31234 })).toBe(false)
    expect(centreConfirme(reponse, { d: '42', c: 'Montbrison' }, { lat: 46.18765, lon: 4.31234 })).toBe(false)
    expect(centreConfirme(reponse, { d: '01', c: 'Maizilly' }, { lat: 46.18765, lon: 4.31234 })).toBe(false)
  })
})

describe('retirer une fiche sans trace (S298, Cédric le 19/10)', () => {
  const autre = TOUTES.find((b) => b.n !== NOM)
  if (autre === undefined) throw new Error('lignes-reelles doit contenir deux fiches')
  const retrait = { n: NOM, raison: 'aucune trace : ni site, ni registre', sources: ['https://www.google.com/search?q=x'], verifieLe: AUJOURDHUI }
  const avecRetrait: Lot = { lot: 'r', propositions: [proposition], retraits: [retrait] }

  it('CA1 : le retrait accepté ôte la fiche, les autres lignes restent dans l’ordre', () => {
    const r = appliquerLot(TOUTES, avecRetrait, new Set([2]))
    if (!r.ok) throw new Error(r.erreurs.join('\n'))
    expect(r.brasseries.map((b) => b.n)).toEqual(TOUTES.filter((b) => b.n !== NOM).map((b) => b.n))
    // Non accepté, il ne retire rien.
    const rien = appliquerLot(TOUTES, avecRetrait, new Set([1]))
    expect(rien.ok && rien.brasseries.length).toBe(TOUTES.length)
  })

  it('CA2 : refuse le retrait d’une fiche inconnue, et un retrait avec une proposition sur la même fiche', () => {
    const inconnu: Lot = { lot: 'r', propositions: [], retraits: [{ ...retrait, n: 'Brasserie Imaginaire' }] }
    expect(appliquerLot(TOUTES, inconnu, new Set([1])).ok).toBe(false)
    expect(appliquerLot(TOUTES, avecRetrait, new Set([1, 2])).ok).toBe(false)
  })

  it('CA2 : un retrait sans raison ni date se refuse à la lecture', () => {
    expect(lireLot({ lot: 'r', propositions: [], retraits: [{ n: NOM, sources: [], verifieLe: AUJOURDHUI }] }, AUJOURDHUI).ok).toBe(false)
    expect(lireLot({ lot: 'r', propositions: [], retraits: [retrait] }, AUJOURDHUI).ok).toBe(true)
  })

  it('CA4 : le diff montre le retrait, avec sa commune, sa raison et ses sources', () => {
    const texte = diffLisible(TOUTES, { lot: 'r', propositions: [], retraits: [retrait] })
    expect(texte).toContain(`### 1. RETRAIT : ${NOM} (${A_CONFIRMER.c})`)
    expect(texte).toContain('aucune trace : ni site, ni registre')
    expect(texte).toContain('https://www.google.com/search?q=x')
  })
})

describe('retraits : revue adverse S298', () => {
  const retrait = { n: NOM, raison: 'aucune trace', sources: ['https://www.google.com/search?q=x'], verifieLe: AUJOURDHUI }

  it('une fiche retirée, encore citée par un ancien lot, n’arrête pas la commande « lot »', () => {
    const sans = new Set(TOUTES.filter((b) => b.n !== NOM).map((b) => b.n))
    const fichiers = [
      { nom: 'ancien.json', contenu: { lot: 'ancien', propositions: [], revues: [NOM] } },
      { nom: 'retraits.json', contenu: { lot: 'retraits', propositions: [], retraits: [retrait] } },
    ]
    const r = revuesDesFichiers(fichiers, sans)
    expect(r.ok).toBe(true)
    // … mais un nom inconnu qu'aucun lot ne retire reste une erreur.
    expect(revuesDesFichiers(fichiers.slice(0, 1), sans).ok).toBe(false)
  })

  it('un retrait cite au moins une source', () => {
    expect(lireLot({ lot: 'r', propositions: [], retraits: [{ ...retrait, sources: [] }] }, AUJOURDHUI).ok).toBe(false)
  })

  it('refuse un retrait et un ajout du même nom acceptés ensemble', () => {
    const fiche = Object.fromEntries(Object.entries(A_CONFIRMER as unknown as Record<string, unknown>).filter(([k]) => k !== 'verifieLe'))
    const l = { lot: 'r', propositions: [], ajouts: [{ fiche, verifieLe: AUJOURDHUI, sources: ['https://exemple.fr/'], extrait: 'x' }], retraits: [retrait] } as unknown as Lot
    expect(appliquerLot(TOUTES, l, new Set([1, 2])).ok).toBe(false)
  })
})

describe('la période d’un bloc se relit sur sa page (revue adverse S299)', () => {
  const bloc = { nature: 'accueil' as const, sam: [['15:00', '22:00']], periode: { du: '07-01', au: '08-31' }, source: 'https://exemple.fr/', verifieLe: '2026-10-19' }
  it('les mois de la période sont sur la page, sinon c’est un écart', () => {
    expect(horairesSurLaPage(bloc, 'samedi 15h-22h')).toEqual(['période 07-01 → 08-31'])
    expect(horairesSurLaPage(bloc, 'En JUILLET et AOUT : samedi 15h-22h')).toEqual([])
  })

  it('S426 : le mois et l’année de la date de fin sont sur la page, sinon c’est un écart', () => {
    const fin = { nature: 'accueil' as const, sam: [['15:00', '22:00']], jusquau: '2026-12-31', source: 'https://exemple.fr/', verifieLe: '2026-12-16' }
    expect(horairesSurLaPage(fin, 'samedi 15h-22h')).toEqual(['jusqu’au 2026-12-31'])
    expect(horairesSurLaPage(fin, 'samedi 15h-22h, jusqu’en décembre 2025')).toEqual(['jusqu’au 2026-12-31'])
    expect(horairesSurLaPage(fin, 'Du 2 janvier au 31 décembre 2026 : samedi 15h-22h')).toEqual([])
    expect(horairesSurLaPage(fin, 'Ouverture 2 janvier 2026 au 31 DÉCEMBRE 2026 samedi 15h-22h')).toEqual([])
    expect(horairesSurLaPage(fin, 'jusqu’au 31/12/2026, samedi 15h-22h')).toEqual([])
    // Le mois et l'année d'une autre date ne suffisent pas (revue adverse S426).
    expect(horairesSurLaPage(fin, 'Du 2 janvier 2026 au 15 décembre 2027 : samedi 15h-22h')).toEqual(['jusqu’au 2026-12-31'])
    expect(horairesSurLaPage(fin, 'Du 31 décembre 2025 au 30 juin 2026 : samedi 15h-22h')).toEqual(['jusqu’au 2026-12-31'])
  })
})

describe('S430 (#453) : un extrait qui garde la syntaxe des liens', () => {
  // Ce que web_fetch rend à Claude (Beauseigne, lot du 25/12) ; la page, elle, est en HTML.
  const extrait = '[Blonde Verveine](https://brasserie-beauseigne.com/produit/blonde-verveine/)\n\nCette bière éphémère est brassée avec de la verveine.'
  const page = '<h2><a href="/produit/blonde-verveine/">Blonde Verveine</a></h2><p>Cette bière éphémère est brassée avec de la verveine.</p>'

  it('se retrouve sur la page : le texte du lien compte, pas son adresse', () => {
    expect(extraitSurLaPage(extrait, page)).toBe(true)
  })

  it('reste absent quand le texte du lien n’est pas sur la page', () => {
    expect(extraitSurLaPage(extrait.replace('[Blonde Verveine]', '[Brune Verveine]'), page)).toBe(false)
  })

  // Revue adverse S430 : l'adresse d'un lien n'est écrite par personne.
  it('l’adresse d’un lien ne compte jamais comme un mot de l’extrait', () => {
    const e = '[La Cigale](https://x.fr/produit/blonde-ete/) brassée au miel'
    expect(texteComparable(e)).toBe('la cigale brassee au miel')
  })

  it('une page rendue en Markdown se compare de même', () => {
    const md = 'Nous avons une [boutique](https://x.fr/b) ouverte'
    expect(extraitSurLaPage(md, md)).toBe(true)
    expect(extraitSurLaPage('[Triple](https://x.fr/t/)\n\nUne bière des moines.', '[Triple](https://x.fr/autre/)\n\nUne bière des moines.')).toBe(true)
  })

  it('des parenthèses après des crochets, sans adresse, ne sont pas un lien', () => {
    expect(extraitSurLaPage('[Triple](abbaye)', '<p>Triple</p>')).toBe(false)
  })
})


describe('S452 (#484) : aucune adresse de lien ne prouve un extrait', () => {
  it.each([
    ['image en lien', '[![La boutique](/img/ipa.png)](https://x.fr/stout)', 'la boutique'],
    ['lien avec titre', '[nos bières](https://x.fr/ipa "La stout")', 'nos bieres'],
    ['texte à crochets', '[la [vraie] cave](https://x.fr/ipa)', 'la vraie cave'],
    ['adresse relative', '[contact](pages/ipa.html)', 'contact'],
    ['adresse à parenthèses', '[la cave](https://x.fr/ipa_(biere))', 'la cave'],
    ['parenthèse isolée', '[la cave](https://x.fr/ipa(stout)', 'la cave'],
    ['titre entre apostrophes', "[la cave](https://x.fr/ipa 'La stout')", 'la cave'],
    ['extension en majuscules', '[la cave](Ipa.HTML)', 'la cave'],
  ])('%s', (_, page, attendu) => {
    expect(texteComparable(page)).toBe(attendu)
  })

  it('un crochet ou une parenthèse ordinaires restent', () => {
    expect(texteComparable('Ouvert [sauf août] (le samedi)')).toBe('ouvert sauf aout le samedi')
  })
})

describe('extraitSurUneDesPages (S552)', () => {
  const p: { n: string; changements: { id?: string; cat?: number }; extrait: string } = { n: 'Brass.Art', changements: { cat: 4 }, extrait: 'au brew pub en pression et en fût' }

  it('trouve l’extrait sur une des pages lues (CA1)', () => {
    expect(extraitSurUneDesPages('lot', p, ['<p>Accueil</p>', '<p>N ous avons également au brew pub en pression et en fût</p>'])).toBe(true)
  })

  it('le dit absent quand aucune page lue ne le porte (CA2, raté du 27/12)', () => {
    expect(extraitSurUneDesPages('lot', { ...p, extrait: 'Nous avons également au brew pub en pression et en fût' }, ['<p>N ous avons également au brew pub en pression et en fût</p>'])).toBe(false)
    expect(extraitSurUneDesPages('lot', p, [])).toBe(false)
  })

  it('ne juge pas une proposition qui ne donne qu’un identifiant (CA3)', () => {
    expect(extraitSurUneDesPages('lot', { changements: { id: '69-lyon-x' }, extrait: 'Oui, `id` figé' }, ['rien'])).toBe(true)
  })

  it('accepte des citations séparées, si chacune est sur une page (revue adverse)', () => {
    const q = { changements: {}, extrait: 'Accueil : « Bar à bières » ; contact : « 02 51 40 97 91 »' }
    expect(extraitSurUneDesPages('lot', q, ['<p>Bar à bières</p>', '<p>02 51 40 97 91</p>'])).toBe(true)
    expect(extraitSurUneDesPages('lot', q, ['<p>Bar à bières</p>'])).toBe(false)
  })

  it('ne juge ni une source en JSON, ni une grille de Claude (revue adverse)', () => {
    const centre = { changements: {}, extrait: 'Centre de la commune Brignais (69) selon le géocodeur de l’IGN' }
    expect(extraitSurUneDesPages('s268-centres', centre, ['{"type":"FeatureCollection"}'])).toBe(true)
    const grille = { changements: {}, extrait: 'ouvert le samedi de 15 h à 23 h' }
    expect(extraitSurUneDesPages('ia-grilles-2026-12-27', grille, ['<p>Samedi : 15h - 23h</p>'])).toBe(true)
    expect(extraitSurUneDesPages('dep-01', grille, ['<p>Samedi : 15h - 23h</p>'])).toBe(false)
  })

  it('l’écart se dit une fois : rien de plus quand aucune page n’a répondu', () => {
    expect(ecartDExtrait('lot', p, ['<p>autre</p>'])).toContain('ABSENT')
    expect(ecartDExtrait('lot', p, [''])).toBeUndefined()
    expect(ecartDExtrait('lot', p, ['<p>au brew pub en pression et en fût</p>'])).toBeUndefined()
  })

  it('controler compte cet écart pour chaque proposition (CA4)', () => {
    const outil = readFileSync('outils/curation.ts', 'utf8')
    const boucle = outil.slice(outil.indexOf('for (const [i, p] of l.propositions.entries())'), outil.indexOf('// Les fiches nouvelles (S247)'))
    const depuis = boucle.slice(boucle.indexOf('ecartDExtrait(l.lot, p, pages.values())'))
    expect(boucle).toContain('ecartDExtrait(l.lot, p, pages.values())')
    expect(depuis.slice(0, depuis.indexOf('// S268'))).toContain('ecart(i + 1)')
  })
})
