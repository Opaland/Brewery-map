import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { POLITIQUE } from '../../build/csp'
import { fichiersAvecFuite, fuitesDeCle } from '../../build/sans-cle'
import { versAnthropic } from '../setup-ia'
import { avecPlafond, coutUsd, LIEN_CLE, messageSansCle, PLAFOND_USD, type Creer } from '../../outils/claude'
import { ARCHIVES_AVANT_GRILLE, ARCHIVES_FERMEES_COMPRISES, empreinteDuTexte, VALIDATEURS_IA, validerMotDuMois, motsAjoutesPerimes } from '../../outils/validateurs-ia'
import { MENTION_SANITAIRE } from '../../src/core/registre-evin'
import { faitsDuMois, type FicheDuMois } from '../../src/core/mot-du-mois'
import { NOUVEAUTES } from '../../src/core/nouveautes'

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

  it('après le build, tout dist/ est relu, fichiers copiés de public/ et sw.js compris (revue adverse, Léa)', () => {
    const d = mkdtempSync(join(tmpdir(), 'sans-cle-'))
    mkdirSync(join(d, 'assets'))
    writeFileSync(join(d, 'theme-precoce.js'), '// sk-ant-api03-FAUX')
    writeFileSync(join(d, 'sw.js'), 'fetch("https://api.anthropic.com/v1/messages")')
    writeFileSync(join(d, 'assets', 'index.js'), 'const ok = 1')
    writeFileSync(join(d, 'og.jpg'), 'sk-ant-')
    expect(fichiersAvecFuite(d).sort()).toEqual(['sw.js (api.anthropic.com)', 'theme-precoce.js (sk-ant-)'])
  })

  it('la politique de sécurité de la page n’autorise aucune adresse d’Anthropic (Léa)', () => {
    expect(POLITIQUE).not.toMatch(/anthropic/i)
  })
})

describe('CA2 : un seul point d’appel, outils/claude.ts', () => {
  // Tout le code du dépôt, tests et crochets compris (revue adverse S387).
  const code = suivis('*').filter((f) => /\.(ts|tsx|mjs|cjs|js)$/.test(f) && !f.startsWith('node_modules/'))
  const SOI = new Set(['tests/unit/harnais-ia.test.ts'])

  it('seul outils/claude.ts crée un client', () => {
    expect(code.filter((f) => !SOI.has(f) && /new\s+Anthropic\w*\s*\(/.test(readFileSync(f, 'utf8')))).toEqual(['outils/claude.ts'])
  })

  it('seul outils/claude.ts touche au SDK autrement qu’en type : import, import(), require, export, sous-chemin, autre paquet', () => {
    const utilise = (texte: string) =>
      texte
        .split('\n')
        .filter((l) => /@anthropic-ai\//.test(l))
        .some((l) => !/^import type [^;]+ from ['"]@anthropic-ai\/sdk['"]$/.test(l.trim()))
    expect(code.filter((f) => !SOI.has(f) && utilise(readFileSync(f, 'utf8')))).toEqual(['outils/claude.ts'])
    // La règle reconnaît les contournements connus.
    for (const l of ['const A = (await import("@anthropic-ai/sdk")).default', 'const A = require("@anthropic-ai/sdk")', 'import A from "@anthropic-ai/sdk/index.mjs"', 'import B from "@anthropic-ai/bedrock-sdk"', 'export * from "@anthropic-ai/sdk"'])
      expect(utilise(l), l).toBe(true)
    expect(utilise("import type Anthropic from '@anthropic-ai/sdk'")).toBe(false)
  })

  it('aucun code n’appelle l’API par son adresse : tout passe par le SDK, dans outils/claude.ts', () => {
    const permis = new Set([...SOI, 'build/sans-cle.ts', 'tests/setup-ia.ts'])
    expect(code.filter((f) => !permis.has(f) && /anthropic\.com/i.test(readFileSync(f, 'utf8')))).toEqual([])
  })
})

describe('CA3 : le plafond de dépense d’un lancement', () => {
  const reponse = (entree: number, sortie: number) =>
    ({ usage: { input_tokens: entree, output_tokens: sortie, cache_read_input_tokens: 0 } }) as unknown as Awaited<ReturnType<Creer>>

  it('estime le coût à partir de l’usage rendu, écritures en cache comprises', () => {
    expect(coutUsd({ jetonsEntree: 1473, jetonsSortie: 830, jetonsCacheLus: 0 })).toBe(0.0225)
    expect(coutUsd({ jetonsEntree: 0, jetonsSortie: 0, jetonsCacheLus: 0, jetonsCacheEcrits: 1_000_000 })).toBe(5)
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

  it('l’adresse est lue par URL : majuscules, port, point final, sans chemin (revue adverse)', () => {
    for (const u of ['https://API.ANTHROPIC.COM/v1', 'https://api.anthropic.com:443/v1', 'https://api.anthropic.com./v1', 'https://api.anthropic.com?x=1', 'https://x@api.anthropic.com/v1'])
      expect(versAnthropic(u), u).toBe(true)
    for (const u of ['https://tile.openstreetmap.org/1/2/3.png', 'https://anthropic.com.exemple.fr/', 'pas une adresse']) expect(versAnthropic(u), u).toBe(false)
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
    (f, texte) => {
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
      // Revue globale du 12/12 : le code des dépendances ne s'exécute pas à
      // l'installation dans le job qui reçoit la clé.
      expect(job.match(/npm ci.*/g)).toEqual(['npm ci --ignore-scripts'])
      // La clé est dans l'env d'une étape (indentation d'étape), pas du job ni du workflow.
      expect(lignes[i]).toMatch(/^ {10}ANTHROPIC_\w+: \$\{\{ secrets\.ANTHROPIC_\w+ \}\}$/)
      // Protections de budget (demande de Cédric du 02/12) : un lancement à la fois,
      // le job de la clé attend la garde, qui bloque tout autre que le propriétaire
      // et les lancements au-delà du plafond mensuel.
      expect(texte).toMatch(/^concurrency:\n {2}group: [\w-]+\n {2}cancel-in-progress: false$/m)
      expect(job).toMatch(/^ {4}needs: garde$/m)
      const garde = texte.slice(texte.indexOf('\n  garde:\n'), texte.indexOf('\n', texte.indexOf('\n  garde:\n') + 1) + 2000)
      // Le lanceur et celui qui relance (revue adverse S387).
      expect(garde).toMatch(/if: github\.actor != github\.repository_owner \|\| github\.triggering_actor != github\.repository_owner\n\s+run: \|\n[^\n]*\n\s+exit 1/)
      // Les relances comptent dans le plafond mensuel.
      expect(garde).toMatch(/\[\.workflow_runs\[\]\.run_attempt\] \| add/)
      // La sortie de l'IA passe par le validateur partagé avant d'être proposée.
      expect(texte).toMatch(/npx tsx outils\/valider-ia\.ts /)
      expect(garde).toMatch(/LANCEMENTS_PAR_MOIS: \d+/)
      expect(garde).toMatch(/if \[ "\$\{N\}" -gt "\$\{LANCEMENTS_PAR_MOIS\}" \]; then[\s\S]*?exit 1/)
      // S425 (P5) : le plafond nommé dans l'étape est celui qu'elle applique,
      // et la garde compte les lancements de ce workflow-là.
      expect(garde.match(/- name: Au plus (\d+) lancements par mois/)?.[1]).toBe(garde.match(/LANCEMENTS_PAR_MOIS: (\d+)/)?.[1])
      expect(garde).toContain(`/actions/workflows/${f}/runs"`)
      // S425 (CA8) : une relance (« Re-run failed jobs ») rejoue ce job sans
      // rejouer la garde ; sa première étape la refuse.
      expect(job).toMatch(/^ {4}steps:\n(?: {6}#[^\n]*\n)* {6}- name: [^\n]+\n {8}if: github\.run_attempt != '1'\n {8}run: \|\n[^\n]*\n {10}exit 1$/m)
    },
  )
})

describe('CA6 : ce que l’IA écrit passe par son validateur', () => {
  const fichiers = existsSync('curation/ia') ? readdirSync('curation/ia').filter((f) => f.endsWith('.json')) : []

  it('chaque fichier de curation/ia/ a un validateur connu, et le passe', () => {
    for (const f of fichiers) {
      const v = VALIDATEURS_IA.find((x) => x.motif.test(f))
      expect(v, `${f} : aucun validateur`).toBeDefined()
      // Une archive relue et mergée : ses faits sont figés à sa rédaction (S422).
      expect(v?.valider(`curation/ia/${f}`, 'archive'), f).toEqual([])
    }
  })

  it('rien d’autre qu’un fichier JSON ne vit dans curation/ia/', () => {
    const autres = existsSync('curation/ia') ? readdirSync('curation/ia').filter((f) => !f.endsWith('.json')) : []
    expect(autres).toEqual([])
  })

  it('le validateur du mot du mois refuse un fichier faux (le dossier peut être vide : revue adverse)', () => {
    const d = mkdtempSync(join(tmpdir(), 'ia-'))
    const chemin = join(d, 'mot-du-mois-2026-12.json')
    writeFileSync(chemin, JSON.stringify({ mois: '2026-12', texte: 'x' }))
    expect(validerMotDuMois(chemin).length).toBeGreaterThan(0)
  })

  describe('S422 : la rédaction se vérifie contre le dépôt du jour, l’archive contre le dépôt de son commit', () => {
    const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as FicheDuMois[]
    // Un petit dépôt git jetable : data/, « Quoi de neuf », et le mot du mois.
    const depot = () => {
      const d = mkdtempSync(join(tmpdir(), 'ia-depot-'))
      const g = (...a: string[]) => execFileSync('git', ['-C', d, ...a], { stdio: 'ignore' })
      g('init', '-q')
      g('config', 'user.email', 'essai@exemple.invalid')
      g('config', 'user.name', 'essai')
      g('config', 'commit.gpgsign', 'false')
      mkdirSync(join(d, 'data'))
      mkdirSync(join(d, 'src/core'), { recursive: true })
      mkdirSync(join(d, 'curation/ia'), { recursive: true })
      writeFileSync(join(d, 'src/core/nouveautes.ts'), readFileSync('src/core/nouveautes.ts', 'utf8'))
      const commit = (msg: string) => {
        g('add', '-A')
        g('commit', '-q', '-m', msg)
      }
      return { d, commit }
    }
    const motDuMois = (faits: object, texte: string, verifie = true) =>
      JSON.stringify({
        mois: '2026-12',
        genereLe: '2026-12-04T13:54:23.581Z',
        modele: 'claude-essai',
        redigePar: 'IA (Claude), relu par Cédric avant toute publication',
        texte,
        verifie,
        ecartsRestants: { nombres: [], noms: [] },
        faits,
        usage: { requetes: 1, jetonsEntree: 1, jetonsSortie: 1, jetonsCacheLus: 0, coutUsd: 0 },
      })
    // Le dépôt de la rédaction : une fiche de moins qu'aujourd'hui.
    const hier = fiches.slice(1)
    const faitsHier = faitsDuMois(hier, NOUVEAUTES, '2026-12')
    const texteHier = `La carte rassemble ${String(faitsHier.fichesEnTout)} fiches. ${MENTION_SANITAIRE}`
    const redigeHierPuisChange = (contenu: string) => {
      const { d, commit } = depot()
      writeFileSync(join(d, 'data/breweries.json'), JSON.stringify(hier))
      const chemin = join(d, 'curation/ia/mot-du-mois-2026-12.json')
      writeFileSync(chemin, contenu)
      commit('rédaction')
      writeFileSync(join(d, 'data/breweries.json'), JSON.stringify(fiches))
      commit('une fiche de plus')
      return { d, chemin }
    }

    it('CA1 : une archive dont le dépôt a changé depuis son commit reste valide', () => {
      const { d, chemin } = redigeHierPuisChange(motDuMois(faitsHier, texteHier))
      expect(validerMotDuMois(chemin, 'archive', d)).toEqual([])
    })
    it('S729 (#398) : un mot du mois qu’une branche ajoute est jugé sur le dépôt fusionné avec `main`', () => {
      const { d, commit } = depot()
      const g = (...a: string[]) => execFileSync('git', ['-C', d, ...a], { stdio: 'ignore' })
      writeFileSync(join(d, 'data/breweries.json'), JSON.stringify(hier))
      commit('avant la branche')
      g('branch', '-M', 'main')
      g('switch', '-q', '-c', 'mot')
      writeFileSync(join(d, 'curation/ia/mot-du-mois-2026-12.json'), motDuMois(faitsHier, texteHier))
      commit('le mot du mois')
      expect(motsAjoutesPerimes('main', d)).toEqual([])
      // Des fiches entrent sur `main` après la branche, avant le merge.
      g('switch', '-q', 'main')
      writeFileSync(join(d, 'data/breweries.json'), JSON.stringify(fiches))
      commit('des fiches')
      g('switch', '-q', 'mot')
      g('merge', '-q', '--no-edit', 'main')
      expect(motsAjoutesPerimes('main', d)).toContain('curation/ia/mot-du-mois-2026-12.json : les faits du fichier ne sont pas ceux que le dépôt donne pour ce mois')
      // Déjà sur `main`, c’est une archive : elle n’est plus rejugée.
      g('switch', '-q', 'main')
      g('merge', '-q', '--no-edit', 'mot')
      expect(motsAjoutesPerimes('main', d)).toEqual([])
      // Réécrit par une nouvelle branche (le workflow relancé sur le même mois), il est rejugé.
      g('switch', '-q', '-c', 'mot-bis')
      writeFileSync(join(d, 'curation/ia/mot-du-mois-2026-12.json'), motDuMois(faitsHier, texteHier).replace('13:54:23', '14:00:00'))
      commit('le mot réécrit')
      expect(motsAjoutesPerimes('main', d)).not.toEqual([])
    })

    describe('S738 (#563) : un mot du mois publié, seulement reformaté, n’est pas rejugé', () => {
      const PERIME = 'les faits du fichier ne sont pas ceux que le dépôt donne pour ce mois'
      const EN_CI = `curation/ia/mot-du-mois-2026-12.json : ${PERIME}`
      const original = motDuMois(faitsHier, texteHier)
      // Mêmes valeurs : une indentation, et les clés dans l'ordre inverse.
      const renverser = (v: unknown): unknown =>
        Array.isArray(v)
          ? v.map(renverser)
          : v !== null && typeof v === 'object'
            ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, renverser(x)]))
            : v
      const reformate = `${JSON.stringify(renverser(JSON.parse(original)), null, 2)}\n`
      // Publié sur `main`, puis des fiches entrent ; une branche réécrit le fichier.
      const brancheQuiReecrit = (contenu: string) => {
        const { d, chemin } = redigeHierPuisChange(original)
        const g = (...a: string[]) => execFileSync('git', ['-C', d, ...a], { stdio: 'ignore' })
        g('branch', '-M', 'main')
        g('switch', '-q', '-c', 'forme')
        writeFileSync(chemin, contenu)
        const commit = () => {
          g('add', '-A')
          g('commit', '-q', '-m', 'réécriture')
        }
        return { d, chemin, commit }
      }

      it('CA1 : la CI de la PR ne le rejuge pas', () => {
        const { d, commit } = brancheQuiReecrit(reformate)
        commit()
        expect(motsAjoutesPerimes('main', d)).toEqual([])
      })
      it('CA2 : en archive, avant et après le commit, le dépôt est celui où le contenu a été écrit', () => {
        const { d, chemin, commit } = brancheQuiReecrit(reformate)
        expect(validerMotDuMois(chemin, 'archive', d)).toEqual([])
        commit()
        expect(validerMotDuMois(chemin, 'archive', d)).toEqual([])
      })
      it('CA3 : une valeur qui change avec la mise en forme est rejugée, en CI et en archive', () => {
        const autre = reformate.replace('La carte rassemble', 'La carte compte')
        expect(autre).not.toBe(reformate)
        const { d, chemin, commit } = brancheQuiReecrit(autre)
        expect(validerMotDuMois(chemin, 'archive', d)).toContain(PERIME)
        commit()
        expect(motsAjoutesPerimes('main', d)).toContain(EN_CI)
        expect(validerMotDuMois(chemin, 'archive', d)).toContain(PERIME)
      })
      it('CA3 : un reformatage par-dessus un changement de contenu ne cache pas ce changement', () => {
        const { d, chemin, commit } = brancheQuiReecrit(original.replace('La carte rassemble', 'La carte compte'))
        commit()
        writeFileSync(chemin, JSON.stringify(JSON.parse(readFileSync(chemin, 'utf8')), null, 2))
        commit()
        expect(motsAjoutesPerimes('main', d)).toContain(EN_CI)
        expect(validerMotDuMois(chemin, 'archive', d)).toContain(PERIME)
      })
    })
    it('S729 : la CI le lance sur chaque PR', () => {
      expect(readFileSync('.github/workflows/ci.yml', 'utf8')).toMatch(/if: github\.event_name == 'pull_request'\n\s+env:\n\s+BASE: \$\{\{ github\.base_ref \}\}\n\s+run: npx tsx outils\/valider-ia\.ts --ajoutes "origin\/\$BASE"/)
    })
    it('S424 CA5 : seule l’archive relue de décembre se recalcule fermées comprises ; toute autre suit la règle', () => {
      expect(ARCHIVES_FERMEES_COMPRISES['2026-12']).toBe(ARCHIVES_AVANT_GRILLE['2026-12'])
      // Les vraies données ont des fiches fermées : les deux décomptes diffèrent.
      const avecFermees = faitsDuMois(hier, NOUVEAUTES, '2026-12', { fermeesComprises: true })
      expect(avecFermees.fichesEnTout).toBeGreaterThan(faitsHier.fichesEnTout)
      // Un texte qui n'est pas celui relu, aux faits d'avant la règle : refusé.
      const autre = `La carte rassemble ${String(avecFermees.fichesEnTout)} fiches. ${MENTION_SANITAIRE}`
      const a = redigeHierPuisChange(motDuMois(avecFermees, autre))
      expect(validerMotDuMois(a.chemin, 'archive', a.d)).toContain('les faits du fichier ne sont pas ceux que le dépôt donne pour ce mois')
    })
    it('S409 CA4 : seul le texte relu de décembre échappe à la grille ; toute autre archive est jugée', () => {
      const festif = `${texteHier} Belles fêtes !`
      // Seul le texte relu de décembre est exempté, par son empreinte (code review du 09/12).
      expect(ARCHIVES_AVANT_GRILLE['2026-12']).toBe(empreinteDuTexte((JSON.parse(readFileSync('curation/ia/mot-du-mois-2026-12.json', 'utf8')) as { texte: string }).texte))
      const apres = redigeHierPuisChange(motDuMois(faitsHier, festif))
      expect(validerMotDuMois(apres.chemin, 'archive', apres.d)).toEqual(['tournure refusée (festif, Loi Évin) : « fêtes »', 'la mention sanitaire manque'])
    })
    it('S409, code review : un texte d’archive modifié, ou antidaté, perd l’exemption', () => {
      // Le même genereLe que décembre, mais un texte qui n'est pas celui relu : rejugé.
      const antidate = redigeHierPuisChange(motDuMois(faitsHier, `${texteHier} À volonté, santé !`))
      expect(validerMotDuMois(antidate.chemin, 'archive', antidate.d)).toContain('tournure refusée (excès, Loi Évin) : « À volonté »')
    })
    it('S409 CA2 : à la rédaction, une tournure refusée ou l’absence de la mention sont refusées, faits justes ou non', () => {
      const { d, commit } = depot()
      writeFileSync(join(d, 'data/breweries.json'), JSON.stringify(fiches))
      const faits = faitsDuMois(fiches, NOUVEAUTES, '2026-12')
      const chemin = join(d, 'curation/ia/mot-du-mois-2026-12.json')
      const ecrire = (texte: string) => {
        writeFileSync(chemin, motDuMois(faits, texte))
      }
      commit('dépôt')
      ecrire(`La carte rassemble ${String(faits.fichesEnTout)} fiches. ${MENTION_SANITAIRE}`)
      expect(validerMotDuMois(chemin, 'redaction', d)).toEqual([])
      ecrire(`La carte rassemble ${String(faits.fichesEnTout)} fiches : santé ! ${MENTION_SANITAIRE}`)
      expect(validerMotDuMois(chemin, 'redaction', d)).toEqual(['tournure refusée (incitation, Loi Évin) : « santé ! »'])
      ecrire(`La carte rassemble ${String(faits.fichesEnTout)} fiches.`)
      expect(validerMotDuMois(chemin, 'redaction', d)).toEqual(['la mention sanitaire manque'])
    })
    it('CA2 : à la rédaction, des faits qui ne sont pas ceux du dépôt du jour sont refusés', () => {
      const { d, chemin } = redigeHierPuisChange(motDuMois(faitsHier, texteHier))
      expect(validerMotDuMois(chemin, 'redaction', d)).toEqual(['les faits du fichier ne sont pas ceux que le dépôt donne pour ce mois'])
      expect(validerMotDuMois(chemin, undefined, d)).not.toEqual([])
    })
    it('une nouveauté reformatée ou corrigée après la rédaction ne change pas les faits de l’archive (code review du 07/12)', () => {
      // La rédaction voit une nouveauté de décembre écrite autrement qu'aujourd'hui.
      const { d, commit } = depot()
      const source = readFileSync('src/core/nouveautes.ts', 'utf8')
      const ajoutee = `  {\n    date: "2026-12-31",\n    texte: "Une brasserie d\\u2019essai, retirée depuis.",\n  },\n`
      writeFileSync(join(d, 'src/core/nouveautes.ts'), source.replace('NOUVEAUTES: readonly Nouveaute[] = [\n', `NOUVEAUTES: readonly Nouveaute[] = [\n${ajoutee}`))
      writeFileSync(join(d, 'data/breweries.json'), JSON.stringify(hier))
      const alors = [{ date: '2026-12-31', texte: 'Une brasserie d\u2019essai, retirée depuis.' }, ...NOUVEAUTES]
      const chemin = join(d, 'curation/ia/mot-du-mois-2026-12.json')
      writeFileSync(chemin, motDuMois(faitsDuMois(hier, alors, '2026-12'), texteHier))
      commit('rédaction')
      writeFileSync(join(d, 'src/core/nouveautes.ts'), source)
      writeFileSync(join(d, 'data/breweries.json'), JSON.stringify(fiches))
      commit('la nouveauté retirée, une fiche de plus')
      expect(validerMotDuMois(chemin, 'archive', d)).toEqual([])
    })
    it('CA3 : une archive aux faits inventés, même cohérents avec son texte, est refusée (revue adverse)', () => {
      const inventes = { ...faitsHier, fichesEnTout: 99999, departementsEnTout: 4242 }
      const { d, chemin } = redigeHierPuisChange(motDuMois(inventes, 'La carte rassemble 99999 fiches dans 4242 départements.'))
      expect(validerMotDuMois(chemin, 'archive', d)).toEqual(['les faits du fichier ne sont pas ceux que le dépôt donne pour ce mois'])
    })
    it('CA3 : un nombre absent des faits, ou un « verifie » qui ment, est refusé', () => {
      const { d, chemin } = redigeHierPuisChange(motDuMois(faitsHier, `La carte rassemble 12345 fiches. ${MENTION_SANITAIRE}`))
      expect(validerMotDuMois(chemin, 'archive', d)).toEqual(['le champ verifie ne dit pas ce que la vérification du texte trouve'])
      const honnete = redigeHierPuisChange(motDuMois(faitsHier, `La carte rassemble 12345 fiches. ${MENTION_SANITAIRE}`, false))
      expect(validerMotDuMois(honnete.chemin, 'archive', honnete.d)).toEqual([])
    })
    it('un fichier changé depuis son commit se compare au dépôt du jour', () => {
      const { d, chemin } = redigeHierPuisChange(motDuMois(faitsHier, texteHier))
      writeFileSync(chemin, motDuMois(faitsHier, `${texteHier} `))
      expect(validerMotDuMois(chemin, 'archive', d)).not.toEqual([])
    })
    it('sans historique, l’archive est refusée plutôt que crue', () => {
      const d = mkdtempSync(join(tmpdir(), 'ia-sans-git-'))
      mkdirSync(join(d, 'data'))
      writeFileSync(join(d, 'data/breweries.json'), JSON.stringify(hier))
      const chemin = join(d, 'mot-du-mois-2026-12.json')
      writeFileSync(chemin, motDuMois(faitsHier, texteHier))
      expect(validerMotDuMois(chemin, 'archive', d)).not.toEqual([])
    })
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
