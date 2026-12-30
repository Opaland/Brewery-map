import { describe, expect, it } from 'vitest'
import { numerosDans, pagesDeContact, telephoneDuSite } from '../../outils/contacts-du-site-regles'

const page = (html: string, url = 'https://brasserie.fr/') => ({ url, html })

it('S804 : une espace après le « + » se lit, comme dans controler', () => {
  expect(numerosDans('Tél : + 33 1 64 25 76 05')).toEqual(['01 64 25 76 05'])
})

describe('S570 : le téléphone qu’une brasserie publie sur son site', () => {
  it('lit les écritures courantes, et rend la nôtre', () => {
    for (const t of ['06.12.34.56.78', '+33 (0)6 12 34 56 78', '+33612345678', '0612 34 56 78', '0033 6 12 34 56 78', '06\u00a012-34-56-78']) {
      expect(numerosDans(`Tél : ${t} !`), t).toEqual(['06 12 34 56 78'])
    }
  })

  it('ne lit pas un numéro dans un SIRET, un IBAN ou un code', () => {
    for (const t of ['Siret 949 509 814 00032', 'FR76 3000 4000 0312 3456 7890 143', '1206123456789', '06 12 34 56 7']) expect(numerosDans(t), t).toEqual([])
  })

  it('un seul numéro : la page et l’entourage ; écrit deux fois, il reste seul', () => {
    const t = telephoneDuSite([page('<p>Bienvenue</p>'), page('<a href="tel:+33612345678">Appelez</a> le 06 12 34 56 78', 'https://brasserie.fr/contact')])
    expect(t).toMatchObject({ tel: '06 12 34 56 78', page: { url: 'https://brasserie.fr/contact' } })
    expect('extrait' in t && t.extrait).toContain('le 06 12 34 56 78')
  })

  it('deux numéros : aucun n’est choisi', () => {
    expect(telephoneDuSite([page('06 12 34 56 78 — imprimeur 04 11 22 33 44')])).toEqual({ raison: '2 numéros : 06 12 34 56 78, 04 11 22 33 44' })
  })

  it('les données schema.org comptent ; un lien `tel:` jamais écrit, non ; un script non plus', () => {
    expect(telephoneDuSite([page('<script type="application/ld+json">{"telephone": "+33 5 45 71 16 31"}</script>')])).toMatchObject({ tel: '05 45 71 16 31' })
    expect(telephoneDuSite([page('<a href="tel:0100200340"><i></i></a>')])).toEqual({ raison: '01 00 20 03 40 : dans un lien, écrit nulle part' })
    expect(telephoneDuSite([page('<script>var t = "0612345678"</script>')])).toEqual({ raison: 'aucun numéro' })
  })

  it('revue adverse : commentaire, numéro groupé autrement, numéro factice ou surtaxé', () => {
    expect(telephoneDuSite([page('<!-- <p>06 12 34 56 78</p> --><p>Bonjour</p>')])).toEqual({ raison: 'aucun numéro' })
    expect(telephoneDuSite([page('Bar : 04 78 123 456 — Site par Agence 06 12 34 56 78')])).toHaveProperty('raison', '2 numéros : 06 12 34 56 78, 0478123456')
    for (const t of ['01 23 45 67 89', '06 00 00 00 00', '08 99 12 34 56']) expect(telephoneDuSite([page(t)])).toHaveProperty('raison', `${t} : numéro de modèle ou surtaxé`)
  })

  it('ce que controler ne relirait pas : l’extrait se réduit au numéro, ou la ligne tombe', () => {
    expect(telephoneDuSite([page('<img alt="Notre bar"> 06.12.34.56.78')])).toMatchObject({ extrait: '06.12.34.56.78' })
    expect(telephoneDuSite([page('<b>06</b> <i>12</i> <b>34</b> 56 78')])).toHaveProperty('raison')
  })

  it('suit deux pages de contact au plus, du même site', () => {
    const html = ['/contact', 'https://www.brasserie.fr/horaires?a=1&amp;b=2', '/acces', 'https://facebook.com/contact', '/contact.css', 'mailto:contact@brasserie.fr'].map((h) => `<a href="${h}">x</a>`)
    expect(pagesDeContact(page(html.toReversed().join('')))).toEqual(['https://brasserie.fr/acces', 'https://www.brasserie.fr/horaires?a=1&b=2'])
  })
})
