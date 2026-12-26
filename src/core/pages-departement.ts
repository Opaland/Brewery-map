import { CATEGORIES, ORDRE_CATEGORIES } from './categories'
import { NOMS_DEPARTEMENTS } from './departements'
import { lienTelephone } from './fiche'
import { lienDeFiche } from './partage'
import type { Brasserie } from './schema'
import { ADRESSE_DU_SITE } from './site'

/**
 * Les pages par département (S411, #380 première partie) : du HTML écrit au
 * build depuis `data/breweries.json`, lisible sans JavaScript, pour qu'un
 * moteur de recherche trouve autre chose qu'une page vide. Aucune ne charge
 * de script ; chacune mène à l'application.
 *
 * Ce qu'elles ne disent pas, exprès :
 * - les fiches fermées (elles restent trouvables par leur nom dans
 *   l'application, décision #35) ;
 * - les points de la couche OpenStreetMap, que personne n'a vérifiés ;
 * - les horaires : la grille a des saisons, des dates de fin et des fériés,
 *   et une traduction approchée en `openingHoursSpecification` serait une
 *   donnée inventée (§0). L'application les dit, avec leurs réserves.
 */
export interface FichierStatique {
  /** Chemin dans `dist/`, sans « / » en tête. */
  chemin: string
  contenu: string
}

export const CHEMIN_SOMMAIRE = 'd/index.html'
export const CHEMIN_STYLE = 'd/pages.css'
export const CHEMIN_SITEMAP = 'sitemap.xml'

export function cheminDeLaPage(code: string): string {
  return `d/${code}/index.html`
}

/**
 * La politique de sécurité de ces pages : rien ne s'exécute, rien ne part
 * hors du site. Le bloc JSON-LD est une donnée (`application/ld+json`), pas
 * un script : la politique ne le concerne pas, et un test l'ouvre dans un
 * navigateur pour le voir (`tests/e2e/pages-departement.spec.ts`).
 */
export const POLITIQUE_DES_PAGES = "default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'"

const MENTION = 'L’abus d’alcool est dangereux pour la santé, à consommer avec modération.'

/** Tout texte lu dans `data/` passe par ici avant d'entrer dans une page. */
export function echapper(texte: string): string {
  return texte
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/**
 * Du JSON dans un bloc `<script>` : `<`, `>` et `&` écrits en échappements
 * Unicode, pour qu'aucun nom ne puisse refermer le bloc (`</script>`) ni
 * ouvrir un commentaire HTML. `JSON.parse` rend le texte d'origine.
 */
function jsonPourBalise(donnees: unknown): string {
  return JSON.stringify(donnees).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e').replaceAll('&', '\\u0026')
}

const ouvertes = (fiches: readonly Brasserie[]) => fiches.filter((b) => b.fermee === undefined)

/**
 * Par commune, puis par nom : qui arrive d'un moteur cherche « près de
 * Quimper », pas un nom ; et un tri par nom range presque tout sous
 * « Brasserie » (revue du 26/12).
 */
function parCommune(a: Brasserie, b: Brasserie): number {
  return a.c.localeCompare(b.c, 'fr') || a.n.localeCompare(b.n, 'fr')
}

/**
 * « 2A route de Lyon, 69530 Brignais » : la voie et le code postal, quand
 * l'adresse finit par un code postal et une commune. Rien n'est deviné :
 * une adresse d'une autre forme reste entière.
 */
export function decouperAdresse(adresse: string): { voie?: string; codePostal?: string } {
  const m = /^(.*?),?\s*(\d{5})\s+\S.*$/.exec(adresse)
  if (m?.[2] === undefined) return {}
  const voie = (m[1] ?? '').trim()
  return { ...(voie === '' ? {} : { voie }), codePostal: m[2] }
}

/** Les départements qui ont au moins une fiche non fermée, dans l'ordre des codes. */
export function departementsCouverts(fiches: readonly Brasserie[]): string[] {
  return [...new Set(ouvertes(fiches).map((b) => b.d))].sort()
}

/** « Rhône (69) », ou le code seul s'il est inconnu du Code officiel géographique. */
function nomDuDepartement(code: string): string {
  const nom = NOMS_DEPARTEMENTS[code]
  return nom === undefined ? code : `${nom} (${code})`
}

function compte(n: number): string {
  return `${String(n)} ${n > 1 ? 'brasseries' : 'brasserie'}`
}

/**
 * « 7 où boire sur place, 4 où acheter seulement, 8 à confirmer » : ce que
 * la personne cherche, compté, plutôt que le seul total (revue du 26/12).
 * Les catégories viennent de leurs codes (`categories.ts`) : 1 et 4 pour
 * boire sur place, 2 pour acheter, 3 sans vente, 0 à confirmer.
 */
function repartition(fiches: readonly Brasserie[]): string {
  const n = (codes: readonly number[]) => fiches.filter((b) => codes.includes(b.cat)).length
  return [
    [n([1, 4]), 'où boire sur place'],
    [n([2]), 'où acheter seulement'],
    [n([3]), 'sans vente au public'],
    [n([0]), 'à confirmer'],
  ]
    .filter(([nombre]) => nombre !== 0)
    .map(([nombre, quoi]) => `${String(nombre)} ${String(quoi)}`)
    .join(', ')
}

function entete(titre: string, description: string, chemin: string, racine: string, style: string): string {
  const canonique = `${ADRESSE_DU_SITE}${chemin.replace(/index\.html$/, '')}`
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta http-equiv="Content-Security-Policy" content="${POLITIQUE_DES_PAGES}" />
<title>${echapper(titre)}</title>
<meta name="description" content="${echapper(description)}" />
<link rel="canonical" href="${canonique}" />
<meta name="color-scheme" content="light dark" />
<meta name="theme-color" content="#7a3410" />
<link rel="icon" href="${racine}icon.svg" type="image/svg+xml" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Mousse de Poche" />
<meta property="og:title" content="${echapper(titre)}" />
<meta property="og:description" content="${echapper(description)}" />
<meta property="og:url" content="${canonique}" />
<meta property="og:locale" content="fr_FR" />
<meta property="og:image" content="${ADRESSE_DU_SITE}og.jpg" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="stylesheet" href="${style}" />
`
}

function pied(racine: string): string {
  return `<footer>
<p>Fiches : Mousse de Poche, licence ODbL 1.0. Chaque fiche dit sa source, ou qu’elle n’en a pas encore.</p>
<p>${MENTION}</p>
<p><a href="${racine}">Mousse de Poche</a> : sans compte, sans traceur, consultable hors connexion.</p>
</footer>
`
}

function ligne(b: Brasserie): string {
  const lien = `../../#fiche=${encodeURIComponent(b.n)}`
  // La voie seule quand l'adresse se découpe : la commune est déjà dite.
  const { voie, codePostal } = decouperAdresse(b.addr)
  const texte = codePostal === undefined ? (b.addr === b.c ? undefined : b.addr) : voie
  const adresse = texte === undefined ? '' : ` <span class="adresse">${echapper(texte)}</span>`
  const horaires = b.horaires === undefined ? '' : ' <span class="horaires">Horaires connus : l’application dit si c’est ouvert.</span>'
  const tel =
    b.contact?.tel === undefined
      ? ''
      : ` <a class="tel" href="${echapper(lienTelephone(b.contact.tel))}">Appeler le ${echapper(b.contact.tel)}</a>`
  return `<li><span class="commune">${echapper(b.c)}</span> <a class="nom" href="${echapper(lien)}">${echapper(b.n)}</a>${adresse}${horaires}${tel}</li>`
}

function donneesStructurees(b: Brasserie): Record<string, unknown> {
  const { voie, codePostal } = decouperAdresse(b.addr)
  // Sans code postal reconnu, l'adresse reste entière, sauf si elle n'est que la commune.
  const rue = codePostal === undefined ? (b.addr === b.c ? undefined : b.addr) : voie
  return {
    '@type': 'Brewery',
    name: b.n,
    // Le site de la brasserie quand il est connu ; sinon sa fiche. Un moteur
    // ignore le fragment : la fiche ne distingue une brasserie d'une autre
    // qu'à la page par brasserie (#380, après #192).
    url: b.contact?.site ?? lienDeFiche(ADRESSE_DU_SITE, b.n),
    address: {
      '@type': 'PostalAddress',
      ...(rue === undefined ? {} : { streetAddress: rue }),
      ...(codePostal === undefined ? {} : { postalCode: codePostal }),
      addressLocality: b.c,
      addressCountry: 'FR',
    },
    // Seulement un point à l'adresse : le centre d'une commune n'est pas
    // l'emplacement d'un lieu (docs/PRECISION.md).
    ...(b.coordPrecision === 'address'
      ? { geo: { '@type': 'GeoCoordinates', latitude: b.lat, longitude: b.lon } }
      : {}),
    ...(b.contact?.tel === undefined ? {} : { telephone: lienTelephone(b.contact.tel).replace(/^tel:/, '') }),
  }
}

export function pageDuDepartement(code: string, fiches: readonly Brasserie[]): string {
  const siennes = ouvertes(fiches)
    .filter((b) => b.d === code)
    .sort(parCommune)
  const nom = nomDuDepartement(code)
  const titre = `Brasseries artisanales : ${nom} — Mousse de Poche`
  const resume = `${compte(siennes.length)} : ${repartition(siennes)}.`
  const description = `Brasseries artisanales, ${nom} : ${repartition(siennes)}. Adresses, téléphones, et une carte consultable hors connexion.`
  const sections = ORDRE_CATEGORIES.map((cat) => {
    const lignes = siennes.filter((b) => b.cat === cat)
    if (lignes.length === 0) return ''
    const aide =
      cat === 0
        ? '\n<p class="aide">Rien n’établit encore si l’on peut y acheter ou y boire sur place : la fiche dit pourquoi.</p>'
        : ''
    return `<section>
<h2>${echapper(CATEGORIES[cat])} <span class="nombre">(${String(lignes.length)})</span></h2>${aide}
<ul>
${lignes.map(ligne).join('\n')}
</ul>
</section>
`
  }).join('')
  const donnees = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Brasseries artisanales : ${nom}`,
    numberOfItems: siennes.length,
    itemListElement: siennes.map((b, i) => ({ '@type': 'ListItem', position: i + 1, item: donneesStructurees(b) })),
  }
  return `${entete(titre, description, cheminDeLaPage(code), '../../', '../pages.css')}<script type="application/ld+json">${jsonPourBalise(donnees)}</script>
</head>
<body>
<header>
<p class="marque"><a href="../../">Mousse de Poche</a></p>
<h1>${echapper(nom)} : brasseries artisanales</h1>
<p>${echapper(resume)}</p>
<p><a class="bouton" href="../../?dep=${echapper(code)}">Ouvrir ce département dans l’application</a></p>
<p class="aide">Carte, horaires, « ouvert maintenant », itinéraire et carnet de visites sont dans l’application. Touchez un nom pour ouvrir sa fiche : source, date de lecture, et ce qui reste à confirmer.</p>
</header>
<main>
${sections}</main>
<nav aria-label="Autres départements"><p><a href="../">Tous les départements</a></p></nav>
${pied('../../')}</body>
</html>
`
}

export function sommaire(fiches: readonly Brasserie[]): string {
  const codes = departementsCouverts(fiches)
  const total = ouvertes(fiches).length
  const titre = 'Brasseries artisanales par département — Mousse de Poche'
  const description = `${compte(total)} artisanales dans ${String(codes.length)} départements : ${repartition(ouvertes(fiches))}. Adresses, téléphones, et une carte consultable hors connexion.`
  const lignes = codes
    .map((code) => {
      const n = ouvertes(fiches).filter((b) => b.d === code).length
      return `<li><a href="${echapper(code)}/">${echapper(nomDuDepartement(code))}</a> : ${compte(n)}</li>`
    })
    .join('\n')
  return `${entete(titre, description, CHEMIN_SOMMAIRE, '../', 'pages.css')}</head>
<body>
<header>
<p class="marque"><a href="../">Mousse de Poche</a></p>
<h1>Brasseries artisanales par département</h1>
<p>${echapper(description)}</p>
<p><a class="bouton" href="../">Ouvrir l’application</a></p>
</header>
<main>
<ul class="departements">
${lignes}
</ul>
</main>
${pied('../')}</body>
</html>
`
}

export function sitemap(fiches: readonly Brasserie[]): string {
  const pages = departementsCouverts(fiches).map((code) => {
    // La dernière vérification lue dans les fiches, pas le jour du build :
    // une date qui change sans que la page change ne dit rien à un moteur.
    // Une fermeture change la page aussi : sa date compte (revue adverse).
    const dates = fiches
      .filter((b) => b.d === code)
      .flatMap((b) => [b.fermee?.verifieLe ?? b.verifieLe].filter((d) => d !== undefined))
      .sort()
    const derniere = dates.at(-1)
    return `<url><loc>${ADRESSE_DU_SITE}d/${code}/</loc>${derniere === undefined ? '' : `<lastmod>${derniere}</lastmod>`}</url>`
  })
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${ADRESSE_DU_SITE}</loc></url>
<url><loc>${ADRESSE_DU_SITE}d/</loc></url>
${pages.join('\n')}
</urlset>
`
}

/**
 * La feuille de style des pages : les couleurs de la marque, écrites ici
 * parce que ces pages ne chargent pas l'application (ni ses jetons).
 * Contrastes : #2a1a10 sur #faf5ee et #f3e9dc sur #1c1410, au-delà de 7:1 ;
 * les liens #7a3410 sur #faf5ee (≈ 8:1) et #f0b27a sur #1c1410 (≈ 10:1).
 * Chaque lien fait au moins 44 px de haut (WCAG 2.5.5), par son remplissage.
 */
export const STYLE_DES_PAGES = `:root{color-scheme:light dark;--fond:#faf5ee;--texte:#2a1a10;--doux:#5c4a3d;--lien:#7a3410;--trait:#e2d3c1;--carte:#fffdf9}
@media (prefers-color-scheme:dark){:root{--fond:#1c1410;--texte:#f3e9dc;--doux:#c9b8a6;--lien:#f0b27a;--trait:#4a382b;--carte:#261b15}}
*{box-sizing:border-box}
body{margin:0 auto;max-inline-size:44rem;padding:1.25rem;background:var(--fond);color:var(--texte);font:1rem/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
h1,h2,.marque{font-family:Georgia,"Times New Roman",serif}
h1{font-size:1.7rem;line-height:1.2;margin:.4rem 0 .6rem;text-wrap:balance}
h2{font-size:1.2rem;margin:2rem 0 .5rem;padding-bottom:.3rem;border-bottom:1px solid var(--trait)}
.marque{margin:0;font-weight:700}
.nombre,.aide,.horaires,footer{color:var(--doux)}
.nombre{font-weight:400}
a{color:var(--lien)}
a:focus-visible{outline:3px solid var(--lien);outline-offset:2px}
.bouton{display:inline-block;padding:.7rem 1.1rem;border-radius:999px;background:var(--lien);color:var(--fond);font-weight:600;text-decoration:none}
ul{list-style:none;margin:0;padding:0}
li{padding:.2rem .8rem;margin:.4rem 0;background:var(--carte);border:1px solid var(--trait);border-radius:.6rem}
.nom{font-weight:600;display:block;padding:.65rem 0}
.commune{display:block;padding-top:.6rem;font-weight:700}
.adresse,.horaires,.tel{display:block;font-size:.93rem}
.adresse{color:var(--doux)}
.tel{padding:.7rem 0}
.departements{columns:16rem;column-gap:.8rem}
.departements li{break-inside:avoid}
.departements a{display:inline-block;padding:.6rem 0;font-weight:600}
nav a,.marque a,footer a{display:inline-block;padding:.7rem 0}
nav{margin-top:2rem}
footer{margin-top:2rem;padding-top:1rem;border-top:1px solid var(--trait);font-size:.9rem}
`

/** Tout ce que le build écrit hors de l'application : pages, style, sitemap. */
export function pagesStatiques(fiches: readonly Brasserie[]): FichierStatique[] {
  return [
    { chemin: CHEMIN_SOMMAIRE, contenu: sommaire(fiches) },
    { chemin: CHEMIN_STYLE, contenu: STYLE_DES_PAGES },
    ...departementsCouverts(fiches).map((code) => ({ chemin: cheminDeLaPage(code), contenu: pageDuDepartement(code, fiches) })),
    { chemin: CHEMIN_SITEMAP, contenu: sitemap(fiches) },
  ]
}
