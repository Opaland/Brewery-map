/**
 * Les sites de tourisme : offices, comités et destinations (S600, #292). Une
 * seule règle pour la fiche, qui invite à les prévenir aussi, et pour le tri
 * des lots, qui ne les prend pas pour le site d'une brasserie (§4ter).
 * Le mot « touris » en reconnaît la plupart ; les autres, relevés le 27/12
 * dans `src` de `data/`, sont nommés. Un site absent d'ici ne se voit pas
 * proposer à tort : l'invitation manque, c'est tout.
 */
const NOMMES = new Set(
  (
    'provence-alpes-cotedazur.com atlantic-loire-valley.com cotedazurfrance.fr provenceguide.com ardennes.com ' +
    'visit-corsica.com visitlimousin.com ariegepyrenees.com morbihan.com sancy.com myprovence.fr aube-champagne.com ' +
    'visit.alsace montagnes-du-jura.fr la-provence-verte.net royanatlantique.fr landes-holidays.com vendee-maraispoitevin.com ' +
    'tourainevaldeloire.com doubs.travel serreponconvallees.com champsaur-valgaudemar.com hautesvallees.com ' +
    'arraspaysdartois.com visitparisregion.com seine-saintgermain.fr valleedelabruche.fr alsace-verte.com ' +
    'sundgau-sud-alsace.fr rochefort-ocean.com medoc-atlantique.co.uk'
  ).split(' '),
)

/** `hote` : le nom de domaine, avec ou sans « www. » ou « en. ». */
export function estSiteDeTourisme(hote: string): boolean {
  const h = hote.toLowerCase().replace(/^(?:www|en)\./, '')
  return /touris|^destination-|^ot-/.test(h) || NOMMES.has(h)
}
