import { readFile } from 'node:fs/promises'
import path from 'node:path'
import liste from '@etalab/decoupage-administratif/data/departements.json'
import type { Plugin } from 'vite'
import { enActivite } from '../src/core/activite.ts'
import { CATEGORIES, ORDRE_CATEGORIES } from '../src/core/categories.ts'
import { libelleVerification, phraseConfiance } from '../src/core/fiche.ts'
import { formaterCreneaux, JOURS, libellePeriode, type Bloc } from '../src/core/horaires.ts'
import { ADRESSE_PUBLIQUE, cheminDeBrasserie, gabaritDePage } from '../src/core/pages.ts'
import { lienDeFiche } from '../src/core/partage.ts'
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
      const nature = bloc.nature === 'accueil' ? 'Accueil du public' : 'Vente'
      const periode = bloc.periode === undefined ? '' : ` (${libellePeriode(bloc.periode)})`
      const jours = JOURS.filter((j) => bloc[j.cle] !== undefined)
        .map((j) => `${j.nom} : ${formaterCreneaux(bloc[j.cle])}`)
        .join(' ; ')
      const remarque = bloc.remarque === undefined ? '' : ` Remarque : ${bloc.remarque}`
      const jusquau = bloc.jusquau === undefined ? '' : ` D’après la source, jusqu’au ${libelleVerification(bloc.jusquau)}.`
      // La source et la date du bloc, pas celles de la fiche : elles diffèrent souvent (revue adverse S432).
      const lu = ` <span class="douce">Horaires lus le ${echapper(libelleVerification(bloc.verifieLe))} · <a href="${echapper(bloc.source)}" rel="noopener nofollow">leur source</a></span>`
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
    `<p><strong>${echapper(CATEGORIES[b.cat])}</strong>${b.cat === 0 ? '' : ` · ${echapper(phraseConfiance(b, 'fr'))}`}</p>`,
    `<p>${echapper(b.addr)}</p>`,
    b.horaires === undefined ? '' : horaires(b.horaires),
    `<p><strong>${titreNote} :</strong> ${echapper(b.note)}</p>`,
    `<p class="douce">${b.verifieLe === undefined ? 'Date de vérification non renseignée' : `Vérifiée le ${echapper(libelleVerification(b.verifieLe))}`}${
      b.src === '' ? '' : ` · <a href="${echapper(b.src)}" rel="noopener nofollow">Source</a>`
    } · <a href="../../${echapper(cheminDeBrasserie(b.n))}">Sa page</a></p>`,
  ]
  return `<article>\n${lignes.filter((l) => l !== '').join('\n')}\n</article>`
}

/** « 24 brasseries : 10 où acheter et consommer sur place, … » : les comptes de la page, dans l'ordre des catégories. */
export function resume(fiches: readonly Brasserie[]): string {
  const parts = ORDRE_CATEGORIES.map((cat) => ({ cat, n: fiches.filter((b) => b.cat === cat).length }))
    .filter(({ n }) => n > 0)
    .map(({ cat, n }) => `${String(n)} « ${CATEGORIES[cat]} »`)
  const total = fiches.length === 1 ? '1 brasserie artisanale' : `${String(fiches.length)} brasseries artisanales`
  return `${total} : ${parts.join(', ')}.`
}

function pageDuDepartement(code: string, fiches: readonly Brasserie[]): Page {
  const nom = nomDuDepartement(code)
  const communes = new Map<string, Brasserie[]>()
  for (const b of fiches) communes.set(b.c, [...(communes.get(b.c) ?? []), b])
  const corps = [
    `<h1>Brasseries artisanales : ${echapper(nom)}</h1>`,
    `<p>${echapper(resume(fiches))} Pour chacune : ce qu’on peut y faire, son adresse, ses horaires quand une source les dit, et ce que dit la source quand il y en a une.</p>`,
    // `?dep=` : l'application s'ouvre sur ce département, pas sur son départ par défaut (S466, #466).
    // « Ce département », pas « ces brasseries » : l'application y ajoute les points
    // OpenStreetMap non vérifiés, 32 pour 25 dans le Morbihan (Marie, S466).
    `<p><a class="bouton" href="../../?dep=${code}">Ouvrir ce département dans l’application : la carte, et ce qui est ouvert maintenant</a></p>`,
    ...[...communes.entries()].map(([commune, liste]) => `<section>\n<h2>${echapper(commune)}</h2>\n${liste.map(article).join('\n')}\n</section>`),
  ].join('\n')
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
                item: { '@type': 'Brewery', name: b.n, address: b.addr, url: `${ORIGINE_PUBLIEE}${cheminDeBrasserie(b.n)}` },
              })),
            },
          }),
    }),
  }
}

function pageIndex(groupes: ReadonlyMap<string, readonly Brasserie[]>): Page {
  const total = [...groupes.values()].reduce((s, g) => s + g.length, 0)
  const lignes = [...groupes.entries()].map(
    ([code, fiches]) => `<li><a href="${code}/">${echapper(nomDuDepartement(code))}</a> <span class="douce">· ${String(fiches.length)}</span></li>`,
  )
  const corps = [
    '<h1>Les brasseries artisanales, département par département</h1>',
    `<p>${String(total)} brasseries dans ${String(groupes.size)} départements. Pour chacune, Mousse de Poche dit si l’on peut y acheter, y boire sur place, ou si ce n’est pas encore établi.</p>`,
    '<p><a class="bouton" href="../">Voir la carte et ce qui est ouvert maintenant</a></p>',
    `<ul class="colonnes">\n${lignes.join('\n')}\n</ul>`,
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
export function pagesDepartements(fiches: readonly Brasserie[]): Page[] {
  const groupes = parDepartement(fiches)
  const pages = [pageIndex(groupes), ...[...groupes.entries()].map(([code, g]) => pageDuDepartement(code, g))]
  const adresses = [
    { loc: ORIGINE_PUBLIEE, date: derniereVerification(fiches) },
    { loc: `${ORIGINE_PUBLIEE}${DOSSIER}/`, date: derniereVerification(fiches) },
    ...[...groupes.entries()].map(([code, g]) => ({ loc: `${ORIGINE_PUBLIEE}${DOSSIER}/${code}/`, date: derniereVerification(g) })),
    // Une page par fiche (S411), fermées comprises : leur page le dit.
    ...fiches.map((b) => ({ loc: `${ORIGINE_PUBLIEE}${cheminDeBrasserie(b.n)}`, date: b.verifieLe })),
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
      for (const page of pagesDepartements(fiches)) this.emitFile({ type: 'asset', fileName: page.chemin, source: page.contenu })
    },
  }
}
