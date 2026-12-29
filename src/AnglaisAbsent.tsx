/** L'anglais n'est pas venu : dit près du bouton touché, dans l'en-tête ou la fiche (S777, S788). */
export function AnglaisAbsent({ className }: { className: string }) {
  return (
    <p className={className} role="alert" lang="en" data-testid="anglais-absent">
      English could not be loaded. Check your connection and try again.
    </p>
  )
}
