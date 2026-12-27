/**
 * Le jour d'un lot de Claude (S603, #427). Le workflow le compte une fois et
 * le passe (`DATE_DU_LOT`) : compté aussi ici, un lancement à minuit UTC
 * écrivait un fichier que l'étape cherchait au jour d'avant.
 */
export function dateDuLot(env: Readonly<Record<string, string | undefined>> = process.env, maintenant: Date = new Date()): string {
  const passe = env['DATE_DU_LOT']
  return passe !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(passe) ? passe : maintenant.toISOString().slice(0, 10)
}
