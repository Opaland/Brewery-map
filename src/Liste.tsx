import { aDesHoraires } from './core/fermetures'
import { Icone } from './Icone'
import { t } from './i18n'
import { EnFrancais } from './EnFrancais'
import { useEffect, useMemo, useRef } from 'react'
import { CATEGORIES } from './core/categories'
import { formaterDistance } from './core/distance'
import { etatDeLaLigne } from './core/horaires'
import { citeDesHoraires, idFiche, libelleVerification } from './core/fiche'
import { estDeOsm, noteCitee, noteDeLigne } from './core/osm-france'
import { GROUPES, titreDuGroupe, type Groupe, type Moment, type Resultat } from './core/recherche'
import type { Brasserie } from './core/schema'
import { useMinute } from './crochets'
import { Fiche } from './Fiche'
import { mouvementReduit } from './mouvement'
import { NIVEAU_DE_FICHE } from './niveau'

/** La couleur d'une ligne : sa catégorie, ou « fermée » (S600), qui n'est pas « À confirmer ». */
const classeDeCategorie = (b: Brasserie): string => (b.fermee === undefined ? `cat-${String(b.cat)}` : 'cat-fermee')

/** Un identifiant par groupe (S487), écrit en toutes lettres : l'audit des e2e le retrouve. */
const TESTID_GROUPE: Readonly<Record<Groupe, string>> = {
  ouvertes: 'groupe-ouvertes',
  inconnus: 'groupe-inconnus',
  'a-confirmer': 'groupe-a-confirmer',
  fermees: 'groupe-fermees',
}

interface Props {
  resultats: readonly Resultat[]
  /** Le moment choisi sous « Quand ? » (S487) : la liste se range en groupes titrés. */
  moment?: Moment | undefined
  /** Aucun départ choisi (S488) : la liste est rangée par nom, et le dit. */
  parNom?: boolean
  selection: string | null
  /** Change à chaque choix fait sur la carte : le focus va sur la ligne. */
  focaliser?: number
  /** Incrémenté pour amener la partie « Y aller » de la fiche ouverte (S461). */
  versYAller?: number
  onChoisir: (nom: string) => void
  favoris: ReadonlySet<string>
  onBasculerFavori: (nom: string) => void
  /** Mon carnet (S35) : nom → date de la visite (AAAA-MM-JJ). */
  visites?: ReadonlyMap<string, string>
  onBasculerVisite?: (nom: string) => void
  /** Mes notes (S36) : nom → texte. */
  notes?: ReadonlyMap<string, string>
  onEcrireNote?: (nom: string, texte: string) => void
  /** L'affichette de comptoir (S38). */
  onImprimer?: (b: Brasserie) => void
}

export function Liste({
  resultats,
  moment,
  parNom = false,
  selection,
  focaliser = 0,
  versYAller = 0,
  onChoisir,
  favoris,
  onBasculerFavori,
  visites = new Map<string, string>(),
  onBasculerVisite = () => undefined,
  notes = new Map<string, string>(),
  onEcrireNote = () => undefined,
  onImprimer = () => undefined,
}: Props) {
  // La liste entière : un `<ol>` sans moment, un bloc de groupes avec (S487).
  const liste = useRef<HTMLOListElement & HTMLDivElement>(null)
  // L'état « maintenant » de chaque ligne suit l'heure (S295, Hugo).
  const instant = useMinute()
  // Une fois par ligne et par minute, pas à chaque rendu (revue adverse S295).
  // Avec « ce soir », « samedi » ou « dimanche », la ligne dit les horaires
  // de ce moment, à la place de l'état de maintenant (S487, CA7).
  const momentDuJour = moment === undefined || moment.quand === 'maintenant' ? undefined : moment
  const etats = useMemo(
    () => new Map(resultats.map((r) => [r.brasserie.n, etatDeLaLigne(r.brasserie, instant, momentDuJour)])),
    [resultats, instant, momentDuJour],
  )

  // La ligne choisie et sa fiche dépliée sont amenées à l'écran — depuis la
  // carte surtout. Viser le bouton seul laissait la fiche, rendue juste
  // après, hors champ sur un petit écran (revue code S3). Sans animation si
  // la personne a demandé moins de mouvement. Une fiche plus haute que
  // l'écran s'aligne par son haut : « nearest » l'amenait par son bas, nom
  // et focus hors de l'écran (revue globale du 19/10, A5). Aussi quand la
  // ligne n'arrive qu'après le choix : un lien partagé vers une fiche de la
  // suite (S294) l'ouvrait hors de l'écran (revue adverse S294).
  const selectionPresente = selection !== null && resultats.some((r) => r.brasserie.n === selection)
  useEffect(() => {
    if (!selectionPresente) return
    const ligne = liste.current?.querySelector('li.ouverte')
    if (ligne === null || ligne === undefined) return
    const tropHaute = ligne.getBoundingClientRect().height > window.innerHeight
    ligne.scrollIntoView({ block: tropHaute ? 'start' : 'nearest', behavior: mouvementReduit() ? 'auto' : 'smooth' })
  }, [selection, selectionPresente])

  useEffect(() => {
    if (focaliser === 0) return
    liste.current?.querySelector<HTMLButtonElement>('li.ouverte > .ligne')?.focus({ preventScroll: true })
  }, [focaliser])

  // « Y aller » depuis l'aperçu de la carte (S461) : après l'effet qui amène
  // la ligne, celui-ci amène la partie « Y aller » de sa fiche et y pose le
  // focus. Sans animation : un second défilement animé se disputerait le
  // premier.
  useEffect(() => {
    if (versYAller === 0) return
    const cible = liste.current?.querySelector<HTMLElement>('li.ouverte [data-testid="fiche-y-aller-titre"]')
    cible?.focus({ preventScroll: true })
    cible?.scrollIntoView({ block: 'start', behavior: 'auto' })
  }, [versYAller])

  // Le focus et l'écran reviennent sur la ligne : on reprend la liste là
  // où on l'avait laissée. Par le bouton de la fiche comme par Échap.
  const refermer = (nom: string) => {
    const ligne = liste.current?.querySelector<HTMLButtonElement>('li.ouverte > .ligne')
    onChoisir(nom)
    ligne?.focus({ preventScroll: true })
    ligne?.scrollIntoView({ block: 'nearest' })
  }
  // Échap referme la fiche ouverte (S453, #474). Écouté sur le document, pas
  // sur la ligne : après un clic sur un texte de la fiche, ou sous Safari
  // après un clic sur la ligne, le focus est sur `body` (revue adverse).
  // Ailleurs dans la page (recherche, aperçu de la carte), Échap appartient à
  // ce qui a le focus ; dans un champ de la fiche aussi.
  useEffect(() => {
    const surEchap = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      const ouverte = liste.current?.querySelector<HTMLElement>('li.ouverte')
      const nom = ouverte?.querySelector<HTMLElement>(':scope > .ligne')?.dataset.nom
      if (ouverte == null || nom === undefined || !(e.target instanceof Element)) return
      if (e.target !== document.body && !ouverte.contains(e.target)) return
      if (e.target.closest('input, textarea, select') !== null) return
      refermer(nom)
    }
    document.addEventListener('keydown', surEchap)
    return () => {
      document.removeEventListener('keydown', surEchap)
    }
    // Sans liste de dépendances : `refermer` change à chaque rendu, et
    // reposer un écouteur ne coûte rien.
  })
  const ligne = ({ brasserie, distanceKm }: Resultat) => {
    const ouverte = selection === brasserie.n
    const favori = favoris.has(brasserie.n)
    const visite = visites.get(brasserie.n)
    return (
      <li key={brasserie.n} className={ouverte ? 'ouverte' : undefined}>
        <button
          type="button"
          className={`ligne ${classeDeCategorie(brasserie)}`}
          aria-expanded={ouverte}
          aria-controls={ouverte ? idFiche(brasserie.n) : undefined}
          data-nom={brasserie.n}
          onClick={() => {
            onChoisir(brasserie.n)
          }}
        >
          <span className="ligne-nom">
            {brasserie.n}
            {favori && (
              <span className="ligne-favori" data-testid="marque-favori">
                {' '}
                <Icone nom="favori" />
                <span className="lecteur-seul">{t('(favori)')}</span>
              </span>
            )}
            {notes.has(brasserie.n) && (
              <span className="ligne-visite" data-testid="marque-note">
                {' '}
                <Icone nom="note" />
                <span className="lecteur-seul">{t('(avec ma note)')}</span>
              </span>
            )}
            {visite !== undefined && (
              <span className="ligne-visite" data-testid="marque-visite">
                {' '}
                <Icone nom="visite" />
                <span className="lecteur-seul">{t('(visitée le {date})', { date: libelleVerification(visite) })}</span>
              </span>
            )}
          </span>
          {/* Les virgules invisibles : des pauses à l'écoute entre les
              parties du nom lu (revue Inès S18). */}
          <span className="lecteur-seul">, </span>
          <span className="ligne-lieu">
            {brasserie.c} ({brasserie.d})
            {/* Sans départ choisi (S488), aucune distance : rien d'où la compter. */}
            {distanceKm !== undefined && (
              <>
                {' '}
                ·{' '}
                <span className="ligne-distance">{formaterDistance(distanceKm)}</span>
              </>
            )}
          </span>
          {etats.get(brasserie.n) !== undefined && (
            <>
              <span className="lecteur-seul">, </span>
              <span className="ligne-ouvert" data-testid="ligne-ouvert">
                {etats.get(brasserie.n)}
              </span>
            </>
          )}
          {/* Sans grille, mais la citation dit des heures : la ligne ne les
              porte plus, elle dit où les lire, sans rien promettre de
              l'ouverture (Hugo, revue S486 ; `citeDesHoraires`, S383). */}
          {etats.get(brasserie.n) === undefined &&
            brasserie.cat !== 0 &&
            !aDesHoraires(brasserie) &&
            brasserie.fermee === undefined &&
            citeDesHoraires(brasserie.note) && (
              <>
                <span className="lecteur-seul">, </span>
                <span className="ligne-ouvert" data-testid="ligne-horaires-en-fiche">
                  {t('Horaires à lire dans la fiche')}
                </span>
              </>
            )}
          <span className="lecteur-seul">, </span>
          <span className={`badge ${classeDeCategorie(brasserie)}`}>
            <span className="pastille" aria-hidden="true" />
            {/* Décision #35 : une fiche fermée ne paraît que cherchée par son
                nom. « Fermée » y remplace la catégorie : « À confirmer »
                laissait croire que la fermeture ne l'était pas (S600). */}
            {brasserie.fermee === undefined ? (
              t(CATEGORIES[brasserie.cat])
            ) : (
              <span className="badge-fermee" data-testid="badge-fermee">
                {t('Fermée')}
              </span>
            )}
            {/* Distincte du vérifié sans ouvrir la fiche (revue persona S25). */}
            {estDeOsm(brasserie) && (
              <span className="badge-osm" data-testid="badge-osm">
                {' '}
                · OpenStreetMap
              </span>
            )}
            {/* Décision #39 : la confiance faible dit quoi faire, dès la ligne. */}
            {brasserie.conf === 'faible' && (
              <span className="badge-verifier" data-testid="badge-verifier">
                {' '}
                {t('Vérifiez avant d’y aller.')}
              </span>
            )}
          </span>
          {/*
            S486 (#472, choix de Cédric du 26/12 : « Raison courte seule ») :
            la citation « Ce que dit la source » n'est plus sur la ligne,
            la fiche la dit. La raison d'un « À confirmer » y reste
            (AGENTS.md §0 : « avec sa raison »), entière dans le DOM,
            donc dans le nom lu ; le CSS n'en peint qu'une ligne tant que
            la ligne est fermée. Pas sur une brasserie fermée : la raison
            d'un « À confirmer » n'y a plus de sens (S600), et la fiche
            donne la source de la fermeture.
          */}
          {brasserie.cat === 0 && brasserie.fermee === undefined && (
            <>
              <span className="lecteur-seul">, </span>
              <span className="ligne-note">
                <span className="ligne-note-titre">{t('Pourquoi : ')}</span>
                <EnFrancais cite={noteCitee(brasserie, 'ligne')}>{noteDeLigne(brasserie)}</EnFrancais>
              </span>
            </>
          )}
        </button>
        {ouverte && (
          <Fiche
            brasserie={brasserie}
            favori={favori}
            onBasculerFavori={() => {
              onBasculerFavori(brasserie.n)
            }}
            visite={visite}
            onBasculerVisite={() => {
              onBasculerVisite(brasserie.n)
            }}
            note={notes.get(brasserie.n) ?? ''}
            onEcrireNote={(texte) => {
              onEcrireNote(brasserie.n, texte)
            }}
            onImprimer={() => {
              onImprimer(brasserie)
            }}
            onRefermer={() => {
              refermer(brasserie.n)
            }}
          />
        )}
      </li>
    )
  }
  if (moment === undefined) {
    return (
      <ol
        ref={liste}
        className="liste"
        aria-label={parNom ? t('Brasseries, par ordre alphabétique') : t('Brasseries, de la plus proche à la plus lointaine')}
        data-testid="liste"
      >
        {resultats.map(ligne)}
      </ol>
    )
  }
  // Un moment choisi (S487, CA6) : un titre par groupe non vide, avec son
  // nombre, et sous chacun sa liste, nommée par ce titre. Les lignes restent
  // des `li` : le focus, l'ouverture et le défilement les retrouvent par
  // `li.ouverte`, comme dans la liste sans groupe.
  return (
    <div ref={liste} className="liste-groupes" data-testid="liste">
      {/* L'ordre, que l'`aria-label` de la liste simple disait : il ne vaut
          plus que dans chaque groupe (Inès, relecture S487). */}
      <p className="lecteur-seul" data-testid="liste-ordre">
        {parNom ? t('Dans chaque groupe, par ordre alphabétique.') : t('Dans chaque groupe, de la plus proche à la plus lointaine.')}
      </p>
      {/* Sous un titre de groupe (h3), la fiche et ses parties descendent d'un niveau. */}
      <NIVEAU_DE_FICHE.Provider value={4}>
      {GROUPES.map((groupe) => {
        const lignes = resultats.filter((r) => r.groupe === groupe)
        if (lignes.length === 0) return null
        const id = `titre-${TESTID_GROUPE[groupe]}`
        return (
          <section key={groupe} className="liste-groupe">
            <h3 id={id} className="liste-groupe-titre" data-testid={TESTID_GROUPE[groupe]}>
              {titreDuGroupe(groupe, moment)} <span className="liste-groupe-nombre">({lignes.length})</span>
            </h3>
            <ol className="liste" aria-labelledby={id}>
              {lignes.map(ligne)}
            </ol>
          </section>
        )
      })}
      </NIVEAU_DE_FICHE.Provider>
    </div>
  )
}
