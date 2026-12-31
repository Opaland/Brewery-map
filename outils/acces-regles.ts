/**
 * S805 (#613) — l'entrée et les toilettes, relues : ce que `controler` et le
 * recontrôle (`outils/recontrole.ts`) comparent à la page citée. Sans réseau.
 */
import { BALISES_DE_BLOC } from './balises-de-bloc'
import { accesSurLaPage, type Acces } from '../src/core/acces'
import { enActivite } from '../src/core/activite'
import { extraitSurLaPage, texteComparable } from '../src/core/curation'
import { verdictDe, type Relecture } from './recontrole-regles'

/** « de plain-pied », cité d'une page qui écrit « n'est pas de plain-pied » (revue adverse S805). */
function phraseNiee(extrait: string, page: string): boolean {
  const e = texteComparable(extrait)
  // Les blocs et la ponctuation forte ferment une phrase ; `texteComparable` les efface.
  // Un retour à la ligne du source HTML n'en finit pas une ; dans un texte sans balises, si.
  const source = /<\w+[^>]*>/.test(page) ? page.replace(/\s+/g, ' ') : page
  // Un <br> sépare deux phrases, ou la négation de ses mots : les deux lectures, le doute l'emporte (S814).
  return ['\n', ' '].some((br) =>
    source
      .replace(/<br\b[^>]*>/gi, br)
      .replace(BALISES_DE_BLOC, '\n')
      // La ponctuation forte ferme une phrase ; `texteComparable` l'efface.
      .split(/[\n.!?;]+/)
      .map(texteComparable)
      .some((p) => p.includes(e) && /(?<![\p{L}])(?:pas|plus|non|jamais|bientot|bientôt|sauf)(?![\p{L}])/u.test(p.replaceAll(e, ' '))),
  )
}

/** Ce que la page ne dit pas, ou plus : les mots du site s'il est cité, sinon ceux d'acceslibre. */
export function ecartsDAcces(a: Acces, page: string): string[] {
  if (a.extrait !== undefined) {
    if (!extraitSurLaPage(a.extrait, page)) return ['extrait']
    return phraseNiee(a.extrait, page) ? ['extrait coupé d’une phrase qui le nie'] : []
  }
  return accesSurLaPage(a, page.replace(/<[^>]*>/g, ' '))
}

interface FicheAvecAcces {
  n: string
  c: string
  d: string
  acces?: Acces | undefined
  fermee?: unknown
}

const avecAcces = <F extends FicheAvecAcces>(f: F): f is F & { acces: Acces } => f.acces !== undefined && enActivite(f)

/** Les pages d'accès à relire, chacune une fois. */
export function accesARelire(fiches: readonly FicheAvecAcces[]): string[] {
  return [...new Set(fiches.filter(avecAcces).map((f) => f.acces.source))]
}

/**
 * La partie « entrée et toilettes » du rapport. Une page qui n'a pas répondu
 * ne dit rien de l'entrée : elle se compte, sans nommer la fiche.
 */
export function rapportAcces(fiches: readonly FicheAvecAcces[], relectures: readonly Relecture[]): { texte: string; bilan: string } {
  const parSource = new Map(relectures.map((r) => [r.src, r.page]))
  const lignes: string[] = []
  let muettes = 0
  const relevees = fiches.filter(avecAcces)
  for (const f of relevees) {
    const page = parSource.get(f.acces.source) ?? null
    // Le nom vide n'est pas jugé : `ecartsDAcces` lit la page mieux que lui.
    const verdict = verdictDe('', page)
    const ecarts = verdict === 'introuvable' ? ['page introuvable'] : verdict === 'lue' && page !== null ? ecartsDAcces(f.acces, page.texte) : undefined
    if (ecarts === undefined) muettes++
    else if (ecarts.length > 0) lignes.push(`| ${[f.n, `${f.c} (${f.d})`, f.acces.source, ecarts.join(', '), f.acces.verifieLe.split('-').reverse().join('/')].map((c) => c.replace(/\|/g, '\\|')).join(' | ')} |`)
  }
  const bilan = `accès : ${String(relevees.length)} relevés ; sans écart : ${String(relevees.length - muettes - lignes.length)} ; écarts : ${String(lignes.length)} ; page non lue : ${String(muettes)}`
  const texte = [
    '',
    '# L’entrée et les toilettes',
    '',
    `${String(relevees.length)} fiches ont un relevé ; ${String(relevees.length - muettes - lignes.length)} se relisent sans écart ; ${String(lignes.length)} ont un écart ; ${String(muettes)} dont la page n’a pas été lue (refus, panne, réseau), dont rien n’est à conclure.`,
    ...(lignes.length === 0 ? [] : ['', '| Fiche | Commune | Page | Écart | Lue le |', '|---|---|---|---|---|', ...lignes]),
  ]
  return { texte: `${texte.join('\n')}\n`, bilan }
}
