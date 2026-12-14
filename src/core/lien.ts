/**
 * Un lien web qu'on peut mettre dans un `href` : « http:// » ou « https:// »
 * écrit en tête, tel quel, et le même protocole lu sur l'URL analysée
 * (CLAUDE.md §6bis) ; sans identifiant (« https://u:p@… » montre un hôte et
 * en ouvre un autre), le schéma en majuscules ou non. S425 (B4) : `new URL` lisait « https:foo.fr » et
 * « https:/foo.fr » comme « https://foo.fr/ », et rognait une espace en tête.
 * Une seule fois écrit, pour `lienSchema` et `siteSur` (§4).
 */
export function estLienWeb(valeur: string): boolean {
  if (!/^https?:\/\//i.test(valeur)) return false
  try {
    const url = new URL(valeur)
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.username === '' && url.password === ''
  } catch {
    return false
  }
}
