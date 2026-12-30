/*
  Service worker de Mousse de Poche — écrit à la main (décision du 15/10),
  repris et allégé de celui de Sentiers (`public/sw.js`).

  Ce qu'il garantit, et ce qu'il ne garantit pas :
  - l'application et **toutes les fiches** (les données sont dans le JS)
    sont précachées à l'installation : elles s'ouvrent sans réseau ;
  - les tuiles OSM déjà affichées sur l'appareil restent en cache (600 au
    plus ; au-delà, les moins récemment vues partent : chaque lecture
    remet la tuile en fin de file, S295 ; choix de stockage
    tranché au jugement : de l'ordre de quelques méga-octets, sans mesure) ; celles jamais affichées ne peuvent pas
    s'afficher hors ligne — l'interface le dit ; une tuile périmée est rendue,
    puis redemandée (S803) ;
  - aucune requête vers un tiers n'est faite par lui, hors les tuiles que la
    carte demande déjà.
*/

/** Remplacée au build par l'empreinte des fichiers construits. */
const EMPREINTE = '__EMPREINTE__'
const PREFIXE_APP = 'mousse-app-'
const CACHE_APP = `${PREFIXE_APP}${EMPREINTE}`
const CACHE_TUILES = 'mousse-tuiles-v1'
const MAX_TUILES = 600

/** Remplacée au build par la liste des fichiers construits. */
self.__PRECACHE__ = []

/**
 * Remplacée au build : les fichiers du précache qui n'empêchent pas
 * l'installation, et le SHA-256 de leur contenu (S803, #617).
 */
self.__EMPREINTES__ = {}

const OPTIONS_MATCH = { ignoreVary: true }

/*
  Tout ou rien (revue code S7) : un seul fichier en échec fait échouer
  l'installation, et l'ancien service worker — avec son cache complet —
  reste en place. `Promise.allSettled` laissait s'installer un cache partiel,
  puis l'activation effaçait l'ancien : plus de hors ligne, sans que rien ne
  le dise. Une exception depuis S803 : les communes (`garderLesDifferes`).

  `cache: 'reload'` : chaque fichier est relu au serveur, pas dans le cache
  HTTP du navigateur, qui pourrait rendre un `index.html` d'avant le
  déploiement pointant vers d'anciens fichiers.

  Pas de `skipWaiting` d'office : le nouveau service worker attend que les
  onglets ouverts sur l'ancienne version se ferment. Les activer de force
  cassait la carte de ces onglets, qui demandaient un fichier haché que le
  serveur n'avait plus. Il s'active quand la personne le demande : le
  bandeau « Nouvelle version » de la page envoie « activer » (revue globale
  S22 : sans cela, une application installée gardait l'ancienne version
  sans rien dire).
*/
self.addEventListener('message', (event) => {
  if (event.data === 'activer') void self.skipWaiting()
})

/*
  Un fichier de `assets/` porte l'empreinte de son contenu dans son nom :
  même nom, même contenu. S'il est déjà dans le cache d'une version
  précédente, on le reprend sans réseau (S295, revue d'architecture : chaque
  accord sur les données retéléchargeait tout, de l'ordre du méga-octet).
  Les autres fichiers (`index.html`, les communes, les icônes) n'ont pas
  d'empreinte : ils sont toujours relus au serveur.
*/
const HACHE = /\/assets\/[^/]+-[A-Za-z0-9_-]{8,}\.[a-z0-9]+$/

async function depuisUneVersionPrecedente(url) {
  if (!HACHE.test(new URL(url, self.location.href).pathname)) return undefined
  const noms = (await caches.keys()).filter((nom) => nom.startsWith(PREFIXE_APP) && nom !== CACHE_APP)
  for (const nom of noms) {
    const garde = await (await caches.open(nom)).match(new URL(url, self.location.href).href, OPTIONS_MATCH)
    if (garde) return garde
  }
  return undefined
}

/*
  Les communes de France (1,2 Mo) à part (S803, #617) : leur échec bloquait
  toute la version, et chaque version les redemandait. Leur contenu dit si une
  copie est la bonne, quelle que soit la version qui l'a gardée : le cache reste
  cohérent, avec ou sans elles. Absentes, la page les redemande (`useConnexion`).
*/
async function aLeBonContenu(url, reponse) {
  const octets = new Uint8Array(await crypto.subtle.digest('SHA-256', await reponse.clone().arrayBuffer()))
  return [...octets].map((o) => o.toString(16).padStart(2, '0')).join('') === self.__EMPREINTES__[url]
}

/*
  La liste d'avant (S809, #642) : si la neuve n'arrive pas, l'ancienne partait
  avec sa version, et chercher sa commune sans réseau ne donnait plus rien.
  Gardée sous une autre adresse : la page ne se dit pas prête, redemande la
  neuve, et reçoit celle-ci tant qu'elle n'arrive pas.
*/
const ANCIENNE = '?ancienne'

async function ancienneCopie(href) {
  for (const nom of (await caches.keys()).filter((n) => n.startsWith(PREFIXE_APP)).reverse()) {
    const cache = await caches.open(nom)
    const copie = (await cache.match(href, OPTIONS_MATCH)) ?? (await cache.match(href + ANCIENNE, OPTIONS_MATCH))
    if (copie) return copie
  }
  return undefined
}

async function garderLesDifferes(cache) {
  for (const url of Object.keys(self.__EMPREINTES__)) {
    const href = new URL(url, self.location.href).href
    let trouve
    for (const nom of (await caches.keys()).filter((n) => n.startsWith(PREFIXE_APP))) {
      const garde = await (await caches.open(nom)).match(href, OPTIONS_MATCH)
      if (garde && (await aLeBonContenu(url, garde))) trouve = garde
    }
    // Une copie d'un autre contenu sous ce nom de cache (installation refaite).
    if (!trouve) {
      const copie = await ancienneCopie(href)
      // Appareil plein : la neuve se tente quand même.
      if (copie) await cache.put(href + ANCIENNE, copie).catch(() => undefined)
      await cache.delete(href)
    }
    trouve ??= await fetch(new Request(url, { cache: 'reload' }))
    if (await aLeBonContenu(url, trouve)) {
      await cache.put(href, trouve)
      await cache.delete(href + ANCIENNE)
    }
  }
}

/** Au jugement (docs/stories/S803.md) : passé ce délai, la version s'installe sans les communes. */
const DELAI_DIFFERES = 60_000

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_APP)
      await Promise.all(
        self.__PRECACHE__.filter((url) => !(url in self.__EMPREINTES__)).map(async (url) => {
          const ancien = await depuisUneVersionPrecedente(url)
          if (ancien) return cache.put(new URL(url, self.location.href).href, ancien)
          return cache.add(new Request(url, { cache: 'reload' }))
        }),
      )
      await Promise.race([
        garderLesDifferes(cache).catch(() => undefined),
        new Promise((fin) => setTimeout(fin, DELAI_DIFFERES)),
      ])
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Seuls les anciens caches d'application partent ; les tuiles restent.
      const noms = await caches.keys()
      await Promise.all(
        noms
          .filter((nom) => nom.startsWith(PREFIXE_APP) && nom !== CACHE_APP)
          .map((nom) => caches.delete(nom)),
      )
      await self.clients.claim()
    })(),
  )
})

function estTuile(url) {
  return url.hostname === 'tile.openstreetmap.org'
}

/*
  Le réseau d'abord ; le cache si le réseau échoue **ou répond une erreur**
  (404, 5xx, portail captif). Revue globale S22 : un 404 était rendu tel
  quel alors que le cache avait le fichier — après un déploiement, la carte
  d'un onglet resté ouvert demandait un fichier haché que le serveur n'avait
  plus, et tombait.

  **Ou se tait trop longtemps** (S295, Bernard) : sur une 4G qui rame, le
  navigateur se croit en ligne et le `fetch` ne finit pas ; une page déjà en
  cache attendait sa fin. Passé `DELAI_RESEAU`, le cache répond, et la
  réponse du réseau, si elle arrive, met le cache à jour pour la fois
  suivante. Sans copie en cache, on attend le réseau : il n'y a rien
  d'autre à rendre. Seuil de présentation, tranché au jugement (§2) :
  4 s, le temps au-delà duquel une page blanche passe pour une panne ;
  écartés : 1 s (une 3G correcte servirait l'ancienne version à chaque
  ouverture) et 10 s (déjà l'abandon).
*/
const DELAI_RESEAU = 4000

/** Le réseau contre la montre : sa réponse si elle vient à temps et bonne, la copie gardée sinon. */
async function reseauOuGarde(event, reseau, garde) {
  // Le réseau perdant la course ne doit pas laisser de rejet sans suite, et
  // le service worker doit vivre jusqu'à sa mise en cache (revue adverse S295).
  event.waitUntil(reseau.catch(() => undefined))
  const attente = new Promise((fin) => setTimeout(() => fin(undefined), DELAI_RESEAU))
  try {
    const reponse = await Promise.race([reseau, attente])
    return reponse && reponse.ok ? reponse : garde
  } catch {
    return garde
  }
}

/*
  Un fichier du précache appartient à sa version : il ne se réécrit jamais en
  service (S787, #601). Seul un différé absent s'y ajoute, au bon contenu (S803). Un `index.html` neuf écrit dans le cache d'avant
  demandait, hors ligne, un script que ce cache n'avait pas : page blanche.
*/
function estDuPrecache(url) {
  const { origin, pathname } = new URL(url)
  return self.__PRECACHE__.some((f) => new URL(f, self.location.href).href === origin + pathname)
}

async function completer(cache, request, reponse) {
  const url = Object.keys(self.__EMPREINTES__).find((f) => new URL(f, self.location.href).href === request.url)
  if (url === undefined || (await cache.match(request, OPTIONS_MATCH))) return
  if (!(await aLeBonContenu(url, reponse))) return
  await cache.put(request, reponse.clone())
  await cache.delete(request.url + ANCIENNE)
}

async function reseauPuisCache(event, request) {
  const cache = await caches.open(CACHE_APP)
  // Une écriture en cache qui échoue (appareil plein) ne perd pas la réponse
  // du réseau : la page échouait alors qu'il avait répondu 200 (revue
  // globale du 19/10, A3).
  const reseau = fetch(request).then(async (reponse) => {
    if (reponse && reponse.ok) await (estDuPrecache(request.url) ? completer(cache, request, reponse) : cache.put(request, reponse.clone())).catch(() => undefined)
    return reponse
  })
  const garde = (await cache.match(request, OPTIONS_MATCH)) ?? (await cache.match(request.url + ANCIENNE, OPTIONS_MATCH))
  return garde ? reseauOuGarde(event, reseau, garde) : reseau
}

/*
  L'application (S787, #601) : la page du réseau n'est rendue qu'une fois ses
  scripts et ses styles gardés. Sur une 4G faible, une page neuve arrivait sans
  son script et restait blanche ; la version gardée, entière, s'ouvre à la
  place. Leurs noms portent leur empreinte : rien n'est écrasé, et la nouvelle
  version les reprend à son installation. La page, elle, n'est pas gardée.
*/
async function garderLesFichiersDe(cache, html) {
  const chemins = new Set([...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => new URL(m[1], self.location.href)).filter((u) => u.origin === self.location.origin && HACHE.test(u.pathname)).map((u) => u.href))
  await Promise.all(
    [...chemins].map(async (href) => {
      if (await cache.match(href, OPTIONS_MATCH)) return
      const reponse = await fetch(new Request(href))
      if (!reponse.ok) throw new TypeError(`${href} : ${reponse.status}`)
      await cache.put(href, reponse).catch(() => undefined)
    }),
  )
}

async function pageDeLApplication(event, request) {
  const cache = await caches.open(CACHE_APP)
  // Jamais `request` : une version d'avant S787 a pu garder « /?raccourci=… ».
  const garde = await cache.match('./index.html', OPTIONS_MATCH)
  if (!garde) return fetch(request)
  const reseau = fetch(request).then(async (reponse) => {
    if (reponse.ok) await garderLesFichiersDe(cache, await reponse.clone().text())
    return reponse
  })
  return reseauOuGarde(event, reseau, garde)
}

/*
  Une page statique ni gardée ni joignable : la page de repli, à la place de
  l'erreur du navigateur (S803, #617). L'adresse demandée reste, « Réessayer »
  la redemande ; les liens du repli, écrits depuis la racine, y sont ramenés.
*/
async function pageStatique(event, request) {
  try {
    return await reseauPuisCache(event, request)
  } catch (erreur) {
    const repli = await (await caches.open(CACHE_APP)).match('./hors-ligne.html', OPTIONS_MATCH)
    if (!repli) throw erreur
    const html = (await repli.text()).replaceAll('="./', `="${self.registration.scope}`)
    return new Response(html, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  }
}

/*
  Un fichier haché déjà gardé est rendu sans réseau (S559) : même nom, même
  contenu, donc rien à attendre. Avant, chacun passait par le réseau, jusqu'à
  `DELAI_RESEAU` sur une 4G muette ; le dictionnaire anglais, que la page
  n'attend que 3 s, n'arrivait alors jamais.
*/
async function hacheOuReseau(event, request) {
  const garde = await (await caches.open(CACHE_APP)).match(request, OPTIONS_MATCH)
  return garde ?? reseauPuisCache(event, request)
}

async function limiterTuiles(cache) {
  const entrees = await cache.keys()
  if (entrees.length <= MAX_TUILES) return
  await Promise.all(entrees.slice(0, entrees.length - MAX_TUILES).map((c) => cache.delete(c)))
}

/*
  L'âge d'une tuile est celui que son serveur a fixé (politique d'usage des
  tuiles d'OpenStreetMap, §3.2 : suivre ses en-têtes ; lue le 30/12, S803).
  `Expires` se lit d'un autre site, `Date` et `Age` non. Illisible : la tuile
  reste gardée, sans âge inventé (AGENTS.md §2).
*/
function estPerimee(tuile) {
  return Date.parse(tuile.headers.get('Expires') ?? '') < Date.now()
}

async function cachePuisReseau(event, request) {
  const cache = await caches.open(CACHE_TUILES)
  const enCache = await cache.match(request, OPTIONS_MATCH)
  if (enCache) {
    // Remise en fin de file : l'éviction part de la tuile la moins
    // récemment vue, pas de la plus anciennement mise en cache (S295,
    // Bernard : la zone qu'on consulte souvent partait quand même).
    // Un `put` seul, pas `delete` puis `put` : l'entrée est remplacée et
    // ajoutée en fin de liste d'un même geste (spécification Cache, « batch
    // cache operations »), sans instant où la tuile manque (revue adverse
    // S295). Coût : une écriture par tuile lue.
    const remettre = cache.put(request, enCache.clone()).catch(() => undefined)
    // Périmée, elle est rendue aussitôt et remplacée ensuite. Sans réseau ou
    // sur une erreur, elle reste. Requête ordinaire : le cache HTTP du
    // navigateur la rend conditionnelle (If-None-Match).
    const rafraichir = async () => {
      await remettre
      const neuve = await fetch(request)
      if (neuve.ok) await cache.put(request, neuve)
    }
    event.waitUntil(estPerimee(enCache) ? rafraichir().catch(() => undefined) : remettre)
    return enCache
  }
  const reponse = await fetch(request)
  if (reponse && (reponse.ok || reponse.type === 'opaque')) {
    await cache.put(request, reponse.clone()).catch(() => undefined)
    void limiterTuiles(cache)
  }
  return reponse
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (request.mode === 'navigate') {
    // L'application n'a qu'une adresse, la racine. Partout ailleurs (pages
    // statiques, adresse inconnue), `index.html` servi en secours chercherait
    // ses fichiers au mauvais endroit (chemins relatifs) et resterait blanc :
    // la page déjà vue vient du cache, la 404 du réseau passe telle quelle
    // (S648), une page jamais vue ouvre le repli hors ligne (S803). Une liste de
    // dossiers à exclure laissait passer toute adresse inconnue.
    const sousLaPortee = url.pathname.slice(new URL(self.registration.scope).pathname.length)
    const estApplication = sousLaPortee === '' || sousLaPortee === 'index.html'
    event.respondWith(estApplication ? pageDeLApplication(event, request) : pageStatique(event, request))
    return
  }
  if (url.origin === self.location.origin) {
    event.respondWith(HACHE.test(url.pathname) ? hacheOuReseau(event, request) : reseauPuisCache(event, request))
    return
  }
  if (estTuile(url)) event.respondWith(cachePuisReseau(event, request))
  // Tout le reste (liens externes ouverts par la personne) : au réseau.
})
