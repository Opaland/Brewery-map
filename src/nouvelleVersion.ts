/**
 * Une nouvelle version de l'application attend (revue globale S22) : les
 * données sont dans le JS, une fiche corrigée n'arrivait sur un téléphone
 * qu'une fois tous ses onglets fermés, sans que rien ne le dise.
 */
export const EVENEMENT_NOUVELLE_VERSION = 'mousse:nouvelle-version'

let activationDemandee = false

/** Annoncée avant que l'écran n'écoute, au « load » : il la lit en arrivant (S803). */
let annoncee = false
export const nouvelleVersionAnnoncee = () => annoncee

/*
  Quand chercher `sw.js` (S750). Le navigateur ne le fait qu'à une navigation,
  et une application installée n'en fait presque jamais. Seuils de
  présentation, au jugement (AGENTS.md §2) : une heure à l'écran, et 5 min au
  moins entre deux recherches pour qu'un va-et-vient entre applications n'en
  fasse pas une rafale. Écarté : recharger sans le demander (une saisie en
  cours serait perdue).
*/
export const INTERVALLE_RECHERCHE = 60 * 60 * 1000
export const ECART_MINIMAL = 5 * 60 * 1000

/** La requête ne porte rien : le navigateur redemande `sw.js`, notre fichier. */
function chercherPendantQueLaPageVit(reg: ServiceWorkerRegistration): void {
  // L'enregistrement vient de chercher, sauf s'il n'y avait pas de réseau.
  let derniere = navigator.onLine ? Date.now() : 0
  const chercher = () => {
    if (document.visibilityState !== 'visible' || Date.now() - derniere < ECART_MINIMAL) return
    derniere = Date.now()
    // Hors ligne ou serveur muet : une recherche ratée ne compte pas, le
    // retour du réseau cherche aussitôt.
    void reg.update().catch(() => {
      derniere = 0
    })
  }
  document.addEventListener('visibilitychange', chercher)
  window.addEventListener('online', chercher)
  setInterval(chercher, INTERVALLE_RECHERCHE)
}

export function surveillerMiseAJour(reg: ServiceWorkerRegistration | undefined): void {
  // Un navigateur rend toujours un enregistrement ; Playwright, service
  // worker bloqué, rend `undefined` — l'erreur a fait rougir la sonde de la
  // page publiée le 16/10 (test « aucune erreur JavaScript », partout.spec).
  if (reg === undefined) return
  const dire = () => {
    annoncee = true
    window.dispatchEvent(new Event(EVENEMENT_NOUVELLE_VERSION))
  }
  // Une version qui attend ne s'annonce que s'il y a déjà une version en
  // service : à la première visite, il n'y a rien à remplacer.
  // Celle qui attend n'est pas celle en service : WebKit livre « installed »
  // en retard à la première visite, le travailleur contrôlant déjà la page
  // (vu en CI le 28/12, bandeau à tort).
  const annoncer = () => {
    const enService = navigator.serviceWorker.controller
    if (reg.waiting !== null && enService !== null && reg.waiting !== enService) dire()
  }
  const suivre = (nouveau: ServiceWorker | null) => {
    nouveau?.addEventListener('statechange', () => {
      if (nouveau.state === 'installed') annoncer()
    })
  }
  annoncer()
  // Une installation commencée avant qu'on écoute (S750).
  suivre(reg.installing)
  reg.addEventListener('updatefound', () => {
    suivre(reg.installing)
  })
  let controlee = navigator.serviceWorker.controller !== null
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Recharger seulement si la personne l'a demandé. Sinon, un autre onglet
    // a activé la version : celui-ci tourne sur l'ancien code, dont les
    // fichiers ne sont plus en cache, et le dit (S750). `clients.claim()` de
    // la toute première installation ne remplace rien.
    if (activationDemandee) window.location.reload()
    else if (controlee) dire()
    controlee = true
  })
  chercherPendantQueLaPageVit(reg)
}

export function activerNouvelleVersion(): void {
  activationDemandee = true
  void navigator.serviceWorker.getRegistration().then((reg) => {
    const attente = reg?.waiting
    // Plus rien n'attend : un autre onglet l'a déjà activée. Le bouton ne
    // restait sans effet ; recharger suffit (audit S26, m1).
    if (attente === null || attente === undefined) window.location.reload()
    else attente.postMessage('activer')
  })
}
