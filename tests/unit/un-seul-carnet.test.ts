import { describe, expect, it } from 'vitest'
import { EN } from '../../src/textes/en'

/**
 * S561 (#524) : « carnet » nomme l'écran qui réunit favoris, visites et
 * notes ; plus jamais les visites seules. `EN` porte chaque texte de
 * l'interface (`i18n.test.ts` le garantit) : ses clés suffisent.
 */
const textes = Object.entries(EN)

/**
 * Tout ce qui dit « carnet », en toutes lettres. Un texte de plus se relit
 * ici : nomme-t-il bien l'écran, ou ce qu'il réunit ? Une liste de formules
 * interdites laissait passer les autres (revue adverse S561).
 */
const RELUS = [
  'Reprendre une sauvegarde du carnet ne perd plus de note, et dit ce qui a changé.',
  'Mon carnet, une sauvegarde',
  'Votre carnet n’a pas pu se charger (connexion, ou nouvelle version publiée) : rechargez la page.',
  'Votre carnet garde une visite ou une note sur une brasserie qui n’est plus dans l’application (renommée ou retirée). Elle ne s’affiche plus qu’ici :',
  'Votre carnet garde des visites ou des notes sur {n} brasseries qui ne sont plus dans l’application (renommées ou retirées). Elles ne s’affichent plus qu’ici :',
  'Mon carnet',
  'Votre carnet est vide. Ouvrez une brasserie de la liste, puis « Favori », « J’y suis allé·e » ou écrivez une note : elle apparaîtra ici.',
  // S801 : des brasseries disparues seulement ; puis l'échec d'une écriture.
  'Aucune brasserie de la liste dans votre carnet. Ouvrez-en une, puis « Favori », « J’y suis allé·e » ou écrivez une note : elle apparaîtra ici.',
  'Cet appareil n’a pas pu garder ce changement : il sera oublié en fermant la page. Enregistrez une sauvegarde dans « Mon carnet ».',
  'Votre carnet arrive avec les fiches…',
  'Sur téléphone, une barre en bas de l’écran : la liste, la carte et « Mon carnet » en un geste. Le carnet a son écran : favoris, visites, notes, tournée, sauvegarde.',
  'Voir mon carnet',
  '« Mon carnet » dit l’ouverture du moment quand les horaires sont connus et, avec un point de départ, la distance : la plus proche en premier.',
  'Revenir au carnet',
  // S739 : point de la version 1.0.3, sur l'écran « Mon carnet ».
  'Au retour du carnet, la liste revient où vous l’aviez laissée.',
  'Une seule fiche, ouverte depuis votre carnet.',
  // S720 : l'écran qui ouvre la fiche d'un favori fermé.
  'Un favori est fermé : {nom}. Il ne paraît plus dans la liste autour du départ ni dans la tournée. Sa fiche s’ouvre depuis « Mon carnet ».',
  '{n} favoris sont fermés : {liste}. Ils ne paraissent plus dans la liste autour du départ ni dans la tournée. Leurs fiches s’ouvrent depuis « Mon carnet ».',
  'Vos favoris, vos visites et vos notes sont dans « Mon carnet ».',
  // S790 : changer de téléphone, dans l'aide.
  'Vous changez de téléphone ? Dans « Mon carnet », dépliez « Gardés sur cet appareil seulement » : enregistrez une sauvegarde, envoyez-vous ce fichier, puis ouvrez-le au même endroit sur l’autre téléphone.',
  'Vos favoris, vos visites (le nom et le jour, rien d’autre), vos notes et vos réglages (distance, départ, filtres, apparence, langue) sont gardés sur cet appareil seulement, quand le navigateur le permet. L’application ne les envoie à personne. Pour « Autour de moi », seul ce choix est gardé, jamais la position : elle se redemande au retour, sans fenêtre si le navigateur l’a déjà permise. Le fond de carte déjà vu est gardé aussi, pour servir sans connexion. « Mon carnet » permet de tout effacer.',
]

describe('« carnet » n’a qu’un sens (S561)', () => {
  it('chaque texte qui dit « carnet » a été relu : il nomme l’écran, ou ce qu’il réunit', () => {
    const trouves = textes.map(([fr]) => fr).filter((fr) => /carnet/i.test(fr))
    expect(trouves.sort()).toEqual([...RELUS].sort())
  })

  it('en anglais, « logbook » ne traduit que « carnet », et le traduit toujours', () => {
    const desaccords = textes.filter(([fr, en]) => /carnet/i.test(fr) !== /logbook/i.test(en) || /\blog\b/i.test(en)).map(([fr]) => fr)
    expect(desaccords).toEqual([])
  })
})
