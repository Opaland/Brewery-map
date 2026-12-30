import type { Brasserie } from './schema'

/**
 * Une note sur OpenStreetMap, au point de la fiche (S413, #382). Forme lue sur
 * openstreetmap.org le 30/12 (`docs/stories/S413.md`) : le repère se pose au
 * centre de la carte, et le texte ne se préremplit pas. Sous le zoom 12, la
 * note est refusée ; 18, assez près pour voir le bâtiment, au jugé (§2).
 *
 * La signature ne prend que le point : la position de la personne ne peut pas
 * y entrer (AGENTS.md §0).
 */
export function lienNoteOsm({ lat, lon }: Pick<Brasserie, 'lat' | 'lon'>): string {
  return `https://www.openstreetmap.org/note/new#map=18/${String(lat)}/${String(lon)}`
}
