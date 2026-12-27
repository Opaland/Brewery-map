import { describe, expect, it } from 'vitest'
import { EN } from '../../src/textes/en'

/**
 * S501 (#524) : « carnet » nomme l'écran qui réunit favoris, visites et
 * notes ; plus jamais les visites seules. `EN` porte chaque texte de
 * l'interface (`i18n.test.ts` le garantit) : ses clés suffisent.
 */
const textes = Object.entries(EN)

describe('« carnet » n’a qu’un sens (S501)', () => {
  it('aucun texte ne range le carnet à côté des favoris ou des notes, comme s’il ne les contenait pas', () => {
    const fautifs = textes.map(([fr]) => fr).filter((fr) => /favoris, (votre )?carnet|carnet(,| et) (vos )?notes|votre carnet, ni vos notes|carnet de visites/i.test(fr))
    expect(fautifs).toEqual([])
  })

  it('la case, le résumé, le compte et l’écart ne disent plus « carnet » pour « visitée ou notée »', () => {
    const fautifs = textes.map(([fr]) => fr).filter((fr) => /seulement mon carnet|de votre carnet|dans votre carnet|du carnet$/i.test(fr))
    expect(fautifs).toEqual([])
  })

  it('en anglais, « logbook » ne traduit que « carnet », et le traduit toujours', () => {
    const desaccords = textes.filter(([fr, en]) => /carnet/i.test(fr) !== /logbook/i.test(en) || /\blog\b/i.test(en)).map(([fr]) => fr)
    expect(desaccords).toEqual([])
  })
})
