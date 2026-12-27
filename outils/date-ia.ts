/**
 * La date d'un lancement (S620, #427) : celle que le workflow a déjà prise
 * (`DATE_IA`), sinon celle du jour. Calculée deux fois, un lancement à minuit
 * UTC écrivait un fichier que l'étape suivante cherchait à la veille : un
 * appel payé, et aucune PR.
 */
export function dateDuLancement(env: Readonly<Record<string, string | undefined>> = process.env, maintenant = new Date()): string {
  const donnee = env.DATE_IA
  if (donnee === undefined || donnee === '') return maintenant.toISOString().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(donnee) || Number.isNaN(Date.parse(donnee))) throw new Error(`DATE_IA illisible : « ${donnee} », attendu AAAA-MM-JJ.`)
  return donnee
}
