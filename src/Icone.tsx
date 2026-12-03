import { TRACES, type NomIcone } from './icones'

/**
 * Les icônes de Mousse de Poche (S398, #348, D9) : dessinées ici, en SVG en
 * ligne, plutôt que par la police du téléphone (l'étoile, le crayon et la
 * coche variaient d'un appareil à l'autre). Une icône accompagne toujours un
 * libellé, ne le remplace jamais : elle est cachée au lecteur d'écran et ne
 * prend pas le focus. Le trait est en `currentColor` : l'icône suit la couleur
 * du texte, en clair comme en sombre, sans couleur à elle (S395).
 * `tests/composants/icone.test.tsx` et `tests/e2e/icones.spec.ts` le tiennent.
 */
export function Icone({ nom }: { nom: NomIcone }) {
  return (
    <svg
      className="icone"
      data-icone={nom}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {TRACES[nom]()}
    </svg>
  )
}
