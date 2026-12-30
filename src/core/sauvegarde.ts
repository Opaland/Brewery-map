import { favorisSuivis, joindreNotes, notesSuivies, visitesSuivies } from './noms-devenus'
import { lirePreferences, type Note, type Preferences } from './preferences'
import { z } from './zod'

/**
 * Sauvegarder et transférer son carnet (S37) : un fichier que la personne
 * garde ou envoie elle-même à son autre appareil. Aucun serveur.
 *
 * Le fichier porte ce que le stockage porte déjà, et rien de plus : jamais
 * la position (le départ « autour de moi » n'est qu'un choix, S21). Il est
 * relu par les mêmes règles que le stockage (`lirePreferences`), champ par
 * champ : un fichier abîmé ou modifié à la main ne fait tomber que ce qui
 * est illisible.
 */
export interface FichierSauvegarde {
  application: 'mousse-de-poche'
  version: 1
  /** AAAA-MM-JJ : le jour de l'enregistrement, pour s'y retrouver. */
  enregistreeLe: string
  /**
   * Sans le départ : une commune choisie y aurait son nom et son point, et
   * un fichier envoyé par courriel dirait où l'on habite (revue adverse
   * S37). La relecture ne reprend pas les réglages de toute façon.
   */
  preferences: Omit<Preferences, 'depart'>
}

/** 1 Mo, en octets : un carnet de mille brasseries tient en moins de 200 ko. */
export const TAILLE_MAX = 1_000_000

/**
 * Au plus 5 000 favoris, visites ou notes par fichier : bien plus que les
 * brasseries de l'application (1 228 le 21/10, fiches et couche
 * OpenStreetMap ; `tests/unit/jumeaux.test.ts` le vérifie). Seuil de garde,
 * au jugé (§2) : au delà, c'est un fichier fabriqué, qui gonflerait le stockage (revue
 * adverse S37 : 60 000 favoris acceptés).
 */
export const ELEMENTS_MAX = 5_000

export function versSauvegarde(p: Preferences, aujourdhui: string): FichierSauvegarde {
  // Ni les étapes cochées (S794) : la tournée d'un jour, que la reprise
  // n'appliquerait pas, et qui dirait quels favoris vont ensemble.
  const sansDepart = Object.fromEntries(Object.entries(p).filter(([cle]) => cle !== 'depart' && cle !== 'etapes')) as Omit<
    Preferences,
    'depart'
  >
  return { application: 'mousse-de-poche', version: 1, enregistreeLe: aujourdhui, preferences: sansDepart }
}

/** Daté (S790, #605) : le même nom chaque fois, on ne savait plus lequel ouvrir. */
export const nomDuFichier = (jour: string) => `mousse-de-poche-sauvegarde-${jour}.json`

/** La taille en octets (UTF-8), pas en unités de texte (revue adverse S37). */
export const octets = (texte: string) => new TextEncoder().encode(texte).length

/** Les refus de lecture, en français ; l'interface les traduit (S49). */
export const RAISONS = {
  tropGros: 'Ce fichier est trop gros pour une sauvegarde (plus de 1 Mo).',
  illisible: 'Ce fichier n’est pas une sauvegarde lisible (JSON).',
  etranger: 'Ce fichier ne vient pas de Mousse de Poche.',
  tropDElements: 'Ce fichier contient bien plus de brasseries que l’application n’en connaît : il n’est pas repris.',
} as const

export type Lecture = { ok: true; preferences: Preferences; enregistreeLe?: string } | { ok: false; raison: string }

export function lireSauvegarde(texte: string): Lecture {
  if (octets(texte) > TAILLE_MAX) {
    return { ok: false, raison: RAISONS.tropGros }
  }
  let brut: unknown
  try {
    brut = JSON.parse(texte)
  } catch {
    return { ok: false, raison: RAISONS.illisible }
  }
  const f = brut as Partial<FichierSauvegarde> | null
  if (typeof f !== 'object' || f === null || f.application !== 'mousse-de-poche') {
    return { ok: false, raison: RAISONS.etranger }
  }
  const preferences = lirePreferences(f.preferences)
  if (
    preferences.favoris.length > ELEMENTS_MAX ||
    preferences.visites.length > ELEMENTS_MAX ||
    preferences.notes.length > ELEMENTS_MAX
  ) {
    return { ok: false, raison: RAISONS.tropDElements }
  }
  // Une date illisible ne fait pas refuser le carnet : elle se tait.
  const jour = z.iso.date().safeParse(f.enregistreeLe)
  return { ok: true, preferences, ...(jour.success ? { enregistreeLe: jour.data } : {}) }
}

/** Ce qu'une reprise a fait, pour le dire : les listes nomment les brasseries. */
export interface Bilan {
  /** Ce que l'appareil n'avait pas du tout. */
  ajouts: { favoris: number; visites: number; notes: number }
  notesReunies: string[]
  /** Les notes du fichier qui ne tiennent pas avec celle de l'appareil, qui reste. */
  notesTropLongues: Note[]
  /** Deux dates pour une visite : la plus récente était dans le fichier, ou sur l'appareil. */
  visitesDuFichier: DeuxDates[]
  visitesDeLAppareil: DeuxDates[]
}

/** Une visite aux deux dates : celle qui reste, celle qui part (S801, #629). AAAA-MM-JJ. */
export interface DeuxDates {
  nom: string
  gardee: string
  ecartee: string
}

/**
 * Ajouter une sauvegarde à ce qui est sur l'appareil, sans rien perdre en
 * silence (S790, #605) : favoris réunis, visite la plus récente gardée,
 * textes des notes réunis comme pour un renommage (`joindreNotes`). Les
 * réglages de l'appareil restent.
 *
 * `actuels` : les noms devenus depuis (S553). Sans eux, une brasserie
 * renommée depuis la sauvegarde se comptait « en plus ».
 */
export function reunir(
  present: Preferences,
  lue: Preferences,
  actuels: ReadonlyMap<string, string> = new Map(),
): { preferences: Preferences; bilan: Bilan } {
  const bilan: Bilan = { ajouts: { favoris: 0, visites: 0, notes: 0 }, notesReunies: [], notesTropLongues: [], visitesDuFichier: [], visitesDeLAppareil: [] }
  const favoris = [...new Set([...present.favoris, ...favorisSuivis(lue.favoris, actuels)])]
  bilan.ajouts.favoris = favoris.length - present.favoris.length

  const visites = new Map(present.visites.map((v) => [v.nom, v]))
  for (const v of visitesSuivies(lue.visites, actuels)) {
    const ici = visites.get(v.nom)
    if (ici === undefined) bilan.ajouts.visites++
    else if (v.date > ici.date) bilan.visitesDuFichier.push({ nom: v.nom, gardee: v.date, ecartee: ici.date })
    else if (v.date < ici.date) bilan.visitesDeLAppareil.push({ nom: v.nom, gardee: ici.date, ecartee: v.date })
    if (ici === undefined || v.date > ici.date) visites.set(v.nom, v)
  }

  const notes = new Map(present.notes.map((n) => [n.nom, n]))
  for (const n of notesSuivies(lue.notes, actuels)) {
    const ici = notes.get(n.nom)
    if (ici === undefined) {
      bilan.ajouts.notes++
      notes.set(n.nom, n)
      continue
    }
    // Une note n'a pas de date. L'ordre alphabétique est le même sur les deux
    // téléphones : échanger leurs sauvegardes ne double rien.
    const texte = n.texte < ici.texte ? joindreNotes(n.texte, ici.texte) : joindreNotes(ici.texte, n.texte)
    if (texte === undefined) bilan.notesTropLongues.push(n)
    else if (texte.trim() !== ici.texte.trim()) {
      bilan.notesReunies.push(n.nom)
      notes.set(n.nom, { nom: n.nom, texte })
    }
  }
  return { preferences: { ...present, favoris, visites: [...visites.values()], notes: [...notes.values()] }, bilan }
}
