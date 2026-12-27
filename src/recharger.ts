/**
 * Attente la plus longue avant de recharger quand même, en millisecondes.
 * Au jugement : assez pour le morceau de la carte sur une connexion lente,
 * assez court pour qu'un bouton touché ne paraisse pas mort.
 */
export const ATTENTE_MAX = 8000

/**
 * Les morceaux de l'application demandés et jamais venus. Le build pose un
 * `modulepreload` pour chacun ; WebKit n'inscrit pas une coupure parmi les
 * ressources lues.
 */
function morceauxManquants(): string[] {
  // Un fichier servi en erreur (404, 503) n'est pas venu non plus : Chromium
  // en donne l'état, WebKit seulement un corps vide.
  const venu = (e: PerformanceResourceTiming) => ((e as { responseStatus?: number }).responseStatus ?? 200) < 400 && e.encodedBodySize !== 0
  const lus = new Set((performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter(venu).map((e) => e.name))
  return [...document.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"]')].map((l) => l.href).filter((u) => !lus.has(u))
}

/**
 * « Recharger la page » (S504, #250). WebKit garde en mémoire l'échec d'un
 * module, d'un rechargement à l'autre : la carte coupée par le réseau ne
 * revenait jamais sur iPhone. Redemander le fichier hors du cache efface cet
 * échec. Les adresses sont celles de nos propres fichiers ; rien d'autre ne part.
 */
export async function rechargerLaPage(recharger: () => void = () => {
  window.location.reload()
}): Promise<void> {
  const manquants = morceauxManquants()
  if (manquants.length > 0) {
    await Promise.race([
      Promise.allSettled(manquants.map((u) => fetch(u, { cache: 'reload' }))),
      new Promise((ok) => setTimeout(ok, ATTENTE_MAX)),
    ])
  }
  recharger()
}
