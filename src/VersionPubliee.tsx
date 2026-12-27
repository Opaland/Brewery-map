import { useEffect, useState } from 'react'
import { t } from './i18n'

/**
 * Le commit de la dernière publication (S722, #277), lu dans `build.json` que la
 * CI pose à côté de la page. « Dernière publiée », et non « celle-ci » : une
 * application installée garde son ancien code jusqu'à la mise à jour, et le
 * service worker rend hors connexion le dernier `build.json` reçu (revue
 * adverse S722). Écarté : inscrire le commit dans le code, qui proposerait une
 * mise à jour à chaque fusion, même de la seule documentation.
 */
export function VersionPubliee() {
  const [commit, setCommit] = useState<string>()
  useEffect(() => {
    let vivant = true
    fetch('./build.json', { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<{ commit?: unknown }>) : undefined))
      .then(
        (b) => {
          if (vivant && typeof b?.commit === 'string' && /^[0-9a-f]{7,40}$/.test(b.commit)) setCommit(b.commit.slice(0, 7))
        },
        () => undefined,
      )
    return () => {
      vivant = false
    }
  }, [])
  if (commit === undefined) return null
  return <p data-testid="version-publiee">{t('Dernière version publiée de ce site : {commit} (commit du code source).', { commit })}</p>
}
