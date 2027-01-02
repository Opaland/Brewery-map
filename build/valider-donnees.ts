import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { Plugin } from 'vite'
import { validerEvenements } from '../src/core/evenements.ts'
import { erreursDesNomsDevenus, nomsActuels, type NomsDevenus } from '../src/core/noms-devenus.ts'
import { validerFichierOsm, type FichierOsm } from '../src/core/osm-france.ts'
import { fichesSansIdentifiant, validerBrasseries } from '../src/core/schema.ts'

/**
 * Fait échouer `vite build` si un fichier de brasseries importé ne respecte
 * pas le schéma.
 *
 * La validation vit **là où les données entrent dans le bundle**, et non dans
 * un script qu'il faudrait penser à lancer avant : un contrôle qu'il faut
 * penser à lancer ne garde rien (CLAUDE.md §6quater). Tant que l'application
 * n'importe pas le fichier, il n'y a rien à garder ; dès qu'elle l'importe,
 * il ne peut plus entrer invalide.
 *
 * `enforce: 'pre'` : le contenu est encore le texte JSON brut, avant que le
 * plugin JSON de Vite ne le transforme en module.
 */
export const MOTIF_DONNEES = /[\\/]data[\\/]breweries\.json$/

export function validerDonnees(motif: RegExp = MOTIF_DONNEES): Plugin {
  return {
    name: 'mousse-valider-donnees',
    enforce: 'pre',
    transform(code, id) {
      if (!motif.test(id.split('?')[0] ?? id)) return null
      let contenu: unknown
      try {
        contenu = JSON.parse(code)
      } catch (e) {
        this.error(`${id} : JSON illisible — ${String(e)}`)
      }
      const verdict = validerBrasseries(contenu)
      if (!verdict.ok) {
        const extrait = verdict.erreurs.slice(0, 20).join('\n  ')
        const reste = verdict.erreurs.length > 20 ? `\n  … et ${String(verdict.erreurs.length - 20)} autres` : ''
        this.error(`${id} : ${String(verdict.erreurs.length)} erreur(s) de schéma\n  ${extrait}${reste}`)
      }
      // S492 : une fiche publiée a son `id` ; le schéma seul le laisse
      // facultatif, pour que la garde rejoue le fichier du 15/10.
      const sans = fichesSansIdentifiant(verdict.brasseries)
      if (sans.length > 0) {
        this.error(`${id} : ${String(sans.length)} fiche(s) sans identifiant (« ${sans.slice(0, 5).join(' », « ')} »${sans.length > 5 ? '…' : ''})`)
      }
      return null
    },
  }
}

const NOMS_DEVENUS = 'src/donnees-osm/noms-devenus.json'
export const MOTIF_OSM = /[\\/]src[\\/]donnees-osm[\\/]brasseries-osm\.json$/

/**
 * Le même garde pour la couche OpenStreetMap (S25) : son schéma, des noms
 * uniques, aucun nom repris du fichier de Cédric, aucune ligne qui désigne
 * une de ses fiches sous un nom voisin (S295).
 *
 * Y joint les noms sortis de la couche (S553), en « ancien nom → nom
 * d'aujourd'hui » : la page ne porte pas les `id`, et un morceau à part
 * retardait la couche d'un aller-retour (revue adverse). Un ancien nom qui ne
 * mène nulle part arrête le build, avec la commande qui répare.
 */
export function validerDonneesOsm(motif: RegExp = MOTIF_OSM): Plugin {
  return {
    name: 'mousse-valider-donnees-osm',
    enforce: 'pre',
    async transform(code, id) {
      if (!motif.test(id.split('?')[0] ?? id)) return null
      let contenu: unknown
      try {
        contenu = JSON.parse(code)
      } catch (e) {
        this.error(`${id} : JSON illisible — ${String(e)}`)
      }
      const fichier = JSON.parse(await readFile(path.resolve('data/breweries.json'), 'utf-8')) as { n: string; id?: string; lat: number; lon: number }[]
      const verdict = validerFichierOsm(contenu, new Set(fichier.map((b) => b.n)), fichier)
      if (!verdict.ok) {
        this.error(`${id} : ${String(verdict.erreurs.length)} erreur(s)\n  ${verdict.erreurs.slice(0, 20).join('\n  ')}`)
      }
      const table = JSON.parse(await readFile(path.resolve(NOMS_DEVENUS), 'utf-8')) as NomsDevenus
      const points = (contenu as FichierOsm).brasseries.map(([nom, osm]) => [nom, osm] as const)
      const erreurs = erreursDesNomsDevenus(table, fichier, points)
      if (erreurs.length > 0) this.error(`${NOMS_DEVENUS} : lancer « npx tsx outils/noms-devenus.ts »\n  ${erreurs.slice(0, 20).join('\n  ')}`)
      return { code: JSON.stringify({ ...(contenu as FichierOsm), devenus: nomsActuels(table, fichier, points) }), map: null }
    },
  }
}

export const MOTIF_EVENEMENTS = /[\\/]data[\\/]evenements\.json$/

/**
 * Le même garde pour les événements (S417) : schéma strict, fiches liées
 * connues et ouvertes. Y joint le nom de la fiche, que la page ne retrouverait
 * pas depuis l'`id` (`src/CeMoisCi.tsx`).
 */
export function validerDonneesEvenements(motif: RegExp = MOTIF_EVENEMENTS): Plugin {
  return {
    name: 'mousse-valider-evenements',
    enforce: 'pre',
    async transform(code, id) {
      if (!motif.test(id.split('?')[0] ?? id)) return null
      let contenu: unknown
      try {
        contenu = JSON.parse(code)
      } catch (e) {
        this.error(`${id} : JSON illisible — ${String(e)}`)
      }
      const fiches = JSON.parse(await readFile(path.resolve('data/breweries.json'), 'utf-8')) as { n: string; id?: string; fermee?: unknown }[]
      const verdict = validerEvenements(contenu, fiches)
      if (!verdict.ok) this.error(`${id} : ${String(verdict.erreurs.length)} erreur(s)\n  ${verdict.erreurs.slice(0, 20).join('\n  ')}`)
      return { code: JSON.stringify(verdict.evenements), map: null }
    },
  }
}
