import { lazy, Suspense, useEffect, useState } from 'react'
import { ecouterAide, type SujetAide } from './ouvrirAide'
import { LimiteDeChargement } from './LimiteDeChargement'

/** Hors du premier écran (S640) : ses textes ne servent qu'à qui les demande. Gardé pour servir sans connexion, comme tout `assets/`. */
const Aide = lazy(() => import('./Aide'))

/** L'aide, montée quand on l'ouvre. `onEchec` : elle n'a pas pu se charger, la page le dit. */
export function AideDifferee({ onEchec }: { onEchec: () => void }) {
  const [ouverte, setOuverte] = useState<{ sujet: SujetAide | undefined; n: number } | null>(null)
  useEffect(
    () =>
      ecouterAide((sujet) => {
        setOuverte((avant) => ({ sujet, n: (avant?.n ?? 0) + 1 }))
      }),
    [],
  )
  if (ouverte === null) return null
  return (
    <LimiteDeChargement
      key={ouverte.n}
      secours={null}
      onEchec={() => {
        setOuverte(null)
        onEchec()
      }}
    >
      <Suspense fallback={null}>
        <Aide
          {...(ouverte.sujet === undefined ? {} : { sujet: ouverte.sujet })}
          onFermer={() => {
            setOuverte(null)
          }}
        />
      </Suspense>
    </LimiteDeChargement>
  )
}
