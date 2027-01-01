import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { TSX_CLI } from '../../outils/tsx'

const dossier = mkdtempSync(path.join(tmpdir(), 'arrets-'))
afterAll(() => {
  rmSync(dossier, { recursive: true, force: true })
})

describe('outils/arrets.ts (S419, CA5)', () => {
  it('refabrique le fichier depuis un export, et dit sa date', () => {
    const csv = path.join(dossier, 'export-2026-01-13.csv')
    const fiches = path.join(dossier, 'fiches.json')
    const sortie = path.join(dossier, 'arrets.json')
    // Un champ sur deux lignes : le CSV le permet, l'outil le recolle.
    writeFileSync(csv, '\uFEFFagence,stop_name,stop_lat,stop_lon,location_type\r\n"Ré\nseau",Mairie,45.001,4,0\r\nX,Zone,45.0001,4,1\r\n')
    const fiche = { lat: 45, lon: 4, coordPrecision: 'address' }
    writeFileSync(fiches, JSON.stringify([{ ...fiche, n: 'Zoé' }, { ...fiche, n: 'Ailleurs', lat: 46 }, { ...fiche, n: 'Abel' }]))
    const dit = execFileSync(process.execPath, [TSX_CLI, 'outils/arrets.ts', csv, sortie, fiches], { encoding: 'utf8' })
    expect(dit).toContain('export du 2026-01-13')
    expect(dit).toContain('2 fiches')
    expect(JSON.parse(readFileSync(sortie, 'utf8'))).toEqual({ export: '2026-01-13', fiches: { Abel: ['Mairie', 111, 45, 4], Zoé: ['Mairie', 111, 45, 4] } })
  })
})
