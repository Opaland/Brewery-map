import { t } from '../i18n'
import { ADRESSE_COURTE } from './site'
/**
 * L'image de « Ma tournée » (S34), décrite comme un plan de dessin : une
 * liste de textes placés. Le dessin sur un canvas est dans `ImageTournee`
 * (le DOM) ; ici, ce qui est dit, testé sans navigateur.
 *
 * Ce que l'image ne porte jamais : le départ, la position, une distance
 * comptée depuis le départ (CLAUDE.md §0). Une image se transfère, se
 * republie : elle ne doit rien dire de la personne.
 */
export interface EtapeImage {
  nom: string
  commune: string
  departement: string
}

export interface TexteImage {
  texte: string
  x: number
  y: number
  taille: number
  gras: boolean
  /** La largeur permise : le dessin réduit la taille jusqu'à tenir dedans. */
  largeurMax: number
  role: 'titre' | 'etape' | 'lieu' | 'marque' | 'adresse' | 'mention'
}

export interface PlanImage {
  largeur: number
  hauteur: number
  textes: TexteImage[]
}

/** 1080 × 1350 : le format portrait que les messageries montrent en grand. */
const LARGEUR = 1080
const HAUTEUR = 1350
const MARGE = 96
/**
 * Caractères par ligne, au jugé (§2 : présentation seulement). Ce n'est pas
 * la garde : le dessin mesure chaque texte sur le canvas et réduit la
 * taille jusqu'à `largeurMax` — 28 « M » en Fraunces 56 px font plus de
 * 1 100 px (revue adverse S34).
 */
const MAX_NOM = 28
const MAX_LIEU = 40

/** Coupe un texte trop long à un mot, avec des points de suspension. */
export function couper(texte: string, max: number): string {
  if (texte.length <= max) return texte
  const debut = texte.slice(0, max - 1)
  const espace = debut.lastIndexOf(' ')
  return `${(espace > max / 2 ? debut.slice(0, espace) : debut).trimEnd()}…`
}

export function planTournee(etapes: readonly EtapeImage[]): PlanImage {
  const max = (x: number) => LARGEUR - MARGE - x
  const textes: TexteImage[] = [
    { texte: t('Ma tournée'), x: MARGE, y: 200, taille: 88, gras: true, largeurMax: max(MARGE), role: 'titre' },
  ]
  let y = 360
  etapes.forEach((e, i) => {
    textes.push({
      texte: `${String(i + 1)}. ${couper(e.nom, MAX_NOM)}`,
      x: MARGE,
      y,
      taille: 56,
      gras: true,
      largeurMax: max(MARGE),
      role: 'etape',
    })
    textes.push({
      texte: couper(`${e.commune} (${e.departement})`, MAX_LIEU),
      x: MARGE + 64,
      y: y + 60,
      taille: 38,
      gras: false,
      largeurMax: max(MARGE + 64),
      role: 'lieu',
    })
    y += 190
  })
  textes.push({ texte: 'Mousse de Poche', x: MARGE, y: HAUTEUR - 190, taille: 52, gras: true, largeurMax: max(MARGE), role: 'marque' })
  textes.push({
    texte: ADRESSE_COURTE,
    x: MARGE,
    y: HAUTEUR - 135,
    taille: 34,
    gras: false,
    largeurMax: max(MARGE),
    role: 'adresse',
  })
  // S404 (#373) : l'image quitte l'application, elle porte la mention du pied
  // de page (Code de la santé publique, L3323-4), dans la langue de l'interface.
  textes.push({
    texte: t('L’abus d’alcool est dangereux pour la santé, à consommer avec modération.'),
    x: MARGE,
    y: HAUTEUR - 70,
    // 24 px : la phrase française y tient dans 888 px (861 px mesurés sous
    // Chromium, revue adverse S404) ; à 26, le dessin la réduisait de toute façon.
    taille: 24,
    gras: false,
    largeurMax: max(MARGE),
    role: 'mention',
  })
  return { largeur: LARGEUR, hauteur: HAUTEUR, textes }
}
