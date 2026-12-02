/**
 * S387 (#331) : aucun test n'appelle Claude pour de vrai (AGENTS.md §13).
 * Les variables ANTHROPIC_* sont effacées, et un fetch vers l'API est refusé.
 * Un test qui lance un outil en sous-processus hérite de cet environnement.
 */
for (const k of Object.keys(process.env)) if (k.startsWith('ANTHROPIC_')) Reflect.deleteProperty(process.env, k)

/** L'URL vise-t-elle Anthropic ? Lue par `URL` : majuscules, port et point final compris (revue adverse S387). */
export function versAnthropic(url: string): boolean {
  try {
    const hote = new URL(url).hostname.toLowerCase().replace(/\.$/, '')
    return hote === 'anthropic.com' || hote.endsWith('.anthropic.com')
  } catch {
    return false
  }
}

const fetchReel = globalThis.fetch
globalThis.fetch = (entree: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
  const url = typeof entree === 'string' ? entree : entree instanceof URL ? entree.href : entree.url
  if (versAnthropic(url)) return Promise.reject(new Error(`harnais IA : appel réel refusé dans les tests (${url})`))
  return fetchReel(entree, init)
}
