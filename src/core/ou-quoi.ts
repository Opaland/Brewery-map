import { abregee, chercherCommunes, DEBUTS_VAGUES, exactDAbord, nomExact, type CommuneFrance, type CommuneIndexee } from './communes'
import { departementTape, NOMS_DEPARTEMENTS } from './departements'
import type { Point } from './distance'
import { apresLeMetier, motsCherches, normaliser, ouvreLeNom, repondAuxMots } from './recherche'
import { regionTapee } from './tournures'

/**
 * Ce que propose le champ unique « Où ? Quoi ? » (S765, #344) : des
 * communes, des départements, des brasseries. Chargé à la première frappe :
 * le premier écran n'en a pas besoin (`tests/e2e/poids.spec.ts`).
 */
export type Proposition = { exact: boolean } & (
  | { genre: 'commune'; commune: CommuneFrance }
  | { genre: 'departement'; code: string }
  | { genre: 'brasserie'; nom: string; lieu: string }
)

export interface GroupePropose {
  genre: Proposition['genre']
  options: Proposition[]
}

/** Au plus, par groupe : seuils de présentation (§2), la liste doit rester sous les yeux. */
const MAX = { commune: 6, departement: 3, brasserie: 4 } as const

/**
 * Les communes qui répondent, dans l'ordre de l'ancien champ de la commune
 * (S21, S390, S433, S727) : près du départ, puis toute la France si elle est
 * là ; le nom exact d'abord.
 */
export function chercherPourLeChamp({
  texte,
  proches,
  toutes,
  depuis,
  sansDepart,
}: {
  texte: string
  proches: readonly CommuneIndexee[]
  /** Toute la France, quand on l'a demandée en plus des proches. */
  toutes: readonly CommuneIndexee[] | null
  depuis?: Point
  sansDepart: boolean
}): { communes: CommuneFrance[]; pres: number; procheExacte: boolean; composee: boolean } {
  // « Brasseries Lyon » (S802) : la commune de ce nom, et celles que la liste
  // montre, dont il est le début en mots entiers (« Aix », S808). Pas moins :
  // « brasserie geor » est un nom de brasserie en train de s'écrire.
  const [lieu] = apresLeMetier(motsCherches(texte))
  if (lieu !== undefined) {
    const exacte = (c: CommuneIndexee) => c.sansApostrophe === lieu || c.forme.slice(1) === lieu
    const nommees = (toutes ?? proches).filter((c) => exacte(c) || (!DEBUTS_VAGUES.has(lieu) && (ouvreLeNom(lieu, c.sansApostrophe) || ouvreLeNom(lieu, c.forme.slice(1)))))
    const communes = [...nommees.filter(exacte), ...nommees.filter((c) => !exacte(c))].map((c) => c.commune)
    return { communes: communes.slice(0, 8), pres: communes.length, procheExacte: nommees.some(exacte), composee: false }
  }
  const pres = chercherCommunes(proches, texte, 8, sansDepart ? undefined : depuis)
  // « Aix » : Aix-en-Provence avant Aix (19). Seulement avec le fichier
  // entier, rangé par population, donc sans départ (S727, #478).
  const composee = sansDepart ? abregee(proches, texte) : undefined
  let communes: CommuneFrance[]
  if (composee !== undefined) communes = [composee, ...exactDAbord(pres, texte).filter((c) => c !== composee)]
  else if (toutes === null) communes = exactDAbord(pres, texte)
  else {
    const deja = new Set(pres.map((c) => `${c[0]}|${c[1]}`))
    const loin = chercherCommunes(toutes, texte, 8).filter((c) => !deja.has(`${c[0]}|${c[1]}`))
    communes = exactDAbord([...pres, ...loin], texte)
  }
  return { communes: communes.slice(0, 8), pres: pres.length, procheExacte: pres.some((c) => nomExact(c, texte)), composee: composee !== undefined }
}

/**
 * Le département nommé ou numéroté en entier, puis, dès trois lettres, ceux dont le nom commence ainsi ;
 * pour une région, les siens (S773).
 */
function departements(texte: string, codes: Iterable<string>, region: readonly string[] | undefined): Proposition[] {
  const liste = [...codes].sort()
  if (region !== undefined) return liste.filter((c) => region.includes(c)).map((code) => ({ genre: 'departement', code, exact: false }))
  const exact = departementTape(texte, liste)
  // « Brasseries Vienne » (S802) : proposé, pas présélectionné ; un numéro reste
  // au bouton « Voir le département » (« brasserie 07 »).
  const duMetier = apresLeMetier(motsCherches(texte)).filter((l) => !/^\d/.test(l)).map((l) => departementTape(l, liste)).find((d) => d !== undefined)
  if (exact === undefined && duMetier !== undefined) return [{ genre: 'departement', code: duMetier, exact: false }]
  const debut = normaliser(texte)
  const commencent = debut.length < 3 ? [] : liste.filter((c) => c !== exact && normaliser(NOMS_DEPARTEMENTS[c] ?? '').startsWith(debut))
  return [...(exact === undefined ? [] : [exact]), ...commencent].map((code) => ({ genre: 'departement', code, exact: code === exact }))
}

/** Les brasseries de la liste dont le **nom** répond : l'exacte, puis celles qui commencent ainsi, puis les autres. */
function brasseries(texte: string, liste: readonly { n: string; c: string; d: string }[]): Proposition[] {
  const mots = motsCherches(texte)
  if (mots.length === 0) return []
  const tape = normaliser(texte)
  const rang = (nom: string) => {
    const n = normaliser(nom)
    return n === tape ? 0 : n.startsWith(tape) ? 1 : 2
  }
  return liste
    .filter((b) => repondAuxMots({ n: b.n, c: '' }, mots))
    .map((b) => ({ b, r: rang(b.n) }))
    .sort((a, b) => a.r - b.r)
    .map(({ b, r }) => ({ genre: 'brasserie', nom: b.n, lieu: `${b.c} (${b.d})`, exact: r === 0 }))
}

/**
 * Les groupes à montrer. Un groupe dont la première option porte exactement
 * ce qui est tapé passe devant : « Gers » est d'abord le département, pas
 * Gerstheim. À égalité, communes, départements, brasseries. Une région (S773)
 * passe devant le village du même nom, et montre tous ses départements ; une
 * brasserie au nom exact passe devant elle.
 */
export function proposer(entree: {
  texte: string
  communes: readonly CommuneFrance[]
  departements: Iterable<string>
  departementChoisi?: string
  /** La liste affichée : on ne propose pas un nom qu'elle ne montrerait pas. */
  brasseries: readonly { n: string; c: string; d: string }[]
}): GroupePropose[] {
  const { texte } = entree
  if (texte.trim().length < 2) return []
  const region = regionTapee(texte)
  const tous: GroupePropose[] = [
    { genre: 'commune', options: entree.communes.map((commune) => ({ genre: 'commune', commune, exact: nomExact(commune, texte) })) },
    { genre: 'departement', options: departements(texte, entree.departements, region).filter((o) => o.genre !== 'departement' || o.code !== entree.departementChoisi) },
    { genre: 'brasserie', options: brasseries(texte, entree.brasseries) },
  ]
  const groupes = tous.map((g) => ({ ...g, options: region !== undefined && g.genre === 'departement' ? g.options : g.options.slice(0, MAX[g.genre]) })).filter((g) => g.options.length > 0)
  // « Brasserie de Bretagne » est une brasserie avant d'être la région (revue adverse S773).
  const uneBrasserie = groupes.some((g) => g.genre === 'brasserie' && g.options[0]?.exact === true)
  const rang = (g: GroupePropose) => {
    if (uneBrasserie && region !== undefined) return g.genre === 'brasserie' ? -1 : 0
    return region !== undefined && g.genre === 'departement' ? -1 : g.options[0]?.exact === true ? 0 : 1
  }
  return groupes.sort((a, b) => rang(a) - rang(b))
}
