import { t } from './i18n'
import { useRef, useState } from 'react'
import { dateDuJour, NOTE_MAX, type Note, type Preferences } from './core/preferences'
import { libelleVerification } from './core/fiche'
import { lireSauvegarde, nomDuFichier, reunir, TAILLE_MAX, versSauvegarde, type Bilan, type DeuxDates } from './core/sauvegarde'

/**
 * Ce que la reprise a fait, en phrases (S790, #605). « Rien de nouveau »
 * seulement quand rien ne diffère : une note écartée se disait déjà là.
 */
function phrasesDuBilan({ ajouts, notesReunies, notesTropLongues, visitesDuFichier, visitesDeLAppareil }: Bilan): string[] {
  const ajoute = ajouts.favoris + ajouts.visites + ajouts.notes > 0
  const liste = (noms: string[]) => ({ liste: noms.join(', ') })
  const dates = (visites: DeuxDates[]) =>
    liste(visites.map(({ nom, gardee, ecartee }) => t('{nom} ({gardee}, et non {ecartee})', { nom, gardee: libelleVerification(gardee), ecartee: libelleVerification(ecartee) })))
  const phrases = [
    ...(ajoute ? [t('Sauvegarde ajoutée : {favoris} favori(s), {visites} visite(s) et {notes} note(s) en plus. Vos réglages restent ceux de cet appareil.', ajouts)] : []),
    ...(notesReunies.length > 0 ? [t('Notes réunies, celle de cet appareil et celle du fichier : {liste}.', liste(notesReunies))] : []),
    ...(visitesDuFichier.length > 0 ? [t('Visites mises à la date du fichier, plus récente : {liste}.', dates(visitesDuFichier))] : []),
  ]
  if (phrases.length === 0)
    phrases.push(
      notesTropLongues.length + visitesDeLAppareil.length === 0
        ? t('Sauvegarde lue : rien de nouveau, tout était déjà sur cet appareil.')
        : t('Sauvegarde lue : rien n’a été ajouté.'),
    )
  if (visitesDeLAppareil.length > 0) phrases.push(t('Visites laissées à la date de cet appareil, plus récente : {liste}.', dates(visitesDeLAppareil)))
  return phrases
}

/**
 * Sauvegarder et transférer son carnet (S37) : un fichier, aucun serveur.
 * La lecture se fait dans le navigateur (`File.text()`), et rien ne part.
 */
export function Sauvegarde({
  actuelles,
  actuels,
  onReprendre,
}: {
  /** Ce qui est gardé sur l'appareil, sous sa forme stockée. */
  actuelles: Preferences
  /** Les noms devenus depuis (S553), une fois la couche OpenStreetMap arrivée. */
  actuels: ReadonlyMap<string, string> | undefined
  /** Rend faux quand l'appareil n'a pas pu l'écrire. */
  onReprendre: (p: Preferences) => Promise<boolean>
}) {
  const [etat, setEtat] = useState<{ phrases: string[]; ecartees: readonly Note[] }>({ phrases: [], ecartees: [] })
  const dire = (...phrases: string[]) => {
    setEtat({ phrases, ecartees: [] })
  }
  const choix = useRef<HTMLInputElement>(null)

  const enregistrer = () => {
    const jour = dateDuJour(new Date())
    // Compact : un fichier indenté grossissait d'un tiers (revue adverse S37).
    const fichier = new Blob([JSON.stringify(versSauvegarde(actuelles, jour))], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(fichier)
    const a = document.createElement('a')
    a.href = url
    a.download = nomDuFichier(jour)
    a.click()
    // Révoquée plus tard : tout de suite, le téléchargement peut s'annuler
    // hors de Chromium (revue adverse S34).
    setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 60_000)
    dire(t('Sauvegarde enregistrée dans vos téléchargements. Gardez-la, ou ouvrez-la sur votre autre appareil.'))
  }

  const ouvrir = async (f: File) => {
    // Le succès d'avant ne reste pas pendant cette lecture-ci.
    dire()
    // La taille d'abord : lire 300 Mo avant de refuser figeait la page
    // (revue adverse S37).
    if (f.size > TAILLE_MAX) {
      dire(t('Ce fichier est trop gros pour une sauvegarde (plus de 1 Mo).'))
      return
    }
    // Un fichier que le téléphone n'arrive pas à lire (resté en ligne) : dit illisible.
    const lecture = lireSauvegarde(await f.text().catch(() => ''))
    if (!lecture.ok) {
      dire(t(lecture.raison))
      return
    }
    const { preferences, bilan } = reunir(actuelles, lecture.preferences, actuels)
    const garde = await onReprendre(preferences)
    const { enregistreeLe } = lecture
    setEtat({
      phrases: [
        ...(enregistreeLe === undefined ? [] : [t('Sauvegarde du {date}.', { date: libelleVerification(enregistreeLe) })]),
        ...(garde
          ? phrasesDuBilan(bilan)
          : [t('Cet appareil n’a pas pu la garder : plus de place, ou une version plus récente de l’application déjà ouverte. Ce qu’elle ajoute sera oublié en fermant la page. Conservez le fichier, et rouvrez-le plus tard.')]),
      ],
      ecartees: bilan.notesTropLongues,
    })
  }

  return (
    <div className="sauvegarde" data-testid="sauvegarde">
      <p className="champ-aide">
        {t('Changer d’appareil : enregistrez une sauvegarde (un fichier), puis ouvrez-la sur l’autre. Elle s’ajoute à ce qui s’y trouve : les notes sont réunies, et une visite garde sa date la plus récente. Elle n’enlève rien : un favori, une visite ou un bout de note que vous aviez retiré d’un seul côté revient. Elle ne contient jamais votre position.')}
      </p>
      <div className="depart-actions">
        <button type="button" onClick={enregistrer} data-testid="enregistrer-sauvegarde">
          {t('Enregistrer une sauvegarde')}
        </button>
        <button
          type="button"
          onClick={() => {
            choix.current?.click()
          }}
          data-testid="ouvrir-sauvegarde"
        >
          {t('Ouvrir une sauvegarde')}
        </button>
        <input
          ref={choix}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f !== undefined) void ouvrir(f)
          }}
          data-testid="fichier-sauvegarde"
        />
      </div>
      <div className="champ-aide" role="status" data-testid="sauvegarde-etat">
        {etat.phrases.map((p) => (
          <p key={p}>{p}</p>
        ))}
        {etat.ecartees.length > 0 && (
          <>
            <p>
              {t('Notes trop longues pour être réunies ({max} caractères au plus). Celle de cet appareil est gardée ; voici celle du fichier, à recopier si vous y tenez :', { max: NOTE_MAX })}
            </p>
            <ul>
              {etat.ecartees.map((n) => (
                <li key={n.nom} className="carnet-note">
                  <strong>{n.nom}</strong>
                  <br />
                  {n.texte}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
