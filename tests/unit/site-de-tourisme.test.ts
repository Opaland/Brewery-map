import { expect, it } from 'vitest'
import { estSiteDeTourisme } from '../../src/core/site-de-tourisme'

it('un site de destination, même sans le mot « tourisme » ; seul le nom de domaine compte', () => {
  for (const h of ['www.tourisme-occitanie.com', 'www.morbihan.com', 'en.visitlimousin.com', 'destination-angers.com', 'visit.alsace', 'www.ot-vermandois.com']) expect(estSiteDeTourisme(h), h).toBe(true)
  for (const h of ['brasserie-morbihan.com', 'morbihan.com.test', 'untappd.com', 'visite-brasserie.fr', 'openstreetmap.org']) expect(estSiteDeTourisme(h), h).toBe(false)
})
