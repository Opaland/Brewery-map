/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { politiqueDeSecurite } from './build/csp.ts'
import { prechargerCoucheOsm } from './build/precharger.ts'
import { precacheServiceWorker } from './build/precache-sw.ts'
import { validerDonnees, validerDonneesEvenements, validerDonneesOsm } from './build/valider-donnees.ts'
import { themeAuChoixPlugin } from './build/theme.ts'
import { viderDist } from './build/vider-dist.ts'
import { decouperDonnees } from './build/decouper-donnees.ts'
import { sansCle } from './build/sans-cle.ts'
import { motDuMois } from './build/mot-du-mois.ts'
import { pagesParDepartement } from './build/pages-departements.ts'
import { pagesStatiques } from './build/pages-statiques.ts'
import { policesDesPages } from './build/polices-des-pages.ts'
import { PORT_LOCAL } from './outils/port.ts'

export default defineConfig({
  // Chemins relatifs : la page tient sous /Brewery-map/ comme à la racine.
  // Repris de Sentiers, où ce réglage évite par construction le piège du
  // chemin de base GitHub Pages.
  base: './',
  // Un port par arbre de travail (S789), et jamais celui d'à côté s'il est pris (S302).
  preview: { port: PORT_LOCAL, strictPort: true },
  plugins: [viderDist(), themeAuChoixPlugin(), react(), validerDonnees(), decouperDonnees(), validerDonneesOsm(), validerDonneesEvenements(), precacheServiceWorker(), politiqueDeSecurite(), prechargerCoucheOsm(), motDuMois(), pagesParDepartement(), pagesStatiques(), policesDesPages(), sansCle()],
  test: {
    // S236 : l'étage « composants » (jsdom, choisi par fichier).
    // Les deux extensions partout : un test `.ts` posé parmi les composants ne tournait pas, sans rien dire (S504).
    include: ['tests/{unit,composants}/**/*.test.{ts,tsx}'],
    environment: 'node',
    // S387 (AGENTS.md §13) : aucun test n'appelle Claude pour de vrai.
    setupFiles: ['tests/setup-ia.ts', 'tests/setup-langue.ts'],
  },
})
