/**
 * S805 (#613) — l'accès lu sur le site de la brasserie : ce que le bloc
 * affirme se lit dans l'extrait cité. Le schéma s'en sert, donc le build.
 * Une tournure inconnue est refusée, jamais devinée.
 */
export interface AccesCite {
  entree: 'plain-pied' | 'marches'
  marches?: number | undefined
  rampe?: 'fixe' | 'amovible' | undefined
  toilettes?: 'adaptees' | 'classiques' | 'aucune' | undefined
}

const NOMBRES = ['', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix']

/** Les accents restent : sans eux, « marché » se lirait « marche ». */
const mots = (s: string): string =>
  ` ${s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()} `

/** Juste avant un mot, ce qui le nie : « sans marche », « n'est pas de plain-pied ». */
const NIE = '(?<! (?:sans|aucune?|ni|(?:pas|non)(?: de| d)?(?: une?)?) )'
const WC = '(?:toilettes?|wc|sanitaires?)'
const dit = (motif: string) => new RegExp(`(?<= )${NIE}${motif}(?= )`, 'u')

const PLAIN_PIED = dit('plain pied')
const MARCHES = dit('marches?')
const TOILETTES = new RegExp(` ${WC} `)
const ADAPTEES = dit(`${WC}(?: (?!non |pas |peu |in)\\p{L}+){0,3} (?:adaptée?s?|pmr|handicapée?s?|mobilité réduite)`)
const AUCUNE = new RegExp(` (?:sans|aucune?|pas de) ${WC} (?!adapt|pmr|pour (?:les )?(?:personnes|handicap|pmr))`)

/** Les négations qu'on sait lire ; toute autre rend l'extrait douteux. */
const NEGATIONS_LUES = new RegExp(` (?:sans (?:aucune )?marches?|(?:pas de|aucune) marches?|(?:sans|aucune?|pas de) ${WC}|${WC} (?:non|pas) adaptée?s?)(?= )`, 'gu')

/**
 * Les seuls mots qu'un extrait peut porter. Une liste de mots suspects
 * laissait toujours passer une tournure (« pas tout à fait de plain-pied »,
 * « terrasse de plain-pied », « bientôt adaptées », « toilettes, parking
 * PMR » : Nadia et la revue adverse, S805). L'extrait se choisit court.
 */
const CONNUS = new Set(
  `l la le les un une des de du d et ou à a au est sont y il avec mais puis vers pour nos notre votre vos se fait
  boutique brasserie bar local entrée accès établissement porte plain pied marche marches petite petites quelques rampe fixe amovible demande
  toilettes toilette wc sanitaires sanitaire adapté adaptée adaptés adaptées pmr handicapé handicapés handicapée handicapées personnes mobilité réduite
  visiteurs clients public clientèle`.split(/\s+/).concat(NOMBRES.slice(1)),
)

/** Le premier mot que la règle ne sait pas lire. */
function motInconnu(e: string): string | undefined {
  return e.replace(NEGATIONS_LUES, '').split(' ').find((m) => m !== '' && !/^\d+$/.test(m) && !CONNUS.has(m))
}

/** Ce que l'extrait ne dit pas, ou dit et que le bloc tairait. Vide : tout se lit. */
export function defautsDeLExtrait(a: AccesCite, extrait: string): string[] {
  const e = mots(extrait)
  const defauts: string[] = []
  const exiger = (nom: string, present: boolean) => {
    if (!present) defauts.push(nom)
  }
  // Le mot promet sans décrire, et la fiche affiche l'extrait (Nadia).
  exiger('« accessible » ne décrit pas l’entrée', !/ (?:in)?accessibles? /.test(e))
  if (a.entree === 'plain-pied') {
    exiger('plain-pied', PLAIN_PIED.test(e))
    exiger('marches tues', !MARCHES.test(e))
  } else exiger('marches', MARCHES.test(e))
  if (a.marches !== undefined) exiger('nombre de marches', dit(`(?:${[String(a.marches), NOMBRES[a.marches]].filter(Boolean).join('|')}) (?:\\p{L}+ )?marches?`).test(e))
  if (a.rampe !== undefined) exiger('rampe', dit(`rampe (?:\\p{L}+ ){0,2}${a.rampe}`).test(e))
  const wc = AUCUNE.test(e) ? 'aucune' : ADAPTEES.test(e) ? 'adaptees' : TOILETTES.test(e) ? 'classiques' : undefined
  const inconnu = motInconnu(e)
  if (inconnu !== undefined) defauts.push(`tournure non lue : « ${inconnu} »`)
  if (a.toilettes !== wc) defauts.push(wc === undefined || a.toilettes !== undefined ? 'toilettes' : 'toilettes tues')
  return defauts
}
