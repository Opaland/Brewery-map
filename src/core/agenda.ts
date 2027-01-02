import { t } from '../i18n'
import type { Evenement } from './evenements'

/**
 * « Ajouter à mon agenda » (S417) : un fichier iCalendar (RFC 5545) fabriqué
 * dans le navigateur, sans requête, sans position ni départ. Des journées
 * entières : les heures changent d'un jour à l'autre, la source les dit.
 * À part d'`evenements.ts` pour que la page n'embarque pas Zod avec lui.
 */
const echapper = (texte: string) => texte.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n?|\n/g, '\\n')

/** Une ligne de 75 octets au plus ; la suite commence par une espace (§3.1). */
function plier(ligne: string): string {
  const octets = new TextEncoder()
  let sortie = ''
  let taille = 0
  for (const c of ligne) {
    const n = octets.encode(c).length
    if (taille + n > 75) {
      sortie += '\r\n '
      taille = 1
    }
    sortie += c
    taille += n
  }
  return sortie
}

const compact = (date: string) => date.replace(/-/g, '')

function lendemain(date: string): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

export function icsDeLEvenement(e: Evenement, instant: Date): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mousse de Poche//FR',
    'BEGIN:VEVENT',
    `UID:${e.id}@mousse-de-poche`,
    `DTSTAMP:${compact(instant.toISOString().slice(0, 19).replace(/:/g, ''))}Z`,
    `DTSTART;VALUE=DATE:${compact(e.du)}`,
    // La fin d'une journée entière est exclue.
    `DTEND;VALUE=DATE:${compact(lendemain(e.au ?? e.du))}`,
    `SUMMARY:${echapper(e.titre)}`,
    `LOCATION:${echapper(e.lieu)}`,
    `DESCRIPTION:${echapper([e.precision, t('Heures et détails : {source}', { source: e.source })].filter(Boolean).join('\n'))}`,
    // Analysée puis réécrite : un retour à la ligne y disparaît (revue adverse S417).
    `URL:${new URL(e.source).href}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(plier)
    .join('\r\n')
}
