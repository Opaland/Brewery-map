/**
 * S280 — le seul endroit des outils qui parle au réseau. Chaque requête,
 * reprise comprise, est comptée par hôte ; le bilan s'écrit sur la sortie
 * d'erreur quand l'outil se termine. `tests/unit/requetes.test.ts` refuse un
 * `fetch(` ou un `curl` direct ailleurs dans `outils/`.
 */
import { bilanDesRequetes, compterRequete } from '../src/core/requetes'

/** Le nom que les outils donnent aux services qu'ils interrogent, écrit une fois (S776). */
export const AGENT = 'MousseDePoche/1.0 (https://github.com/Opaland/Brewery-map)'
/** Celui de la découverte (Nominatim) : un autre nom, laissé tel quel (S776). */
export const AGENT_CURATION = 'MousseDePoche-curation/1.0 (https://github.com/Opaland/Brewery-map)'

/** Celui de la lecture des notes OSM (S820) : le projet et sa version, sans adresse ni nom. */
export const AGENT_NOTES = 'MousseDePoche-veille/1.0'

/** Les requêtes envoyées, par hôte. */
export const COMPTE = new Map<string, number>()

process.on('exit', () => {
  const bilan = bilanDesRequetes(COMPTE)
  if (bilan !== '') console.error(`\n${bilan}`)
})

/** `fetch`, compté. */
export function fetchCompte(url: string | URL, init?: RequestInit): Promise<Response> {
  compterRequete(COMPTE, url.toString())
  return fetch(url, init)
}

/**
 * Le texte d'une adresse de service, compté ; une erreur pour tout ce qui
 * n'est pas une réponse 2xx rendue à temps. Une redirection en est une : une
 * API qui déménage se corrige à la main (S789, comme `curl` sans `-L` avant).
 *
 * Dans une session cloud, le mandataire peut couper `fetch` : Node ne le
 * prend que si `NODE_USE_ENV_PROXY=1` est posé avant son lancement (Node 22.21).
 */
export async function lireCompte(url: string, delaiS: number): Promise<string> {
  const r = await fetchCompte(url, { redirect: 'manual', headers: { 'User-Agent': AGENT }, signal: AbortSignal.timeout(delaiS * 1000) })
  if (!r.ok) throw new Error(`${String(r.status)} : ${url}`)
  return r.text()
}
