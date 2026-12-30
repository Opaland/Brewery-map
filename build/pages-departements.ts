import { readFile } from 'node:fs/promises'
import path from 'node:path'
import liste from '@etalab/decoupage-administratif/data/departements.json'
import type { Plugin } from 'vite'
import { nouveautesDuDepot } from './nouveautes.ts'
import { enActivite } from '../src/core/activite.ts'
import { CATEGORIES, ORDRE_CATEGORIES } from '../src/core/categories.ts'
import { libelleVerification, lienTelephone, phraseConfiance } from '../src/core/fiche.ts'
import { DOSSIER_DE_LA_COUVERTURE } from '../src/core/couverture.ts'
import { dateDesDonnees, DOSSIER_DES_DONNEES } from '../src/core/donnees-ouvertes.ts'
import { formaterCreneaux, grillesAMontrer, JOURS, libellePeriode, phraseFermeture, type Bloc } from '../src/core/horaires.ts'
import { ADRESSE_PUBLIQUE, cheminDeBrasserie, donneesStructurees, gabaritDePage, identifiantDAdresse, ligneEnAnglais, luSur, pastilleDeCategorie } from '../src/core/pages.ts'
import { lienDeFiche } from '../src/core/partage.ts'
import { regionConnue } from '../src/core/regions.ts'
import type { FichierOsm } from '../src/core/osm-france.ts'
import type { Brasserie } from '../src/core/schema.ts'

/**
 * Une page par département, lisible sans JavaScript (S432). Le site n'avait
 * qu'une page, vide pour un robot : aucun nom de brasserie n'y était écrit.
 * Ces pages ne disent que ce que l'application affiche déjà, tiré de
 * `data/breweries.json` validé par le build (§0, §6quater) : aucun chiffre
 * ni texte n'y est ajouté à la main.
 *
 * Chaque fiche renvoie à sa page (`brasseries/<id>/`, S411,
 * `src/core/pages.ts`) ; le lien qui ouvre la fiche dans l'application est
 * celui du partage (`lienDeFiche`, S27).
 */

/**
 * L'adresse publique du site. Les adresses absolues (`canonical`, plan du
 * site) en ont besoin ; `index.html` l'écrit aussi (`og:url`), et
 * `tests/unit/pages-departements.test.ts` les tient d'accord (§4ter).
 */
export const ORIGINE_PUBLIEE = ADRESSE_PUBLIQUE

/** Le dossier des pages, sous la racine du site. */
export const DOSSIER = 'departements'

const NOMS: ReadonlyMap<string, string> = new Map((liste as readonly { code: string; nom: string }[]).map((d) => [d.code, d.nom]))

/** Un code que le Code officiel géographique ne connaît pas reste au sommaire, en dernier. */
const SANS_REGION = 'Autres'

/** Les départements d'une page, par région (S645), dans l'ordre alphabétique des régions. */
export function parRegion(codes: readonly string[]): Map<string, string[]> {
  const groupes = new Map<string, string[]>()
  for (const code of codes) {
    const region = regionConnue(code) ?? SANS_REGION
    groupes.set(region, [...(groupes.get(region) ?? []), code])
  }
  const rang = (region: string) => (region === SANS_REGION ? 1 : 0)
  return new Map([...groupes.entries()].sort(([a], [b]) => rang(a) - rang(b) || a.localeCompare(b, 'fr')))
}

/** « Rhône (69) » ; le code seul si le Code officiel géographique ne le connaît pas. */
export function nomDuDepartement(code: string): string {
  const nom = NOMS.get(code)
  return nom === undefined ? code : `${nom} (${code})`
}

/** Tout texte venu des données passe ici avant d'entrer dans une page. */
export function echapper(texte: string): string {
  return texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

/** Un bloc JSON-LD ne peut ni fermer sa balise, ni en ouvrir une. */
export function jsonPourBalise(valeur: unknown): string {
  return JSON.stringify(valeur).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
}

/** Les fiches en activité, par département, communes puis noms dans l'ordre alphabétique français. */
export function parDepartement(fiches: readonly Brasserie[]): Map<string, Brasserie[]> {
  const groupes = new Map<string, Brasserie[]>()
  for (const b of fiches) {
    // Décision #35 : une fiche fermée ne paraît que cherchée par son nom.
    if (!enActivite(b)) continue
    groupes.set(b.d, [...(groupes.get(b.d) ?? []), b])
  }
  for (const groupe of groupes.values()) groupe.sort((a, b) => a.c.localeCompare(b.c, 'fr') || a.n.localeCompare(b.n, 'fr'))
  return new Map([...groupes.entries()].sort(([a], [b]) => a.localeCompare(b)))
}

interface Page {
  /** Chemin sous la racine du site, sans barre au début : `departements/69/index.html`. */
  chemin: string
  contenu: string
}

function horaires(blocs: readonly Bloc[]): string {
  return blocs
    .map((bloc) => {
      const fermeture = phraseFermeture(bloc)
      const nature = bloc.nature === 'accueil' ? 'Accueil du public' : 'Vente'
      const periode = bloc.periode === undefined ? '' : ` (${libellePeriode(bloc.periode)})`
      const jours = JOURS.filter((j) => bloc[j.cle] !== undefined)
        .map((j) => `${j.nom} : ${formaterCreneaux(bloc[j.cle])}`)
        .join(' ; ')
      const remarque = bloc.remarque === undefined ? '' : ` Remarque : ${bloc.remarque}`
      const jusquau = bloc.jusquau === undefined ? '' : ` D’après la source, jusqu’au ${libelleVerification(bloc.jusquau)}.`
      // La source et la date du bloc, pas celles de la fiche : elles diffèrent souvent (revue adverse S432).
      const lu = ` <span class="douce">Horaires lus le ${echapper(libelleVerification(bloc.verifieLe))} · <a href="${echapper(bloc.source)}" rel="noopener nofollow">leur source</a></span>`
      if (fermeture !== undefined) return `<p>${echapper(fermeture)}${echapper(remarque)}${echapper(jusquau)}${lu}</p>`
      return `<p><strong>${echapper(nature + periode)} :</strong> ${echapper(jours === '' ? 'jours non précisés' : jours)}.${echapper(remarque)}${echapper(jusquau)}${lu}</p>`
    })
    .join('\n')
}

function article(b: Brasserie): string {
  const lien = lienDeFiche(ORIGINE_PUBLIEE, b.n).replace(ORIGINE_PUBLIEE, '../../')
  const titreNote = b.cat === 0 ? 'Pourquoi' : 'Ce que dit la source'
  const lignes = [
    `<h3><a href="${echapper(lien)}">${echapper(b.n)}</a></h3>`,
    // La confiance dans les mots de la fiche (S320) : la catégorie seule affirmait plus qu'elle (revue adverse S432).
    `<p>${pastilleDeCategorie(b.cat)}<strong>${echapper(CATEGORIES[b.cat])}</strong>${b.cat === 0 ? '' : ` · ${echapper(phraseConfiance(b, 'fr'))}`}</p>`,
    `<p>${echapper(b.addr)}</p>`,
    // Appeler d'un toucher (S720, #466), comme sur la page de la brasserie, source comprise.
    b.contact?.tel === undefined ? '' : `<p><a class="appeler" href="${echapper(lienTelephone(b.contact.tel))}">Appeler ${echapper(b.contact.tel)}</a>${luSur(b)}</p>`,
    b.horaires === undefined ? '' : horaires(grillesAMontrer(b.horaires, new Date())),
    `<p><strong>${titreNote} :</strong> ${echapper(b.note)}</p>`,
    `<p class="douce">${b.verifieLe === undefined ? 'Date de vérification non renseignée' : `Vérifiée le ${echapper(libelleVerification(b.verifieLe))}`}${
      b.src === '' ? '' : ` · <a href="${echapper(b.src)}" rel="noopener nofollow">Source</a>`
    } · <a href="../../${echapper(cheminDeBrasserie(b))}">Sa page</a></p>`,
  ]
  return `<article>\n${lignes.filter((l) => l !== '').join('\n')}\n</article>`
}

/**
 * « 24 brasseries : 10 où acheter et consommer sur place, … » : les comptes de la
 * page, dans l'ordre des catégories. Les catégories de confiance faible se
 * disent avant eux (S806, #630) : c'est la description que montre un moteur,
 * qui en coupe la fin.
 */
export function resume(fiches: readonly Brasserie[]): string {
  const parts = ORDRE_CATEGORIES.map((cat) => ({ cat, n: fiches.filter((b) => b.cat === cat).length }))
    .filter(({ n }) => n > 0)
    .map(({ cat, n }) => `${String(n)} « ${CATEGORIES[cat]} »`)
  const total = fiches.length === 1 ? '1 brasserie artisanale' : `${String(fiches.length)} brasseries artisanales`
  const probables = fiches.filter((b) => b.cat !== 0 && b.conf === 'faible').length
  const reserve = probables === 0 ? '' : `, ${probables === fiches.length ? '' : `dont ${String(probables)} `}où ce qu’on peut faire est probable, pas établi par la source`
  return `${total}${reserve} : ${parts.join(', ')}.`
}

/**
 * À partir de combien de communes la page d'un département commence par
 * leur sommaire (S484, #470). Un seuil de présentation, tranché au jugement
 * (CLAUDE.md §2) : en dessous, la page tient en quelques écrans et le repli
 * ne ferait qu'ajouter une ligne. Écartés : un sommaire partout (une ligne
 * de plus sur les pages d'une ou deux communes), un seuil sur la hauteur de
 * la page (elle dépend de l'écran, que le build ne connaît pas).
 */
export const SEUIL_DU_SOMMAIRE = 6

/** L'ancre du sommaire. Sans préfixe `c-` : aucune commune ne peut la prendre. */
const ANCRE_DU_SOMMAIRE = 'communes'

/**
 * « Saint-Étienne » → `c-saint-etienne` : l'ancre du titre d'une commune,
 * sans rien à échapper. Par la fonction des adresses de brasserie (§4ter) :
 * écrite ici une seconde fois, elle coupait « Vandœuvre » en `vand-uvre`
 * (revue adverse S484).
 */
function ancreDeCommune(commune: string): string {
  const mots = identifiantDAdresse(commune)
  return `c-${mots === '' ? 'commune' : mots}`
}

/** Une ancre par commune de la page ; deux noms qui donnent la même (« Saint-Étienne », « Saint Etienne ») reçoivent un numéro. */
function ancresDesCommunes(communes: readonly string[]): Map<string, string> {
  const prises = new Set<string>()
  const ancres = new Map<string, string>()
  for (const commune of communes) {
    const base = ancreDeCommune(commune)
    let ancre = base
    for (let n = 2; prises.has(ancre); n++) ancre = `${base}-${String(n)}`
    prises.add(ancre)
    ancres.set(commune, ancre)
  }
  return ancres
}

/**
 * Un repli natif : il s'ouvre sans JavaScript, et la première brasserie
 * reste près du haut de la page (35 liens de 44 px, dépliés d'office,
 * la repousseraient de plusieurs écrans sur téléphone).
 */
function sommaireDesCommunes(communes: ReadonlyMap<string, readonly Brasserie[]>, ancres: ReadonlyMap<string, string>): string {
  if (communes.size < SEUIL_DU_SOMMAIRE) return ''
  const liens = [...communes.entries()].map(
    ([commune, liste]) =>
      // « 2 brasseries », pas « 2 » : à côté de « (35) », qui compte des communes, le chiffre seul faisait hésiter (Marie, S484).
      `<li><a href="#${ancres.get(commune) ?? ''}">${echapper(commune)}</a> <span class="douce">· ${liste.length === 1 ? '1 brasserie' : `${String(liste.length)} brasseries`}</span></li>`,
  )
  return `<details class="sommaire" id="${ANCRE_DU_SOMMAIRE}">\n<summary>Aller à une commune (${String(communes.size)})</summary>\n<ul class="colonnes">\n${liens.join('\n')}\n</ul>\n</details>`
}

/** Une liste de départements, chacun avec son nombre de brasseries ; `vers` précède le code dans l'adresse. */
function listeDesDepartements(groupes: readonly (readonly [string, readonly Brasserie[]])[], vers: string): string {
  const lignes = groupes.map(([code, g]) => `<li><a href="${vers}${code}/">${echapper(nomDuDepartement(code))}</a> <span class="douce">· ${String(g.length)}</span></li>`)
  return `<ul class="colonnes">\n${lignes.join('\n')}\n</ul>`
}

/** Les autres départements de la région (S700) ; rien quand il n'y en a pas. */
function ailleursEnRegion(code: string, groupes: ReadonlyMap<string, readonly Brasserie[]>): string {
  const region = regionConnue(code)
  const autres = [...groupes].filter(([c]) => c !== code && region !== undefined && regionConnue(c) === region)
  return region === undefined || autres.length === 0 ? '' : `<h2>Ailleurs en région ${echapper(region)}</h2>\n${listeDesDepartements(autres, '../')}`
}

function pageDuDepartement(code: string, fiches: readonly Brasserie[], groupes: ReadonlyMap<string, readonly Brasserie[]>, avecOsm: boolean): Page {
  const nom = nomDuDepartement(code)
  const communes = new Map<string, Brasserie[]>()
  for (const b of fiches) communes.set(b.c, [...(communes.get(b.c) ?? []), b])
  const ancres = ancresDesCommunes([...communes.keys()])
  const corps = [
    `<h1>Brasseries artisanales : ${echapper(nom)}</h1>`,
    `<p>${echapper(resume(fiches))} Pour chacune : ce qu’on peut y faire, son adresse, ses horaires quand une source les dit, et ce que dit la source quand il y en a une.</p>`,
    // L'application en compte davantage (46 contre 39 dans le Rhône) : la page dit pourquoi (S720, #549).
    // Sept départements n'en ont aucun : la phrase y laissait croire à d'autres brasseries (revue adverse S720).
    avecOsm ? '<p class="douce">Les points OpenStreetMap non vérifiés, que l’application ajoute à sa liste, ne sont pas comptés ici.</p>' : '',
    // `?dep=` : l'application s'ouvre sur ce département, pas sur son départ par défaut (S466, #466).
    // « Ce département », pas « ces brasseries » : l'application y ajoute les points
    // OpenStreetMap non vérifiés, 32 pour 25 dans le Morbihan (Marie, S466).
    `<p><a class="bouton" href="../../?dep=${code}">Ouvrir ce département dans l’application : la carte, et ce qui est ouvert maintenant</a></p>`,
    ligneEnAnglais(`../../?dep=${code}`),
    sommaireDesCommunes(communes, ancres),
    ...[...communes.entries()].map(
      ([commune, liste]) =>
        `<section>\n<h2 id="${ancres.get(commune) ?? ''}">${echapper(commune)}</h2>\n${liste.map(article).join('\n')}${
          // Arrivée par le sommaire au milieu d'une longue page, rien ne ramenait à la liste (Marie, S484).
          communes.size < SEUIL_DU_SOMMAIRE ? '' : `\n<p class="douce"><a href="#${ANCRE_DU_SOMMAIRE}">Revenir à la liste des communes</a></p>`
        }\n</section>`,
    ),
    ailleursEnRegion(code, groupes),
  ]
    .filter((l) => l !== '')
    .join('\n')
  const etablies = fiches.filter((b) => b.cat !== 0)
  return {
    chemin: `${DOSSIER}/${code}/index.html`,
    contenu: gabaritDePage({
      titre: `Brasseries artisanales : ${nom} — Mousse de Poche`,
      description: `${nom} : ${resume(fiches)} Où acheter, où boire sur place, et ce que dit la source.`,
      chemin: `${DOSSIER}/${code}/`,
      racine: '../../',
      corps,
      // Les seules fiches dont la catégorie est établie : « À confirmer » n'affirme rien à un moteur.
      ...(etablies.length === 0
        ? {}
        : {
            donnees: {
              '@context': 'https://schema.org',
              '@type': 'ItemList',
              name: `Brasseries artisanales : ${nom}`,
              itemListElement: etablies.map((b, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                // La donnée de la page de la brasserie, sans son contexte (S728, #466, §4ter).
                item: { ...donneesStructurees(b, `${ORIGINE_PUBLIEE}${cheminDeBrasserie(b)}`), '@context': undefined },
              })),
            },
          }),
    }),
  }
}

function pageIndex(groupes: ReadonlyMap<string, readonly Brasserie[]>): Page {
  const total = [...groupes.values()].reduce((s, g) => s + g.length, 0)
  const nombre = (code: string) => groupes.get(code)?.length ?? 0
  // Un repli par région (S645, #466) : la liste nue faisait six écrans de
  // téléphone. Écartés : des titres, qui l'allongeaient encore ; un seul repli.
  const blocs = [...parRegion([...groupes.keys()]).entries()].map(([region, codes]) => {
    const brasseries = codes.reduce((s, c) => s + nombre(c), 0)
    // Espace insécable : le nombre ne quitte pas son mot en fin de ligne.
    const compte = `${String(brasseries)}\u00a0${brasseries === 1 ? 'brasserie' : 'brasseries'}`
    const lignes = codes.map((code) => `<li><a href="${code}/">${echapper(nomDuDepartement(code))}</a> <span class="douce">· ${String(nombre(code))}</span></li>`)
    return `<details class="sommaire">\n<summary>${echapper(region)} <span class="douce">· ${compte}</span></summary>\n<ul class="colonnes">\n${lignes.join('\n')}\n</ul>\n</details>`
  })
  const corps = [
    '<h1>Les brasseries artisanales, département par département</h1>',
    `<p>${String(total)} brasseries dans ${String(groupes.size)} départements. Pour chacune, Mousse de Poche dit si l’on peut y acheter, y boire sur place, ou si ce n’est pas encore établi.</p>`,
    '<p><a class="bouton" href="../">Voir la carte et ce qui est ouvert maintenant</a></p>',
    '<h2>Choisir sa région</h2>',
    ...blocs,
    `<p class="douce"><a href="../${DOSSIER_DE_LA_COUVERTURE}/">Ce que la carte sait, département par département</a> : pour combien de brasseries les horaires, le téléphone et les bières sont connus.</p>`,
  ].join('\n')
  return {
    chemin: `${DOSSIER}/index.html`,
    contenu: gabaritDePage({
      titre: 'Brasseries artisanales de France, par département — Mousse de Poche',
      description: `${String(total)} brasseries artisanales dans ${String(groupes.size)} départements : où acheter, où boire sur place, et ce que dit la source.`,
      chemin: `${DOSSIER}/`,
      racine: '../',
      corps,
    }),
  }
}

/** La date la plus récente d'un groupe de fiches, pour le plan du site ; rien si aucune n'est datée. */
function derniereVerification(fiches: readonly Brasserie[]): string | undefined {
  return fiches.map((b) => b.verifieLe).filter((d): d is string => d !== undefined).sort().at(-1)
}

/** Les pages et le plan du site, d'après les fiches : une fonction pure, que les tests lisent sans build. */
export function pagesDepartements(fiches: readonly Brasserie[], nouveautes: readonly { loc: string }[] = [], departementsOsm: ReadonlySet<string> = new Set()): Page[] {
  const groupes = parDepartement(fiches)
  const pages = [pageIndex(groupes), ...[...groupes.entries()].map(([code, g]) => pageDuDepartement(code, g, groupes, departementsOsm.has(code)))]
  const adresses = [
    { loc: ORIGINE_PUBLIEE, date: derniereVerification(fiches) },
    { loc: `${ORIGINE_PUBLIEE}${DOSSIER}/`, date: derniereVerification(fiches) },
    ...[...groupes.entries()].map(([code, g]) => ({ loc: `${ORIGINE_PUBLIEE}${DOSSIER}/${code}/`, date: derniereVerification(g) })),
    // La couverture (S406).
    { loc: `${ORIGINE_PUBLIEE}${DOSSIER_DE_LA_COUVERTURE}/`, date: derniereVerification(fiches) },
    // Les données ouvertes (S408).
    { loc: `${ORIGINE_PUBLIEE}${DOSSIER_DES_DONNEES}/`, date: dateDesDonnees(fiches) },
    // Les nouveautés, mois par mois (S617).
    ...nouveautes.map((n) => ({ loc: `${ORIGINE_PUBLIEE}${n.loc}`, date: undefined })),
    // Une page par fiche (S411), fermées comprises : leur page le dit.
    ...fiches.map((b) => ({ loc: `${ORIGINE_PUBLIEE}${cheminDeBrasserie(b)}`, date: b.verifieLe })),
  ]
  const plan = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${adresses.map(({ loc, date }) => `<url><loc>${echapper(loc)}</loc>${date === undefined ? '' : `<lastmod>${date}</lastmod>`}</url>`).join('\n')}
</urlset>
`
  return [...pages, { chemin: 'sitemap.xml', contenu: plan }]
}

export function pagesParDepartement(): Plugin {
  return {
    name: 'mousse-pages-departements',
    apply: 'build',
    async generateBundle() {
      // Le même fichier que l'application, que `validerDonnees` a déjà fait
      // échouer s'il était invalide (§6quater).
      const fiches = JSON.parse(await readFile(path.resolve('data/breweries.json'), 'utf8')) as Brasserie[]
      const osm = JSON.parse(await readFile(path.resolve('src/donnees-osm/brasseries-osm.json'), 'utf8')) as FichierOsm
      const departementsOsm = new Set(osm.brasseries.map((point) => point[3]))
      for (const page of pagesDepartements(fiches, nouveautesDuDepot(fiches), departementsOsm)) this.emitFile({ type: 'asset', fileName: page.chemin, source: page.contenu })
    },
  }
}
