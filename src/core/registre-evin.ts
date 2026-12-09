/**
 * S409 (#378) — La grille « Loi Évin » des textes écrits par l'IA.
 *
 * La publicité pour l'alcool se limite aux informations objectives (Code de la
 * santé publique, L3323-4) : ni incitation à boire, ni excès, ni mise en scène
 * festive ou conviviale, ni promotion. Cédric a choisi la liste large le 04/12 :
 * un faux refus coûte une réécriture, une tournure qui passe coûte un risque
 * légal.
 *
 * Seuil de présentation tranché ici (§2), pistes écartées :
 * - le mot « boire » seul reste permis : dire qu'on peut boire sur place est
 *   le mode de consommation, une information objective, et c'est ce que la
 *   carte dit de chaque lieu ;
 * - « dégustation » reste permis (une dégustation proposée est un fait) ;
 *   l'impératif « dégustez » ne l'est pas ;
 * - « festival » reste permis (un événement daté est un fait) ; « festif » non ;
 * - « mousse » reste permis : c'est le nom de l'application ;
 * - « cuite » (une cuite de brassage), « soirée » (« ouvert en soirée ») et
 *   « célèbre » restent permis : ce sont des faits (revue adverse) ;
 * - un nom propre tiré des faits (« La Bonne Humeur », « Régal Potes ») n'est
 *   pas jugé : le texte doit le citer tel quel (`exclus`).
 * L'avis d'un juriste est remis à plus tard (#391).
 */

/** La phrase de S404, mot pour mot (`tests/unit/mention-sanitaire.test.ts`). */
export const MENTION_SANITAIRE = 'L’abus d’alcool est dangereux pour la santé, à consommer avec modération.'

export type RaisonEvin = 'incitation' | 'excès' | 'festif' | 'promotion'

/** Les motifs, écrits sur le texte sans accents, en minuscules, apostrophes droites. */
const TOURNURES: readonly { motif: RegExp; raison: RaisonEvin }[] = [
  // Incitation à boire
  { motif: /\blev(?:ez|ons|er)\s+(?:un|votre|vos|nos|son|le|les)\s+verres?\b/, raison: 'incitation' },
  { motif: /\btrinqu\w*/, raison: 'incitation' },
  { motif: /\btchin\b/, raison: 'incitation' },
  { motif: /\ba\s+(?:votre|ta|la\s+votre|notre)\s+sante\b/, raison: 'incitation' },
  { motif: /\ba\s+la\s+(?:votre|tienne|notre)\b/, raison: 'incitation' },
  { motif: /\bsante\s*!/, raison: 'incitation' },
  { motif: /\bbuv(?:ez|ons)\b/, raison: 'incitation' },
  { motif: /\b(?:venez|allez|allons|viens)\s+(?:boire|gouter|deguster)\b/, raison: 'incitation' },
  { motif: /\b(?:boire|buvons|prendre|prenez|prenons|siroter|sirotez)\s+(?:un|une|des|quelques|le|votre|vos)\s+(?:petits?\s+)?(?:coups?|verres?|pots?|godets?|mousses?|pintes?)\b/, raison: 'incitation' },
  { motif: /\blev\w*\s+le\s+coude\b/, raison: 'incitation' },
  { motif: /\bregal(?:e|es|ez|ons|er)(?:[-\s]vous|[-\s]nous)?\b/, raison: 'incitation' },
  { motif: /\blaissez[-\s]vous\s+tenter\b/, raison: 'incitation' },
  { motif: /\bfaites[-\s]vous\s+plaisir\b/, raison: 'incitation' },
  { motif: /\bn'hesitez\s+pas\s+a\s+(?:passer|venir|gouter|deguster|boire|vous\s+arreter)\b/, raison: 'incitation' },
  { motif: /\bne\s+manquez\s+pas\b/, raison: 'incitation' },
  { motif: /\b(?:savourez|degustez|goutez|craquez|succombez)\b/, raison: 'incitation' },
  { motif: /\b(?:delicieu(?:x|se|ses)|savoureu(?:x|se|ses)|regal|nectar|incontournables?)\b/, raison: 'incitation' },
  // Excès
  { motif: /\bsans\s+moderation\b/, raison: 'excès' },
  { motif: /\ba\s+volonte\b/, raison: 'excès' },
  { motif: /\ba\s+gogo\b/, raison: 'excès' },
  { motif: /\ba\s+flots?\b/, raison: 'excès' },
  { motif: /\bjusqu'a\s+plus\s+soif\b/, raison: 'excès' },
  { motif: /\b(?:ivresse|ivre|bourre|pompette|eme(?:che|chee))\b/, raison: 'excès' },
  // Registre festif ou convivial
  { motif: /\bfet(?:e|es|er|ons|ez)\b/, raison: 'festif' },
  { motif: /\bfesti(?:f|ve|fs|ves|vites?)\b/, raison: 'festif' },
  { motif: /\baperos?\b/, raison: 'festif' },
  { motif: /\bconvivia(?:l|le|les|ux|lite)\b/, raison: 'festif' },
  { motif: /\bbonne\s+humeur\b/, raison: 'festif' },
  { motif: /\bambiances?\b/, raison: 'festif' },
  { motif: /\bjoyeu(?:x|se|ses)\b/, raison: 'festif' },
  { motif: /\b(?:celebr(?:er|ons|ez|ee|ees|ant|ation|ations)|reveillons?)\b/, raison: 'festif' },
  // Promotion
  { motif: /\bpromo(?:s|tions?)?\b/, raison: 'promotion' },
  { motif: /\boffert(?:e|s|es)?\b/, raison: 'promotion' },
  { motif: /\bgratuit(?:e|s|es|ement)?\b/, raison: 'promotion' },
  { motif: /\bhappy\s+hours?\b/, raison: 'promotion' },
  { motif: /\breductions?\b/, raison: 'promotion' },
]

/**
 * Le texte réduit pour la recherche : formes de compatibilité dépliées (NFKD :
 * pleine chasse, ligatures), accents et caractères invisibles (catégories M et
 * Cf) retirés, minuscules, apostrophes droites. `origine[i]` donne, pour chaque
 * caractère réduit, l'indice du caractère écrit dont il vient, pour rendre la
 * tournure telle qu'écrite (revue adverse : « féte » décomposé, espace de
 * largeur nulle, « ＦＥＴＥ », « ﬁ » passaient).
 */
const APOSTROPHES = ['‘', '’', 'ʼ', '′', '＇', '`']

function normaliser(texte: string): { n: string; origine: number[] } {
  let n = ''
  const origine: number[] = []
  let i = 0
  for (const c of texte) {
    const reduit = (APOSTROPHES.includes(c) ? "'" : c).normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '').toLowerCase()
    for (const r of reduit) {
      n += r
      for (let k = 0; k < r.length; k++) origine.push(i)
    }
    i += c.length
  }
  origine.push(texte.length)
  return { n, origine }
}

/** Fin écrite du caractère réduit d'indice `j` : la fin du caractère écrit dont il vient. */
function finEcrite(texte: string, origine: readonly number[], j: number): number {
  const debut = origine[j] ?? texte.length
  return debut + (texte.codePointAt(debut) !== undefined && (texte.codePointAt(debut) ?? 0) > 0xffff ? 2 : 1)
}

/**
 * Les tournures refusées du texte, chacune une fois, telle qu'écrite, avec sa
 * raison. Les noms d'`exclus` (les brasseries et communes des faits) ne sont
 * pas jugés.
 */
export function tournuresRefusees(texte: string, exclus: readonly string[] = []): { tournure: string; raison: RaisonEvin }[] {
  const { n: brut, origine } = normaliser(texte)
  let n = brut
  for (const nom of exclus) {
    const cible = normaliser(nom).n.trim()
    if (cible === '') continue
    // Le nom seul, entre deux bornes de mot (code review du 09/12 : « Eu »
    // masquait « délicieuse » et « joyeux »).
    for (let k = n.indexOf(cible); k !== -1; k = n.indexOf(cible, k + 1)) {
      if (/[a-z0-9]/.test(n.charAt(k - 1)) || /[a-z0-9]/.test(n.charAt(k + cible.length))) continue
      n = n.slice(0, k) + ' '.repeat(cible.length) + n.slice(k + cible.length)
    }
  }
  const vues = new Set<string>()
  const trouvees: { debut: number; tournure: string; raison: RaisonEvin }[] = []
  for (const { motif, raison } of TOURNURES) {
    for (const m of n.matchAll(new RegExp(motif.source, 'g'))) {
      const debut = origine[m.index] ?? 0
      const tournure = texte.slice(debut, finEcrite(texte, origine, m.index + m[0].length - 1))
      const cle = `${m[0]}|${raison}`
      if (vues.has(cle)) continue
      vues.add(cle)
      trouvees.push({ debut, tournure, raison })
    }
  }
  return trouvees.sort((a, b) => a.debut - b.debut).map(({ tournure, raison }) => ({ tournure, raison }))
}

/**
 * Le texte se termine-t-il par la mention sanitaire, mot pour mot (apostrophes
 * droites, courbes ou ʼ) ? La consigne la veut en dernier (code review du 09/12).
 */
export function porteLaMention(texte: string): boolean {
  return texte.replace(/['ʼ]/g, '’').trimEnd().endsWith(MENTION_SANITAIRE)
}

/** Le registre d'un texte de l'IA, en phrases : tournures refusées, puis la mention si elle manque. */
export function erreursDeRegistre(texte: string, exclus: readonly string[] = []): string[] {
  const erreurs = tournuresRefusees(texte, exclus).map((t) => `tournure refusée (${t.raison}, Loi Évin) : « ${t.tournure} »`)
  if (!porteLaMention(texte)) erreurs.push('la mention sanitaire manque')
  return erreurs
}

/** Les noms propres d'un mot du mois, que la grille ne juge pas : brasseries et communes des faits. */
export const nomsDesFaits = (faits: { fichesDuMois: readonly { nom: string; commune: string }[] }): string[] =>
  faits.fichesDuMois.flatMap((f) => [f.nom, f.commune])
