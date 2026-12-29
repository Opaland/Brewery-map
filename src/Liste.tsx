import { Badge } from './Badge'
import { Icone } from './Icone'
import { t } from './i18n'
import { EnFrancais } from './EnFrancais'
import { useEffect, useMemo, useRef } from 'react'
import { formaterDistance } from './core/distance'
import { etatDeLaLigne } from './core/horaires'
import { renvoiALaFiche } from './core/etat-du-carnet'
import { idFiche, libelleVerification } from './core/fiche'
import { noteCitee, noteDeLigne } from './core/osm-france'
import { GROUPES, phraseDesFetes, phraseFerieDuGroupe, titreDuGroupe, type Groupe, type Moment, type Resultat } from './core/recherche'
import type { Visite } from './core/preferences'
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
  /**
   * La fiche vue depuis le carnet arrive sans animation : seule dans la liste,
   * elle n'a rien à y situer, et l'animation, encore en cours au retour,
   * emportait le titre du carnet hors de l'écran (CI du 29/12).
   */
  sansAnimation?: boolean
  onChoisir: (nom: string) => void
  favoris: ReadonlySet<string>
  onBasculerFavori: (nom: string) => void
  /** Mon carnet (S35) : nom → date de la visite (AAAA-MM-JJ). */
  visites?: ReadonlyMap<string, string>
  onBasculerVisite?: (nom: string, date?: string) => void
  visiteRetiree?: Visite | undefined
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
  sansAnimation = false,
  onChoisir,
  favoris,
  onBasculerFavori,
  visites = new Map<string, string>(),
  onBasculerVisite = () => undefined,
  visiteRetiree,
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
  // Une référence, pas une dépendance : quitter la vue du carnet ne doit pas
  // ramener une seconde fois une fiche restée ouverte dans la liste.
  const immobile = useRef(sansAnimation)
  useEffect(() => {
    immobile.current = sansAnimation
  }, [sansAnimation])
  const selectionPresente = selection !== null && resultats.some((r) => r.brasserie.n === selection)
  useEffect(() => {
    if (!selectionPresente) return
    const ligne = liste.current?.querySelector('li.ouverte')
    if (ligne === null || ligne === undefined) return
    const tropHaute = ligne.getBoundingClientRect().height > window.innerHeight
    ligne.scrollIntoView({ block: tropHaute ? 'start' : 'nearest', behavior: immobile.current || mouvementReduit() ? 'auto' : 'smooth' })
    // `focaliser` : la fiche déjà ouverte, demandée de nouveau depuis la carte
    // ou le carnet, restait hors de l’écran, focus compris (S495).
  }, [selection, selectionPresente, focaliser])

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
          {etats.get(brasserie.n) === undefined && renvoiALaFiche(brasserie) !== undefined && (
            <>
              <span className="lecteur-seul">, </span>
              <span className="ligne-ouvert" data-testid="ligne-horaires-en-fiche">
                {renvoiALaFiche(brasserie)}
              </span>
            </>
          )}
          <span className="lecteur-seul">, </span>
          <Badge brasserie={brasserie} />
          {/*
            S486 (#472, choix de Cédric du 26/12 : « Raison courte seule ») :
            la citation « Ce que dit la source » n'est plus sur la ligne,
            la fiche la dit. La raison d'un « À confirmer » y reste
            (AGENTS.md §0 : « avec sa raison »), entière dans le DOM,
            donc dans le nom lu ; le CSS n'en peint que deux lignes tant
            que la ligne est fermée (S798). Pas sur une brasserie fermée : la raison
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
            retiree={visiteRetiree?.nom === brasserie.n ? visiteRetiree.date : undefined}
            onBasculerVisite={(date) => {
              onBasculerVisite(brasserie.n, date)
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
        const ferie = groupe === 'ouvertes' ? phraseFerieDuGroupe(moment, lignes) : undefined
        const fetes = groupe === 'ouvertes' ? phraseDesFetes(moment) : undefined
        return (
          <section key={groupe} className="liste-groupe">
            <h3 id={id} className="liste-groupe-titre" data-testid={TESTID_GROUPE[groupe]}>
              {titreDuGroupe(groupe, moment, lignes)} <span className="liste-groupe-nombre">({lignes.length})</span>
            </h3>
            {fetes !== undefined && (
              <p className="fiche-aide" data-testid="groupe-fetes">
                {fetes}
              </p>
            )}
            {ferie !== undefined && (
              <p className="fiche-aide" data-testid="groupe-ferie">
                {ferie}
              </p>
            )}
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
