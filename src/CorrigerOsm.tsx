import { lienNoteOsm } from './core/note-osm'
import type { Brasserie } from './core/schema'
import { t } from './i18n'
import { LienExterne } from './LienExterne'

/**
 * Un point d'OpenStreetMap se corrige à la source, pour tout le monde (revue
 * persona S25) : par une note, sans compte (S413, #382), ou soi-même avec un
 * compte. Hors du premier écran : `Fiche.tsx` ne le demande que pour ces points.
 */
export default function CorrigerOsm({ brasserie }: { brasserie: Brasserie }) {
  return (
    <div className="fiche-signaler" data-testid="corriger-osm">
      <LienExterne href={lienNoteOsm(brasserie)} testid="note-osm">
        {t('Laisser une note sur OpenStreetMap')}
      </LienExterne>
      <p className="fiche-aide">
        {t('Sans compte. OpenStreetMap s’ouvre avec un repère posé sur ce point : écrivez le nom de la brasserie et ce qui est faux (fermée, en double, mauvais nom…), puis touchez « Ajouter une note ». Votre note sera publique : n’y mettez rien de personnel. Le lien ne donne que ce point, jamais votre position.')}
      </p>
      <p className="fiche-aide">{t('Une note est un message aux bénévoles d’OpenStreetMap : rien ne change tant que personne ne l’a traitée. Ensuite, la fiche change ici à notre prochaine lecture, sans date promise.')}</p>
      <p className="fiche-aide">
        {t('Avec un compte OpenStreetMap (gratuit), vous pouvez aussi corriger ce point vous-même, sur')}{' '}
        <LienExterne href={brasserie.src}>openstreetmap.org</LienExterne>.
      </p>
    </div>
  )
}
