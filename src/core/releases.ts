/**
 * Les versions publiées (S724, demande de Cédric du 28/12). La plus récente
 * d'abord ; trois points par version, choisis à la main d'après ce qui a été
 * mergé. Le numéro : `docs/RELEASE.md`. Un test le tient égal à celui de
 * `package.json`.
 */
export interface Release {
  version: string
  /** AAAA-MM-JJ. */
  date: string
  points: readonly [string, string, string]
}

/**
 * La version de ce code : la seule que l'écran montre. À part, pour que les
 * anciennes ne pèsent pas dans le premier écran (S802). À une nouvelle
 * version, celle-ci descend en tête de `RELEASES`, sous `DERNIERE`.
 */
export const DERNIERE: Release = {
  version: '1.9.0',
  date: '2027-01-02',
  points: [
    'Les fêtes de la bière et les portes ouvertes du mois, à ajouter à votre agenda.',
    'La carte passe à 1000 fiches, avec six brasseries de plus en Gironde.',
    '« Ma tournée » dit quelles étapes ont un arrêt de transport à 500 m.',
  ],
}

export const RELEASES: readonly [Release, ...Release[]] = [
  DERNIERE,
  {
    version: '1.8.0',
    date: '2027-01-01',
    points: [
      'Une fiche dit s’il y a un arrêt de transport à moins de 500 m.',
      'La Brasserie Michard, à Limoges, entre : l’usine et le bar du centre-ville.',
      'La Brasserie Motte Cordonnier, à Armentières, est replacée au bon endroit.',
    ],
  },
  {
    version: '1.7.3',
    date: '2026-12-31',
    points: [
      'L’Écume des Falaises et AERoFAB ont annoncé des jours de fermeture : la fiche les dit.',
      'Une brasserie de plus en Dordogne : Grung, à Grun-Bordas.',
      'Deux brasseries gagnent leurs horaires, et deux fiches citent la boucle vélo 227.',
    ],
  },
  {
    version: '1.7.2',
    date: '2026-12-30',
    points: [
      '19 brasseries relues : horaires, téléphones et adresses remis à jour.',
      'À Saint-Denis, la fiche Demory Paris dit qu’on peut aussi boire sur place.',
      'Fabrik2Bulles, en Normandie, est dite fermée, d’après l’annonce légale.',
    ],
  },
  {
    version: '1.7.1',
    date: '2026-12-30',
    points: [
      'Si une brasserie change de nom, vos favoris, vos visites et vos notes la suivront.',
      'Un lien partagé sous l’ancien nom ouvrira la bonne fiche.',
      'Si deux fiches n’en font plus qu’une, ce que vous y aviez gardé suit aussi.',
    ],
  },
  {
    version: '1.7.0',
    date: '2026-12-30',
    points: [
      'De nombreuses fiches ont un lien vers la même brasserie sur OpenStreetMap.',
      'Ce lien permet de la voir et de la corriger là-bas, avec un compte gratuit.',
      'Il n’est posé que quand c’est sûrement la même brasserie, au même endroit.',
    ],
  },
  {
    version: '1.6.0',
    date: '2026-12-30',
    points: [
      'Un filtre montre les brasseries qui se visitent, quand une page le dit.',
      'La fiche cite la page qui parle de la visite, avec son adresse et le jour où elle a été lue.',
      'Le filtre dit combien de fiches sont renseignées : pour les autres, il n’a pas encore l’information.',
    ],
  },
  {
    version: '1.5.0',
    date: '2026-12-30',
    points: [
      'Une brasserie d’OpenStreetMap est fausse ? Laissez une note là-bas, sans compte.',
      'Le lien de la note ne donne que le point de la brasserie, jamais votre position.',
      'L’aide « Corriger une fiche » explique comment laisser cette note.',
    ],
  },
  {
    version: '1.4.0',
    date: '2026-12-30',
    points: [
      '« Brasseries Lyon » montre toutes les brasseries de la ville.',
      'La tournée s’envoie au groupe en texte, avec les adresses et les liens.',
      'L’écran prévient quand l’appareil n’a pas pu garder un favori ou une note.',
    ],
  },
  {
    version: '1.3.0',
    date: '2026-12-29',
    points: [
      'L’application s’ouvre hors connexion même si une mise à jour n’est arrivée qu’à moitié.',
      'Reprendre une sauvegarde du carnet ne perd plus de note, et dit ce qui a changé.',
      'Une tournée sans jour commun dit le meilleur jour, et qui y manque.',
    ],
  },
  {
    version: '1.2.0',
    date: '2026-12-29',
    points: [
      '« Quand ? » se choisit aussi sur la carte du téléphone, sans revenir à la liste.',
      'Sur la carte, les brasseries annoncées ouvertes au moment choisi ressortent.',
      'Une commune sans brasserie à portée élargit la distance toute seule.',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-29',
    points: [
      'Une région, un code postal ou « Saint-Étienne 42 » tapés mènent aux brasseries.',
      'Un seul champ de recherche : une ville, un département ou une brasserie, avec un type de bière si vous voulez.',
      'Les horaires disent plus juste : jours fériés, réserves utiles, et dates de fin proches.',
    ],
  },
  {
    version: '1.0.3',
    date: '2026-12-28',
    points: [
      'Au retour du carnet, la liste revient où vous l’aviez laissée.',
      'Quand rien n’est à portée, le bouton qui élargit la recherche passe avant les explications.',
      'Après « Tout afficher », la page dit que vos favoris, visites et notes sont gardés.',
    ],
  },
  {
    version: '1.0.2',
    date: '2026-12-28',
    points: [
      'La carte utilise une version plus récente de son moteur, MapLibre.',
      'Les polices et la liste officielle des départements sont mises à jour.',
      'Laissée ouverte ou installée, l’application annonce aussi la nouvelle version.',
    ],
  },
  {
    version: '1.0.1',
    date: '2026-12-28',
    points: [
      'Sans point de départ, une ville cachée par le nom d’une brasserie se propose à la touche Entrée.',
      'Sur ordinateur, les filtres et la carte descendent jusqu’au bas de la fenêtre.',
      'Devant des horaires muets, la liste renvoie à la fiche.',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-28',
    points: [
      'Des brasseries dans toute la France : ce qu’on peut y faire, avec la source de chaque fiche.',
      '« Ouvert », « Boire sur place » et « Acheter » se touchent sans ouvrir les filtres.',
      'Une aide en haut de l’écran : les catégories, les horaires, votre vie privée, comment corriger.',
    ],
  },
]
