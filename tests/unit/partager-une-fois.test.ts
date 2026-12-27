import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * S483 (#509, §4) : le repli « menu de partage, sinon copie » est écrit une
 * fois, dans `src/partager.ts`. Écrit deux fois, il l'était une fois faux :
 * « Partager » d'une fiche avalait tout refus du menu.
 */
const fichiers = (dossier: string): string[] =>
  readdirSync(dossier, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? fichiers(`${dossier}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dossier}/${e.name}`] : [],
  )

describe('S483 : un seul endroit remet au menu de partage ou copie', () => {
  const avec = (motif: RegExp) => fichiers('src').filter((f) => motif.test(readFileSync(f, 'utf8'))).sort()

  it('appeler `navigator.share`, quelle que soit l’écriture : le repli commun, et l’image de la tournée, qui partage un fichier', () => {
    expect(avec(/navigator\W{1,3}share\b\W{0,2}[(.]/)).toEqual(['src/ImageTournee.tsx', 'src/partager.ts'])
  })

  it('le presse-papiers : le repli commun seulement', () => {
    expect(avec(/\.writeText\(|\bclipboard\b/)).toEqual(['src/partager.ts'])
  })

  it('les deux boutons passent par lui', () => {
    for (const f of ['src/Fiche.tsx', 'src/CarnetGarde.tsx']) expect(readFileSync(f, 'utf8'), f).toContain('usePartage()')
  })
})
