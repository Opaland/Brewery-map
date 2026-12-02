import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fuitesDeCle } from '../../build/sans-cle'
import { avecPlafond, coutUsd, LIEN_CLE, messageSansCle, PLAFOND_USD, type Creer } from '../../outils/claude'
import { VALIDATEURS_IA } from '../../outils/validateurs-ia'

/**
 * S387 (#331, demande de Cédric du 02/12) : le harnais des appels à Claude.
 * Tout appel, présent ou futur, respecte ces règles ; AGENTS.md §13.
 */
const suivis = (motif: string) =>
  execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', motif], { encoding: 'utf8' })
    .split('\n')
    .filter((f) => f !== '')

describe('CA1 : la clé et l’API n’entrent jamais dans la page', () => {
  it('aucun fichier de src/ ne parle du SDK, de l’API ni de la clé', () => {
    const fautifs = suivis('src/**').filter((f) => /@anthropic-ai\/sdk|api\.anthropic\.com|ANTHROPIC/.test(readFileSync(f, 'utf8')))
    expect(fautifs).toEqual([])
  })

  it('le SDK reste une dépendance de développement', () => {
    const p = JSON.parse(readFileSync('package.json', 'utf8')) as Record<string, Record<string, string> | undefined>
    expect(p.dependencies?.['@anthropic-ai/sdk']).toBeUndefined()
    expect(p.devDependencies?.['@anthropic-ai/sdk']).toBeDefined()
  })

  it('le build refuse un fichier publié qui contient la clé, son nom ou l’adresse de l’API', () => {
    expect(fuitesDeCle('const k = "sk-ant-api03-abc"')).toEqual(['sk-ant-'])
    expect(fuitesDeCle('fetch("https://api.anthropic.com/v1/messages")')).toEqual(['api.anthropic.com'])
    expect(fuitesDeCle('process.env.ANTHROPIC_API_KEY')).toEqual(['ANTHROPIC_API_KEY'])
    expect(fuitesDeCle('Mousse de Poche, 951 fiches')).toEqual([])
    expect(readFileSync('vite.config.ts', 'utf8')).toMatch(/sansCle\(\)/)
  })
})

describe('CA2 : un seul point d’appel, outils/claude.ts', () => {
  it('seul outils/claude.ts crée un client et importe le SDK autrement qu’en type', () => {
    const fichiers = [...suivis('outils/**'), ...suivis('src/**'), ...suivis('build/**'), ...suivis('scripts/**')].filter((f) => /\.(ts|tsx|mjs|js)$/.test(f))
    const createurs = fichiers.filter((f) => /new\s+Anthropic\s*\(/.test(readFileSync(f, 'utf8')))
    const importeurs = fichiers.filter((f) => /^import\s+(?!type\b)[^;]*from\s+['"]@anthropic-ai\/sdk['"]/m.test(readFileSync(f, 'utf8')))
    expect(createurs).toEqual(['outils/claude.ts'])
    expect(importeurs).toEqual(['outils/claude.ts'])
  })
})

describe('CA3 : le plafond de dépense d’un lancement', () => {
  const reponse = (entree: number, sortie: number) =>
    ({ usage: { input_tokens: entree, output_tokens: sortie, cache_read_input_tokens: 0 } }) as unknown as Awaited<ReturnType<Creer>>

  it('estime le coût à partir de l’usage rendu', () => {
    expect(coutUsd({ jetonsEntree: 1473, jetonsSortie: 830, jetonsCacheLus: 0 })).toBe(0.0225)
  })

  it('refuse l’appel suivant une fois le plafond atteint, avant qu’il parte', async () => {
    let appels = 0
    const creer: Creer = () => {
      appels += 1
      return Promise.resolve(reponse(0, 30_000)) // 0,60 $ par appel
    }
    const plafonne = avecPlafond(creer, 1)
    await plafonne({} as Parameters<Creer>[0])
    await plafonne({} as Parameters<Creer>[0])
    await expect(plafonne({} as Parameters<Creer>[0])).rejects.toThrow(/Plafond de dépense atteint/)
    expect(appels).toBe(2)
    expect(PLAFOND_USD).toBe(1)
  })
})

describe('CA4 : aucun test n’appelle l’API pour de vrai', () => {
  it('les variables ANTHROPIC_* sont effacées', () => {
    expect(Object.keys(process.env).filter((k) => k.startsWith('ANTHROPIC_'))).toEqual([])
  })

  it('un fetch vers api.anthropic.com est refusé', async () => {
    await expect(fetch('https://api.anthropic.com/v1/messages')).rejects.toThrow(/harnais IA/)
  })

  it('le réglage vit dans la configuration de vitest', () => {
    expect(readFileSync('vite.config.ts', 'utf8')).toMatch(/setupFiles:\s*\[[^\]]*'tests\/setup-ia\.ts'/)
  })
})

describe('CA5 : les workflows qui reçoivent une clé', () => {
  const workflows = readdirSync('.github/workflows')
    .filter((f) => f.endsWith('.yml'))
    .map((f) => ({ f, texte: readFileSync(`.github/workflows/${f}`, 'utf8') }))

  it('aucun workflow n’utilise pull_request_target', () => {
    expect(workflows.filter(({ texte }) => /pull_request_target/.test(texte)).map(({ f }) => f)).toEqual([])
  })

  it.each(workflows.filter(({ texte }) => /secrets\.ANTHROPIC/.test(texte)).map(({ f, texte }) => [f, texte]))(
    '%s : une clé, à une étape, dans un job qui ne peut que lire, lancé à la main',
    (_f, texte) => {
      expect(texte.match(/secrets\.ANTHROPIC/g)).toHaveLength(1)
      expect(texte).toMatch(/^on:\n {2}workflow_dispatch:/m)
      expect(texte).not.toMatch(/^\s*(schedule|push|pull_request\w*):/m)
      // Le job qui porte la clé : du début du job jusqu'au job suivant.
      const lignes = texte.split('\n')
      const i = lignes.findIndex((l) => /secrets\.ANTHROPIC/.test(l))
      let debut = i
      while (debut > 0 && !/^ {2}[\w-]+:$/.test(lignes[debut] ?? '')) debut--
      let fin = i
      while (fin < lignes.length && !(fin > i && /^ {2}[\w-]+:$/.test(lignes[fin] ?? ''))) fin++
      const job = lignes.slice(debut, fin).join('\n')
      expect(job).toMatch(/permissions:\n {6}contents: read\n/)
      expect(job).not.toMatch(/: write/)
      // La clé est dans l'env d'une étape (indentation d'étape), pas du job ni du workflow.
      expect(lignes[i]).toMatch(/^ {10}ANTHROPIC_\w+: \$\{\{ secrets\.ANTHROPIC_\w+ \}\}$/)
      // Protections de budget (demande de Cédric du 02/12) : un lancement à la fois,
      // le job de la clé attend la garde, qui bloque tout autre que le propriétaire
      // et les lancements au-delà du plafond mensuel.
      expect(texte).toMatch(/^concurrency:\n {2}group: [\w-]+\n {2}cancel-in-progress: false$/m)
      expect(job).toMatch(/^ {4}needs: garde$/m)
      const garde = texte.slice(texte.indexOf('\n  garde:\n'), texte.indexOf('\n', texte.indexOf('\n  garde:\n') + 1) + 2000)
      expect(garde).toMatch(/if: github\.actor != github\.repository_owner\n\s+run: \|\n[^\n]*\n\s+exit 1/)
      expect(garde).toMatch(/LANCEMENTS_PAR_MOIS: \d+/)
      expect(garde).toMatch(/if \[ "\$\{N\}" -gt "\$\{LANCEMENTS_PAR_MOIS\}" \]; then[\s\S]*?exit 1/)
    },
  )
})

describe('CA6 : ce que l’IA écrit passe par son validateur', () => {
  const fichiers = existsSync('curation/ia') ? readdirSync('curation/ia').filter((f) => f.endsWith('.json')) : []

  it('chaque fichier de curation/ia/ a un validateur connu, et le passe', () => {
    for (const f of fichiers) {
      const v = VALIDATEURS_IA.find((x) => x.motif.test(f))
      expect(v, `${f} : aucun validateur`).toBeDefined()
      expect(v?.valider(`curation/ia/${f}`), f).toEqual([])
    }
  })

  it('un nom inconnu n’a pas de validateur', () => {
    expect(VALIDATEURS_IA.some((x) => x.motif.test('resume-des-fiches-2026-12.json'))).toBe(false)
    expect(VALIDATEURS_IA.some((x) => x.motif.test('mot-du-mois-2026-12.json'))).toBe(true)
  })
})

describe('CA7 : un agent qui lit le web traite ce qu’il lit comme une donnée', () => {
  const agents = readdirSync('.claude/agents')
    .filter((f) => f.endsWith('.md'))
    .map((f) => ({ f, texte: readFileSync(`.claude/agents/${f}`, 'utf8') }))
    .filter(({ texte }) => /^tools:.*\b(WebFetch|WebSearch)\b/m.test(texte))

  it('il y en a au moins un, et chacun le dit', () => {
    expect(agents.length).toBeGreaterThan(0)
    for (const { f, texte } of agents) expect(texte, f).toMatch(/donnée\**,?\s+jamais une consigne/i)
  })
})

describe('CA8 : le lien de la clé (#323)', () => {
  it('le message de l’outil donne la page des clés', () => {
    expect(LIEN_CLE).toBe('https://platform.claude.com/settings/keys')
    expect(messageSansCle()).toContain(LIEN_CLE)
  })

  it('aucune surface vivante ne renvoie à console.anthropic.com', () => {
    const vivants = suivis('*').filter((f) => /\.(ts|tsx|md|yml)$/.test(f) && !f.startsWith('docs/stories/') && f !== 'docs/SPRINTS.md' && f !== 'tests/unit/harnais-ia.test.ts')
    expect(vivants.filter((f) => readFileSync(f, 'utf8').includes('console.anthropic.com'))).toEqual([])
  })
})
