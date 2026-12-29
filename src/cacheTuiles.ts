/**
 * Les caches du service worker : le fond de carte déjà vu (S7), et
 * l'application, un cache par version. Les mêmes noms dans `public/sw.js` :
 * `tests/unit/jumeaux.test.ts` les tient d'accord (§4ter).
 */
export const CACHE_TUILES = 'mousse-tuiles-v1'
export const PREFIXE_APP = 'mousse-app-'

/**
 * Une adresse gardée parce que la personne l'a demandée, et qui dit où : les
 * communes d'un département, une page de brasserie ou de département, une
 * ouverture avec `?dep=…` (gardée avant S787). Rien de cela n'est précaché :
 * une absence ne dit rien. `communes/departements.json`, lui, l'est, le même
 * pour tous.
 */
export function ditUnLieu(adresse: string): boolean {
  const { pathname, search } = new URL(adresse)
  return search !== '' || /\/(communes\/\d\w+\.json$|(brasseries|departements)\/)/.test(pathname)
}

/**
 * « Tout effacer » retire aussi le fond de carte gardé et ce qui dit la région
 * consultée : sur un appareil partagé, ils montraient la zone où l'on s'était
 * trouvé (S295, S787, Léa). Le précache reste : l'application s'ouvre encore
 * hors ligne. Sans l'interface `caches` (navigateur sans service worker), rien
 * n'a été gardé.
 */
export async function oublierLesLieux(): Promise<void> {
  if (typeof caches === 'undefined') return
  await Promise.all([
    caches.delete(CACHE_TUILES),
    caches.keys().then((noms) =>
      Promise.all(
        noms
          .filter((nom) => nom.startsWith(PREFIXE_APP))
          .map(async (nom) => {
            const cache = await caches.open(nom)
            const lieux = (await cache.keys()).filter((r) => ditUnLieu(r.url))
            await Promise.all(lieux.map((r) => cache.delete(r, { ignoreVary: true })))
          }),
      ),
    ),
  ])
}
