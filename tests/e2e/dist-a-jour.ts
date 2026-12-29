import { readFileSync } from 'node:fs'
import { ADRESSE_LOCALE } from '../../outils/port'
import { pourquoiDistPerime } from '../../outils/dist'

/**
 * Refuse de démarrer la suite Playwright sur un `dist/` plus vieux que les
 * sources.
 *
 * ## Pourquoi ceci existe alors qu'un hook le fait déjà
 *
 * Le crochet `dist-a-jour` (`outils/crochets-claude.ts`) pose la même question, et il l'a bien posée
 * pendant deux jours. Mais un hook `PreToolUse` juge la commande **avant**
 * qu'elle s'exécute, et une seule commande peut faire les deux :
 *
 *     python3 - <<'PY' ...modifie les sources... PY
 *     npm run build && npx playwright test
 *
 * Au moment où le hook regarde, `dist/` est encore à jour — les sources ne
 * seront modifiées qu'une milliseconde plus tard, par la commande qu'il
 * vient d'autoriser. Si le build échoue ensuite, Playwright teste la version
 * d'avant et passe au vert.
 *
 * C'est arrivé le 25/08 pendant la vérification du §1 du sprint 2 : deux
 * défauts délibérément réinjectés, `tsc -b` en échec sur deux imports
 * devenus inutiles, `dist/` inchangé, et **trois tests verts qui prouvaient
 * exactement le contraire de ce qu'on leur demandait**. Le hook n'a rien pu
 * faire : il avait déjà répondu.
 *
 * Ce contrôle-ci s'exécute dans le processus de Playwright, au moment du
 * démarrage. Il n'y a plus d'intervalle entre la vérification et l'usage —
 * c'est le seul endroit d'où l'on ne peut pas le contourner par accident.
 *
 * Le hook garde sa raison d'être : il refuse plus tôt, avec un message plus
 * utile, et évite d'attendre le démarrage du serveur pour l'apprendre. Les
 * deux ne font pas double emploi, ils couvrent deux instants différents.
 *
 * ## Ce qu'il ne fait pas
 *
 * Il ne construit pas à votre place. Construire en silence masquerait un
 * build cassé derrière un test lent — le même défaut, déplacé (c'est déjà
 * écrit dans le hook, et ça reste vrai ici). La réponse est la même aux deux
 * instants : `outils/dist.ts` (S302).
 *
 * ## Le serveur aussi (S614)
 *
 * Hors CI, un serveur déjà lancé sur le port est réutilisé. Le 27/12, celui d'un
 * autre worktree y tournait encore : 9 minutes de tests sur un `dist/` qui
 * n'était pas le bon, `dist/` étant pourtant à jour. On compare donc ce que
 * le serveur donne à ce qui est sur le disque.
 */

/**
 * `sw.js` porte l'empreinte de l'application, pas celle des pages écrites au
 * build (relecture du 27/12) : une page de chacune d'elles s'y ajoute.
 */
const TEMOINS = ['sw.js', 'pages.css', 'sitemap.xml', 'couverture/index.html', 'departements/69/index.html']

export default async function verifierDist(): Promise<void> {
  const raison = pourquoiDistPerime()
  if (raison !== null) throw new Error(raison)
  for (const f of TEMOINS) {
    const servi = await (await fetch(`${ADRESSE_LOCALE}/${f}`)).text()
    if (servi !== readFileSync(`dist/${f}`, 'utf8')) {
      throw new Error(`Le serveur de ${ADRESSE_LOCALE} sert un autre dist/ que celui de ce dossier (${f} diffère) : arrêtez-le, puis relancez.`)
    }
  }
}
