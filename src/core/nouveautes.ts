/**
 * « Quoi de neuf ? » (S44) : ce qui a changé dans l'application, et dans
 * les fiches vérifiées. Écrit à la main, sprint après sprint ; rien n'y est
 * inventé : chaque ligne renvoie à un sprint de `docs/SPRINTS.md`.
 *
 * Les fiches : `data/breweries.json` change par les accords de Cédric
 * (`curation/accords/`, S266). L'empreinte ci-dessous est vérifiée par un test
 * (`tests/unit/nouveautes.test.ts`) : changer une fiche sans mettre à jour
 * cette phrase fait échouer la porte (CLAUDE.md §4ter).
 */
export const DONNEES = {
  /** Les 16 premiers caractères du SHA-256 de `data/breweries.json`. */
  empreinte: '57a0f7d6cea943a6',
  phrase:
    'Fiches vérifiées : 151 complétées les 18 et 19 octobre 2026, d’après leur propre site ; 90 placées sur leur point OpenStreetMap et, faute d’adresse vérifiée, 227 placées au centre de leur commune selon l’IGN ; 828 brasseries ajoutées en Normandie, en Bretagne, dans les Pays de la Loire, en Centre-Val de Loire, en Auvergne-Rhône-Alpes, en Bourgogne-Franche-Comté, en Provence-Alpes-Côte d’Azur, en Corse, dans les Hauts-de-France, en Île-de-France, dans le Grand Est, en Nouvelle-Aquitaine et en Occitanie.',
} as const

export interface Nouveaute {
  /** AAAA-MM-JJ. */
  date: string
  texte: string
}

/** Les plus récentes d'abord. */
export const NOUVEAUTES: readonly Nouveaute[] = [
  { date: '2026-12-28', texte: 'La fiche dit la boutique quand le bar est fermé ; les jours fériés sont annoncés au-dessus des lieux ouverts.' },
  { date: '2026-12-28', texte: 'Quand le numéro vient d’un office de tourisme et non de la brasserie, la fiche le dit (27 fiches).' },
  { date: '2026-12-28', texte: '3 brasseries de plus en Charente-Maritime, d’après leur site ou l’office de tourisme.' },
  { date: '2026-12-27', texte: 'Pour les fêtes, 25 brasseries disent leur fermeture ou leurs heures de fin d’année, d’après leur propre site.' },

  { date: '2026-12-27', texte: 'L’entrée est-elle de plain-pied ? 232 fiches le disent, d’après acceslibre, sous « Y aller ».' },
  { date: '2026-12-27', texte: '« Ouvert », « Boire sur place » et « Acheter » se touchent sans ouvrir les filtres.' },
  { date: '2026-12-27', texte: 'Dans une fiche, « Y aller », le téléphone, le site, « Favori » et le reste tiennent sur deux rangées : les horaires et l’adresse se voient plus tôt.' },
  { date: '2026-12-27', texte: 'Une page dit, mois par mois et par région, les brasseries arrivées, fermées ou déménagées : le lien est ici, sous la liste.' },
  { date: '2026-12-27', texte: 'Le point de départ choisi tient sur une ligne, avec « Changer » : on voit plus de brasseries dès l’ouverture.' },
  { date: '2026-12-27', texte: '« Aide », en haut de l’écran : ce que veulent dire les catégories, ce que vaut une fiche, les horaires, votre vie privée, et comment corriger.' },
  { date: '2026-12-27', texte: 'Sur ordinateur, les filtres, la liste et la carte se voient ensemble : un filtre se règle en regardant ce qui reste.' },
  { date: '2026-12-27', texte: '33 fiches de plus mènent au site de la brasserie ; trois brasseries qui ont déménagé sont à leur nouvelle adresse (Hoodo, Longue Vie, Two Dudes).' },
  { date: '2026-12-27', texte: '27 brasseries de plus disent si l’on peut y acheter ou y boire, d’après leur propre site.' },
  { date: '2026-12-27', texte: 'Les bières de 305 brasseries de plus, lues sur leur propre site : chercher une blonde ou une IPA en trouve deux fois plus.' },
  { date: '2026-12-27', texte: 'Les horaires de 40 brasseries de plus, lus sur leur propre site.' },
  { date: '2026-12-27', texte: 'Le téléphone de 112 brasseries de plus, lu sur leur propre site.' },
  { date: '2026-12-27', texte: 'Sur la carte, chaque point montre par un dessin ce qu’on peut y faire : une chope, un verre, un sac, un tiret, ou « ? » quand c’est à confirmer.' },
  { date: '2026-12-27', texte: '« Mon carnet » dit l’ouverture du moment quand les horaires sont connus et, avec un point de départ, la distance : la plus proche en premier.' },
  { date: '2026-12-27', texte: 'Sur téléphone, une barre en bas de l’écran : la liste, la carte et « Mon carnet » en un geste. Le carnet a son écran : favoris, visites, notes, tournée, sauvegarde.' },
  { date: '2026-12-27', texte: '3 brasseries de plus dans les Vosges, d’après leur site ou l’office de tourisme.' },
  { date: '2026-12-27', texte: 'À la première visite, l’application demande « Par où commencer ? » au lieu de partir de Brignais. Sans point de départ, une recherche range les brasseries par nom.' },
  { date: '2026-12-26', texte: 'Un choix « Quand ? » (maintenant, ce soir, samedi, dimanche) remplace les filtres « Ouvertes maintenant » et « Ouvertes ce week-end » : la liste se range en ouvertes, horaires inconnus et à confirmer.' },
  { date: '2026-12-26', texte: 'Le filtre « Ouvertes maintenant », d’après les horaires publiés ; il dit combien de brasseries il peut juger.' },
  { date: '2026-12-26', texte: '3 brasseries de plus dans le Haut-Rhin, d’après leur site.' },
  { date: '2026-12-26', texte: 'Les bières de 4 brasseries de plus, lues sur leur site.' },
  { date: '2026-12-25', texte: '2 brasseries de plus dans le Bas-Rhin, d’après leur site ou l’office de tourisme.' },
  { date: '2026-12-24', texte: '3 brasseries de plus en Moselle, d’après leur site ou l’office de tourisme.' },
  { date: '2026-12-22', texte: '1 brasserie de plus dans la Meuse, d’après son site.' },
  { date: '2026-12-21', texte: '2 brasseries de plus en Meurthe-et-Moselle, d’après un office de tourisme.' },
  { date: '2026-12-16', texte: '1 brasserie de plus dans la Marne, d’après un office de tourisme.' },
  { date: '2026-12-15', texte: '2 brasseries de plus dans les Ardennes, d’après leur site ou un office de tourisme.' },
  { date: '2026-12-14', texte: '1 brasserie de plus dans l’Oise, d’après son site.' },
  { date: '2026-12-12', texte: '4 brasseries de plus dans le Pas-de-Calais, d’après leur site.' },
  { date: '2026-12-11', texte: '2 brasseries de plus en Seine-et-Marne, d’après leur site.' },
  { date: '2026-12-09', texte: '2 brasseries de plus dans les Yvelines, d’après leur site.' },
  { date: '2026-12-07', texte: '2 brasseries de plus en Île-de-France, d’après leur site.' },
  { date: '2026-12-05', texte: '1 brasserie de plus dans le Nord, d’après son site.' },
  { date: '2026-12-04', texte: '1 brasserie de plus en Haute-Savoie, d’après son site.' },
  { date: '2026-11-30', texte: '1 brasserie de plus dans le Jura, d’après un office de tourisme.' },
  { date: '2026-11-27', texte: '9 brasseries de plus dans le Tarn-et-Garonne, d’après leur site ou un office de tourisme.' },
  { date: '2026-11-25', texte: '11 brasseries de plus dans le Tarn, d’après leur site ou un office de tourisme.' },
  { date: '2026-11-24', texte: '5 brasseries de plus dans les Pyrénées-Orientales, d’après leur site ou un office de tourisme.' },
  { date: '2026-11-23', texte: '7 brasseries de plus dans les Hautes-Pyrénées, d’après leur site ou un office de tourisme.' },
  { date: '2026-11-23', texte: '7 brasseries de plus en Lozère, d’après leur site ou un office de tourisme.' },
  { date: '2026-11-22', texte: '7 brasseries de plus dans le Lot, d’après leur site ou un office de tourisme.' },
  { date: '2026-11-20', texte: '24 brasseries de plus dans l’Hérault, d’après leur site ou un office de tourisme.' },
  { date: '2026-11-19', texte: '3 brasseries de plus dans le Gers, d’après leur site ou un office de tourisme.' },
  { date: '2026-11-18', texte: '14 brasseries de plus en Haute-Garonne, d’après leur site ou un office de tourisme.' },
  { date: '2026-11-16', texte: '14 brasseries de plus dans le Gard, d’après leur site ou un office de tourisme.' },
  { date: '2026-11-13', texte: '11 brasseries de plus dans l’Aveyron, d’après leur site ou un office de tourisme.' },
  { date: '2026-11-12', texte: '7 brasseries de plus dans l’Aude, d’après leur site ou un office de tourisme.' },
  { date: '2026-11-12', texte: '14 brasseries ajoutées dans l’Ariège, d’après leur site ou un office de tourisme : l’Occitanie entre sur la carte.' },
  { date: '2026-11-11', texte: '4 brasseries de plus dans la Vienne, d’après leur site ou un office de tourisme : la Nouvelle-Aquitaine est couverte.' },
  { date: '2026-11-10', texte: '3 brasseries de plus dans les Deux-Sèvres, d’après leur propre site.' },
  { date: '2026-11-09', texte: '13 brasseries de plus dans les Pyrénées-Atlantiques, d’après leur site ou un office de tourisme.' },
  { date: '2026-11-06', texte: '25 brasseries de plus en Nouvelle-Aquitaine : la Gironde et les Landes, d’après leur site ou un office de tourisme.' },
  { date: '2026-11-06', texte: '37 brasseries ajoutées en Nouvelle-Aquitaine : la Charente, la Charente-Maritime, la Corrèze, la Creuse, la Dordogne et la Haute-Vienne, d’après leur site ou un office de tourisme.' },
  { date: '2026-11-03', texte: '50 brasseries de plus dans le Grand Est : le Bas-Rhin, le Haut-Rhin et les Vosges, d’après leur site ou un office de tourisme.' },
  { date: '2026-10-31', texte: '42 brasseries ajoutées dans le Grand Est : les Ardennes, l’Aube, la Marne, la Haute-Marne, la Meurthe-et-Moselle, la Meuse et la Moselle, d’après leur site ou un office de tourisme.' },
  { date: '2026-10-30', texte: '23 brasseries de plus en Île-de-France : la Seine-et-Marne, les Yvelines, l’Essonne et le Val-d’Oise, d’après leur site ou un office de tourisme.' },
  { date: '2026-10-29', texte: '11 brasseries de plus en Île-de-France : Paris, les Hauts-de-Seine, la Seine-Saint-Denis et le Val-de-Marne, d’après leur site ou un office de tourisme.' },
  { date: '2026-10-29', texte: '35 brasseries de plus dans les Hauts-de-France : 34 dans le Nord, et une relue dans le Pas-de-Calais. La première « Consommer sur place seulement » y entre.' },
  { date: '2026-10-28', texte: '17 brasseries ajoutées dans l’Aisne, l’Oise, le Pas-de-Calais et la Somme, d’après leur site ou un office de tourisme.' },
  { date: '2026-10-27', texte: '8 brasseries de plus dans les Hautes-Alpes, les Alpes-Maritimes, les Bouches-du-Rhône, le Var et le Vaucluse, relues avec de nouvelles recherches, d’après leur site ou un office de tourisme.' },
  { date: '2026-10-27', texte: '59 brasseries ajoutées dans les Alpes-Maritimes, les Bouches-du-Rhône, le Var et le Vaucluse, d’après leur site ou un office de tourisme.' },
  { date: '2026-10-27', texte: '22 brasseries ajoutées dans les Alpes-de-Haute-Provence, les Hautes-Alpes et en Corse, d’après leur site ou un office de tourisme.' },
  { date: '2026-10-26', texte: '15 brasseries de plus en Bourgogne-Franche-Comté (Doubs, Jura, Haute-Saône, Yonne), relues avec de nouvelles recherches, d’après leur site, un office de tourisme ou leur commune.' },
  { date: '2026-10-22', texte: '46 brasseries ajoutées en Bourgogne-Franche-Comté (Côte-d’Or, Doubs, Jura, Nièvre, Haute-Saône, Yonne), d’après leur site, un office de tourisme ou Untappd.' },
  { date: '2026-10-22', texte: 'Dans « Plus de filtres », la case « Seulement les brasseries visitées ou avec ma note » montre les brasseries que vous avez visitées ou sur lesquelles vous avez écrit une note.' },
  { date: '2026-10-21', texte: '37 brasseries ajoutées dans l’Allier, le Cantal, le Puy-de-Dôme et la Haute-Savoie, d’après leur site, un office de tourisme ou Untappd.' },
  { date: '2026-10-21', texte: 'Deux brasseries de plus marquées fermées, La Valentinoise et Plouc, d’après l’annuaire officiel des entreprises ; trois brasseries qui ont déménagé sont à leur nouvelle adresse : Animus à Grigny-sur-Rhône, Paille à Lournand, Vellavia à Saint-Germain-Laprade.' },
  { date: '2026-10-21', texte: '11 brasseries gagnent une adresse, un téléphone, un site, des horaires ou des bières, lus sur leur site ou une page publique : la Divatte (bar et boutique, horaires, huit bières), Trip-Hop, Nomade Brewery, Grésiv’ale, Kan Mêm, La Couleuvre, Chartreuse, Manev’Ale, la Brasserie de Chanaz, RUN’HARD et 3B ; 7 autres, une note sur ce que disent leurs sources.' },
  { date: '2026-10-21', texte: '22 brasseries ajoutées : 19 dans le Loiret, le Loir-et-Cher, le Cher, l’Indre et l’Eure-et-Loir, et 3 en Bretagne et en Touraine, d’après leur site, un office de tourisme ou Untappd.' },
  { date: '2026-10-20', texte: "Sept brasseries que l’annuaire officiel des entreprises dit cessées sont marquées fermées ; trois brasseries qui ont déménagé sont à leur nouvelle adresse : La Gaudine à Marlhes, les Croqueurs de Lune à Serrières-en-Chautagne, Biercors à Villard-de-Lans." },
  { date: '2026-10-20', texte: "Adresses ajoutées à 5 brasseries autour de Lyon (Ninkasi Brignais, Ninkasi Saint-Étienne, Malting Pot, L’Affoleuse, Brasserie de l’Ours Barbu), lues sur leur propre site ; téléphone et horaires pour Ninkasi Brignais." },
  { date: '2026-10-20', texte: "La fiche dit une fois ce qu’elle ne sait pas encore, avec où le chercher, au lieu de le répéter dans chaque partie ; d’où vient chaque information tient en une phrase." },
  { date: '2026-10-19', texte: 'Les jours fériés : un 15 août ou une Toussaint, la fiche ne dit plus « ouvert » d’après des horaires ordinaires, mais « sous réserve », en nommant le jour.' },
  { date: '2026-10-19', texte: 'Le filtre « Ouvertes ce week-end », d’après les horaires publiés ; il dit combien de brasseries il peut juger.' },
  { date: '2026-10-19', texte: 'Un favori absent de la liste dit pourquoi : trop loin, catégorie décochée, déjà visitée…' },
  { date: '2026-10-19', texte: 'Les horaires d’une saison : un bar d’été montre ses horaires avec leur période, et ne se dit jamais « ouvert » hors saison (La Grange du Seigneur, Philomenn, Mélusine).' },
  { date: '2026-10-19', texte: '10 fiches retirées : ni Untappd, ni site, ni registre des entreprises ne connaissent une brasserie de ce nom dans leur commune (méthode de Cédric du 19/10).' },
  { date: '2026-10-19', texte: 'Sites, téléphones, horaires et bières ajoutés à 20 brasseries du Rhône, de la Loire, de l’Isère, de Savoie, d’Ardèche, de l’Ain et du Finistère, relus sur leur propre site ; 8 sortent de « À confirmer ».' },
  { date: '2026-10-19', texte: 'Sites, téléphones, horaires et bières ajoutés à 22 brasseries de Bretagne, de Vendée, de Loire-Atlantique et de Normandie, relus sur leur propre site.' },
  { date: '2026-10-19', texte: 'Sites, téléphones, horaires et bières ajoutés à 20 brasseries de Loire-Atlantique, de Vendée, de Bretagne et de Normandie, relus sur leur propre site.' },
  { date: '2026-10-19', texte: 'Sites, téléphones, horaires et bières ajoutés à 16 brasseries des Alpes, de l’Ouest et de Normandie, relus sur leur propre site.' },
  { date: '2026-10-19', texte: 'Sites, téléphones, horaires et bières ajoutés à 9 brasseries de la Loire, du Rhône, de l’Ain et de la Drôme, relus sur leur propre site.' },
  { date: '2026-10-19', texte: 'Sites, téléphones, horaires et bières ajoutés à 16 brasseries de plus, relus sur leur propre site ; 3 placées à leur adresse.' },
  { date: '2026-10-18', texte: 'Sites, téléphones, horaires et bières ajoutés à 15 brasseries de plus, relus sur leur propre site.' },
  { date: '2026-10-18', texte: 'Les Pays de la Loire et l’Indre-et-Loire sur la carte : 75 brasseries.' },
  { date: '2026-10-18', texte: 'La Bretagne sur la carte : 81 brasseries des Côtes-d’Armor, du Finistère, d’Ille-et-Vilaine et du Morbihan.' },
  { date: '2026-10-18', texte: 'La Normandie sur la carte : 36 brasseries du Calvados, de l’Eure, de la Manche, de l’Orne et de Seine-Maritime.' },
  { date: '2026-10-18', texte: 'Sans adresse vérifiée, une brasserie est placée au centre de sa commune selon l’IGN (13 gardent leur point d’origine, dit approximatif), et sa fiche le dit.' },
  { date: '2026-10-18', texte: 'Sites, téléphones, horaires, bières et positions à l’adresse ajoutés à 44 brasseries, relus sur leur propre site.' },
  { date: '2026-10-17', texte: 'Les communes de France se cherchent hors connexion dès l’installation.' },
  { date: '2026-10-17', texte: 'Sur la carte, le point de départ reste visible, et le groupe qui contient la brasserie choisie est cerclé.' },
  { date: '2026-10-17', texte: 'Une affichette avec QR code, à imprimer depuis chaque fiche, pour le comptoir des brasseries.' },
  { date: '2026-10-17', texte: 'Sauvegarder favoris, visites et notes dans un fichier, pour changer d’appareil.' },
  { date: '2026-10-17', texte: 'Une note personnelle par brasserie, gardée sur l’appareil.' },
  { date: '2026-10-17', texte: '« J’y suis allé·e », et le filtre « pas encore visitées ».' },
  { date: '2026-10-17', texte: 'Partager sa tournée en image.' },
  { date: '2026-10-17', texte: 'Sur téléphone, toucher un marqueur montre un aperçu dans la carte.' },
  { date: '2026-10-17', texte: 'Sur téléphone, la liste vient d’abord ; les filtres moins utilisés sont repliés.' },
]
