/**
 * S816 (#654) — les extraits `visite` et `cuisine`, relus par le recontrôle
 * (`outils/recontrole.ts`) comme `controler` les relit dans un lot. Sans réseau.
 */
import { enActivite } from '../src/core/activite'
import { extraitSurLaPage } from '../src/core/curation'
import type { Possible } from '../src/core/visite-regles'
import { verdictDe, type Relecture } from './recontrole-regles'
import { ecartDeVisite } from './visite-sur-la-page'

interface Mots {
  extrait: string
  source: string
  verifieLe: string
}

interface FicheAvecMots {
  n: string
  c: string
  d: string
  visite?: (Mots & { possible: Possible }) | undefined
  cuisine?: Mots | undefined
  fermee?: unknown
}

const blocs = (fiches: readonly FicheAvecMots[]) =>
  fiches.filter((f) => enActivite(f)).flatMap((f) => (['visite', 'cuisine'] as const).flatMap((nom) => (f[nom] === undefined ? [] : [{ f, nom, bloc: f[nom] }])))

/** Les pages des extraits à relire, chacune une fois. */
export function motsARelire(fiches: readonly FicheAvecMots[]): string[] {
  return [...new Set(blocs(fiches).map((b) => b.bloc.source))]
}

const ecartDe = (bloc: Mots | (Mots & { possible: Possible }), texte: string): string | undefined => {
  if (!extraitSurLaPage(bloc.extrait, texte)) return 'extrait disparu'
  return 'possible' in bloc && ecartDeVisite(bloc, texte) !== undefined ? 'extrait contredit par sa phrase' : undefined
}

/**
 * La partie « visite et cuisine » du rapport. Une page qui n'a pas répondu, ou
 * un PDF, ne dit rien de l'extrait : il se compte, sans nommer la fiche.
 */
export function rapportMots(fiches: readonly FicheAvecMots[], relectures: readonly Relecture[]): { texte: string; bilan: string } {
  const parSource = new Map(relectures.map((r) => [r.src, r.page]))
  const lignes: string[] = []
  const releves = blocs(fiches)
  let muets = 0
  for (const { f, nom, bloc } of releves) {
    const page = parSource.get(bloc.source) ?? null
    // Le nom vide n'est pas jugé : l'extrait lit la page mieux que lui.
    const verdict = verdictDe('', page)
    const ecart = verdict === 'introuvable' ? 'page introuvable' : verdict === 'lue' && page !== null && !page.texte.startsWith('%PDF') ? (ecartDe(bloc, page.texte) ?? '') : undefined
    if (ecart === undefined) muets++
    else if (ecart !== '') lignes.push(`| ${[f.n, `${f.c} (${f.d})`, nom, bloc.source, ecart, bloc.verifieLe.split('-').reverse().join('/')].map((c) => c.replace(/\|/g, '\\|')).join(' | ')} |`)
  }
  const sans = releves.length - muets - lignes.length
  const bilan = `visite et cuisine : ${String(releves.length)} extraits ; sans écart : ${String(sans)} ; écarts : ${String(lignes.length)} ; page non lue : ${String(muets)}`
  const texte = [
    '',
    '# La visite et la cuisine',
    '',
    `${String(releves.length)} extraits ; ${String(sans)} se relisent sans écart ; ${String(lignes.length)} ont un écart ; ${String(muets)} dont la page n’a pas été lue (refus, panne, réseau, PDF), dont rien n’est à conclure.`,
    ...(lignes.length === 0 ? [] : ['', '| Fiche | Commune | Ce qui est cité | Page | Écart | Lue le |', '|---|---|---|---|---|---|', ...lignes]),
  ]
  return { texte: `${texte.join('\n')}\n`, bilan }
}
