/**
 * L'outil de curation (S11), en ligne de commande :
 *
 *   npx tsx outils/curation.ts lot 25 [--veille]
 *     Les 25 fiches « À confirmer » à revoir ensuite (jamais vérifiées
 *     d'abord, puis les plus anciennes ; à égalité, les plus proches de
 *     Brignais). Avec --veille (S15) : toutes catégories.
 *
 *   npx tsx outils/curation.ts signalement "Signalement : Nom (Commune)"
 *     La fiche visée par le titre d'une issue de signalement (S10).
 *
 *   npx tsx outils/curation.ts diff curation/lot-XX.json   (avec l'aperçu de chaque fiche, S300)
 *     Valide le lot et l'affiche en Markdown, numéroté, avec son empreinte :
 *     ce que Cédric lit.
 *
 *   npx tsx outils/curation.ts controler curation/lot-XX.json
 *     Rouvre chaque source : la page répond-elle, le numéro proposé y
 *     figure-t-il ? Les pages d'un retrait doivent répondre aussi (S804). Ne
 *     remplace pas la relecture des extraits.
 *
 *   npx tsx outils/curation.ts appliquer curation/lot-XX.json 1,3,4
 *     Vérifie que les propositions 1, 3 et 4 donnent un fichier valide et
 *     affiche ce qui changerait. **N'écrit rien.**
 *
 *   npx tsx outils/curation.ts appliquer curation/lot-XX.json 1,3,4 --ecrire <empreinte>
 *
 *   npx tsx outils/curation.ts trier
 *     S265 : trie tous les lots par la règle de Cédric du 18/10
 *     (docs/DECISIONS.md) et écrit curation/decision-regle.md. Une
 *     proposition acceptée que controler ne relit pas sans écart est montrée.
 *     Écrit `data/breweries.json`. **Seulement avec l'accord écrit de Cédric,
 *     numéro par numéro** (CLAUDE.md §0). L'empreinte est celle du diff qu'il
 *     a lu : si le lot a changé depuis, l'écriture est refusée (revue code
 *     S11).
 */
import { defautDuPointOsm } from '../src/core/position-osm'
import { defautDeCommune } from './commune-du-point'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import {
  appliquerLot,
  diffLisible,
  ecartDExtrait,
  extraitSurLaPage,
  ficheDuSignalement,
  formaterDonnees,
  lireLot,
  lireNumeros,
  lotSuivant,
  nomDuNumero,
  numerosDuLot,
  numeroSurLaPage,
  contactSurLaPage,
  horairesSurLaPage,
  revuesDesFichiers,
  estUneRequeteDeCommune,
  GEOCODEUR,
  type Lot,
} from '../src/core/curation'
import { normaliser } from '../src/core/recherche'
import { adresseSurLaPage, arrondi5, positionALAdresse } from '../src/core/positions'
import { ecartsDAcces } from './acces-regles'
import { ecartDeVisite } from './visite-sur-la-page'
import type { Acces } from '../src/core/acces'
import { apercuDuNumero } from '../src/apercu'
import * as React from 'react'
import { centreConfirme } from '../src/core/candidats'
import { BRIGNAIS } from '../src/core/distance'
import { validerBrasseries, type Brasserie } from '../src/core/schema'

import { empreinte, fichiersDeLots, lireTexte } from './lots'
import { nomsApresLot } from './noms-devenus'
import { retraitsAcceptes } from '../src/core/noms-de-data'
import { sansLesAppliquees, trierParRegle, type LotNomme } from '../src/core/regle'
import { accordSchema, nomDAccord } from '../src/core/garde-donnees'
import { lirePage, lirePagesDe } from './lire-page'
import { lireNoeudsParPaquets } from './noeuds-osm'
import type { CommuneFrance, Rectangle } from '../src/core/communes'
import { defautDeLIdentifiant } from '../src/core/identifiants-externes'
import { defautsBieresSurLaPage } from '../src/core/bieres-ia'
import { defautsSurLaPage } from '../src/core/relecture-ia'

// `tsx` ne lit que le tsconfig.json de la racine, qui n'a pas d'options
// (références de projets) : il compile les composants de l'aperçu (S300) en
// `React.createElement`, qui cherche un `React` global. Sans cette ligne :
// « React is not defined » (vu le 19/10, `tests/unit/outil-curation.test.ts`).
Object.assign(globalThis, { React })

const DONNEES = 'data/breweries.json'
const lireJson = (f: string): unknown => JSON.parse(readFileSync(f, 'utf8'))
const AUJOURDHUI = new Date().toISOString().slice(0, 10)

function sortir(message: string, code: number): never {
  ;(code === 0 ? console.log : console.error)(message)
  process.exit(code)
}

function donnees() {
  const v = validerBrasseries(JSON.parse(readFileSync(DONNEES, 'utf8')))
  if (!v.ok) sortir(`${DONNEES} est invalide :\n${v.erreurs.join('\n')}`, 1)
  return v.brasseries
}



function lot(chemin: string | undefined) {
  if (chemin === undefined) sortir('chemin du lot attendu', 2)
  const texte = readFileSync(chemin, 'utf8')
  const l = lireLot(JSON.parse(texte), AUJOURDHUI)
  if (!l.ok) sortir(`${chemin} : lot invalide\n${l.erreurs.join('\n')}`, 1)
  return { lot: l.lot, empreinte: empreinte(texte) }
}

/** Les numéros acceptés écrits par Cédric (`lireNumeros`, testé en pur), ou l'arrêt en code 2. */
function numeros(texte: string | undefined, total: number): number[] {
  const lu = lireNumeros(texte, total)
  if (!lu.ok) sortir(lu.erreur, 2)
  return lu.numeros
}

/**
 * Le centre IGN d'une position se relit dans la réponse de sa requête de
 * commune, déjà lue parmi les sources (S268 pour les propositions, S269 pour
 * les fiches nouvelles : une seule fonction, §4).
 */
function centreRelu(
  sources: readonly string[],
  page: (url: string) => string | undefined,
  point: { d: string; c: string; lat: number; lon: number },
): boolean {
  const requete = sources.find(estUneRequeteDeCommune)
  if (requete === undefined) return false
  try {
    return centreConfirme(JSON.parse(page(requete) ?? 'null'), point, point)
  } catch {
    return false
  }
}

function jsonOuNull(texte: string | undefined): unknown {
  try {
    return JSON.parse(texte ?? 'null')
  } catch {
    return null
  }
}

type Dire = (ligne: string) => void

/** L'accès relu sur sa page (S701), pour une proposition comme pour une fiche nouvelle. */
function relireAcces(dire: Dire, n: string, acces: Acces, page: string): number {
  const defauts = ecartsDAcces(acces, page)
  dire(`${n} — accès sur ${acces.source} : ${defauts.length === 0 ? 'trouvé' : `ÉCART (${defauts.join(', ')})`}`)
  return defauts.length
}

/** Les mots de la cuisine (S780) et de la visite (S415) relus sur leur page, pour une proposition comme pour une fiche nouvelle. */
function relireMots(dire: Dire, n: string, fiche: Pick<Partial<Brasserie>, 'cuisine' | 'visite'>, page: (url: string) => string | undefined): number {
  let absents = 0
  for (const nom of ['cuisine', 'visite'] as const) {
    const bloc = fiche[nom]
    const texte = bloc === undefined ? undefined : page(bloc.source)
    if (bloc === undefined || texte === undefined) continue
    const ecart = 'possible' in bloc ? ecartDeVisite(bloc, texte) : extraitSurLaPage(bloc.extrait, texte) ? undefined : 'ABSENTE'
    dire(`${n} — ${nom} sur ${bloc.source} : ${ecart ?? 'trouvée'}`)
    if (ecart !== undefined) absents++
  }
  return absents
}

/** Ce que `controler` a trouvé, en valeurs : `trier` relisait son texte et manquait les écarts dits autrement (S804). */
interface Controle {
  ecarts: number
  /** Les numéros du lot qui ont au moins un écart. */
  enEcart: ReadonlySet<number>
  /** Pourquoi tout accepter échouerait ; vide si cela passe. */
  refus: readonly string[]
}

async function controlerLot(l: Lot, dire: Dire): Promise<Controle> {
  let ecarts = 0
  const enEcart = new Set<number>()
  const ecart = (numero: number, combien = 1) => {
    if (combien === 0) return
    ecarts += combien
    enEcart.add(numero)
  }
  // S412 : des centaines de nœuds OpenStreetMap se lisent par paquets, pas un par un.
  const noeuds = await lireNoeudsParPaquets(l.propositions.flatMap((p) => p.sources), (url) => lirePage(url, {}))
  const page = lirePagesDe(l.propositions.flatMap((p) => p.sources), async (url) => noeuds.get(url) ?? (await lirePage(url, {})))
  for (const [i, p] of l.propositions.entries()) {
    const pages = new Map<string, string>()
    // Avec ses balises : `adresseSurLaPage` écarte ce qui n'est écrit que dans un script (S509),
    // et une heure finit avec sa ligne (S812).
    const brutes = new Map<string, string>()
    for (const url of p.sources) {
      try {
        // S386 : une vérification de l'âge reçoit « +18 » (décision de Cédric du 02/12).
        const r = await page(url)
        brutes.set(url, r.ok ? r.texte : '')
        pages.set(url, r.ok ? r.texte.replace(/<[^>]*>/g, ' ') : '')
        dire(`${String(i + 1)}. ${p.n} — ${url} : ${String(r.status)}${r.raison === undefined ? '' : ` (${r.raison})`}`)
        if (!r.ok) ecart(i + 1)
      } catch (e) {
        dire(`${String(i + 1)}. ${p.n} — ${url} : injoignable (${String(e)})`)
        ecart(i + 1)
      }
    }
    // S552 : l'extrait se relit sur les pages de la proposition, comme celui d'une fiche nouvelle.
    const defautDExtrait = ecartDExtrait(l.lot, p, pages.values())
    if (defautDExtrait !== undefined) {
      dire(`${String(i + 1)}. ${p.n} — ${defautDExtrait}`)
      ecart(i + 1)
    }
    // S268 : le centre IGN se relit au géocodeur, pour la commune de la fiche ;
    // celle où elle va, si elle déménage (S322).
    if (p.changements.coordPrecision === 'centre') {
      const fiche = donnees().find((b) => b.n === p.n)
      const { lat, lon } = p.changements
      const c = p.changements.c ?? fiche?.c
      const d = p.changements.d ?? fiche?.d
      const ok = c !== undefined && d !== undefined && lat !== undefined && lon !== undefined && centreRelu(p.sources, (u) => pages.get(u), { d, c, lat, lon })
      dire(`${String(i + 1)}. ${p.n} — centre IGN de ${c ?? '?'} : ${ok ? 'confirmé' : 'ABSENT'}`)
      if (!ok) ecart(i + 1)
    }
    // S557 : le point OpenStreetMap se relit sur l'objet cité.
    if (p.changements.coordPrecision === 'osm') {
      const fiche = donnees().find((b) => b.n === p.n)
      const { lat, lon } = p.changements
      const url = p.sources[0] ?? ''
      const osm = /\/((?:node|way|relation)\/\d+)/.exec(url)?.[1] ?? ''
      let reponse: unknown = null
      try {
        reponse = JSON.parse(pages.get(url) ?? 'null')
      } catch {
        // Une page illisible : l'objet est dit introuvable ci-dessous.
      }
      const defaut =
        fiche === undefined || lat === undefined || lon === undefined
          ? 'fiche ou position absente'
          : (defautDuPointOsm(fiche, { lat, lon }, reponse, osm) ?? (await defautDeCommune({ lat, lon }, fiche.c)))
      dire(`${String(i + 1)}. ${p.n} — point OpenStreetMap : ${defaut ?? 'confirmé'}`)
      if (defaut !== undefined) ecart(i + 1)
    }
    // S412 : l'objet OpenStreetMap proposé est encore cette brasserie.
    const { osm: objet, wikidata } = p.changements
    if (objet !== undefined) {
      const fiche = donnees().find((b) => b.n === p.n)
      const defaut = fiche === undefined ? 'fiche absente' : defautDeLIdentifiant(fiche, { osm: objet, wikidata }, jsonOuNull(pages.get(p.sources[0] ?? '')), lireJson('public/communes-france.json') as CommuneFrance[], lireJson('public/communes/departements.json') as Record<string, Rectangle>)
      dire(`${String(i + 1)}. ${p.n} — objet OpenStreetMap : ${defaut ?? 'confirmé'}`)
      if (defaut !== undefined) ecart(i + 1)
    }
    // S322 : une fiche qui déménage à une adresse : le géocodeur cité la place
    // bien dans sa nouvelle commune (revue adverse S322 : un point à Paris
    // passait).
    if (p.changements.c !== undefined && p.changements.coordPrecision === 'address') {
      const requete = p.sources.find((u) => u.startsWith(GEOCODEUR))
      const villes = (() => {
        try {
          const r = JSON.parse(pages.get(requete ?? '') ?? 'null') as { features?: { properties?: { city?: string } }[] } | null
          return (r?.features ?? []).slice(0, 1).map((x) => normaliser(x.properties?.city ?? ''))
        } catch {
          return []
        }
      })()
      const ok = villes.includes(normaliser(p.changements.c))
      dire(`${String(i + 1)}. ${p.n} — adresse dans ${p.changements.c} : ${ok ? 'confirmée' : 'ABSENTE'}`)
      if (!ok) ecart(i + 1)
    }
    // S509 : une position à l'adresse que la fiche a déjà : l'adresse se relit
    // sur une page citée, et le géocodeur cité rend le même point.
    if (p.changements.addr === undefined && p.changements.coordPrecision === 'address') {
      const fiche = donnees().find((b) => b.n === p.n)
      const requete = p.sources.find((u) => u.startsWith(GEOCODEUR)) ?? ''
      const relue = fiche !== undefined && p.sources.some((u) => !u.startsWith(GEOCODEUR) && adresseSurLaPage(brutes.get(u) ?? '', fiche))
      const point = fiche === undefined ? undefined : positionALAdresse(jsonOuNull(pages.get(requete)), fiche)
      const ok = relue && point?.ok === true && point.lat === arrondi5(p.changements.lat) && point.lon === arrondi5(p.changements.lon)
      dire(`${String(i + 1)}. ${p.n} — ${fiche?.addr ?? '?'} : ${ok ? 'relue, et placée par l’IGN' : relue ? 'POINT NON CONFIRMÉ' : 'ADRESSE ABSENTE'}`)
      if (!ok) ecart(i + 1)
    }
    const tel = p.changements.contact?.tel
    if (tel !== undefined) {
      const source = p.changements.contact?.source ?? ''
      const trouve = numeroSurLaPage(tel, pages.get(source) ?? '')
      dire(`${String(i + 1)}. ${p.n} — ${tel} sur ${source} : ${trouve ? 'trouvé' : 'ABSENT'}`)
      if (!trouve) ecart(i + 1)
    }
    // S403 : la catégorie qu'un lot de relecture par Claude propose se
    // relit ici, sur la page chargée hors de l'appel.
    for (const d of defautsSurLaPage(l.lot, p, pages.get(p.sources[0] ?? '') ?? '')) {
      dire(`${String(i + 1)}. ${p.n} — catégorie ${String(p.changements.cat)} sur ${p.sources[0] ?? '?'} : ${d}`)
      ecart(i + 1)
    }
    // S428 : les bières qu'un lot de Claude propose se relisent de même.
    for (const d of defautsBieresSurLaPage(l.lot, p, pages.get(p.sources[0] ?? '') ?? '')) {
      dire(`${String(i + 1)}. ${p.n} — bières sur ${p.sources[0] ?? '?'} : ${d}`)
      ecart(i + 1)
    }
    // S701 : l'entrée et les toilettes, sur la page d'acceslibre ou du site (S805).
    const acces = p.changements.acces
    if (acces !== undefined) {
      ecart(i + 1, relireAcces(dire, `${String(i + 1)}. ${p.n}`, acces, pages.get(acces.source) ?? ''))
    }
    // S780, S415 : la cuisine et la visite, dans les mots de leur page.
    ecart(i + 1, relireMots(dire, `${String(i + 1)}. ${p.n}`, p.changements, (url) => brutes.get(url) ?? ''))
    // S63 : les horaires proposés pour une fiche existante se relisent aussi
    // sur la page de leur bloc ; seuls ceux des fiches nouvelles l'étaient (S262).
    for (const bloc of p.changements.horaires ?? []) {
      const absentes = horairesSurLaPage(bloc, brutes.get(bloc.source) ?? '', p.changements.horaires)
      dire(`${String(i + 1)}. ${p.n} — horaires (${bloc.nature}) sur ${bloc.source} : ${absentes.length === 0 ? 'trouvés' : `ABSENTS (${absentes.join(', ')})`}`)
      ecart(i + 1, absentes.length)
    }
  }
  // Les fiches nouvelles (S247) : chaque source répond, et l'extrait est
  // sur la page de `src`. Avant, un lot d'ajouts passait « sans écart »
  // sans qu'aucune page soit ouverte.
  const base = l.propositions.length
  for (const [i, a] of (l.ajouts ?? []).entries()) {
    const n = `${String(base + i + 1)}. ${a.fiche.n}`
    const lues = new Map<string, string>()
    for (const url of a.sources) {
      try {
        const r = await lirePage(url)
        const page = r.texte
        lues.set(url, page)
        dire(`${n} — ${url} : ${String(r.status)}${r.raison === undefined ? '' : ` (${r.raison})`}`)
        if (!r.ok) ecart(base + i + 1)
        else {
          if (url === a.fiche.src) {
            const lu = extraitSurLaPage(a.extrait, page)
            dire(`${n} — extrait sur ${url} : ${lu ? 'trouvé' : 'ABSENT'}`)
            if (!lu) ecart(base + i + 1)
          }
          // S261 : le contact se relit sur sa propre page.
          if (a.fiche.contact !== undefined && url === a.fiche.contact.source) {
            const { absents, parLaPageMeme } = contactSurLaPage(a.fiche.contact, page)
            const meme = parLaPageMeme.length === 0 ? '' : ` ; ${parLaPageMeme.join(', ')} = la page lue elle-même`
            dire(`${n} — contact sur ${url} : ${absents.length === 0 ? 'trouvé' : `ABSENT (${absents.join(', ')})`}${meme}`)
            ecart(base + i + 1, absents.length)
          }
          if (a.fiche.acces?.source === url) ecart(base + i + 1, relireAcces(dire, n, a.fiche.acces, page))
          ecart(base + i + 1, relireMots(dire, n, a.fiche, (u) => (u === url ? page : undefined)))
          // S262 : chaque heure d'un bloc d'horaires se relit sur la page du bloc.
          for (const bloc of (a.fiche.horaires ?? []).filter((b) => b.source === url)) {
            const absentes = horairesSurLaPage(bloc, page, a.fiche.horaires)
            dire(`${n} — horaires (${bloc.nature}) sur ${url} : ${absentes.length === 0 ? 'trouvés' : `ABSENTS (${absentes.join(', ')})`}`)
            ecart(base + i + 1, absentes.length)
          }
        }
      } catch (e) {
        dire(`${n} — ${url} : injoignable (${String(e)})`)
        ecart(base + i + 1)
      }
    }
    // S269 : le centre IGN d'une fiche nouvelle se relit comme celui d'une proposition.
    if (a.fiche.coordPrecision === 'centre') {
      const ok = centreRelu(a.sources, (u) => lues.get(u), a.fiche)
      dire(`${n} — centre IGN de ${a.fiche.c} : ${ok ? 'confirmé' : 'ABSENT'}`)
      if (!ok) ecart(base + i + 1)
    }
  }
  // S804 : un retrait dit où il a été cherché : chaque page répond.
  const baseRetraits = base + (l.ajouts ?? []).length
  for (const [i, r] of (l.retraits ?? []).entries()) {
    const numero = baseRetraits + i + 1
    for (const url of r.sources) {
      try {
        const lue = await lirePage(url)
        dire(`${String(numero)}. ${r.n} (retrait) — ${url} : ${String(lue.status)}${lue.raison === undefined ? '' : ` (${lue.raison})`}`)
        if (!lue.ok) ecart(numero)
      } catch (e) {
        dire(`${String(numero)}. ${r.n} (retrait) — ${url} : injoignable (${String(e)})`)
        ecart(numero)
      }
    }
  }
  // Tout accepter doit passer : sinon « controler » rassurait quand
  // « appliquer 1-131 » échouait (revue métier S14).
  const total = numerosDuLot(l)
  const tout = appliquerLot(donnees(), l, new Set(Array.from({ length: total }, (_, i) => i + 1)))
  const refus = tout.ok ? [] : tout.erreurs
  if (refus.length > 0) dire(`Tout accepter échouerait :\n${refus.join('\n')}`)
  return { ecarts: ecarts + refus.length, enEcart, refus }
}

async function controler(chemin: string | undefined) {
  const { ecarts } = await controlerLot(lot(chemin).lot, console.log)
  sortir(ecarts === 0 ? 'Contrôle sans écart.' : `${String(ecarts)} écart(s) : à revoir avant de présenter le lot.`, ecarts === 0 ? 0 : 1)
}

/** Le contrôle d'un lot pour `trier`, sans rien afficher ; `null` s'il ne va pas au bout, ou si le lot est daté du futur. */
async function controleDuTri(l: Lot): Promise<Controle | null> {
  if (!lireLot(l, AUJOURDHUI).ok) return null
  try {
    return await controlerLot(l, () => undefined)
  } catch {
    return null
  }
}

/**
 * S265 : la règle de Cédric appliquée à tous les lots. `controler` est
 * rejoué sur chaque lot : un numéro qu'il signale (page absente, extrait,
 * contact ou heure absents) passe de « accepté » à « à montrer ».
 */
async function trier(): Promise<void> {
  const lots: (LotNomme & { empreinte: string })[] = fichiersDeLots()
    .sort()
    .flatMap((chemin) => {
      const texte = lireTexte(chemin)
      const l = lireLot(JSON.parse(texte), '9999-12-31')
      return l.ok && numerosDuLot(l.lot) > 0
        ? [{ nom: l.lot.lot, lot: l.lot, empreinte: empreinte(texte) }]
        : []
    })
  // S272 : ce qu'un accord a déjà fait entrer ne se décide plus.
  const accords = existsSync('curation/accords')
    ? readdirSync('curation/accords')
        .filter((f) => f.endsWith('.json'))
        .map((f) => {
          // Lu par le même schéma que la garde (§4) : un accord mal formé
          // qu'elle refuse ne doit pas faire sortir des lignes de la liste
          // « à montrer » (revue lead S295).
          let brut: unknown
          try {
            brut = JSON.parse(readFileSync(`curation/accords/${f}`, 'utf8'))
          } catch (e) {
            sortir(`curation/accords/${f} : JSON illisible (${String(e)})`, 1)
          }
          const lu = accordSchema.safeParse(brut)
          if (!lu.success) sortir(`curation/accords/${f} : accord illisible (${lu.error.issues.map((i) => i.message).join(' ; ')})`, 1)
          return lu.data
        })
    : []
  const tries = trierParRegle(lots, donnees())
  const { acceptees, aMontrer, appliquees } = sansLesAppliquees(tries.acceptees, tries.aMontrer, accords, new Map(lots.map((l) => [l.nom, l.empreinte])))
  for (const l of lots) {
    if (!Object.hasOwn(acceptees, l.nom) || (acceptees[l.nom] ?? []).length === 0) continue
    const nums = acceptees[l.nom] ?? []
    const controle = await controleDuTri(l.lot)
    // Un contrôle qui ne va pas au bout, ou un échec global du lot, ne laisse
    // rien accepté : tout le lot est montré (revue adverse S265).
    if (controle === null || controle.refus.length > 0) {
      const raison = controle === null ? 'controler n’a pas rendu de verdict' : 'controler : tout accepter échouerait'
      for (const k of nums) {
        aMontrer.push({ lot: l.nom, numero: k, n: nomDuNumero(l.lot, k) ?? '?', raison })
      }
      acceptees[l.nom] = []
      continue
    }
    acceptees[l.nom] = nums.filter((k) => {
      if (!controle.enEcart.has(k)) return true
      aMontrer.push({ lot: l.nom, numero: k, n: nomDuNumero(l.lot, k) ?? '?', raison: 'controler signale un écart' })
      return false
    })
  }
  const lignes = [
    '# Décision par la règle de Cédric (S265)',
    '',
    'Règle du 18/10 (`docs/DECISIONS.md`) : site officiel + contrôlé ; toutes les fiches nouvelles des lots départementaux. Rien n\'est écrit ici : chaque PR qui touche `data/` liste ses lignes.',
    '',
    '## Acceptées par la règle',
    '',
    '| Lot | Empreinte | Numéros | Nombre |',
    '|---|---|---|---:|',
    ...lots.flatMap((l) => {
      const nums = acceptees[l.nom] ?? []
      return nums.length === 0 ? [] : [`| ${l.nom} | ${l.empreinte} | ${nums.join(', ')} | ${String(nums.length)} |`]
    }),
    '',
    `## Déjà dans data/ par un accord (${String(Object.values(appliquees).reduce((s, v) => s + v.length, 0))})`,
    '',
    '| Lot | Numéros |',
    '|---|---|',
    ...Object.entries(appliquees).map(([lot, nums]) => `| ${lot} | ${nums.join(', ')} |`),
    '',
    `## À montrer à Cédric (${String(aMontrer.length)})`,
    '',
    '| Lot | N° | Fiche | Raison |',
    '|---|---:|---|---|',
    ...aMontrer.map((m) => `| ${m.lot} | ${String(m.numero)} | ${m.n} | ${m.raison} |`),
    '',
  ]
  writeFileSync('curation/decision-regle.md', lignes.join('\n'))
  const total = Object.values(acceptees).reduce((s, v) => s + v.length, 0)
  console.log(`${String(total)} acceptées, ${String(aMontrer.length)} à montrer : curation/decision-regle.md`)
}

const [commande, ...args] = process.argv.slice(2)

/** Les fiches déjà revues par les lots de `curation/` ; échoue en nommant le fichier fautif. */
function dejaRevues(brasseries: readonly { n: string }[]): Set<string> {
  let fichiers: string[]
  try {
    // Les candidats OSM bruts (`osm-<date>.json`, S14) ne sont pas des lots.
    fichiers = readdirSync('curation').filter((f) => f.endsWith('.json') && !f.startsWith('osm-'))
  } catch {
    return new Set()
  }
  const lus = fichiers.map((nom) => {
    try {
      return { nom, contenu: JSON.parse(readFileSync(`curation/${nom}`, 'utf8')) as unknown }
    } catch (e) {
      return sortir(`curation/${nom} : JSON illisible (${String(e)})`, 1)
    }
  })
  const r = revuesDesFichiers(lus, new Set(brasseries.map((b) => b.n)))
  if (!r.ok) sortir(`fiches déjà revues illisibles :\n${r.erreurs.join('\n')}`, 1)
  return r.revues
}

if (commande === 'lot') {
  const taille = Number(args[0] ?? '25')
  if (!Number.isInteger(taille) || taille < 1) sortir('taille entière attendue', 2)
  const d = donnees()
  const veille = args.includes('--veille')
  sortir(lotSuivant(d, taille, BRIGNAIS, dejaRevues(d), { toutes: veille }).join('\n'), 0)
} else if (commande === 'signalement') {
  const d = donnees()
  const n = ficheDuSignalement(args[0] ?? '', d)
  const visee = d.find((b) => b.n === n)
  if (visee !== undefined && !(args[0] ?? '').trim().endsWith(`(${visee.c})`)) {
    // S804 : retrouvée par son nom seul ; un homonyme reste possible, l'œil tranche.
    console.error(`attention : la fiche est à ${visee.c} (${visee.d}), pas à la commune du titre ; vérifier que c'est la même brasserie`)
  }
  sortir(n ?? 'aucune fiche : titre retouché ou fiche inconnue, à rattacher à la main', n === null ? 1 : 0)
} else if (commande === 'diff') {
  const { lot: l, empreinte: e } = lot(args[0])
  const d = donnees()
  // La fiche telle que la page la montrera, sous chaque numéro (S300, #57).
  const maintenant = new Date()
  const apercu = (k: number) => apercuDuNumero(d, l, k, maintenant)
  sortir(`${diffLisible(d, l, undefined, apercu)}\n\nEmpreinte du lot : ${e}`, 0)
} else if (commande === 'controler') {
  await controler(args[0])
} else if (commande === 'appliquer') {
  const { lot: l, empreinte: e } = lot(args[0])
  const acceptes = numeros(args[1], numerosDuLot(l))
  // Tout argument en trop est une erreur : « 1 3 » n'appliquait que la 1 (revue S12).
  const options = args.slice(2)
  const ecrire = options[0] === '--ecrire' && options.length <= 2
  if (options.length > 0 && !ecrire) sortir('après les numéros, seulement « --ecrire <empreinte> » ; numéros séparés par des virgules', 2)
  const r = appliquerLot(donnees(), l, new Set(acceptes))
  if (!r.ok) sortir(`refusé :\n${r.erreurs.join('\n')}`, 1)
    const i = args.indexOf('--ecrire')
  if (i !== -1) {
    if (args[i + 1] !== e) sortir(`empreinte attendue après --ecrire : celle du diff lu par Cédric (lot actuel : ${e})`, 1)
    // L'accord s'écrit avec les données : la garde de la CI (S230) rejoue les
    // accords sur le fichier du 15/10 et refuse toute ligne sans accord.
    const parole = process.env.PAROLE_DE_CEDRIC?.trim() ?? ''
    if (parole === '') sortir('PAROLE_DE_CEDRIC attendue : ses mots, recopiés (« j’accepte 1, 3 et 4 »)', 1)
    const accord = { lot: l.lot, empreinte: e, acceptees: acceptes, date: AUJOURDHUI, parole }
    mkdirSync('curation/accords', { recursive: true })
    const fichier = `curation/accords/${nomDAccord(new Date(), l.lot)}`
    if (existsSync(fichier)) sortir(`${fichier} existe déjà : relancer dans une seconde`, 1)
    // S811 : le carnet suit une fiche renommée ou réunie à une autre. Calculé
    // avant la première écriture : un échec ici ne laisse rien à moitié.
    const ecrireNoms = nomsApresLot(retraitsAcceptes(l, new Set(acceptes)), donnees(), r.brasseries)
    writeFileSync(fichier, `${JSON.stringify(accord, null, 2)}\n`, { flag: 'wx' })
    writeFileSync(DONNEES, formaterDonnees(r.brasseries))
    ecrireNoms()
    sortir(`${DONNEES} écrit : proposition(s) ${acceptes.join(', ')} du lot ${l.lot} (${e}), accord enregistré.`, 0)
  }
  sortir(`${diffLisible(donnees(), l, new Set(acceptes))}\n\n(rien n'est écrit : --ecrire ${e}, après l'accord de Cédric)`, 0)
} else if (commande === 'trier') {
  await trier()
} else {
  sortir(
    'usage : lot [taille] | signalement "<titre>" | diff <lot> | controler <lot> | appliquer <lot> <1,2,…> [--ecrire <empreinte>] | trier',
    2,
  )
}
