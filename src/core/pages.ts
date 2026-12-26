import { enActivite } from './activite'
import { TYPES_BIERE } from './bieres'
import { CATEGORIES } from './categories'
import { NOMS_DEPARTEMENTS } from './departements'
import { POLITIQUE_DES_PAGES, identifiantDAdresse, identifiants } from './adresse-de-page'
import { adresseDeRue, hoteDeSource, lienTelephone } from './fiche'
import { JOURS, type Bloc, type CleJour } from './horaires'
import { MENTION_SANITAIRE } from './registre-evin'
import { estLienWeb } from './lien'
import type { Brasserie } from './schema'

/**
 * Les pages statiques (S411, #380) : une par brasserie et une par
 * département, écrites au build (`build/pages-statiques.ts`), pour qu'un
 * moteur de recherche puisse lire ce que l'application ne montre qu'après
 * avoir exécuté son script. Elles ne portent aucun script et ne disent que
 * ce que la fiche porte (§0) ; l'application reste l'endroit où l'on
 * cherche, où l'on voit « ouvert maintenant » et où l'on tient son carnet.
 *
 * Pages en français seulement : les fiches sont des citations de leurs
 * sources (`src/i18n.ts`). Rien ici ne passe par `t()`.
 */

/** L'adresse publique de l'application ; `index.html` la porte aussi (`og:url`), un test les tient d'accord. */
export const ADRESSE_PUBLIQUE = 'https://opaland.github.io/Brewery-map/'

const ENTITES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/** Un texte de `data/` dans du HTML, élément ou attribut. */
export function echapper(texte: string): string {
  return texte.replace(/[&<>"']/g, (c) => ENTITES[c] ?? c)
}

/**
 * Un objet dans un bloc `<script type="application/ld+json">` : `<` écrit
 * `\u003c`, pour qu'un « </script> » lu dans une note ne ferme pas le bloc.
 */
export function jsonPourScript(objet: unknown): string {
  return JSON.stringify(objet).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
}

const lien = (href: string, texte: string, attributs = '') => `<a href="${echapper(href)}"${attributs}>${echapper(texte)}</a>`
/** Un lien sortant, seulement s'il est http(s) : sinon son texte seul (§6bis). */
const lienSortant = (href: string, texte: string) => (estLienWeb(href) ? lien(href, texte, ' rel="noopener nofollow"') : echapper(texte))

const DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const dateEnMots = (iso: string) => DATE.format(new Date(`${iso}T00:00:00Z`))

/** « Rhône (69) », ou le code seul s'il est inconnu. */
export function nomDuDepartement(code: string): string {
  const nom = NOMS_DEPARTEMENTS[code]
  return nom === undefined ? code : `${nom} (${code})`
}

/** Le lien qui ouvre l'application sur la fiche, depuis une page à `racine`. */
export function lienVersLApplication(racine: string, nom: string): string {
  return `${racine}#fiche=${encodeURIComponent(nom)}`
}

const heure = (hhmm: string) => {
  if (hhmm === '00:00') return 'minuit'
  const [h = '0', m = '00'] = hhmm.split(':')
  return m === '00' ? `${String(Number(h))} h` : `${String(Number(h))} h ${m}`
}

function creneaux(jour: Bloc[CleJour]): string {
  if (jour === undefined) return 'non précisé'
  if (jour === 'heures-non-precisees') return 'ouvert, heures non précisées'
  if (jour.length === 0) return 'fermé'
  return jour.map(([d, f]) => `${heure(d)} – ${heure(f)}${f <= d && f !== '00:00' ? ' (le lendemain)' : ''}`).join(', ')
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const jourDuMois = (mmjj: string) => {
  const [m = '01', j = '01'] = mmjj.split('-')
  return `${Number(j) === 1 ? '1er' : String(Number(j))} ${MOIS[Number(m) - 1] ?? ''}`
}

function blocEnHtml(bloc: Bloc): string {
  const titre = bloc.nature === 'accueil' ? 'Horaires d’accueil du public' : 'Horaires de vente'
  const periode = bloc.periode === undefined ? '' : `, du ${jourDuMois(bloc.periode.du)} au ${jourDuMois(bloc.periode.au)}`
  const lignes = JOURS.map((j) => `<tr><th scope="row">${j.nom}</th><td>${echapper(creneaux(bloc[j.cle]))}</td></tr>`).join('')
  const remarque = bloc.remarque === undefined ? '' : `<p><strong>À savoir :</strong> ${echapper(bloc.remarque)}</p>`
  const validite =
    bloc.jusquau === undefined
      ? 'Ils peuvent avoir changé depuis : la source ne dit pas jusqu’à quand ils valent.'
      : `La source les donne jusqu’au ${dateEnMots(bloc.jusquau)}.`
  return `${remarque}<table><caption>${titre}${echapper(periode)}</caption><tbody>${lignes}</tbody></table><p class="aide">Lus sur ${lienSortant(bloc.source, hoteDeSource(bloc.source) ?? bloc.source)} le ${dateEnMots(bloc.verifieLe)}. ${validite}</p>`
}

function biereEnHtml(b: Brasserie['beers'][number]): string {
  const type = TYPES_BIERE.find((x) => x.type === b.type)?.libelle ?? b.type
  const nom = b.libelle ?? type
  const texte = b.libelle !== undefined && b.type !== 'autre' ? `${nom} (${type})` : nom
  return `<li>${b.url === undefined ? echapper(texte) : lienSortant(b.url, texte)}</li>`
}

const JOUR_SCHEMA: Readonly<Record<CleJour, string>> = {
  lun: 'Monday',
  mar: 'Tuesday',
  mer: 'Wednesday',
  jeu: 'Thursday',
  ven: 'Friday',
  sam: 'Saturday',
  dim: 'Sunday',
}

/**
 * Les heures d'ouverture, pour schema.org : seulement quand la fiche a un
 * seul bloc d'accueil, valable toute l'année et sans remarque. Une saison ou
 * un « sur rendez-vous » ne se disent pas dans ce format : mieux vaut rien
 * qu'un « ouvert » que la source nuance.
 */
function heuresStructurees(b: Brasserie): object[] | undefined {
  const accueil = (b.horaires ?? []).filter((x) => x.nature === 'accueil')
  const bloc = accueil[0]
  if (accueil.length !== 1 || bloc === undefined || bloc.periode !== undefined || bloc.remarque !== undefined) return undefined
  const lignes: object[] = []
  for (const { cle } of JOURS) {
    const jour = bloc[cle]
    if (!Array.isArray(jour)) continue
    for (const [opens, closes] of jour) {
      lignes.push({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: `https://schema.org/${JOUR_SCHEMA[cle]}`,
        opens,
        closes,
        ...(bloc.jusquau === undefined ? {} : { validThrough: bloc.jusquau }),
      })
    }
  }
  return lignes.length === 0 ? undefined : lignes
}

/**
 * La fiche en `Brewery` de schema.org : ce qu'elle porte, rien d'autre. Rien
 * du tout pour une fiche fermée : ce format ne sait pas dire « fermée », et
 * un moteur la présenterait comme un lieu en activité (revue adverse S411).
 */
export function donneesStructurees(b: Brasserie, adresse: string): Record<string, unknown> | undefined {
  if (!enActivite(b)) return undefined
  const precis = b.coordPrecision === 'address' || b.coordPrecision === 'osm'
  const memes = [b.contact?.site, b.contact?.untappd].filter((x): x is string => x !== undefined && estLienWeb(x))
  const heures = heuresStructurees(b)
  return {
    '@context': 'https://schema.org',
    '@type': 'Brewery',
    name: b.n,
    url: adresse,
    address: {
      '@type': 'PostalAddress',
      ...(adresseDeRue(b) ? { streetAddress: b.addr } : {}),
      addressLocality: b.c,
      addressCountry: 'FR',
    },
    ...(precis ? { geo: { '@type': 'GeoCoordinates', latitude: b.lat, longitude: b.lon } } : {}),
    ...(b.contact?.tel !== undefined ? { telephone: lienTelephone(b.contact.tel).replace(/^tel:/, '') } : {}),
    ...(memes.length > 0 ? { sameAs: memes } : {}),
    ...(heures === undefined ? {} : { openingHoursSpecification: heures }),
  }
}

interface Gabarit {
  /** Le chemin de la page sous l'adresse publique : « b/ninkasi-brignais/ ». */
  chemin: string
  /** De la page à la racine de l'application : « ../../ ». */
  racine: string
  titre: string
  description: string
  corps: string
  donnees?: unknown
}

function page({ chemin, racine, titre, description, corps, donnees }: Gabarit): string {
  const adresse = `${ADRESSE_PUBLIQUE}${chemin}`
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="${POLITIQUE_DES_PAGES}">
<title>${echapper(titre)}</title>
<meta name="description" content="${echapper(description)}">
<link rel="canonical" href="${echapper(adresse)}">
<meta name="color-scheme" content="light dark">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Mousse de Poche">
<meta property="og:title" content="${echapper(titre)}">
<meta property="og:description" content="${echapper(description)}">
<meta property="og:url" content="${echapper(adresse)}">
<meta property="og:locale" content="fr_FR">
<meta property="og:image" content="${ADRESSE_PUBLIQUE}og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${racine}icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${racine}pages.css">
${donnees === undefined ? '' : `<script type="application/ld+json">${jsonPourScript(donnees)}</script>\n`}</head>
<body>
<header><a href="${racine}"><img src="${racine}icon.svg" alt="" width="32" height="32"> Mousse de Poche</a></header>
<main>
${corps}
</main>
<footer>
<p>${lien(`${racine}d/`, 'Toutes les brasseries, par département')} · ${lien(racine, 'Ouvrir l’application')}</p>
<p>Mousse de Poche dit, quand une source l’établit, si l’on peut acheter ou boire sur place dans une brasserie artisanale, et cite cette source. Sans compte, sans traceur.</p>
<p class="mention">${echapper(MENTION_SANITAIRE)}</p>
</footer>
</body>
</html>
`
}

/** « Acheter et consommer sur place », en minuscule dans une phrase. */
const enPhrase = (texte: string) => texte.charAt(0).toLowerCase() + texte.slice(1)

function descriptionDe(b: Brasserie): string {
  const lieu = `${b.c} (${b.d})`
  if (!enActivite(b)) return `${b.n}, brasserie à ${lieu} : fermée, d’après sa source.`
  if (b.cat === 0) return `${b.n}, brasserie à ${lieu} : ce qu’on peut y faire reste à confirmer.`
  // Une catégorie affirmée a toujours une source (`brasserieSchema`) ; sa date, pas toujours.
  return `${b.n}, brasserie à ${lieu} : ${enPhrase(CATEGORIES[b.cat])}, d’après sa source.`
}

/** La page d'une brasserie. `id` est son identifiant d'adresse. */
export function pageDeBrasserie(b: Brasserie, id: string): string {
  const racine = '../../'
  const chemin = `b/${id}/`
  const actif = enActivite(b)
  const parties: string[] = [`<h1>${echapper(b.n)}</h1>`, `<p class="lieu">Brasserie à ${echapper(b.c)}, ${lien(`${racine}d/${b.d}/`, nomDuDepartement(b.d))}</p>`]
  if (b.fermee !== undefined) {
    parties.push(
      `<p class="etat"><strong>Fermée</strong>, d’après ${lienSortant(b.fermee.source, hoteDeSource(b.fermee.source) ?? b.fermee.source)}, lu le ${dateEnMots(b.fermee.verifieLe)}.</p>`,
    )
  } else if (b.cat === 0) {
    parties.push(`<p class="etat"><strong>${CATEGORIES[0]}</strong> : ce qu’on peut y faire n’est pas encore établi.</p>`, `<p><strong>Pourquoi :</strong> ${echapper(b.note)}</p>`)
  } else {
    parties.push(`<p class="etat">Ce qu’on peut y faire : <strong>${CATEGORIES[b.cat]}</strong></p>`)
  }
  parties.push(
    `<p><a class="bouton" href="${echapper(lienVersLApplication(racine, b.n))}">Ouvrir dans l’application</a></p>`,
    // Fermée : l'application ne dit plus son état d'ouverture (S424).
    actif
      ? '<p class="aide">Dans l’application : la carte, « ouvert maintenant », l’itinéraire et votre carnet.</p>'
      : '<p class="aide">Dans l’application : la carte et votre carnet.</p>',
  )
  if (b.cat !== 0) parties.push('<h2>Ce que dit la source</h2>', `<p>${echapper(b.note)}</p>`)
  // Fermée et « À confirmer » : la note n'est pas une raison d'attendre, mais elle reste dite.
  else if (!actif) parties.push('<h2>Ce que dit la fiche</h2>', `<p>${echapper(b.note)}</p>`)
  if (adresseDeRue(b)) parties.push('<h2>Adresse</h2>', `<p>${echapper(b.addr)}</p>`)
  if (actif && b.contact?.tel !== undefined) parties.push('<h2>Téléphone</h2>', `<p>${lien(lienTelephone(b.contact.tel), b.contact.tel)}</p>`)
  if (b.contact?.site !== undefined) parties.push('<h2>Site</h2>', `<p>${lienSortant(b.contact.site, hoteDeSource(b.contact.site) ?? b.contact.site)}</p>`)
  if (actif && b.horaires !== undefined) parties.push('<h2>Horaires</h2>', ...b.horaires.map(blocEnHtml))
  if (b.beers.length > 0) parties.push('<h2>Bières</h2>', `<ul>${b.beers.map(biereEnHtml).join('')}</ul>`)
  const hote = hoteDeSource(b.src)
  const quand = b.verifieLe === undefined ? '' : ` le ${dateEnMots(b.verifieLe)}`
  parties.push(
    '<h2>D’où vient cette fiche</h2>',
    hote !== null
      ? `<p>Lu sur ${lienSortant(b.src, hote)}${quand}.</p>`
      : b.fermee !== undefined
        ? `<p>Sa fermeture est lue sur ${lienSortant(b.fermee.source, hoteDeSource(b.fermee.source) ?? b.fermee.source)} ; aucune autre source n’a été lue.</p>`
        : '<p>Aucune source n’a encore été lue pour cette brasserie.</p>',
    `<p>Une erreur, ou c’est votre brasserie ? ${lien(lienVersLApplication(racine, b.n), 'Ouvrez la fiche dans l’application')} : elle dit comment la signaler ou la compléter.</p>`,
  )
  return page({
    chemin,
    racine,
    titre: `${b.n}, brasserie à ${b.c} (${b.d}) · Mousse de Poche`,
    description: descriptionDe(b),
    corps: parties.join('\n'),
    donnees: donneesStructurees(b, `${ADRESSE_PUBLIQUE}${chemin}`),
  })
}

const parNom = (a: Brasserie, b: Brasserie) => a.c.localeCompare(b.c, 'fr') || a.n.localeCompare(b.n, 'fr')

function ligneDeListe(b: Brasserie, id: string, racine: string): string {
  const etat = !enActivite(b) ? 'fermée' : enPhrase(CATEGORIES[b.cat])
  return `<li>${lien(`${racine}b/${id}/`, b.n)}, ${echapper(b.c)} : ${etat}</li>`
}

/** La page d'un département : ses fiches, par commune puis par nom. */
export function pageDeDepartement(code: string, fiches: readonly Brasserie[], ids: ReadonlyMap<string, string>): string {
  const racine = '../../'
  const nom = nomDuDepartement(code)
  const lignes = [...fiches].sort(parNom).map((b) => ligneDeListe(b, ids.get(b.n) ?? identifiantDAdresse(b.n), racine))
  const n = fiches.filter(enActivite).length
  const fermees = fiches.length - n
  const compte = n === 1 ? '1 brasserie artisanale' : `${String(n)} brasseries artisanales`
  const etFermees = fermees === 0 ? '' : fermees === 1 ? ', et 1 fermée' : `, et ${String(fermees)} fermées`
  return page({
    chemin: `d/${code}/`,
    racine,
    titre: `Brasseries artisanales : ${nom} · Mousse de Poche`,
    description: `${compte} dans le département ${nom} : où acheter, où boire sur place, quand une source l’établit.`,
    corps: [
      `<h1>Brasseries artisanales : ${echapper(nom)}</h1>`,
      `<p>${compte}${etFermees}. « À confirmer » : ce qu’on peut y faire n’est pas encore établi.</p>`,
      `<p><a class="bouton" href="${racine}">Ouvrir l’application</a></p>`,
      `<ul class="liste">${lignes.join('\n')}</ul>`,
    ].join('\n'),
  })
}

/** Le sommaire : un lien par département qui a des fiches, dans l'ordre des codes ; `comptes` ne compte que les brasseries en activité. */
export function pageDesDepartements(comptes: ReadonlyMap<string, number>): string {
  const racine = '../'
  const codes = [...comptes.keys()].sort((a, b) => a.localeCompare(b, 'fr'))
  const total = [...comptes.values()].reduce((s, n) => s + n, 0)
  return page({
    chemin: 'd/',
    racine,
    titre: 'Brasseries artisanales de France, par département · Mousse de Poche',
    description: `${String(total)} brasseries artisanales dans ${String(codes.length)} départements : où acheter, où boire sur place, quand une source l’établit.`,
    corps: [
      '<h1>Brasseries artisanales, par département</h1>',
      `<p>${String(total)} brasseries dans ${String(codes.length)} départements.</p>`,
      `<p><a class="bouton" href="${racine}">Ouvrir l’application</a></p>`,
      `<ul class="liste">${codes.map((c) => `<li>${lien(`${c}/`, nomDuDepartement(c))} : ${String(comptes.get(c) ?? 0)}</li>`).join('\n')}</ul>`,
    ].join('\n'),
  })
}

/** Le plan du site (sitemaps.org) : l'accueil et chaque chemin donné. */
export function planDuSite(chemins: readonly string[]): string {
  const urls = ['', ...chemins].map((c) => `<url><loc>${echapper(`${ADRESSE_PUBLIQUE}${c}`)}</loc></url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}

export interface PagesEcrites {
  /** Chemin sous `dist/` → contenu. */
  fichiers: Map<string, string>
  ids: Map<string, string>
}

/** Toutes les pages et le plan du site, à partir des fiches de `data/`. */
export function toutesLesPages(brasseries: readonly Brasserie[]): PagesEcrites {
  const ids = identifiants(brasseries)
  const fichiers = new Map<string, string>()
  const parDep = new Map<string, Brasserie[]>()
  for (const b of brasseries) {
    fichiers.set(`b/${ids.get(b.n) ?? ''}/index.html`, pageDeBrasserie(b, ids.get(b.n) ?? ''))
    parDep.set(b.d, [...(parDep.get(b.d) ?? []), b])
  }
  for (const [code, fiches] of parDep) fichiers.set(`d/${code}/index.html`, pageDeDepartement(code, fiches, ids))
  fichiers.set('d/index.html', pageDesDepartements(new Map([...parDep].map(([c, f]) => [c, f.filter(enActivite).length]))))
  const chemins = [...fichiers.keys()].map((f) => f.replace(/index\.html$/, '')).sort()
  fichiers.set('sitemap.xml', planDuSite(chemins))
  return { fichiers, ids }
}

export { POLITIQUE_DES_PAGES, identifiantDAdresse, identifiants }
