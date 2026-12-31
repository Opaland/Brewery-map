/**
 * S415 (#384) — ce qu'une phrase dit de la visite. Le schéma s'en sert, donc
 * le build, et `controler` sur la phrase entière de la page. Toute tournure
 * douteuse est refusée, jamais devinée (revue adverse du 30/12).
 */
export type Possible = 'oui' | 'sur-reservation' | 'non'

const plier = (s: string): string => ` ${s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
/** Des mots entiers, dans un texte plié (sans accent ni ponctuation). */
const mots = (motif: string) => new RegExp(`(?<= )(?:${motif})(?= )`, 'gu')
const dit = (motif: string, texte: string) => mots(motif).test(texte)

const VISITE = 'visit(?:e|es|er|ez|ent|ons|ables?)'
const RDV = 'reservations?|reserver|reservez|rendez vous|rdv|inscription'
const RESERVATION = `${RDV}|sur (?:simple )?demande`
const JOUR = 'lundis?|mardis?|mercredis?|jeudis?|vendredis?|samedis?|dimanches?|week ends?|weekends?|jours? feries?|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|hiver|ete|vacances|semaine|matins?|soirs?|apres midi'

/** Le mot « visite » pour autre chose qu’entrer dans la brasserie. (« PURE », ici et plus bas : sans quoi la règle partait dans le premier écran.) */
const HORS_SUJET = /* @__PURE__ */ (() => [
  'rend\\p{L}*(?: (?:nous|leur|lui))?(?: une)?(?: petite)? visites?',
  'visites? (?:\\p{L}+ )?(?:virtuelles?|360|en ligne|videos?)',
  'visit(?:er|ez) (?:notre|nos|le|la|mon|ma) (?:page|boutique|magasin|blog|facebook|instagram|site(?! de (?:production|brassage)))',
  '(?:merci (?:de|pour)|lors de|pendant|apres|avant) (?:votre|leur) visite',
  '(?:venez|pour|passez) nous visiter',
].join('|'))()
const GROUPES =
  'groupes?|scolaires?|seminaires?|comites? d entreprise|cse|team building|reservee?s? (?:a|aux?)|(?:aux|pour (?:les|nos)) (?:membres|abonnes|adherents|societaires)|(?:pour|aux)(?: les)? (?:entreprises|professionnels|pros|associations|ecoles)|\\d+ (?:personnes?|pers|participants?) (?:minimum|mini|min|au moins)|(?:minimum|au moins|a partir)(?: de)? \\d+ (?:personnes?|pers|participants?)'
const PARTICULIERS = 'particuliers?|individuels?|tout public|pour tous|familles?'

/** Des négations qui n'en sont pas pour la visite. */
const SANS_PORTEE =
  'n hesite[rz]? pas|(?:ne|n) (?:manquez|ratez|oubliez) pas|a ne pas (?:manquer|rater)|pas a pas|non loin|non (?:guide|commente|accompagne|payante)e?s?|au rendez vous'
/** « ne … que » restreint, il ne nie pas. */
const RESTRICTION = /* @__PURE__ */ new RegExp('(?<= )(?:ne|n) (?=(?:(?!(?:pas|plus|jamais|aucune?|ni) )\\p{L}+ ){1,6}(?:que|qu) )', 'gu')
const PAS_SANS_RDV = `(?:(?:ne|n) (?:se visit(?:e|ent)|\\p{L}+(?: \\p{L}+)?) )?(?:pas|aucune)(?: de)?(?: (?:${VISITE}|de|la|brasserie|possibles?)){0,4} sans (?:${RDV})`
const SANS_RDV = `(?:avec ou )?sans (?:prise de )?(?:${RDV})(?: (?:prealable|necessaire|obligatoire))?|(?:la )?reservation (?:n est )?(?:non|pas) (?:obligatoire|necessaire)`
const PAS_CE_JOUR = `pas (?:les? |en |l )?(?:${JOUR})`

const VERBE = '(?:propos|organis|fais|fait|font|assur|offr|effectu|realis|peut|peuv|pouv|permet|pratiqu|y a|avons|a )\\p{L}*'
const ADVERBE = '(?: (?:cependant|malheureusement|actuellement|encore|toutefois))?'
const PAS = `${ADVERBE} (?:pas|plus)${ADVERBE}`
/** Les seules négations qui portent sur la visite. */
const NEGATIONS = /* @__PURE__ */ (() => [
  `(?:ne|n) se visit(?:e|ent)${PAS}`,
  `(?:ne|n) ${VERBE}(?:${PAS}(?: de| la| les)?|${ADVERBE} aucune) (?:visites?|visiter)`,
  `(?:ne|n) (?:est|sont)${PAS} (?:visitables?|ouvert(?:e|s|es)? (?:a la|aux) visites?|possible de visiter)`,
  `visites? (?:\\p{L}+ ){0,3}?(?:ne|n) (?:est|sont)${PAS} (?:possible|organisee|proposee|assuree|autorisee)s?`,
  'aucune visite (?:ne|n) est (?:possible|organisee|proposee)',
].join('|'))()
/** Sans verbe : seulement si la phrase n'a pas de « ne ». */
const NEGATION_NUE = '(?:pas de|aucune) visites?'
/** Ce qui borne un « pas de visite » : elle se visite peut-être autrement. */
const BORNE = `${RESERVATION}|${JOUR}|${GROUPES}|${VISITE}|sauf|hors|en dehors|guidee?s?|gratuites?|libres?|commentees?|individuel\\p{L}*|enfants?|mineurs?|animaux|chiens?|\\d+`

const DOUTE =
  'ne|n|pas|aucune?|non|sans|jamais|ni|plus de visites?|suspend\\p{L}*|annul\\p{L}*|fermees?|ferme (?:a la|aux?|pour)|fermetures?|interromp\\p{L}*|interrupt\\p{L}*|arret\\p{L}*|complets|completes|report\\p{L}*|impossibles?|indisponibles?|interdit\\p{L}*|bientot|prochainement|visites? a venir|seront (?:possibles|proposees|organisees)|etai(?:t|ent)|travaux|termine\\p{L}*|projet|repri\\p{L}*|reprendr\\p{L}*|exceptionnel\\p{L}*|portes ouvertes|patrimoine|stopp\\p{L}*|(?:une|deux|trois|1|2|3) (?:seule )?(?:fois|visite) (?:par|l) an|lors d(?:e la|e l|u) (?!visite|degustation)\\p{L}+|lors d(?:e|es|e nos|e notre|e vos|e votre|e chaque) (?:portes|fetes?|evenements?)|a partir de 20\\d\\d|ouvrira|ouvriront|ouvrirons|reserves?|reservee?s?'
/** La réservation ni exigée ni écartée, ou celle d'autre chose. */
const RESERVATION_FLOUE =
  'reservation (?:est )?(?:\\p{L}+ )?(?:conseill|recommand|souhait|possible|facultat|prefer)\\p{L}*|(?:conseill|recommand)\\p{L}* de reserver|reserv(?:ations?|er|ez) (?:de |d |des |votre |vos |une? |la |les? )(?:tireuses?|tables?|futs?|salles?|gites?|chambres?|bieres?|ateliers?|brassins?|repas)'

/** Ce que le texte dit de la visite ; `undefined` : rien, ou rien de sûr. */
export function lireVisite(texte: string): Possible | undefined {
  const phrases = texte.split(/[.!?;]+(?=\s|$)|\n/).map((p) =>
    plier(p)
      // Une réponse de foire aux questions : « Non, la brasserie ne se visite pas ».
      .replace(/^ non (?=(?:la|les|nous|il|notre) )/, ' ')
      .replace(mots(HORS_SUJET), '')
      .replace(mots(SANS_PORTEE), '')
      .replace(RESTRICTION, '')
      .replace(mots(PAS_SANS_RDV), 'visite sur rendez vous'),
  )
  if (!phrases.some((p) => dit(VISITE, p))) return undefined
  const tout = phrases.join(' ')
  if (dit(GROUPES, tout) && !dit(PARTICULIERS, tout)) return undefined

  const nie = phrases.map((p) => p.replace(mots(NEGATIONS), '')).map((p) => (dit('ne|n', p) ? p : p.replace(mots(NEGATION_NUE), '')))
  if (nie.join(' ') !== tout) return dit(`${BORNE}|${DOUTE}`, nie.join(' ')) ? undefined : 'non'

  const libre = dit(SANS_RDV, tout)
  const lues = phrases.map((p) => p.replace(mots(SANS_RDV), '')).map((p) => (dit('ne|n', p) ? p : p.replace(mots(PAS_CE_JOUR), '')))
  if (dit(`${DOUTE}|${RESERVATION_FLOUE}`, lues.join(' '))) return undefined
  if (!lues.some((p) => dit(RESERVATION, p))) return 'oui'
  // « Visite le samedi. Vente sur rendez-vous. » : la réservation est celle d'autre chose.
  return !libre && lues.some((p) => dit(VISITE, p) && dit(RESERVATION, p)) ? 'sur-reservation' : undefined
}

/** Ce que l'extrait ne dit pas de `possible`. Vide : tout se lit. */
export function defautsDeVisite({ possible, extrait }: { possible: Possible; extrait: string }): string[] {
  const lu = lireVisite(extrait)
  if (lu === possible) return []
  return [lu === undefined ? 'l’extrait ne dit pas clairement si la brasserie se visite' : `l’extrait dit « ${lu} », pas « ${possible} »`]
}
