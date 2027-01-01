import { phraseAcces, phraseAccesInconnu, reserveAcces } from './acces'
import { enActivite } from './activite'
import { liensDesBieres, mentionDuLien, phraseDuCatalogue, TYPES_BIERE, typeADire } from './bieres'
import { CATEGORIES } from './categories'
import { NOMS_DEPARTEMENTS } from './departements'
import { DOSSIER_DES_BRASSERIES, POLITIQUE_DES_PAGES, identifiantDAdresse } from './adresse-de-page'
import { aDesHoraires } from './fermetures'
import { adresseDeRue, ceQuiManque, hoteDeSource, origineDuNumero, lienTelephone, phraseAchatSeulement, phraseConfiance, phraseDuManque } from './fiche'
import { JOURS, phraseFermeture, sansGrillesPassees, type Bloc, type CleJour } from './horaires'
import { MENTION_SANITAIRE } from './registre-evin'
import { estLienWeb } from './lien'
import type { Brasserie } from './schema'
import { lienSignalement, mentionSignalement } from './signalement'
import { phraseVisite } from './visite'

/**
 * Les pages de brasserie (S411, #380) : une par fiche, écrites au build
 * (`build/pages-statiques.ts`), à côté des pages par département (S432,
 * `build/pages-departements.ts`) qui y renvoient, pour qu'un
 * moteur de recherche puisse lire ce que l'application ne montre qu'après
 * avoir exécuté son script. Elles ne portent aucun script et ne disent que
 * ce que la fiche porte (§0) ; l'application reste l'endroit où l'on
 * cherche, où l'on voit « ouvert maintenant » et où l'on tient son carnet.
 *
 * Pages en français seulement, sauf une ligne qui mène à l'application en
 * anglais (S797, #615) : les fiches sont des citations de leurs
 * sources (`src/i18n.ts`). Rien ici ne passe par `t()`, sauf les phrases
 * partagées avec la fiche (S791), que le build lit en français.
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
const dateEnMots = (iso: string) => DATE.format(new Date(`${iso}T00:00:00Z`)).replace(/^1 /, '1er ')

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
  const fermeture = phraseFermeture(bloc)
  const validite =
    bloc.jusquau === undefined
      ? 'Ils peuvent avoir changé depuis : la source ne dit pas jusqu’à quand ils valent.'
      : `La source les donne jusqu’au ${dateEnMots(bloc.jusquau)}.`
  const lus = `Lus sur ${lienSortant(bloc.source, hoteDeSource(bloc.source) ?? bloc.source)} le ${dateEnMots(bloc.verifieLe)}.`
  if (fermeture !== undefined) return `${remarque}<p>${echapper(fermeture)}</p><p class="aide">${lus}${bloc.jusquau === undefined ? '' : ` Fermeture annoncée jusqu’au ${dateEnMots(bloc.jusquau)}.`}</p>`
  return `${remarque}<table><caption>${titre}${echapper(periode)}</caption><tbody>${lignes}</tbody></table><p class="aide">${lus} ${validite}</p>`
}

/** Les bières, et où mène chaque lien, dans les mots de la fiche (`src/Bieres.tsx`, S791). */
function bieresEnHtml(b: Brasserie): string {
  const { liens, catalogue } = liensDesBieres(b)
  const lignes = b.beers.map((biere, i) => {
    const type = TYPES_BIERE.find((x) => x.type === biere.type)?.libelle ?? biere.type
    const nom = biere.libelle ?? type
    const texte = biere.libelle !== undefined && typeADire(biere) ? `${nom} (${type})` : nom
    if (catalogue !== undefined) return `<li>${echapper(texte)}</li>`
    const lien = liens[i] ?? null
    if (lien === null) return `<li>${echapper(texte)} <span class="aide">${echapper(mentionDuLien(lien))}</span></li>`
    return `<li>${lienSortant(lien.url, `${texte}${mentionDuLien(lien)}`)}</li>`
  })
  return `${catalogue === undefined ? '' : `<p>${lienSortant(catalogue, phraseDuCatalogue(catalogue))}</p>`}<ul>${lignes.join('')}</ul>`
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
 * L'adresse en champs (S728, #466) : « 2A route de Lyon, 69530 Brignais » donne
 * la voie et le code postal. Sans code postal suivi d'une commune à la fin,
 * l'adresse reste entière : rien n'est deviné.
 */
function adresseStructuree(b: Brasserie): Record<string, unknown> {
  const fin = /^(.*?),?\s*(\d{5})\s+([^,]+)$/.exec(b.addr)
  const rue = fin === null ? (adresseDeRue(b) ? b.addr : '') : (fin[1] ?? '').trim()
  return {
    '@type': 'PostalAddress',
    ...(rue === '' ? {} : { streetAddress: rue }),
    ...(fin === null ? {} : { postalCode: fin[2] }),
    // La commune écrite après le code postal, quand l'adresse la dit : elle peut
    // différer de celle de la fiche (Nantua, Belleydoux ; revue adverse S728).
    addressLocality: fin?.[3]?.replace(/\s+cedex.*$/i, '').trim() ?? b.c,
    addressCountry: 'FR',
  }
}

/**
 * La fiche en `Brewery` de schema.org : ce qu'elle porte, rien d'autre. Rien
 * du tout pour une fiche fermée : ce format ne sait pas dire « fermée », et
 * un moteur la présenterait comme un lieu en activité (revue adverse S411).
 */
export function donneesStructurees(fiche: Brasserie, adresse: string, le: Date = new Date()): Record<string, unknown> | undefined {
  // Une grille passée n'y compte plus, sur la page comme dans la liste d'un département (S578, S728).
  const b = sansGrillesPassees(fiche, le)
  if (!enActivite(b)) return undefined
  // Un moteur ne lirait pas « non vérifié sur place » : le point d'OpenStreetMap n'y va pas (S557).
  const precis = b.coordPrecision === 'address'
  const memes = [
    b.contact?.site,
    b.contact?.untappd,
    b.osm === undefined ? undefined : `https://www.openstreetmap.org/${b.osm}`,
    b.wikidata === undefined ? undefined : `https://www.wikidata.org/wiki/${b.wikidata}`,
  ].filter((x): x is string => x !== undefined && estLienWeb(x))
  const heures = heuresStructurees(b)
  return {
    '@context': 'https://schema.org',
    '@type': 'Brewery',
    name: b.n,
    url: adresse,
    address: adresseStructuree(b),
    ...(precis ? { geo: { '@type': 'GeoCoordinates', latitude: b.lat, longitude: b.lon } } : {}),
    ...(b.contact?.tel !== undefined ? { telephone: lienTelephone(b.contact.tel).replace(/^tel:/, '') } : {}),
    ...(memes.length > 0 ? { sameAs: memes } : {}),
    ...(heures === undefined ? {} : { openingHoursSpecification: heures }),
  }
}

export interface Gabarit {
  /** Le chemin de la page sous l'adresse publique : « brasseries/69-brignais-ninkasi-brignais/ ». */
  chemin: string
  /** De la page à la racine de l'application : « ../../ ». */
  racine: string
  titre: string
  description: string
  corps: string
  donnees?: unknown
  /** Une redirection sans script (S816) : le chemin relatif où aller, dès l'arrivée. */
  vers?: string
  /** La page 404 et le repli hors ligne : servis à d'autres adresses que la leur (S648, S803). */
  sansAdresse?: true
}

/** Le gabarit de toute page statique : brasserie ici, département et sommaire dans `build/pages-departements.ts` (S442). */
export function gabaritDePage({ chemin, racine, titre, description, corps, donnees, sansAdresse, vers }: Gabarit): string {
  const adresse = `${ADRESSE_PUBLIQUE}${chemin}`
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="${POLITIQUE_DES_PAGES}">
${vers === undefined ? '' : `<meta http-equiv="refresh" content="0; url=${echapper(vers)}">\n`}<title>${echapper(titre)}</title>
<meta name="description" content="${echapper(description)}">
${sansAdresse === true ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${echapper(adresse)}">`}
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#9c4a17">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Mousse de Poche">
<meta property="og:title" content="${echapper(titre)}">
<meta property="og:description" content="${echapper(description)}">
${sansAdresse === true ? '' : `<meta property="og:url" content="${echapper(adresse)}">\n`}<meta property="og:locale" content="fr_FR">
<meta property="og:image" content="${ADRESSE_PUBLIQUE}og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${racine}icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${racine}polices.css">
<link rel="stylesheet" href="${racine}pages.css">
${donnees === undefined ? '' : `<script type="application/ld+json">${jsonPourScript(donnees)}</script>\n`}</head>
<body>
<header><a class="marque" href="${racine}"><img src="${racine}icon.svg" alt="" width="32" height="32"> Mousse de Poche</a> <a href="${racine}departements/">Par département</a></header>
<main>
${corps}
</main>
<footer>
<p>${lien(`${racine}departements/`, 'Toutes les brasseries, par département')} · ${lien(racine, 'Ouvrir l’application')} · ${lien(`${racine}couverture/`, 'Ce que la carte sait')} · ${lien(`${racine}donnees/`, 'Données ouvertes')} · ${lien(`${racine}nouveautes/`, 'Nouveautés')}</p>
<p>Mousse de Poche dit, quand une source l’établit, si l’on peut acheter ou boire sur place dans une brasserie artisanale, et cite cette source. Sans compte, sans traceur.</p>
<p>Ce qui n’est pas établi est marqué « À confirmer ». Une erreur ? Elle se signale depuis la page de la brasserie, ou depuis sa fiche dans l’application. ${lien('https://github.com/Opaland/Brewery-map', 'Code source')}</p>
<p class="mention">${echapper(MENTION_SANITAIRE)}</p>
</footer>
</body>
</html>
`
}

/**
 * GitHub Pages sert ce fichier pour toute adresse inconnue, avec le statut
 * 404 (S648). À quelle profondeur, il ne le sait pas : ses liens et sa
 * feuille sont absolus.
 */
export function pageIntrouvable(): PageEcrite {
  return {
    chemin: '404.html',
    contenu: gabaritDePage({
      chemin: '404.html',
      racine: ADRESSE_PUBLIQUE,
      titre: 'Page introuvable — Mousse de Poche',
      description: 'Cette adresse ne mène à aucune page de Mousse de Poche.',
      sansAdresse: true,
      corps: `<h1>Cette page n’existe pas</h1>
<p>L’adresse est peut-être incomplète, ou la fiche a été retirée. Une brasserie se cherche par son nom ou sa commune dans l’application.</p>
<p><a class="bouton" href="${ADRESSE_PUBLIQUE}">Ouvrir l’application</a></p>
<p>${lien(`${ADRESSE_PUBLIQUE}departements/`, 'Voir les brasseries, par département')}</p>
<p class="aide" lang="en">This page does not exist. ${lien(ADRESSE_PUBLIQUE, 'Open the app')}, it also speaks English.</p>`,
    }),
  }
}

/**
 * Ce que le service worker rend sans réseau pour une page qu'il n'a pas gardée
 * (S803, #617) : une page de brasserie, un département, les nouveautés. Il
 * ramène ses liens « ./ » à la racine ; `href=""` redemande l'adresse voulue.
 */
export function pageHorsLigne(): PageEcrite {
  return {
    chemin: 'hors-ligne.html',
    contenu: gabaritDePage({
      chemin: 'hors-ligne.html',
      racine: './',
      titre: 'Pas de connexion — Mousse de Poche',
      description: 'Cette page de Mousse de Poche demande une connexion.',
      sansAdresse: true,
      corps: `<h1>Cette page demande une connexion</h1>
<p>Elle n’est pas gardée sur cet appareil, et le réseau ne répond pas. L’application, elle, s’ouvre sans réseau, avec toutes les fiches.</p>
<p><a class="bouton" href="./">Ouvrir l’application</a></p>
<p>${lien('', 'Réessayer')}</p>
<p class="aide" lang="en">This page needs a connection. ${lien('./', 'Open the app')}: it works offline, with every brewery, and speaks English.</p>`,
    }),
  }
}

/**
 * La seule ligne en anglais d'une page de brasserie ou de département (S797,
 * #615, choix de Cédric du 29/12) : arrivée d'un moteur ou d'un lien reçu, une
 * personne ne savait pas que l'application se lit en anglais. `vers` y mène.
 * Sur une fiche ouverte par un lien, l'en-tête est hors écran : la fiche a son
 * propre bouton (S788), pour un navigateur qui n'est pas en français (Emma).
 */
export function ligneEnAnglais(vers: string, uneFiche = false): string {
  return `<p class="aide" lang="en">This page is in French. ${lien(vers, 'Open it in the app')}, then choose ${uneFiche ? '“Read this in English”, or ' : ''}“English” (or “EN”) at the top of the screen.</p>`
}

/** « Acheter et consommer sur place », en minuscule dans une phrase. */
const enPhrase = (texte: string) => texte.charAt(0).toLowerCase() + texte.slice(1)

function descriptionDe(b: Brasserie): string {
  const lieu = `${b.c} (${b.d})`
  if (!enActivite(b)) return `${b.n}, brasserie à ${lieu} : fermée, d’après sa source.`
  if (b.cat === 0) return `${b.n}, brasserie à ${lieu} : ce qu’on peut y faire reste à confirmer.`
  // Un moteur ne montre que cette phrase : la réserve de la fiche y tient aussi (S791, Nora).
  if (b.conf === 'faible') return `${b.n}, brasserie à ${lieu} : ${enPhrase(CATEGORIES[b.cat])}, probable mais pas établi par sa source.`
  // Une catégorie affirmée a toujours une source (`brasserieSchema`) ; sa date, pas toujours.
  return `${b.n}, brasserie à ${lieu} : ${enPhrase(CATEGORIES[b.cat])}, d’après sa source.`
}

/**
 * La pastille de couleur d'une catégorie, celle de l'application (S485,
 * #470). Jamais seule : elle précède le libellé en clair, et un lecteur
 * d'écran ne la lit pas. Une seule fois écrite pour la page d'une brasserie
 * et celle d'un département (§4).
 */
export function pastilleDeCategorie(cat: Brasserie['cat']): string {
  return `<span class="pastille cat-${String(cat)}" aria-hidden="true"></span>`
}

/** D'où vient le numéro, comme sur la fiche (S560, revue adverse) : la page disait « Lu sur » le site de la note, pas le sien. */
export function luSur(b: Brasserie): string {
  const hote = origineDuNumero(b)
  if (hote === undefined || b.contact === undefined) return ''
  const office = b.contact.officeDeTourisme === true ? ', un office de tourisme' : ''
  return `. Numéro lu sur ${lienSortant(b.contact.source, hote)}${office}.`
}

/** La page d'une brasserie. `id` est son identifiant figé (S492), qui fait son adresse. */
/** `le` : le jour du build ; une fermeture passée n'y figure plus (S578). */
export function pageDeBrasserie(fiche: Brasserie, id: string, le: Date = new Date()): string {
  const b = sansGrillesPassees(fiche, le)
  const racine = '../../'
  const chemin = `${DOSSIER_DES_BRASSERIES}/${id}/`
  const actif = enActivite(b)
  const parties: string[] = [`<h1>${echapper(b.n)}</h1>`, `<p class="lieu">Brasserie à ${echapper(b.c)}, ${lien(`${racine}departements/${b.d}/`, nomDuDepartement(b.d))}</p>`]
  if (b.fermee !== undefined) {
    parties.push(
      `<p class="etat"><strong>Fermée</strong>, d’après ${lienSortant(b.fermee.source, hoteDeSource(b.fermee.source) ?? b.fermee.source)}, lu le ${dateEnMots(b.fermee.verifieLe)}.</p>`,
    )
  } else if (b.cat === 0) {
    parties.push(`<p class="etat">${pastilleDeCategorie(0)}<strong>${CATEGORIES[0]}</strong> : ce qu’on peut y faire n’est pas encore établi.</p>`, `<p><strong>Pourquoi :</strong> ${echapper(b.note)}</p>`)
  } else {
    parties.push(`<p class="etat">${pastilleDeCategorie(b.cat)}Ce qu’on peut y faire : <strong>${CATEGORIES[b.cat]}</strong></p>`, `<p class="aide">${echapper(phraseConfiance(b))}</p>`)
    const nuance = phraseAchatSeulement(b)
    if (nuance !== '') parties.push(`<p class="aide">${echapper(nuance)}</p>`)
  }
  parties.push(
    `<p><a class="bouton" href="${echapper(lienVersLApplication(racine, b.n))}">Ouvrir dans l’application</a></p>`,
    ligneEnAnglais(lienVersLApplication(racine, b.n), true),
    // Fermée : l'application ne dit plus son état d'ouverture (S424).
    // Sans horaires, elle ne le dit pas non plus (S791).
    actif
      ? `<p class="aide">Dans l’application : la carte, ${aDesHoraires(b) ? '« ouvert maintenant », ' : ''}l’itinéraire et votre carnet.</p>`
      : '<p class="aide">Dans l’application : la carte et votre carnet.</p>',
  )
  // Ce que la fiche ne sait pas, dit une fois, dans ses mots (S791) ; vide pour une fermée.
  const manque = phraseDuManque(ceQuiManque(b))
  if (manque !== '') parties.push(`<p>${echapper(manque)}</p>`)
  if (b.cat !== 0) parties.push('<h2>Ce que dit la source</h2>', `<p>${echapper(b.note)}</p>`)
  // Fermée et « À confirmer » : la note n'est pas une raison d'attendre, mais elle reste dite.
  else if (!actif) parties.push('<h2>Ce que dit la fiche</h2>', `<p>${echapper(b.note)}</p>`)
  if (adresseDeRue(b)) parties.push('<h2>Adresse</h2>', `<p>${echapper(b.addr)}</p>`)
  if (actif && b.contact?.tel !== undefined) parties.push('<h2>Téléphone</h2>', `<p>${lien(lienTelephone(b.contact.tel), b.contact.tel)}${luSur(b)}</p>`)
  if (b.contact?.site !== undefined) parties.push('<h2>Site</h2>', `<p>${lienSortant(b.contact.site, hoteDeSource(b.contact.site) ?? b.contact.site)}</p>`)
  if (actif && b.acces !== undefined) {
    parties.push(
      '<h2>L’entrée et les toilettes</h2>',
      `<p>${echapper(phraseAcces(b.acces))}</p>${b.acces.extrait === undefined ? '' : `<p>« ${echapper(b.acces.extrait)} »</p>`}<p class="aide">D’après ${lienSortant(b.acces.source, b.acces.extrait === undefined ? 'acceslibre' : (hoteDeSource(b.acces.source) ?? b.acces.source))}, lu le ${dateEnMots(b.acces.verifieLe)}. ${echapper(reserveAcces(b, b.acces))}</p>`,
    )
  }
  const accesInconnu = phraseAccesInconnu(b)
  if (accesInconnu !== '') parties.push(`<p>${echapper(accesInconnu)}</p>`)
  if (actif && b.horaires !== undefined) parties.push('<h2>Horaires</h2>', ...b.horaires.map(blocEnHtml))
  if (actif && b.cuisine !== undefined) {
    parties.push(
      '<h2>Cuisine sur place</h2>',
      `<p>« ${echapper(b.cuisine.extrait)} »</p><p class="aide">D’après ${lienSortant(b.cuisine.source, hoteDeSource(b.cuisine.source) ?? b.cuisine.source)}, lu le ${dateEnMots(b.cuisine.verifieLe)}.</p>`,
    )
  }
  if (actif && b.visite !== undefined) {
    parties.push(
      '<h2>Visite de la brasserie</h2>',
      `<p>${echapper(phraseVisite(b.visite.possible))}</p><p>« ${echapper(b.visite.extrait)} »</p><p class="aide">D’après ${lienSortant(b.visite.source, hoteDeSource(b.visite.source) ?? b.visite.source)}, lu le ${dateEnMots(b.visite.verifieLe)}.</p>`,
    )
  }
  if (b.beers.length > 0) parties.push('<h2>Bières</h2>', bieresEnHtml(b))
  const hote = hoteDeSource(b.src)
  const quand = b.verifieLe === undefined ? '' : ` le ${dateEnMots(b.verifieLe)}`
  parties.push(
    '<h2>D’où vient cette fiche</h2>',
    hote !== null
      ? `<p>Lu sur ${lienSortant(b.src, hote)}${quand}.</p>`
      : b.fermee !== undefined
        ? `<p>Sa fermeture est lue sur ${lienSortant(b.fermee.source, hoteDeSource(b.fermee.source) ?? b.fermee.source)} ; aucune autre source n’a été lue.</p>`
        : '<p>Aucune source n’a encore été lue pour cette brasserie.</p>',
    // L'issue préremplie de la fiche (S791) ; `noreferrer` : GitHub ne reçoit pas l'adresse de cette page.
    '<h2>Une erreur, ou c’est votre brasserie&nbsp;?</h2>',
    `<p class="signaler">${lien(lienSignalement(fiche), 'Signaler une erreur sur cette fiche', ' rel="noopener noreferrer nofollow"')}</p>`,
    `<p class="aide">${echapper(mentionSignalement(false))}</p>`,
    ...(b.osm === undefined ? [] : [`<p>${lienSortant(`https://www.openstreetmap.org/${b.osm}`, 'Voir et corriger sur OpenStreetMap')}</p><p class="aide">Il faut un compte OpenStreetMap, gratuit. Une correction là-bas n’arrive pas ici : signalez-la aussi ci-dessus.</p>`]),
  )
  return gabaritDePage({
    chemin,
    racine,
    titre: `${b.n}, brasserie à ${b.c} (${b.d}) · Mousse de Poche`,
    description: descriptionDe(b),
    corps: parties.join('\n'),
    donnees: donneesStructurees(b, `${ADRESSE_PUBLIQUE}${chemin}`, le),
  })
}

/** L'`id` d'une fiche publiée ; une fiche qui n'en a pas arrête le build. */
export function identifiantPublie(b: Pick<Brasserie, 'id' | 'n'>): string {
  if (b.id === undefined) throw new Error(`pages : « ${b.n} » n’a pas d’identifiant`)
  return b.id
}

/**
 * Le chemin de la page d'une fiche, sous la racine du site :
 * « brasseries/69-brignais-ninkasi-brignais/ ». Par son `id` figé (S492,
 * #192) : la page garde son adresse si la brasserie change de nom ou de
 * commune. Une fiche sans `id` arrête le build plutôt que de publier une
 * adresse qui changerait (§6quater).
 */
export function cheminDeBrasserie(b: Pick<Brasserie, 'id' | 'n'>): string {
  return `${DOSSIER_DES_BRASSERIES}/${identifiantPublie(b)}/`
}

export interface PageEcrite {
  /** Chemin sous la racine du site, sans barre au début : `brasseries/<id>/index.html`. */
  chemin: string
  contenu: string
}

/**
 * Une page par fiche de `data/`, fermées comprises (leur page dit « Fermée »).
 * Échoue sur une fiche sans `id` ; deux fiches n'ont jamais le même (schéma).
 */
export function pagesDeBrasseries(brasseries: readonly Brasserie[]): PageEcrite[] {
  return brasseries.map((b) => {
    const chemin = cheminDeBrasserie(b)
    return { chemin: `${chemin}index.html`, contenu: pageDeBrasserie(b, b.id ?? '') }
  })
}

/**
 * S816 (#654) — à l'adresse d'une fiche réunie à une autre, une page qui mène
 * à la nouvelle, sans script (`curation/pages-reunies.json`). Une ligne qui ne
 * mène à aucune fiche, ou qui écraserait sa page, arrête le build (§6quater).
 */
export function pagesReunies(table: Record<string, string>, brasseries: readonly Brasserie[]): PageEcrite[] {
  const parId = new Map(brasseries.map((b) => [identifiantPublie(b), b]))
  return Object.entries(table).map(([ancien, nouveau]) => {
    const cible = parId.get(nouveau)
    if (cible === undefined) throw new Error(`pages : « ${ancien} » mène à « ${nouveau} », qui n’est pas une fiche`)
    if (parId.has(ancien)) throw new Error(`pages : « ${ancien} » a sa propre page, rien à rediriger`)
    const vers = `../${nouveau}/`
    return {
      chemin: `${DOSSIER_DES_BRASSERIES}/${ancien}/index.html`,
      contenu: gabaritDePage({
        // L'adresse canonique est celle de la nouvelle page.
        chemin: `${DOSSIER_DES_BRASSERIES}/${nouveau}/`,
        racine: '../../',
        titre: `${cible.n} · Mousse de Poche`,
        description: `Cette fiche a rejoint celle de ${cible.n}.`,
        vers,
        corps: `<h1>Cette fiche a changé d’adresse</h1>
<p>Elle a rejoint celle de ${lien(vers, cible.n)}.</p>
<p class="aide" lang="en">This page has moved. ${lien(vers, 'Go to the brewery’s page')}.</p>`,
      }),
    }
  })
}

export { DOSSIER_DES_BRASSERIES, POLITIQUE_DES_PAGES, identifiantDAdresse }
