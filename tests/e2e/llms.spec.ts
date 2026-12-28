import { readFileSync } from 'node:fs'
import { expect, test } from './position'

// En toutes lettres : `src/core/pages` charge des données que Node refuse d'importer ici.
const ADRESSE_PUBLIQUE = 'https://opaland.github.io/Brewery-map/'

/** S752 : `llms.txt` est écrit, et chacun de ses liens mène à un fichier du build. */
test('chaque lien de llms.txt mène à un fichier écrit', async ({ request }) => {
  const reponse = await request.get('./llms.txt')
  expect(reponse.status()).toBe(200)
  const texte = await reponse.text()
  const liens = [...texte.matchAll(/\]\((https:[^)]+)\)/g)].map((m) => m[1])
  expect(liens.length).toBeGreaterThanOrEqual(5)
  for (const url of liens) {
    expect(url.startsWith(ADRESSE_PUBLIQUE), url).toBe(true)
    const chemin = url.slice(ADRESSE_PUBLIQUE.length)
    // Le serveur local rend `index.html` pour tout chemin inconnu : on lit le
    // fichier du build lui-même plutôt que de croire un 200.
    expect(() => readFileSync(`dist/${chemin.endsWith('/') ? `${chemin}index.html` : chemin}`), url).not.toThrow()
  }
})
