import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import premierEcran from '../../data/breweries.json?premier-ecran'
import suite from '../../data/breweries.json?suite'
import { marquerRemarques } from '../../build/decouper-donnees'
import { etatAuMoment, ouvertLe, ouvertLeSoir, ouvertMaintenant, prochaineOuverture } from '../../src/core/horaires'
import type { Brasserie } from '../../src/core/schema'

/** S768 (#552) : « sous réserve » seulement quand la remarque met les heures en doute. */
type Fiche = Pick<Brasserie, 'id' | 'n' | 'horaires'>
const FICHIER = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
const PAGE = [...(premierEcran as Brasserie[]), ...(suite as Brasserie[])]

const fiche = (remarque: string): Fiche => ({
  id: '69-ici-le-bar',
  n: 'Le Bar',
  horaires: [{ nature: 'accueil', sam: [['15:00', '22:00']], remarque, source: 'https://bar.fr/', verifieLe: '2026-12-01' }],
})
const RELUES = { '69-ici-le-bar': ['Horaires du brewpub.'] }
const relue = marquerRemarques([fiche('Horaires du brewpub.')], RELUES)[0]?.horaires
const changee = marquerRemarques([fiche('Horaires du brewpub, l’été.')], RELUES)[0]?.horaires

const SAMEDI = { cle: 'sam', annee: 2026, mmjj: '10-17' } as const
const FERIE = { cle: 'sam', annee: 2026, mmjj: '08-15' } as const
const SAMEDI_18H = new Date('2026-10-17T16:00:00Z')
const VENDREDI = new Date('2026-10-16T16:00:00Z')

describe('une remarque relue comme sans effet sur les heures (S768)', () => {
  it('CA1 : l’instant, le jour, le soir et la prochaine ouverture ne sont plus « sous réserve »', () => {
    expect(ouvertMaintenant(relue, SAMEDI_18H)).toEqual({ etat: 'ouvert', jusqua: '22:00' })
    expect(ouvertLe(relue, SAMEDI)).toBe('oui')
    expect(ouvertLeSoir(relue, { jour: SAMEDI, des: '18:00' })).toBe('oui')
    expect(etatAuMoment(relue, { quand: 'sam', jour: SAMEDI })).toBe('Samedi : 15 h – 22 h')
    expect(prochaineOuverture(relue, VENDREDI)).toMatchObject({ etat: 'connue', sousReserve: false })
  })

  it('CA2 : un jour férié la laisse « sous réserve »', () => {
    expect(ouvertLe(relue, FERIE)).toBe('sous-reserve')
  })

  it('CA3 : une remarque non relue, ou changée depuis, reste « sous réserve »', () => {
    expect(ouvertLe(fiche('Horaires du brewpub.').horaires, SAMEDI)).toBe('sous-reserve')
    expect(ouvertLe(changee, SAMEDI)).toBe('sous-reserve')
    expect(ouvertMaintenant(changee, SAMEDI_18H).etat).toBe('sous-reserve')
  })
})

describe('les fiches de la page (S768, CA5)', () => {
  const bloc = (n: string) => PAGE.find((b) => b.n === n)?.horaires?.[0]

  it('« Horaires du brewpub. » est relue, « les horaires peuvent changer » ne l’est pas', () => {
    expect(bloc('Caribrew')).toMatchObject({ remarque: 'Horaires du brewpub.', remarqueSimple: true })
    expect(bloc('Brasserie Nagala')?.remarque).toMatch(/peuvent changer/)
    expect(bloc('Brasserie Nagala')).not.toHaveProperty('remarqueSimple')
  })

  // Ce qui doute, conditionne ou renvoie à un appel ne passe jamais pour simple.
  it('aucune remarque relue ne dit un doute', () => {
    const simples = PAGE.flatMap((b) => (b.horaires ?? []).filter((h) => h.remarqueSimple === true).map((h) => h.remarque ?? ''))
    expect(simples.length).toBeGreaterThan(0)
    expect(simples.filter((r) => /peu(t|vent) |parfois|vérifi|appeler|absen|exception|ne nomme pas|ne sépare pas|en général|disponibilit|demander|aussi (pendant les|aux) heures|pendant les vacances|saison/i.test(r))).toEqual([])
  })

  // Hugo : « À partir de 16 h. » est la seule heure connue de Dimezell ; sans réserve, on viendrait le matin.
  it('aucune grille « heures non précisées » n’est marquée', () => {
    const blocs = PAGE.flatMap((b) => (b.horaires ?? []).map((h) => ({ n: b.n, h })))
    expect(blocs.some(({ h }) => Object.values(h).includes('heures-non-precisees'))).toBe(true)
    expect(blocs.filter(({ h }) => h.remarqueSimple === true && Object.values(h).includes('heures-non-precisees')).map(({ n }) => n)).toEqual([])
  })

  it('le fichier de data/ ne porte pas la marque : elle vient du build', () => {
    expect(FICHIER.some((b) => b.horaires?.some((h) => 'remarqueSimple' in h))).toBe(false)
  })
})
