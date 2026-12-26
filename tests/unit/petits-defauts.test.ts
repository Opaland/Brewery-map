import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * S453 (#474) : l'écran se lit aussi sur ordinateur. « Cet appareil » partout
 * plutôt que deviner téléphone ou ordinateur : la phrase est une promesse de
 * confidentialité, elle doit être vraie partout.
 */
/** « son téléphone » (le numéro d'une brasserie) et « sur téléphone » (une largeur d'écran) restent justes. */
const MOTIF = /(ce|votre) téléphone|(dans|comme) le téléphone|le téléphone la donne|this phone|your phone|the phone gives|as the phone/i

function fichiers(dossier: string): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? fichiers(join(dossier, e.name)) : /\.tsx?$/.test(e.name) ? [join(dossier, e.name)] : [],
  )
}

describe('S453 : l’écran ne suppose pas un téléphone', () => {
  it('aucun texte affiché ne dit « ce téléphone » ni « this phone »', () => {
    const fautifs = [...fichiers('src'), 'public/manifest.webmanifest', 'index.html'].filter((f) => {
      // Les commentaires peuvent parler du téléphone ; le reste, non.
      const sansCommentaires = readFileSync(f, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|\s)\/\/.*$/gm, '')
      return MOTIF.test(sansCommentaires)
    })
    expect(fautifs).toEqual([])
  })
})
