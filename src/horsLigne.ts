import { PREFIXE_APP } from './cacheTuiles'

/*
  Ce que l'écran dit du mode sans réseau (S803, #617). À part, chargé après le
  premier écran : son budget est presque plein (`tests/e2e/poids.spec.ts`).
*/
const COMMUNES = './communes-france.json'

export type HorsLigne = 'non' | 'autre' | 'prete'

/** Une clé de `src/textes/en.ts` par état ; « non » est aussi ce que dit la page en attendant ce fichier. */
export const PHRASES: Readonly<Record<Exclude<HorsLigne, 'non'>, string>> = {
  autre: 'Mise à jour en cours : sans connexion, l’application s’ouvre dans la version déjà gardée sur cet appareil.',
  prete: 'Prête pour une utilisation hors connexion sur cet appareil : fiches, liste, recherche de commune et carte déjà vue.',
}

/**
 * « Prête » se disait dès qu'un service worker était actif, l'ancien compris,
 * pendant une mise à jour. Le premier cache de l'application est celui en
 * service : une activation efface les autres, une installation ajoute le sien
 * après. Il est de cette version si sa page nomme le script de celle-ci. Tout y
 * est alors, sauf peut-être les communes, seules à pouvoir manquer.
 */
async function lire(): Promise<HorsLigne> {
  const nom = (await caches.keys()).find((n) => n.startsWith(PREFIXE_APP))
  const script = document.querySelector('script[type="module"][src]')?.getAttribute('src') ?? ''
  if (nom === undefined || script === '') return 'non'
  const cache = await caches.open(nom)
  const page = await cache.match('./index.html', { ignoreVary: true })
  if (page === undefined) return 'non'
  if (!(await page.text()).includes(script)) return 'autre'
  return (await cache.match(COMMUNES, { ignoreVary: true })) === undefined ? 'non' : 'prete'
}

/**
 * Communes toujours absentes, page ouverte : on les redemande toutes les minutes.
 * Un réseau faible revient sans évènement `online` (Bernard, S803). Délai au
 * jugement (AGENTS.md §2) : le fichier pèse 1,2 Mo, et n'est redemandé qu'en cas d'échec.
 */
export const DELAI_COMMUNES = 60_000

/** Relit l'état quand le service worker change ou que le réseau revient ; rend de quoi arrêter. */
export function suivreHorsLigne(dire: (etat: HorsLigne) => void): () => void {
  const sw = navigator.serviceWorker
  let vivant = true
  let reprise: ReturnType<typeof setTimeout> | undefined
  const lireEtDire = async () => {
    const etat = await lire()
    if (vivant) dire(etat)
    return etat
  }
  const relire = async () => {
    const { active } = await sw.ready
    // « Recharger » rouvre la page pendant l'activation : l'ancien cache est
    // encore là. On relit quand il est parti.
    if (active?.state === 'activating') {
      active.addEventListener('statechange', auChangement, { once: true })
      return
    }
    // Les communes n'étaient pas arrivées à l'installation : demandées à
    // travers le service worker, elles se gardent.
    if ((await lireEtDire()) !== 'non' || sw.controller === null || !navigator.onLine) return
    try {
      await fetch(COMMUNES)
    } finally {
      if ((await lireEtDire()) === 'non' && vivant) {
        clearTimeout(reprise)
        reprise = setTimeout(auChangement, DELAI_COMMUNES)
      }
    }
  }
  // Un échec (réseau, stockage refusé) laisse ce qui était dit.
  const auChangement = () => void relire().catch(() => undefined)
  auChangement()
  sw.addEventListener('controllerchange', auChangement)
  window.addEventListener('online', auChangement)
  return () => {
    vivant = false
    clearTimeout(reprise)
    sw.removeEventListener('controllerchange', auChangement)
    window.removeEventListener('online', auChangement)
  }
}
