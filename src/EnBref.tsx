import { enActivite } from './core/activite'
import { CATEGORIES } from './core/categories'
import { adresseDeRue } from './core/fiche'
import { formaterHeure, heureDeParis, naturesEnBref, ouvertMaintenant, phraseEtatInconnu, phraseFerme, phraseFinProche, phraseProchaine, phraseSousReserve, type Bloc } from './core/horaires'
import type { Brasserie } from './core/schema'
import { useMinute } from './crochets'
import { t } from './i18n'

/**
 * « En bref », en tête de fiche (S295, la fiche face à la concurrence :
 * Google Maps et Untappd ouvrent sur ce qu'on peut faire, l'état et le
 * lieu ; la nôtre ouvrait sur une zone de saisie pour soi). Au plus trois
 * rubriques (deux états sous « Maintenant » quand le bar est fermé, S742), rien de nouveau calculé : la catégorie, l'état d'après les
 * horaires publiés, l'adresse — chacune seulement si elle est connue (S308).
 */
export function EnBref({
  brasserie,
  maintenant,
  sansCategorie = false,
}: {
  brasserie: Brasserie
  maintenant?: Date
  sansCategorie?: boolean
}) {
  const horloge = useMinute()
  const instant = maintenant ?? horloge
  const blocs = blocsDits(brasserie, instant)
  if (sansCategorie && blocs.length === 0 && !adresseDeRue(brasserie)) return null
  return (
    <dl className="fiche-en-bref" data-testid="fiche-en-bref">
      {/* Dans la fiche, la ligne juste au-dessus dit déjà la catégorie, et
          « Vérifiez avant d'y aller. » pour une confiance faible : la fiche ne
          la répète pas (S399, #343, audit du 02/12). L'aperçu des lots, sans
          ligne, la garde. Une catégorie déduite ne s'affirme pas (revue Marie
          S308) : la réserve est là, pas seulement dans la provenance en bas. */}
      {!sansCategorie && (
        <>
          <dt>{t('Ce qu’on peut y faire')}</dt>
          <dd data-testid="en-bref-categorie">
            {t(CATEGORIES[brasserie.cat])}
            {brasserie.conf === 'faible' && t(' (à vérifier)')}
          </dd>
        </>
      )}
      {/* S308 : ce qui n'est pas connu n'a pas de ligne ; la fiche le dit
          une fois, juste dessous (`CeQuiManque`). */}
      {blocs.length > 0 && (
        <>
          <dt>{t('Maintenant')}</dt>
          {blocs.map((bloc, i) => {
            const dit = etat(brasserie, bloc, instant)
            return (
              <dd key={bloc.nature} data-testid={i === 0 ? 'en-bref-maintenant' : 'en-bref-maintenant-vente'}>
                {[dit, phraseFinProche(brasserie.horaires, bloc.nature, instant, dit)].filter((x) => x !== undefined).join(' ')}
              </dd>
            )
          })}
        </>
      )}
      {adresseDeRue(brasserie) && (
        <>
          <dt>{t('Adresse')}</dt>
          <dd data-testid="en-bref-ou">{brasserie.addr}</dd>
        </>
      )}
    </dl>
  )
}

/**
 * Un bloc par nature dite (`naturesEnBref` : l'accueil, sinon la vente ; les
 * deux quand le bar est fermé) ; aucun pour une brasserie fermée, qui ne dit
 * pas d'état (S424, #413).
 */
function blocsDits(b: Brasserie, instant: Date): Bloc[] {
  if (!enActivite(b)) return []
  return naturesEnBref(b.horaires, instant, b.d).flatMap((nature) => b.horaires?.find((x) => x.nature === nature) ?? [])
}

function etat(b: Brasserie, bloc: Bloc, instant: Date): string {
  // Les mêmes phrases que le tableau des horaires (`Horaires.tsx`).
  // L'heure de référence est écrite : une fiche restée ouverte ne prétend
  // pas dire « maintenant » une heure plus tard (revue code S19). Le tableau
  // des horaires ne redit pas cet état (S312).
  const heure = formaterHeure(heureDeParis(instant))
  const debut =
    bloc.nature === 'accueil'
      ? t('À {heure} (heure de Paris), accueil du public : ', { heure })
      : t('À {heure} (heure de Paris), vente : ', { heure })
  // Tous les blocs de la nature : celui de la saison du jour décide (S299).
  const m = ouvertMaintenant(b.horaires, instant, bloc.nature, b.d)
  const jusqua = m.jusqua === undefined ? '' : t(' jusqu’à {heure}', { heure: formaterHeure(m.jusqua) })
  if (m.etat === 'ouvert') return debut + t('ouvert{jusqua}, d’après les horaires publiés.', { jusqua })
  if (m.etat === 'sous-reserve') return debut + phraseSousReserve(m)
  if (m.etat === 'inconnu')
    return debut + phraseEtatInconnu(m, b.horaires ?? [bloc], bloc.nature, instant, b.d)
  return `${debut}${phraseFerme(m)} ${phraseProchaine(b.horaires ?? [bloc], bloc.nature, instant, b.d)}`
}
