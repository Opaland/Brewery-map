/**
 * Un chargement demandé à plusieurs endroits n'est lancé qu'une fois (S735,
 * #250) : les demandes suivantes reçoivent la même promesse. Après un échec,
 * elle est oubliée, et la demande suivante recommence.
 */
export function demandeUnique<T>(charger: () => Promise<T>): () => Promise<T> {
  let demande: Promise<T> | undefined
  return () =>
    (demande ??= charger().catch((erreur: unknown) => {
      demande = undefined
      throw erreur
    }))
}
