import departements from '@etalab/decoupage-administratif/data/departements.json'
import regions from '@etalab/decoupage-administratif/data/regions.json'
import { nomDuDepartement } from './pages'

/**
 * La région d'un département, d'après le Code officiel géographique. Pour les
 * pages écrites au build (S617, S660) seulement : l'application n'a pas à
 * porter ces deux listes.
 */
const REGION_DE = new Map((departements as readonly { code: string; region: string }[]).map((d) => [d.code, d.region]))
const NOM_DE_REGION = new Map((regions as readonly { code: string; nom: string }[]).map((r) => [r.code, r.nom]))

/** « Bretagne » ; le nom du département quand le Code ne le connaît pas. */
export const regionDe = (d: string): string => NOM_DE_REGION.get(REGION_DE.get(d) ?? '') ?? nomDuDepartement(d)
