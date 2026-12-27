import type { ReactNode } from 'react'

/**
 * Les tracés des icônes (S398, #348), à part du composant `Icone` pour que
 * celui-ci n'exporte qu'un composant (rechargement à chaud de Vite). Chaque
 * tracé est une fonction : rien n'est construit à l'import. Les outils de
 * `outils/` importent `Fiche.tsx` sous `tsx`, sans le JSX automatique, et un
 * tracé construit à l'import les faisait tomber (`outil-curation.test.ts`).
 */
export const TRACES = {
  favori: () => <path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z" fill="currentColor" />,
  'favori-vide': () => <path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z" />,
  visite: () => <path d="M5 12.5l4.5 4.5L19 7.5" />,
  // Un lieu : « J'y suis allé·e », avant la coche (S646).
  lieu: () => (
    <>
      <path d="M12 21c4.5-4.6 6.5-8 6.5-11a6.5 6.5 0 0 0-13 0c0 3 2 6.4 6.5 11z" />
      <circle cx="12" cy="10" r="2.2" />
    </>
  ),
  note: () => <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />,
  appeler: () => (
    <path d="M5 4h3.5l2 5-2.5 1.5a11 11 0 0 0 5.5 5.5l1.5-2.5 5 2V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
  ),
  itineraire: () => <path d="M3.5 11L20.5 3.5 13 20.5l-2-7.5z" />,
  site: () => (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>
  ),
  bieres: () => <path d="M7 4h10l-1.2 16H8.2zM7.4 9h9.2" />,
  partager: () => (
    <>
      <circle cx="18" cy="5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
      <path d="M8.2 10.8l7.6-4.5M8.2 13.2l7.6 4.5" />
    </>
  ),
  refermer: () => <path d="M6 6l12 12M18 6L6 18" />,
  // Les trois écrans de la barre du bas (S495).
  liste: () => <path d="M8 6.5h12M8 12h12M8 17.5h12M4 6.5h.01M4 12h.01M4 17.5h.01" />,
  carte: () => <path d="M9 4.5L3.5 6.5v13L9 17.5l6 2 5.5-2v-13L15 6.5zM9 4.5v13M15 6.5v13" />,
  carnet: () => <path d="M6.5 3.5h11a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1h-11zM6.5 3.5v17M4.5 8h2M4.5 12h2M4.5 16h2M10.5 8.5h4" />,
} satisfies Record<string, () => ReactNode>

export type NomIcone = keyof typeof TRACES
export const NOMS_ICONES = Object.keys(TRACES) as NomIcone[]
