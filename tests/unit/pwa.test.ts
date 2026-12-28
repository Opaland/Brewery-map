import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** S751 : ce que le manifeste promet existe, à la taille dite. */
interface Image {
  src: string
  sizes: string
  type: string
  form_factor?: string
  label?: string
}
const manifeste = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as {
  id?: string
  icons: Image[]
  screenshots?: Image[]
}

/** La taille écrite dans le fichier : bloc IHDR d'un PNG, segment SOF d'un JPEG. */
function taille(chemin: string): string {
  const o = readFileSync(chemin)
  if (chemin.endsWith('.png')) return `${String(o.readUInt32BE(16))}x${String(o.readUInt32BE(20))}`
  for (let i = 2; i + 9 < o.length; i += 2 + o.readUInt16BE(i + 2)) {
    const marque = o[i + 1]
    if (marque >= 0xc0 && marque <= 0xc3) return `${String(o.readUInt16BE(i + 7))}x${String(o.readUInt16BE(i + 5))}`
  }
  throw new Error(`${chemin} : taille illisible`)
}

describe('le manifeste (S751)', () => {
  it('garde l’identité qu’il avait par défaut, l’adresse publiée', () => {
    // Sans `id`, l'identité est `start_url` : changer cette adresse dédoublerait les installations.
    expect(manifeste.id).toBe('/Brewery-map/')
  })

  it('déclare des captures pour le téléphone et l’ordinateur', () => {
    expect(manifeste.screenshots?.map((c) => c.form_factor)).toEqual(['narrow', 'narrow', 'wide'])
    for (const c of manifeste.screenshots ?? []) expect(c.label, c.src).toBeTruthy()
  })

  it.each([...manifeste.icons, ...(manifeste.screenshots ?? [])].filter((i) => i.sizes !== 'any'))('$src est à la taille dite', (image) => {
    expect(taille(`public/${image.src}`)).toBe(image.sizes)
  })

  it('les captures tiennent les bornes de Chrome : 320 à 3840 px, rapport 2,3 au plus', () => {
    for (const c of manifeste.screenshots ?? []) {
      const [l, h] = c.sizes.split('x').map(Number)
      expect(Math.min(l, h), c.src).toBeGreaterThanOrEqual(320)
      expect(Math.max(l, h), c.src).toBeLessThanOrEqual(3840)
      expect(Math.max(l, h) / Math.min(l, h), c.src).toBeLessThanOrEqual(2.3)
    }
  })
})
