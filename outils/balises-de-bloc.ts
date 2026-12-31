/**
 * Les balises qui finissent une phrase d'une page, écrites une fois pour la
 * relecture de la visite et de l'accès (§4ter, S814). `<br>` n'en est pas :
 * chaque règle lit la page des deux façons.
 */
export const BALISES_DE_BLOC = /<\/?(?:p|div|li|ul|ol|h\d|td|th|tr|section|article|header|footer|nav|button|option|label|title)\b[^>]*>/gi
