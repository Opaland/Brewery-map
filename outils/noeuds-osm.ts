import type { PageLue } from './lire-page'

const NOEUD = /^https:\/\/api\.openstreetmap\.org\/api\/0\.6\/node\/(\d+)\.json$/
const PAR_PAQUET = 100

/**
 * S412 : les nœuds OpenStreetMap d'un lot, lus par paquets de 100 dans une
 * même réponse. Un nœud que le paquet ne rend pas (supprimé, ou paquet refusé)
 * n'est pas dans la table : il se lit alors seul, et c'est cette lecture qui
 * dit s'il existe.
 */
export async function lireNoeudsParPaquets(urls: readonly string[], lire: (url: string) => Promise<PageLue>): Promise<Map<string, PageLue>> {
  const lus = new Map<string, PageLue>()
  const parNumero = new Map(
    [...new Set(urls)].flatMap((url): [string, string][] => {
      const id = NOEUD.exec(url)?.[1]
      return id === undefined ? [] : [[id, url]]
    }),
  )
  const numeros = [...parNumero.keys()]
  for (let i = 0; i < numeros.length; i += PAR_PAQUET) {
    const r = await lire(`https://api.openstreetmap.org/api/0.6/nodes.json?nodes=${numeros.slice(i, i + PAR_PAQUET).join(',')}`)
    if (!r.ok) continue
    for (const e of (JSON.parse(r.texte) as { elements: { id: number; visible?: boolean }[] }).elements) {
      const url = parNumero.get(String(e.id))
      if (url !== undefined && e.visible !== false) lus.set(url, { status: r.status, ok: true, texte: JSON.stringify({ elements: [e] }) })
    }
  }
  return lus
}
