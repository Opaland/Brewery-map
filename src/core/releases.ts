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

export const RELEASES: readonly [Release, ...Release[]] = [
  {
    version: '1.2.0',
    date: '2026-12-29',
    points: [
      '« Quand ? » se choisit aussi sur la carte du téléphone, sans revenir à la liste.',
      'Sur la carte, l’aperçu d’une brasserie dit ses heures au moment choisi.',
      'Une fiche peut désormais dire « Cuisine sur place » ; aucune ne le dit encore.',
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
