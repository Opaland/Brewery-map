import { enActivite } from './activite'
import { CHAMPS_COMPLETUDE, type ChampCompletude } from './completude'
import { echapper, gabaritDePage, nomDuDepartement } from './pages'
import type { Brasserie } from './schema'

/**
 * S406 (#375) — La couverture : ce que la carte sait, département par
 * département, sur une page écrite au build. Les définitions sont celles des
 * outils (`CHAMPS_COMPLETUDE`, §4) ; les comptes portent sur les brasseries
 * en activité.
 *
 * Présentation tranchée ici (§2), pistes écartées : des pourcentages par
 * département (« 75 % » de quatre fiches trompe) ; une « date moyenne de
 * vérification » (une moyenne de dates ne dit rien) ; la lecture la plus
 * ancienne (74 fiches en activité n'ont pas de date le 27/12 : elle ne serait
 * pas établie, revue adverse). La page compte les fiches datées et donne la
 * lecture la plus récente.
 */

export const DOSSIER_DE_LA_COUVERTURE = 'couverture'

export interface LigneDeCouverture {
  fiches: number
  /** Ce qu'on peut y faire est établi (catégorie 1 à 4). */
  etablies: number
  horaires: number
  telephone: number
  bieres: number
  /** Les fiches dont la lecture est datée : les autres ne disent pas quand elles ont été lues. */
  datees: number
  /** La lecture la plus récente, parmi les fiches datées. */
  plusRecente?: string
}

const present = (champ: ChampCompletude) => CHAMPS_COMPLETUDE.find((c) => c.champ === champ)?.present ?? (() => false)

function ligne(fiches: readonly Brasserie[]): LigneDeCouverture {
  const dates = fiches.map((b) => b.verifieLe).filter((d): d is string => d !== undefined).sort()
  const plusRecente = dates.at(-1)
  return {
    fiches: fiches.length,
    etablies: fiches.filter(present('categorie')).length,
    horaires: fiches.filter(present('horaires')).length,
    telephone: fiches.filter(present('telephone')).length,
    bieres: fiches.filter(present('bieres')).length,
    datees: dates.length,
    ...(plusRecente === undefined ? {} : { plusRecente }),
  }
}

export function couverture(fiches: readonly Brasserie[]): { lignes: (LigneDeCouverture & { d: string })[]; france: LigneDeCouverture; fermees: number } {
  const actives = fiches.filter(enActivite)
  const codes = [...new Set(actives.map((b) => b.d))].sort((a, b) => a.localeCompare(b))
  return {
    lignes: codes.map((d) => ({ d, ...ligne(actives.filter((b) => b.d === d)) })),
    france: ligne(actives),
    fermees: fiches.length - actives.length,
  }
}

const jour = (date: string | undefined) => (date === undefined ? '—' : date.split('-').reverse().join('/'))
const part = (n: number, total: number) => (total === 0 ? '' : ` (${String(Math.round((100 * n) / total))} %)`)

export function pageDeCouverture(fiches: readonly Brasserie[]): string {
  const { lignes, france, fermees } = couverture(fiches)
  const cellules = (l: LigneDeCouverture) => `${[l.fiches, l.etablies, l.horaires, l.telephone, l.bieres, l.datees].map((n) => `<td>${String(n)}</td>`).join('')}<td>${jour(l.plusRecente)}</td>`
  const corps = `<h1>Ce que la carte sait, département par département</h1>
<p>${String(france.fiches)} brasseries en activité dans ${String(lignes.length)} départements. Pour ${String(france.etablies)} d’entre elles${part(france.etablies, france.fiches)}, une source établit ce qu’on peut y faire ; ${String(france.horaires)} ont une grille d’horaires${part(france.horaires, france.fiches)}, ${String(france.telephone)} un téléphone${part(france.telephone, france.fiches)}, ${String(france.bieres)} leurs bières${part(france.bieres, france.fiches)}.${fermees === 0 ? '' : ` ${String(fermees)} ${fermees === 1 ? 'brasserie fermée n’est pas comptée' : 'brasseries fermées ne sont pas comptées'} ici.`}</p>
<p>Un département sans brasserie en activité sur la carte n’est pas listé : la carte ne sait pas dire « cherché, rien trouvé ». Les points OpenStreetMap que l’application ajoute à sa liste, non vérifiés, ne sont pas comptés non plus.</p>
<h2 id="tableau-titre">Par département</h2>
<p>« Établies » : une source dit ce qu’on peut y faire. « Datées » : la fiche dit quel jour elle a été lue${france.datees === france.fiches ? '' : ` (${String(france.fiches - france.datees)} ne le disent pas)`}. « Dernière lecture » : la plus récente, parmi les fiches datées du département.</p>
<div class="defile" tabindex="0" role="region" aria-labelledby="tableau-titre">
<table class="couverture">
<thead><tr><th scope="col">Département</th><th scope="col">Brasseries</th><th scope="col">Établies</th><th scope="col">Horaires</th><th scope="col">Téléphone</th><th scope="col">Bières</th><th scope="col">Datées</th><th scope="col">Dernière lecture</th></tr></thead>
<tbody>
${lignes.map((l) => `<tr><th scope="row"><a href="../departements/${l.d}/">${echapper(nomDuDepartement(l.d))}</a></th>${cellules(l)}</tr>`).join('\n')}
</tbody>
<tfoot><tr><th scope="row">France</th>${cellules(france)}</tr></tfoot>
</table>
</div>
<h2>Aider à compléter</h2>
<p>Une fiche se trompe, ou vous êtes la brasserie ? Sur sa page ou sa fiche dans l’application, « Signaler une erreur » dit comment l’écrire, avec un lien vers votre source. Une brasserie manque ? Tout en bas de l’application, « Une brasserie manque ? » mène à « La signaler ». Une fiche n’affirme rien qu’une page publique ne dise.</p>
<p>Les fiches elles-mêmes se téléchargent : <a href="../donnees/">données ouvertes</a>.</p>`
  return gabaritDePage({
    chemin: `${DOSSIER_DE_LA_COUVERTURE}/`,
    racine: '../',
    titre: 'Ce que la carte sait, département par département — Mousse de Poche',
    description: `${String(france.fiches)} brasseries artisanales en activité dans ${String(lignes.length)} départements : pour combien la carte sait ce qu’on peut y faire, les horaires, un téléphone, les bières.`,
    corps,
  })
}
