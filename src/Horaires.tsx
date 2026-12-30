import { enActivite } from './core/activite'
import { Titre } from './Titre'
import {
  blocDuJour,
  dateDeParis,
  formaterCreneaux,
  formaterHeure,
  heureDeParis,
  JOURS,
  libellePeriode,
  naturesEnBref,
  ouvertMaintenant,
  phraseProchaine,
  grillesAMontrer,
  phraseJusquau,
  phraseEtatInconnu,
  phraseFermeture,
  phraseFerme,
  phraseFinProche,
  phraseSousReserve,
  type Bloc,
  type Horaires as Blocs,
} from './core/horaires'
import type { Brasserie } from './core/schema'
import { useMinute } from './crochets'
import { t } from './i18n'
import { EnFrancais } from './EnFrancais'

const titre = (bloc: Bloc) => {
  const nom = bloc.nature === 'accueil' ? t('Horaires d’accueil du public') : t('Horaires de vente')
  return bloc.periode === undefined ? nom : `${nom}, ${libellePeriode(bloc.periode)}`
}

/**
 * L'état à l'instant de l'ouverture de la fiche (S19, Hugo) : d'après les
 * créneaux publiés, jamais affirmé quand la source ne dit rien du jour.
 */
function Maintenant({ blocs, bloc, maintenant, departement }: { blocs: Blocs; bloc: Bloc; maintenant: Date; departement: string }) {
  // Tous les blocs de la nature : celui de la saison du jour décide (S299).
  // Le département dit les jours fériés locaux (S429, #448).
  const m = ouvertMaintenant(blocs, maintenant, bloc.nature, departement)
  // L'heure de référence est écrite : une fiche restée ouverte ne prétend
  // pas dire « maintenant » une heure plus tard (revue code S19).
  const heure = formaterHeure(heureDeParis(maintenant))
  const debut =
    bloc.nature === 'accueil'
      ? t('À {heure} (heure de Paris), accueil du public : ', { heure })
      : t('À {heure} (heure de Paris), vente : ', { heure })
  const jusqua = m.jusqua === undefined ? '' : t(' jusqu’à {heure}', { heure: formaterHeure(m.jusqua) })
  const texte = {
    ouvert: t('ouvert{jusqua}, d’après les horaires publiés.', { jusqua }),
    'sous-reserve': phraseSousReserve(m),
    ferme: `${phraseFerme(m)} ${phraseProchaine(blocs, bloc.nature, maintenant, departement)}`,
    inconnu: phraseEtatInconnu(m, blocs, bloc.nature, maintenant, departement),
  }[m.etat]
  return (
    <p className="horaires-maintenant" data-testid="horaires-maintenant">
      <strong>{debut}</strong>
      {texte}
    </p>
  )
}

function Tableau({
  blocs,
  bloc,
  maintenant,
  departement,
  avecMaintenant,
  finProche,
}: {
  blocs: Blocs
  bloc: Bloc
  maintenant: Date
  departement: string
  avecMaintenant: boolean
  /** « Ces horaires s'arrêtent le … », pour la grille du jour qui finit dans la semaine (S774). */
  finProche: string | undefined
}) {
  const fermeture = phraseFermeture(bloc)
  const passee = bloc.jusquau !== undefined && dateDeParis(maintenant) > bloc.jusquau
  // Finie, la grille le dit à la même place que la veille : au-dessus des
  // heures, pas en petit dessous (S806, #595, Hugo).
  const enTete = finProche ?? (passee && fermeture === undefined ? phraseJusquau(bloc, maintenant) : undefined)
  // L'état du moment donne déjà cette date (S809, Hugo) : deux fois dans le
  // même tableau, elle se lisait comme deux faits.
  const dejaDite = avecMaintenant && passee && ouvertMaintenant(blocs, maintenant, bloc.nature, departement).perimeLe === bloc.jusquau
  return (
    <div className="horaires-bloc">
      {avecMaintenant && <Maintenant blocs={blocs} bloc={bloc} maintenant={maintenant} departement={departement} />}
      {bloc.remarque !== undefined && (
        <p className="horaires-remarque" data-testid="horaires-remarque">
          <strong>{t('À savoir :')}</strong> <EnFrancais>{bloc.remarque}</EnFrancais>
        </p>
      )}
      {enTete !== undefined && !dejaDite && (
        <p className="horaires-remarque" data-testid="horaires-fin-proche">
          <strong>{enTete}</strong>
        </p>
      )}
      {fermeture === undefined ? (
        <table>
          <caption>{titre(bloc)}</caption>
          <tbody>
            {JOURS.map((j) => (
              <tr key={j.cle}>
                <th scope="row">{t(j.nom)}</th>
                <td>{formaterCreneaux(bloc[j.cle])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p data-testid="horaires-fermeture">{fermeture}</p>
      )}
      {/* D'où et quand : dans la provenance, une fois par site (S312). La
          période de validité, quand la source la donne (S426, #429) ; sinon,
          on ne la sait pas (S295, la fiche face à la concurrence). Une
          fermeture datée dit déjà sa période (S558) ; passée, elle dit son
          année (S578). La fin, proche ou passée, est déjà dite au-dessus (S774, S806). */}
      {enTete === undefined && (fermeture === undefined || passee) && (
        <p className="fiche-aide" data-testid="horaires-validite">
          {phraseJusquau(bloc, maintenant) ?? t('Ils peuvent avoir changé depuis : la source ne dit pas jusqu’à quand ils valent.')}
        </p>
      )}
    </div>
  )
}

/**
 * Les horaires de la fiche (S6). Structurés seulement quand une source les
 * donne : un bloc par nature (accueil, vente), la remarque au-dessus du
 * tableau. Sinon, rien : ce qui manque est dit une fois en tête de fiche
 * (S308).
 */
export function Horaires({
  brasserie,
  maintenant,
}: {
  brasserie: Brasserie
  /** L'instant de référence ; les tests le fixent. Sinon, l'horloge. */
  maintenant?: Date
}) {
  const horloge = useMinute()
  const instant = maintenant ?? horloge
  const toutes = brasserie.horaires
  // Sans horaires, la partie ne s'affiche pas : la fiche le dit une fois,
  // en tête (S308). Fermée : plus d'horaires à suivre (S424, #413).
  if (toutes === undefined || !enActivite(brasserie)) return null
  // Le calcul lit toutes les grilles ; l'écran ne montre pas une fermeture passée (S578).
  const blocs = grillesAMontrer(toutes, instant)
  const dites = naturesEnBref(toutes, instant, brasserie.d)
  return (
    <div className="fiche-horaires" data-testid="fiche-horaires">
      <Titre partie className="fiche-titre">{t('Horaires')}</Titre>
      {blocs.map((b, i) => {
        // L'état du moment, une fois par nature : sur le bloc de la saison
        // du jour, ou sur le premier de la nature hors de toute période (S299).
        const { bloc: duJour } = blocDuJour(toutes, b.nature, dateDeParis(instant))
        const premier = blocs.findIndex((x) => x.nature === b.nature) === i
        return (
          <Tableau
            key={`${b.nature}-${b.periode?.du ?? 'année'}-${b.jusquau ?? ''}`}
            blocs={toutes}
            bloc={b}
            maintenant={instant}
            departement={brasserie.d}
            // Les états qu'« En bref » dit déjà ne se redisent pas (S312, S742).
            avecMaintenant={!dites.includes(b.nature) && (duJour === undefined ? premier : duJour === b)}
            finProche={duJour === b ? phraseFinProche(toutes, b.nature, instant) : undefined}
          />
        )
      })}
    </div>
  )
}
