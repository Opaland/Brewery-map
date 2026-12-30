import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject, type SyntheticEvent } from 'react'
import { ECRAN_LARGE } from './core/ecran'
import { lirePreferences, type Note, type Visite } from './core/preferences'

/*
  Les crochets sortis d'`App.tsx` (S237, revue d'architecture) : ce qui ne
  dépend pas du reste de l'écran, testé à l'étage « composants ».
*/

export const ecranLarge = () => window.matchMedia(ECRAN_LARGE).matches
/**
 * L'écran a-t-il la largeur d'un ordinateur ? Relu à l'abonnement : un
 * changement survenu depuis le premier rendu n'est pas perdu (S629, #250). Et
 * relu à chaque `resize`, au cas où la requête n'annoncerait pas le sien.
 * `ouvrir` : appelé à chaque passage de l'étroit au large, et au départ s'il l'est.
 */
export function useEcranLarge(ouvrir?: (oui: true) => void): boolean {
  const [large, setLarge] = useState(ecranLarge)
  useEffect(() => {
    const suivre = () => {
      setLarge(ecranLarge())
    }
    const requete = window.matchMedia(ECRAN_LARGE)
    requete.addEventListener('change', suivre)
    window.addEventListener('resize', suivre)
    suivre()
    return () => {
      requete.removeEventListener('change', suivre)
      window.removeEventListener('resize', suivre)
    }
  }, [])
  useEffect(() => {
    if (large) ouvrir?.(true)
  }, [large, ouvrir])
  return large
}

/** En ligne, et ce que l'écran peut promettre sans réseau (`src/horsLigne.ts` ; rien tant qu'il n'a pas répondu). */
export function useConnexion(): { enLigne: boolean; horsLigne: string | undefined } {
  const [enLigne, setEnLigne] = useState(() => navigator.onLine)
  const [horsLigne, setHorsLigne] = useState<string>()

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    let vivant = true
    let arreter: (() => void) | undefined
    void import('./horsLigne').then(
      ({ PHRASES, suivreHorsLigne }) => {
        if (vivant)
          arreter = suivreHorsLigne((etat) => {
            setHorsLigne(etat === 'non' ? undefined : PHRASES[etat])
          })
      },
      () => undefined,
    )
    return () => {
      vivant = false
      arreter?.()
    }
  }, [])

  useEffect(() => {
    const maj = () => {
      setEnLigne(navigator.onLine)
    }
    window.addEventListener('online', maj)
    window.addEventListener('offline', maj)
    // L'état initial est lu au rendu, l'écoute s'attache après : un passage
    // hors ligne entre les deux était perdu, et le bandeau ne venait jamais
    // (échec intermittent de hors-ligne.spec.ts en S17 et S18). On relit
    // donc l'état une fois l'écoute en place.
    maj()
    return () => {
      window.removeEventListener('online', maj)
      window.removeEventListener('offline', maj)
    }
  }, [])

  return { enLigne, horsLigne }
}

/**
 * Au-delà de cette part de l'écran, la barre collée se décolle (revue
 * globale du 19/10, A7 : à 200 % de texte, elle prenait jusqu'à 81 % de
 * l'écran et cachait le bouton qu'on venait d'activer). Seuil de
 * présentation, tranché au jugement (CLAUDE.md §2), mesuré le 20/10 à
 * 200 % sans annonce : 20 % à 412 px, 29 % à 390, 34 % à 320. Écartés :
 * 20 % (décollerait déjà à 412 px, où elle gêne peu) et un tiers
 * (laisserait près d'un tiers de l'écran couvert à 390 et 320 px).
 */
export const PART_MAX_BARRE = 0.25

/**
 * Elle ne se recolle que sous cette part : sans cet écart, une barre proche
 * du quart basculait à chaque fois que la barre d'adresse du navigateur se
 * replie et change `innerHeight` (revue adverse S304).
 */
export const PART_RECOLLE_BARRE = 0.2

/**
 * Le compte collé au bas de l'écran couvrait le focus clavier (WCAG 2.4.11,
 * revue adverse UI/UX : une case sur Pixel 7, cinq contrôles à 320 px). Sa
 * hauteur, qui varie avec le retour à la ligne, devient la marge de
 * défilement du bas : le navigateur amène le focus au-dessus. Trop haute,
 * elle se décolle, et la marge retombe à 0. `montree` : la
 * barre existe (S488 : « Par où commencer ? » ne l'a pas) ; un effet lancé
 * une seule fois, au montage, ne la voyait pas à la première visite.
 */
export function useHauteurBarre(montree: boolean, avecEcrans = false): RefObject<HTMLDivElement> {
  const barre = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const p = barre.current
    if (p === null || typeof ResizeObserver === 'undefined') return
    const racine = document.documentElement
    const mesurer = () => {
      // Avec la barre des écrans dessous (S495), c'est la part des deux qui
      // compte : à 320 px et 200 % de texte, le compte seul restait sous le
      // seuil (22 %) quand les deux couvraient 40 % de l'écran.
      const ecrans = document.querySelector<HTMLElement>('.barre-ecrans')
      const part = (p.offsetHeight + (ecrans?.offsetHeight ?? 0)) / window.innerHeight
      const decollee = p.hasAttribute('data-decollee') ? part >= PART_RECOLLE_BARRE : part > PART_MAX_BARRE
      p.toggleAttribute('data-decollee', decollee)
      racine.style.setProperty('--hauteur-compte', `${String(decollee ? 0 : p.offsetHeight)}px`)
    }
    const suivre = new ResizeObserver(mesurer)
    suivre.observe(p)
    const ecrans = document.querySelector('.barre-ecrans')
    if (ecrans !== null) suivre.observe(ecrans)
    window.addEventListener('resize', mesurer)
    // S379 : Firefox ne défile pas vers un élément déjà en partie visible, et
    // laissait une ligne sous la barre. Seule la touche Tab demande ce
    // défilement : ni un clic, ni un toucher. Un marqueur reste à sa carte :
    // le faire défiler décalerait le conteneur de la carte.
    let tabulation = false
    const noterTouche = (e: KeyboardEvent) => {
      tabulation = e.key === 'Tab'
    }
    const noterPointeur = () => {
      tabulation = false
    }
    const montrerFocus = (e: FocusEvent) => {
      if (!tabulation || !(e.target instanceof Element) || e.target.closest('.maplibregl-map') !== null) return
      e.target.scrollIntoView({ block: 'nearest' })
    }
    document.addEventListener('keydown', noterTouche, true)
    document.addEventListener('pointerdown', noterPointeur, true)
    document.addEventListener('focusin', montrerFocus)
    return () => {
      suivre.disconnect()
      racine.style.removeProperty('--hauteur-compte')
      window.removeEventListener('resize', mesurer)
      document.removeEventListener('keydown', noterTouche, true)
      document.removeEventListener('pointerdown', noterPointeur, true)
      document.removeEventListener('focusin', montrerFocus)
    }
  }, [montree, avecEcrans])
  return barre
}

const lireVisitesRecues = (brut: unknown) => lirePreferences({ visites: brut }).visites
const lireNotesRecues = (brut: unknown) => lirePreferences({ notes: brut }).notes

export interface Carnet {
  favoris: readonly string[]
  visites: readonly Visite[]
  notes: readonly Note[]
}

/**
 * Deux onglets ouverts s'écrasaient : chacun réécrivait l'objet entier depuis
 * sa mémoire, et un favori ajouté dans l'un disparaissait (revue code S9,
 * fait en S24). Les favoris, les visites et les notes passent d'un onglet à
 * l'autre (revue adverse S35) ; l'effacement aussi (revue adverse S24). Un
 * message reçu n'est pas renvoyé : on retient ce qui a été partagé.
 */
export function useCarnetEntreOnglets(
  carnet: Carnet,
  recevoir: {
    favoris: (f: string[]) => void
    visites: (v: Visite[]) => void
    notes: (n: Note[]) => void
    effacement: () => void
  },
): { annoncerEffacement: () => void; tenirPourPartage: (c: Carnet) => void } {
  const { favoris, visites, notes } = carnet
  const canal = useRef<BroadcastChannel | null>(null)
  const favorisPartages = useRef(JSON.stringify(favoris))
  const visitesPartagees = useRef(JSON.stringify(visites))
  const notesPartagees = useRef(JSON.stringify(notes))
  // Le canal s'ouvre une fois ; il appelle les réceptions par une référence.
  const recevoirRef = useRef(recevoir)
  useEffect(() => {
    recevoirRef.current = recevoir
  })

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const c = new BroadcastChannel('mousse-de-poche-favoris')
    c.onmessage = (e: MessageEvent<unknown>) => {
      const m = e.data as { type?: unknown; favoris?: unknown } | null
      if (m?.type === 'effacer') {
        recevoirRef.current.effacement()
        return
      }
      if (m?.type === 'notes') {
        const recues = lireNotesRecues((m as { notes?: unknown }).notes)
        notesPartagees.current = JSON.stringify(recues)
        recevoirRef.current.notes(recues)
        return
      }
      if (m?.type === 'visites') {
        const recues = lireVisitesRecues((m as { visites?: unknown }).visites)
        visitesPartagees.current = JSON.stringify(recues)
        recevoirRef.current.visites(recues)
        return
      }
      if (m?.type !== 'favoris' || !Array.isArray(m.favoris)) return
      const recus = m.favoris.filter((x): x is string => typeof x === 'string')
      favorisPartages.current = JSON.stringify(recus)
      recevoirRef.current.favoris(recus)
    }
    canal.current = c
    return () => {
      c.close()
      canal.current = null
    }
  }, [])
  useEffect(() => {
    const texte = JSON.stringify(favoris)
    if (texte === favorisPartages.current) return
    favorisPartages.current = texte
    canal.current?.postMessage({ type: 'favoris', favoris: [...favoris] })
  }, [favoris])
  useEffect(() => {
    const texte = JSON.stringify(visites)
    if (texte === visitesPartagees.current) return
    visitesPartagees.current = texte
    canal.current?.postMessage({ type: 'visites', visites: [...visites] })
  }, [visites])
  useEffect(() => {
    const texte = JSON.stringify(notes)
    if (texte === notesPartagees.current) return
    notesPartagees.current = texte
    canal.current?.postMessage({ type: 'notes', notes: [...notes] })
  }, [notes])

  const annoncerEffacement = useCallback(() => {
    canal.current?.postMessage({ type: 'effacer' })
  }, [])
  // Après un effacement : ce qui suit n'est pas une nouveauté à envoyer.
  const tenirPourPartage = useCallback((c: Carnet) => {
    favorisPartages.current = JSON.stringify(c.favoris)
    visitesPartagees.current = JSON.stringify(c.visites)
    notesPartagees.current = JSON.stringify(c.notes)
  }, [])
  return { annoncerEffacement, tenirPourPartage }
}

/**
 * L'heure, remise à jour chaque minute : une fiche restée ouverte pendant
 * la pause disait encore « ouvert » passé la fermeture (S295, Hugo).
 */
export function useMinute(): Date {
  // Troisième argument : le rendu en texte des outils (aperçu d'un lot, S300)
  // n'a ni abonnement ni minuterie.
  return useSyncExternalStore(abonnerALaMinute, instantPartage, instantPartage)
}

// Une seule horloge pour toute la page (S461, revue adverse) : chaque
// composant avait la sienne, lancée à son montage, et l'aperçu de la carte,
// monté après la liste, disait « ouvert jusqu'à 23 h 30 » à 23 h 30 passées
// quand la ligne disait déjà « fermé ».
let instantCourant = new Date()
let minuterie: number | undefined
const abonnes = new Set<() => void>()
const instantPartage = () => instantCourant
function abonnerALaMinute(prevenir: () => void): () => void {
  if (abonnes.size === 0) {
    instantCourant = new Date()
    minuterie = window.setInterval(() => {
      instantCourant = new Date()
      for (const a of abonnes) a()
    }, 60_000)
  }
  abonnes.add(prevenir)
  return () => {
    abonnes.delete(prevenir)
    if (abonnes.size === 0) window.clearInterval(minuterie)
  }
}

/**
 * La hauteur de la barre des écrans (S495), fixée au bas du téléphone : elle
 * devient la marge basse de la page et le pied de la barre du compte, pour
 * que rien ne passe dessous (WCAG 2.4.11). Mesurée, pas supposée : elle
 * grandit avec la taille du texte.
 */
export function useHauteurEcrans(presente: boolean): RefObject<HTMLElement> {
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const racine = document.documentElement
    const p = nav.current
    if (!presente || p === null || typeof ResizeObserver === 'undefined') {
      racine.style.setProperty('--hauteur-ecrans', '0px')
      return
    }
    const mesurer = () => {
      racine.style.setProperty('--hauteur-ecrans', `${String(p.offsetHeight)}px`)
    }
    const suivre = new ResizeObserver(mesurer)
    suivre.observe(p)
    mesurer()
    return () => {
      suivre.disconnect()
      racine.style.setProperty('--hauteur-ecrans', '0px')
    }
  }, [presente])
  return nav
}

/**
 * L'en-tête est-il sorti de l'écran (S725, #536) ? Dit sur la racine, pour la
 * hauteur des zones collées. Un seul changement au passage, pas un suivi du
 * défilement : la carte ne se redessine qu'une fois.
 */
export function useEnteteSortie(): void {
  useEffect(() => {
    const entete = document.querySelector('.entete')
    if (entete === null || typeof IntersectionObserver === 'undefined') return
    const racine = document.documentElement
    const suivre = new IntersectionObserver((entrees) => {
      racine.toggleAttribute('data-entete-sortie', entrees.at(-1)?.isIntersecting === false)
    })
    suivre.observe(entete)
    return () => {
      suivre.disconnect()
      racine.removeAttribute('data-entete-sortie')
    }
  }, [])
}

/** L'espace au-dessus de la liste ramenée à son début : celui des zones collées (`--espace-7`). */
const MARGE_HAUT_LISTE_PX = 16

/**
 * S486 (#472, choix de Cédric du 26/12 : « la liste remonte à l'écran après
 * un filtre ») : « Plus de filtres » déplié, la liste commence sous l'écran,
 * et seul le compte disait l'effet d'une case. Après un geste sur un filtre
 * qui change la liste, la première ligne est amenée à l'écran, au-dessus de
 * la barre du compte.
 *
 * Tranché à la présentation (§2), pistes écartées :
 * - amener le haut de la liste en haut de l'écran : les filtres disparaissent
 *   d'un coup, alors qu'on en coche souvent plusieurs ; la première ligne
 *   seule fait le plus petit défilement qui montre un résultat ;
 * - défiler aussi au clavier : le contrôle qui a le focus sortirait de
 *   l'écran (WCAG 2.4.11). Le dernier geste dit qui conduit, une touche ou
 *   un pointeur ; `:focus-visible` ne le dit pas : sous Chromium, une liste
 *   déroulante touchée du doigt y répond vrai (revue adverse S486) ;
 * - défiler pendant la frappe ou le réglage du rayon : la page bougerait
 *   sous le doigt à chaque lettre.
 * Le focus ne bouge jamais.
 *
 * Filtres collés à côté de la liste (S565), tout s'inverse : ils ne quittent
 * pas l'écran quand la liste revient à son début, et c'est ne pas défiler qui
 * les perd, car une page plus courte tombe sur son pied. Là, tout geste fait
 * dans les filtres (clavier, réglette, frappe, commune) ramène au début, liste
 * vide comprise. Pas un geste fait ailleurs : retirer un favori dans sa fiche
 * laisse la page où elle est.
 *
 * `cle` : la suite des brasseries affichées ; un geste qui la laisse telle
 * quelle ne fait rien défiler. Rend le gestionnaire à poser sur la zone des
 * filtres (`onChange`, `onClick`).
 */
export function useListeApresFiltre(cle: string, barre: RefObject<HTMLElement>): (e: SyntheticEvent) => void {
  const geste = useRef(false)
  const auClavier = useRef(false)
  const dansLesFiltres = useRef(false)
  const vue = useRef(cle)
  useEffect(() => {
    const situer = (e: Event) => {
      dansLesFiltres.current = e.target instanceof Element && e.target.closest('.filtres') !== null
    }
    const touche = (e: Event) => {
      auClavier.current = true
      situer(e)
    }
    const pointeur = (e: Event) => {
      auClavier.current = false
      situer(e)
    }
    window.addEventListener('keydown', touche, true)
    window.addEventListener('pointerdown', pointeur, true)
    // Qui fait défiler la liste a fini de filtrer : une couche qui arrive
    // ensuite ne l'en sort pas.
    window.addEventListener('wheel', situer, { capture: true, passive: true })
    return () => {
      window.removeEventListener('keydown', touche, true)
      window.removeEventListener('pointerdown', pointeur, true)
      window.removeEventListener('wheel', situer, { capture: true })
    }
  }, [])
  useEffect(() => {
    const change = vue.current !== cle
    vue.current = cle
    // Un geste qui n'a rien changé à la liste est oublié au rendu suivant.
    const demande = geste.current
    geste.current = false
    if (!change) return
    const zone = document.querySelector('.zones > .filtres')
    if (zone !== null && getComputedStyle(zone).position === 'sticky') {
      const haut = zone.nextElementSibling?.getBoundingClientRect().top ?? 0
      if (dansLesFiltres.current && haut < 0) window.scrollBy({ top: haut - MARGE_HAUT_LISTE_PX, behavior: 'instant' })
      return
    }
    if (!demande) return
    // La première ligne, dans la liste simple comme sous le premier titre de
    // groupe quand un moment est choisi (S487) : par son bouton, car une
    // fiche ouverte peut contenir d'autres `li`.
    const ligne = document.querySelector('[data-testid="liste"] .ligne')?.closest('li') ?? null
    if (ligne === null) return
    const cadre = ligne.getBoundingClientRect()
    const b = barre.current
    const limite = b === null || b.hasAttribute('data-decollee') ? window.innerHeight : b.getBoundingClientRect().top
    // Déjà à l'écran : rien à faire. « À l'écran » = son nom se lit au-dessus
    // de la barre ; pas de seuil en pixels, le nom dit quelle brasserie c'est.
    const nom = ligne.querySelector('.ligne-nom') ?? ligne
    if (nom.getBoundingClientRect().bottom <= limite) return
    // Jamais plus que ce qui garde le haut de la ligne à l'écran.
    window.scrollBy({ top: Math.min(cadre.bottom - limite, cadre.top), behavior: 'instant' })
  })
  return useCallback((e: SyntheticEvent) => {
    const cible = e.target
    if (!(cible instanceof HTMLElement)) return
    const filtre =
      e.type === 'click'
        ? cible.closest('button[aria-pressed]') !== null
        : cible instanceof HTMLSelectElement ||
          (cible instanceof HTMLInputElement && (cible.type === 'checkbox' || cible.type === 'radio'))
    if (filtre && !auClavier.current) geste.current = true
  }, [])
}
