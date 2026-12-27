import departements from '@etalab/decoupage-administratif/data/departements.json'
import regions from '@etalab/decoupage-administratif/data/regions.json'
import { CATEGORIES } from './categories'
import { cheminDeBrasserie, echapper, gabaritDePage, nomDuDepartement, pastilleDeCategorie } from './pages'
import type { Brasserie } from './schema'

/**
 * Les nouveautés du mois (S617, #49) : ce que les lots acceptés ont fait
 * entrer, fermer ou changer, rangé par région puis par commune. Tout vient de
 * `curation/` : la garde de `data/` prouve que ces lots, et eux seuls, ont
 * fait le fichier. Lu au build, jamais dans la page de l'application.
 */
export interface LotLu {
  propositions: readonly { n: string; changements: { fermee?: unknown; c?: unknown; cat?: unknown } }[]
  ajouts?: readonly { fiche: { n: string } }[] | undefined
}
export interface AccordDuMois {
  /** Le nom du fichier, qui commence par l'instant de l'accord : « 20261227-132235-… ». */
  nom: string
  acceptees: readonly number[]
  lot: LotLu
}

/** Dans l'ordre où l'une l'emporte sur l'autre, pour une même fiche le même mois. */
const NATURES = ['fermee', 'arrivee', 'demenagee', 'categorie'] as const
export type Nature = (typeof NATURES)[number]
export interface Changement {
  nature: Nature
  fiche: Brasserie
}
export interface Mois {
  /** AAAA-MM. */
  mois: string
  changements: Changement[]
}

/** Du mois le plus récent au plus ancien ; un mois sans rien à dire n'y est pas. */
export function changementsParMois(accords: readonly AccordDuMois[], fiches: readonly Brasserie[]): Mois[] {
  const parNom = new Map(fiches.map((b) => [b.n, b]))
  const parMois = new Map<string, Map<string, Nature>>()
  // La dernière catégorie écrite par un lot : la redire n'est pas un changement.
  // Celle de l'import n'y est pas : la confirmer par une source compte.
  const categorie = new Map<string, unknown>()
  for (const { nom, acceptees, lot } of [...accords].sort((a, b) => (a.nom < b.nom ? -1 : a.nom > b.nom ? 1 : 0))) {
    const mois = `${nom.slice(0, 4)}-${nom.slice(4, 6)}`
    const vus = parMois.get(mois) ?? new Map<string, Nature>()
    parMois.set(mois, vus)
    const noter = (n: string, nature: Nature) => {
      const deja = vus.get(n)
      if (deja === undefined || NATURES.indexOf(nature) < NATURES.indexOf(deja)) vus.set(n, nature)
    }
    for (const numero of acceptees) {
      const p = lot.propositions[numero - 1]
      const ajout = lot.ajouts?.[numero - 1 - lot.propositions.length]
      if (p !== undefined) {
        const { fermee, c, cat } = p.changements
        if (fermee !== undefined) noter(p.n, 'fermee')
        // Déménagement ou commune corrigée (Cabule) : le lot ne les distingue pas, la page non plus.
        if (c !== undefined) noter(p.n, 'demenagee')
        if (cat !== undefined && cat !== 0 && cat !== categorie.get(p.n)) noter(p.n, 'categorie')
        if (cat !== undefined) categorie.set(p.n, cat)
      } else if (ajout !== undefined) {
        noter(ajout.fiche.n, 'arrivee')
        categorie.set(ajout.fiche.n, (ajout.fiche as { cat?: unknown }).cat)
      }
    }
  }
  return [...parMois]
    .map(([mois, vus]) => ({
      mois,
      changements: [...vus].flatMap(([n, nature]) => {
        // Retirée depuis : plus rien à montrer. Fermée ou rouverte depuis : son état d'aujourd'hui fait foi.
        const fiche = parNom.get(n)
        return fiche === undefined || (nature === 'fermee' && fiche.fermee === undefined) ? [] : [{ nature, fiche }]
      }),
    }))
    .filter((m) => m.changements.length > 0)
    .sort((a, b) => b.mois.localeCompare(a.mois))
}

const REGION_DE = new Map((departements as readonly { code: string; region: string }[]).map((d) => [d.code, d.region]))
const NOM_DE_REGION = new Map((regions as readonly { code: string; nom: string }[]).map((r) => [r.code, r.nom]))
const regionDe = (d: string): string => NOM_DE_REGION.get(REGION_DE.get(d) ?? '') ?? nomDuDepartement(d)

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const enMots = (mois: string): string => `${MOIS[Number(mois.slice(5)) - 1] ?? mois} ${mois.slice(0, 4)}`

/** « de décembre 2026 », « d’octobre 2026 ». */
const duMois = (mois: string): string => (/^[ao]/.test(enMots(mois)) ? `d’${enMots(mois)}` : `de ${enMots(mois)}`)

export const DOSSIER_DES_NOUVEAUTES = 'nouveautes'

const COMPTES: readonly [Nature, string, string][] = [
  ['arrivee', 'brasserie arrivée sur la carte', 'brasseries arrivées sur la carte'],
  ['fermee', 'fermée', 'fermées'],
  ['demenagee', 'dont la commune change', 'dont la commune change'],
  ['categorie', 'dont on sait mieux ce qu’on peut y faire', 'dont on sait mieux ce qu’on peut y faire'],
]

function ligne({ nature, fiche }: Changement, racine: string): string {
  const cat = `${pastilleDeCategorie(fiche.cat)}${CATEGORIES[fiche.cat]}`
  // Arrivée, déménagée ou reclassée, puis fermée un autre mois : la catégorie d'alors ne vaut plus.
  const ferme = fiche.fermee !== undefined
  const quoi: Record<Nature, string> = {
    fermee: '<strong>Fermée</strong>',
    arrivee: `<strong>Ajoutée à la carte</strong> · ${ferme ? 'fermée depuis' : cat}`,
    demenagee: `<strong>Change de commune</strong> · ${ferme ? 'fermée depuis' : cat}`,
    categorie: ferme ? 'Fermée depuis' : cat,
  }
  return `<li><a href="${racine}${cheminDeBrasserie(fiche)}">${echapper(fiche.n)}</a>, ${echapper(fiche.c)} (${fiche.d})<br>${quoi[nature]}</li>`
}

function pageDuMois(m: Mois, tous: readonly Mois[]): { chemin: string; contenu: string; loc: string } {
  const dernier = m === tous[0]
  const racine = dernier ? '../' : '../../'
  const loc = `${DOSSIER_DES_NOUVEAUTES}/${dernier ? '' : `${m.mois}/`}`
  const parRegion = new Map<string, Changement[]>()
  for (const c of m.changements) parRegion.set(regionDe(c.fiche.d), [...(parRegion.get(regionDe(c.fiche.d)) ?? []), c])
  const comptes = COMPTES.flatMap(([nature, un, plusieurs]) => {
    const n = m.changements.filter((c) => c.nature === nature).length
    return n === 0 ? [] : [`${String(n)} ${n === 1 ? un : plusieurs}`]
  })
  const autres = tous.filter((x) => x !== m)
  const corps = `<h1>Les nouveautés ${duMois(m.mois)}</h1>
<p>${comptes.join(', ')}.</p>
<p class="aide">Le mois est celui où la carte l’a appris : une brasserie ajoutée peut être ancienne, une autre a pu fermer ou déménager avant. « Change de commune » : un déménagement, ou une commune corrigée. Les téléphones, les horaires et les bières ajoutés ne sont pas listés ici.</p>
${[...parRegion]
  .sort(([a], [b]) => a.localeCompare(b, 'fr'))
  .map(
    ([region, liste]) => `<h2>${echapper(region)}</h2>
<ul class="liste">${[...liste].sort((a, b) => a.fiche.c.localeCompare(b.fiche.c, 'fr') || a.fiche.n.localeCompare(b.fiche.n, 'fr')).map((c) => ligne(c, racine)).join('\n')}</ul>`,
  )
  .join('\n')}
${autres.length === 0 ? '' : `<h2>Les autres mois</h2>\n<ul class="liste">${autres.map((x) => `<li><a href="${racine}${DOSSIER_DES_NOUVEAUTES}/${x === tous[0] ? '' : `${x.mois}/`}">${enMots(x.mois)}</a></li>`).join('')}</ul>`}`
  return {
    loc,
    chemin: `${loc}index.html`,
    contenu: gabaritDePage({
      chemin: loc,
      racine,
      titre: `Les nouveautés ${duMois(m.mois)}, par région — Mousse de Poche`,
      description: `Brasseries artisanales, ${enMots(m.mois)} : ${comptes.join(', ')}.`,
      corps,
    }),
  }
}

/** Une page par mois qui a quelque chose à dire ; `loc` sert au plan du site. */
export function pagesDesNouveautes(mois: readonly Mois[]): { chemin: string; contenu: string; loc: string }[] {
  return mois.map((m) => pageDuMois(m, mois))
}
