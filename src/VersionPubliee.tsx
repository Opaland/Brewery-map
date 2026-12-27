import { useEffect, useState } from 'react'
import { t } from './i18n'

/**
 * Le commit publié (S722, #277), lu dans `build.json` que la CI pose à côté de
 * la page. Demandé au même site, à l'ouverture de l'aide ; sans lui (en local,
 * hors connexion), rien.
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
  return <p data-testid="version-publiee">{t('Version publiée : {commit}, construite depuis ce commit du code source.', { commit })}</p>
}
