/**
 * L'adresse publique de la page, écrite une fois (S411, §4) : les pages par
 * département, leur adresse canonique, le sitemap et le JSON-LD la
 * reprennent. `index.html` ne peut pas l'importer : un test tient les deux
 * d'accord (`tests/unit/pages-departement.test.ts`, §4ter).
 *
 * Elle finit par « / » : on y colle un chemin relatif tel quel.
 */
export const ADRESSE_DU_SITE = 'https://opaland.github.io/Brewery-map/'

/** La même, telle qu'on l'écrit sur une image : sans protocole ni barre finale. */
export const ADRESSE_COURTE = ADRESSE_DU_SITE.replace(/^https:\/\//, '').replace(/\/$/, '')
