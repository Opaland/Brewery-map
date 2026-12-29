import { langueCourante, t } from './i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useMinute } from './crochets'
import { mouvementReduit } from './mouvement'
import {
  Map as CarteMapLibre,
  type LngLat,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
  type StyleSpecification,
} from 'maplibre-gl'
import type { FeatureCollection } from 'geojson'
import urlDuWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { enActivite } from './core/activite'
import { CATEGORIES, ORDRE_CATEGORIES } from './core/categories'
import { PICTOS } from './core/pictos'
import { Picto } from './Picto'
import { formaterDistance, type Point } from './core/distance'
import { empriseDesPoints, type Emprise } from './core/emprise'
import { ECRAN_ETROIT } from './core/ecran'
import { etatDeLaLigne } from './core/horaires'
import { estDeOsm } from './core/osm-france'
import type { Moment, Resultat } from './core/recherche'
import type { Categorie } from './core/schema'

// Repris de Sentiers (`src/lib/maplibreSetup.ts`) : MapLibre 6 cherche son
// worker à côté de son module, qui n'existe plus après le bundling. Sans
// cette ligne, le worker ne charge pas, les données GeoJSON ne sont jamais
// calculées et la carte reste sans marqueur (constaté le 15/10).
setWorkerUrl(urlDuWorker)

interface Props {
  resultats: readonly Resultat[]
  /** Absent : aucun départ n'est choisi (S488) ; ni repère, ni rayon. */
  origine: Point | undefined
  /** Pour le nom accessible du repère de départ. */
  libelleOrigine: string
  rayonKm: number
  /**
   * Un nom est tapé (S24) : la carte se cadre sur les brasseries trouvées,
   * à toute distance, plutôt que sur le rayon qu'elles ignorent.
   */
  cadrerSurResultats?: boolean
  /**
   * Combien de fois « Quand ? » a été choisi sur l'écran de la carte (S779) :
   * ce choix change les marqueurs, jamais le cadre qu'on est en train de lire.
   */
  choixSurLaCarte?: number
  /** Le moment choisi : l'aperçu en dit l'état, comme la ligne de la liste (S487, CA7). */
  moment?: Moment | undefined
  selection: string | null
  onChoisir: (nom: string) => void
  /** Ouvre la fiche sur sa partie « Y aller » (S461, #469). */
  onYAller?: (nom: string) => void
}

/**
 * Tuiles raster d'OpenStreetMap, attribution visible (ODbL). Une requête de
 * tuile ne porte que z/x/y : rien de la personne.
 *
 * Pas de `glyphs` : aucune couche de texte WebGL. Le 15/10, une couche
 * `symbol` (le nombre d'un groupe) sans police déclarée a fait échouer
 * l'ajout des couches suivantes — la carte s'affichait sans un seul marqueur,
 * et le test « la carte se dessine » restait vert parce qu'il ne regardait que
 * le canvas. Les marqueurs sont donc des boutons HTML, vérifiables et
 * atteignables au clavier.
 */
/**
 * Le style de la carte. Une fonction, pas une constante : l'attribution suit
 * la langue choisie au démarrage (revue adverse S50), qu'une constante de
 * module aurait figée avant `choisirLangue`.
 */
const style = (): StyleSpecification => ({
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      // Au plus le zoom 14 (tuiles d'environ 1,7 km de côté vers 45° de latitude),
      // agrandies au-delà : le texte de confidentialité promet « à quelques
      // kilomètres près », et zoomer sur sa position demandait des tuiles de
      // moins d'un kilomètre (audit S26, m3).
      maxzoom: 14,
      attribution:
                `© <a href="https://www.openstreetmap.org/copyright">${t('contributeurs OpenStreetMap')}</a>`,
    },
  },
  layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
})

/**
 * Zoom maximal : 14. Sauf les fiches à l'adresse vérifiée, les positions ne
 * sont pas des adresses (centre IGN de la commune depuis S268, ou point
 * d'origine du fichier) ; zoomer plus près ferait croire à une adresse exacte.
 *
 * Le regroupement reste actif jusqu'à ce zoom (`clusterMaxZoom`), si bien que
 * des brasseries aux mêmes coordonnées ne se superposent jamais : elles
 * restent un groupe. Depuis S268, toutes les fiches au centre IGN d'une même
 * commune partagent un point (mesuré le 18/10 : 21 points pour 50 fiches,
 * jusqu'à 7 à Grenoble). Décision de Cédric du 15/10 : marqueurs groupés.
 */
const ZOOM_MAX = 14

/**
 * Sans aucune tuile reçue après ce délai, la carte dit que son fond manque
 * (S295). Seuil de présentation, au jugé (§2) : une vue s'affiche en moins
 * de 2 s sur une connexion correcte ; écartés : 3 s (une 3G lente
 * l'allumerait à chaque ouverture) et 15 s (la personne est déjà partie).
 */
const DELAI_SANS_TUILE_MS = 6000

const carteImpossible = () =>
  t('La carte ne peut pas s’afficher sur cet appareil. La liste contient toutes les brasseries.')

/** WebGL est-il là ? Sans lui, MapLibre ne dessine rien : la liste suffit, et on le dit. */
function webglDisponible(): boolean {
  try {
    const toile = document.createElement('canvas')
    return toile.getContext('webgl2') !== null || toile.getContext('webgl') !== null
  } catch {
    return false
  }
}

function versGeoJSON(resultats: readonly Resultat[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: resultats.map(({ brasserie, groupe }) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [brasserie.lon, brasserie.lat] },
      properties: { nom: brasserie.n, cat: brasserie.cat, fermee: brasserie.fermee !== undefined, ouverte: groupe === 'ouvertes', pale: groupe !== undefined && groupe !== 'ouvertes' },
    })),
  }
}

/**
 * Sans départ ni brasserie à cadrer (S488) : la France métropolitaine, Corse
 * comprise. Cadre de présentation, tranché au jugé (§2) : il ne change aucun
 * calcul.
 */
const FRANCE: [[number, number], [number, number]] = [
  [-5.3, 41.2],
  [9.7, 51.2],
]

/** Le rectangle qui contient le cercle du rayon (approximation équirectangulaire). */
function emprise(origine: Point | undefined, rayonKm: number): [[number, number], [number, number]] {
  if (origine === undefined) return FRANCE
  const dLat = rayonKm / 111.32
  const dLon = rayonKm / (111.32 * Math.cos((origine.lat * Math.PI) / 180))
  return [
    [origine.lon - dLon, origine.lat - dLat],
    [origine.lon + dLon, origine.lat + dLat],
  ]
}

/**
 * Les textes de MapLibre lus au lecteur d'écran, en français : la page est
 * en `lang="fr"` et Inès entendait « Map », « Zoom in » (revue Inès S18).
 */
const CARTE_EN_FRANCAIS: Record<string, string> = {
  'Map.Title': 'Carte interactive',
  'Marker.Title': 'Repère',
  'NavigationControl.ZoomIn': 'Zoomer',
  'NavigationControl.ZoomOut': 'Dézoomer',
  'NavigationControl.ResetBearing': 'Remettre le nord en haut',
  'AttributionControl.ToggleAttribution': 'Afficher ou masquer les crédits',
  'CooperativeGesturesHandler.WindowsHelpText': 'Ctrl + molette pour zoomer la carte',
  'CooperativeGesturesHandler.MacHelpText': '⌘ + molette pour zoomer la carte',
  'CooperativeGesturesHandler.MobileHelpText': 'Deux doigts pour déplacer la carte',
}

function bouton(classe: string, libelle: string, texte = ''): HTMLButtonElement {
  const el = document.createElement('button')
  el.type = 'button'
  el.className = classe
  el.setAttribute('aria-label', libelle)
  el.textContent = texte
  return el
}

/** Le pictogramme de la catégorie, en SVG : le marqueur est un bouton HTML hors de React (S564). */
function picto(cat: Categorie | 'fermee'): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('class', 'picto')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const { plein, trait } = PICTOS[cat]
  for (const [d, classe] of [[plein, 'picto-plein'], [trait, '']] as const) {
    if (d === undefined) continue
    const trace = document.createElementNS(NS, 'path')
    trace.setAttribute('d', d)
    if (classe !== '') trace.setAttribute('class', classe)
    svg.append(trace)
  }
  return svg
}

/**
 * Le cadre des brasseries trouvées ne touche pas ce que la carte montre. Une
 * vue zoomée entre deux points reste donc en place : la personne l'a choisie.
 */
function toutHorsDeVue(cadre: Emprise | null, map: CarteMapLibre | null): boolean {
  if (cadre === null || map === null) return false
  const [[ouest, sud], [est, nord]] = cadre
  const vu = map.getBounds()
  return ouest > vu.getEast() || est < vu.getWest() || sud > vu.getNorth() || nord < vu.getSouth()
}

export default function Carte({
  resultats,
  origine,
  libelleOrigine,
  rayonKm,
  cadrerSurResultats = false,
  choixSurLaCarte = 0,
  moment,
  selection,
  onChoisir,
  onYAller,
}: Props) {
  // L'état du moment dans l'aperçu suit l'heure, comme la ligne (S461).
  const instant = useMinute()
  const conteneur = useRef<HTMLDivElement>(null)
  const carte = useRef<CarteMapLibre | null>(null)
  const marqueurs = useRef(new Map<string, Marker>())
  // Où était le marqueur qui avait le focus, quand de nouveaux résultats l'ont retiré (S647).
  const focusPerdu = useRef<LngLat | null>(null)
  const repere = useRef<Marker | null>(null)
  /** Le cadre posé par l'application, tant que rien ni personne n'a bougé la carte depuis. */
  const cadrage = useRef<Emprise | null>(null)
  const choixVus = useRef(choixSurLaCarte)
  const [prete, setPrete] = useState(false)
  // Le fond de carte n'a pas pu charger (hors connexion, serveur de tuiles
  // indisponible) : on le dit, au lieu d'un fond vide sans explication.
  const [fondAbsent, setFondAbsent] = useState(false)
  const [erreur, setErreur] = useState<string | null>(() =>
    webglDisponible() ? null : carteImpossible(),
  )
  // Sur téléphone, un marqueur touché montre un aperçu dans la carte (S32) :
  // depuis S29, la liste est au-dessus, et choisir la ligne y ramenait la
  // page, loin de la carte. Sur ordinateur, la liste est à côté : on choisit.
  const [apercu, setApercu] = useState<string | null>(null)
  const titreApercu = useRef<HTMLHeadingElement>(null)
  // Un groupe au zoom maximal choisit sa première brasserie dans la liste,
  // où les autres la suivent : un aperçu n'en montrerait qu'une, sans
  // marqueur à qui rendre le focus (revue adverse S32).
  const choisirMarqueur = (nom: string, groupe = false) => {
    if (!groupe && window.matchMedia(ECRAN_ETROIT).matches) {
      setApercu(nom)
      return
    }
    onChoisir(nom)
  }
  /**
   * Un groupe qui contient la brasserie choisie le montre, et le dit au
   * lecteur d'écran (S40 ; revue adverse S2 : choisie dans un groupe, elle
   * n'avait aucun retour sur la carte).
   */
  const marquerGroupes = useRef<() => void>(() => undefined)
  const surChoix = useRef(choisirMarqueur)
  const choisie = useRef(selection)
  useEffect(() => {
    surChoix.current = choisirMarqueur
    choisie.current = selection
  })
  // Le focus va sur l'aperçu ouvert, pour le clavier et le lecteur d'écran.
  useEffect(() => {
    if (apercu !== null) titreApercu.current?.focus()
  }, [apercu])
  const fermerApercu = () => {
    const nom = apercu
    setApercu(null)
    // Le focus revient au marqueur ; s'il a rejoint un groupe entre-temps,
    // à la carte elle-même, plutôt qu'en haut de la page.
    const marqueur = [...marqueurs.current.values()].map((m) => m.getElement()).find((el) => el.dataset['nom'] === nom)
    ;(marqueur ?? conteneur.current?.querySelector<HTMLElement>('canvas'))?.focus()
  }
  // Une recherche qui ne garde plus la brasserie de l'aperçu le retire :
  // gardé, il revenait seul, sans focus, à la recherche suivante (revue
  // adverse S32).
  // Ajusté pendant le rendu, comme le recommande React pour un état qui
  // dépend d'une prop (plutôt qu'un effet qui rend deux fois).
  if (apercu !== null && !resultats.some((r) => r.brasserie.n === apercu)) setApercu(null)

  // Création, une seule fois.
  useEffect(() => {
    if (!conteneur.current || erreur !== null) return
    let map: CarteMapLibre
    try {
      map = new CarteMapLibre({
        container: conteneur.current,
        style: style(),
        bounds: emprise(origine, rayonKm),
        maxZoom: ZOOM_MAX,
        attributionControl: { compact: false },
        cooperativeGestures: true,
        // En anglais, les textes d'origine de MapLibre (S49).
        locale: langueCourante() === 'fr' ? CARTE_EN_FRANCAIS : {},
      })
    } catch {
      // WebGL annoncé mais refusé à la création : même repli, signalé après
      // le rendu en cours plutôt que pendant.
      void Promise.resolve().then(() => {
        setErreur(carteImpossible())
      })
      return
    }
    carte.current = map
    const actifs = marqueurs.current
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right')

    const origineEl = document.createElement('div')
    origineEl.className = 'marqueur-origine'
    origineEl.setAttribute('role', 'img')
    origineEl.dataset['testid'] = 'repere-depart'
    origineEl.hidden = origine === undefined
    repere.current = new Marker({ element: origineEl })
      .setLngLat(origine === undefined ? [0, 0] : [origine.lon, origine.lat])
      .addTo(map)

    /**
     * Les marqueurs visibles, recalculés depuis ce que le regroupement de
     * MapLibre a **rendu** pour la vue courante. `querySourceFeatures` ne
     * convient pas : pendant un changement de zoom, il rend les tuiles de deux
     * niveaux à la fois, et un groupe s'ajoutait à ses propres brasseries
     * (16 marqueurs pour 12, mesuré le 15/10). Une clé par groupe ou par
     * brasserie : un marqueur qui reste n'est pas recréé.
     */
    const redessiner = () => {
      const source = map.getSource<GeoJSONSource>('brasseries')
      if (!source) return
      const vus = new Set<string>()
      for (const f of map.queryRenderedFeatures({ layers: ['brasseries-calcul'] })) {
        if (f.geometry.type !== 'Point') continue
        const [lon, lat] = f.geometry.coordinates as [number, number]
        const p = f.properties
        const idGroupe: unknown = p['cluster_id']
        const cle = typeof idGroupe === 'number' ? `g${String(idGroupe)}` : `b${String(p['nom'])}`
        if (vus.has(cle)) continue
        vus.add(cle)
        if (actifs.has(cle)) continue

        let el: HTMLButtonElement
        if (typeof idGroupe === 'number') {
          const n = Number(p['point_count'])
          const ouvertes = Number(p['ouvertes'])
          const sansMoment = ouvertes === 0 && Number(p['pales']) === 0
          el = bouton(
            `marqueur marqueur-groupe${sansMoment || ouvertes > 0 ? '' : ' marqueur-pale'}`,
            sansMoment
              ? t('{n} brasseries ici, voir le détail', { n })
              : ouvertes === 0
                ? t('{n} brasseries ici, horaires inconnus ou à confirmer, voir le détail', { n })
                : t('{n} brasseries ici, annoncées ouvertes à ce moment : {ouvertes}, voir le détail', { n, ouvertes }),
            // Ouvertes sur total : plein, « 11 » se lisait « 11 ouvertes » (Hugo, S782).
            ouvertes > 0 ? `${String(ouvertes)}/${String(n)}` : String(n),
          )
          el.dataset['groupe'] = String(idGroupe)
          el.dataset['libelle'] = el.getAttribute('aria-label') ?? ''
          el.addEventListener('click', () => {
            void source.getClusterExpansionZoom(idGroupe).then((zoom) => {
              if (zoom <= ZOOM_MAX && zoom > map.getZoom()) {
                cadrage.current = null
                map.easeTo({ center: [lon, lat], zoom, ...(mouvementReduit() ? { duration: 0 } : {}) })
                return
              }
              // Zoom maximal atteint sans séparation. Avec un rayon de groupe
              // de 36 px (≈ 240 m au zoom 14), des points très proches
              // peuvent en être là. Mesuré le 16/10 (revue globale S22) : Le
              // Brass'in et Single Track ont les mêmes coordonnées ; La Beer
              // Fabrique et Tom & Co sont à 136 m (vus séparés au zoom
              // maximal, par une sonde). « Plus de 640 m », écrit le 15/10,
              // était faux. La première est choisie ; les autres, à la même
              // distance, la suivent dans la liste (tri stable sur la distance
              // non arrondie : `tests/unit/recherche.test.ts`, S268).
              void source.getClusterLeaves(idGroupe, 1, 0).then((feuilles) => {
                const nom: unknown = feuilles[0]?.properties?.['nom']
                if (typeof nom === 'string') surChoix.current(nom, true)
              })
            })
          })
        } else {
          const nom = String(p['nom'])
          const cat = Number(p['cat']) as Categorie
          el = bouton(
            `marqueur ${p['fermee'] === true ? 'cat-fermee' : `cat-${String(cat)}`}${p['pale'] === true ? ' marqueur-pale' : ''}`,
            `${nom} — ${p['fermee'] === true ? t('Fermée') : t(CATEGORIES[cat])}${p['ouverte'] === true ? t(', annoncée ouverte à ce moment') : ''}`,
          )
          el.append(picto(p['fermee'] === true ? 'fermee' : cat))
          el.dataset['nom'] = nom
          el.setAttribute('aria-pressed', String(choisie.current === nom))
          el.addEventListener('click', () => {
            surChoix.current(nom)
          })
        }
        actifs.set(cle, new Marker({ element: el }).setLngLat([lon, lat]).addTo(map))
      }
      // Un marqueur retiré avec le focus (un groupe qu'on vient d'ouvrir) le
      // rendait à `body`, en haut de la page (Inès, #474) : il passe au plus
      // proche, ou à la carte s'il n'en reste aucun (S647).
      // Les résultats changés retirent les marqueurs avant ce dessin : la carte a
      // gardé le focus, le marqueur ne le prend que s'il y est encore.
      let perdu =
        focusPerdu.current !== null && document.activeElement === map.getCanvas() ? map.project(focusPerdu.current) : undefined
      focusPerdu.current = null
      for (const [cle, marqueur] of actifs) {
        if (!vus.has(cle)) {
          if (marqueur.getElement() === document.activeElement) perdu = map.project(marqueur.getLngLat())
          marqueur.remove()
          actifs.delete(cle)
        }
      }
      if (perdu !== undefined) {
        const { x, y } = perdu
        const ecart = (m: Marker) => {
          const p = map.project(m.getLngLat())
          return Math.hypot(p.x - x, p.y - y)
        }
        const proche = [...actifs.values()].sort((a, b) => ecart(a) - ecart(b))[0]
        ;(proche?.getElement() ?? map.getCanvas()).focus({ preventScroll: true })
      }
      marquerGroupes.current()
    }

    // Le repli ne s'allume qu'après trois tuiles en échec d'affilée, sans
    // tuile reçue entre elles : une seule tuile perdue l'allumait puis
    // l'éteignait aussitôt (revue code S7, fait en S41). Trois : seuil de
    // présentation, au jugé (§2) — une vue de téléphone demande une dizaine
    // de tuiles, hors connexion toutes échouent.
    let echecs = 0
    map.on('error', (e) => {
      if ((e as { sourceId?: string }).sourceId !== 'osm') return
      echecs += 1
      if (echecs >= 3) setFondAbsent(true)
    })
    // Une 4G qui rame ne fait échouer aucune tuile : elles n'arrivent pas,
    // et la carte restait grise sans un mot (S295, Bernard). Sans aucune
    // tuile reçue passé ce délai, le même repli.
    let tuileRecue = false
    const silence = window.setTimeout(() => {
      if (!tuileRecue) setFondAbsent(true)
    }, DELAI_SANS_TUILE_MS)
    map.on('sourcedata', (e) => {
      if (e.sourceId === 'osm' && e.tile !== undefined) {
        tuileRecue = true
        echecs = 0
        setFondAbsent(false)
      }
    })

    // Sur téléphone, la carte prend la hauteur que lui laissent le compte et
    // la légende (S495) : une annonce de deux lignes la raccourcissait après
    // son cadrage, et des brasseries sortaient du cadre (44 sur 45, vu en
    // e2e). Tant que personne ne l'a bougée, elle se recadre.
    map.on('movestart', (e) => {
      if ((e as { originalEvent?: unknown }).originalEvent !== undefined) cadrage.current = null
    })
    map.on('resize', () => {
      if (cadrage.current !== null && map.getContainer().clientHeight > 0) map.fitBounds(cadrage.current, { duration: 0 })
    })

    map.on('load', () => {
      // Le lien d'attribution d'OSM quittait l'application, PWA comprise,
      // dans la même fenêtre (revue globale S22) : un nouvel onglet, sans
      // adresse d'origine, comme les autres liens sortants.
      for (const a of conteneur.current?.querySelectorAll('.maplibregl-ctrl-attrib a') ?? []) {
        a.setAttribute('target', '_blank')
        a.setAttribute('rel', 'noopener noreferrer')
        // Dit comme les autres liens sortants (`LienExterne`, S295).
        const annonce = document.createElement('span')
        annonce.className = 'lecteur-seul'
        annonce.textContent = ` ${t('(nouvel onglet)')}`
        a.append(annonce)
      }
      map.addSource('brasseries', {
        type: 'geojson',
        data: versGeoJSON([]),
        cluster: true,
        clusterRadius: 36,
        clusterMaxZoom: ZOOM_MAX,
        // Un moment choisi (S782) : combien d'ouvertes, combien de pâles.
        clusterProperties: {
          ouvertes: ['+', ['case', ['get', 'ouverte'], 1, 0]],
          pales: ['+', ['case', ['get', 'pale'], 1, 0]],
        },
      })
      // Couche invisible : c'est elle que `queryRenderedFeatures` interroge.
      // Le dessin est fait en HTML.
      map.addLayer({
        id: 'brasseries-calcul',
        type: 'circle',
        source: 'brasseries',
        paint: { 'circle-opacity': 0, 'circle-radius': 1 },
      })
      // `idle` : la vue est rendue et plus rien ne bouge — ni zoom en cours,
      // ni données en calcul. Le seul instant où ce qui est rendu est final.
      map.on('idle', redessiner)
      setPrete(true)
    })

    return () => {
      window.clearTimeout(silence)
      for (const m of actifs.values()) m.remove()
      actifs.clear()
      map.remove()
      carte.current = null
    }
    // La carte se crée une fois ; les changements passent par les effets suivants.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Les points suivent la recherche : on jette les marqueurs, la source
  // recalculée les redessine.
  useEffect(() => {
    if (!prete) return
    for (const m of marqueurs.current.values()) {
      if (m.getElement() === document.activeElement) {
        focusPerdu.current = m.getLngLat()
        // Tout de suite : les nouveaux marqueurs peuvent tarder (tuiles lentes).
        carte.current?.getCanvas().focus({ preventScroll: true })
      }
      m.remove()
    }
    marqueurs.current.clear()
    void carte.current?.getSource<GeoJSONSource>('brasseries')?.setData(versGeoJSON(resultats))
  }, [prete, resultats])

  // Comparé par valeur : `resultats` change d'identité à chaque favori
  // touché, et la carte quittait la brasserie choisie (revue adverse S24).
  const cleDuCadre = useMemo(
    () =>
      cadrerSurResultats
        ? JSON.stringify(empriseDesPoints(resultats.map(({ brasserie: b }) => ({ lat: b.lat, lon: b.lon }))) ?? null)
        : 'null',
    [cadrerSurResultats, resultats],
  )
  const cadreDesResultats = useMemo(() => JSON.parse(cleDuCadre) as Emprise | null, [cleDuCadre])

  // Le repère et le cadre suivent le point de départ et le rayon — ou, avec
  // un nom tapé, les brasseries trouvées.
  useEffect(() => {
    // Sans départ (S488), le repère n'est ni peint ni lu.
    const el = repere.current?.getElement()
    if (el !== undefined) el.hidden = origine === undefined
    if (origine !== undefined) repere.current?.setLngLat([origine.lon, origine.lat])
    el?.setAttribute('aria-label', t('Point de départ : {origine}', { origine: libelleOrigine }))
    // Un choix fait avant que la carte soit prête ne retient pas son premier
    // cadre (revue adverse S779).
    const choisiIci = choixVus.current !== choixSurLaCarte
    choixVus.current = choixSurLaCarte
    if (!prete) return
    // Sauf si les brasseries trouvées sont ailleurs : après un choix qui n'en
    // laissait aucune, la carte restait vide.
    if (choisiIci && !toutHorsDeVue(cadreDesResultats, carte.current)) return
    const cadre = cadreDesResultats ?? emprise(origine, rayonKm)
    cadrage.current = cadre
    carte.current?.fitBounds(cadre, {
      duration: mouvementReduit() ? 0 : 300,
    })
  }, [prete, origine, libelleOrigine, rayonKm, cadreDesResultats, choixSurLaCarte])

  // La brasserie choisie est marquée, et la carte la centre — une fois, au
  // choix. Dépendre aussi des résultats recentrait la carte à chaque frappe
  // dans la recherche (revue adverse du 15/10).
  const resultatsCourants = useRef(resultats)
  useEffect(() => {
    resultatsCourants.current = resultats
  }, [resultats])
  const cible = apercu ?? selection
  const cibleCourante = useRef(cible)
  useEffect(() => {
    cibleCourante.current = cible
    marquerGroupes.current = () => {
      const source = carte.current?.getSource<GeoJSONSource>('brasseries')
      for (const m of marqueurs.current.values()) {
        const el = m.getElement()
        const id = el.dataset['groupe']
        if (id === undefined) continue
        const libelle = el.dataset['libelle'] ?? ''
        if (cible === null || source === undefined) {
          el.classList.remove('contient-choisie')
          el.setAttribute('aria-label', libelle)
          continue
        }
        source
          .getClusterLeaves(Number(id), Infinity, 0)
          .then((feuilles) => {
            // Une réponse arrivée après un autre choix ne marque rien (revue
            // adverse S40 : refermée aussitôt, la fiche laissait son groupe marqué).
            if (cibleCourante.current !== cible) return
            const dedans = feuilles.some((f) => f.properties?.['nom'] === cible)
            el.classList.toggle('contient-choisie', dedans)
            el.setAttribute('aria-label', dedans ? t('{libelle}, dont « {nom} », choisie', { libelle, nom: cible }) : libelle)
          })
          .catch(() => undefined)
      }
    }
    marquerGroupes.current()
  }, [cible, prete])
  useEffect(() => {
    if (!prete) return
    for (const m of marqueurs.current.values()) {
      const el = m.getElement()
      if (el.dataset['nom'] === undefined) continue
      el.setAttribute('aria-pressed', String(el.dataset['nom'] === cible))
    }
    if (cible === null) return
    const trouvee = resultatsCourants.current.find((r) => r.brasserie.n === cible)
    if (!trouvee) return
    cadrage.current = null
    carte.current?.easeTo({
      center: [trouvee.brasserie.lon, trouvee.brasserie.lat],
      zoom: Math.max(carte.current.getZoom(), 11),
      ...(mouvementReduit() ? { duration: 0 } : {}),
    })
  }, [prete, cible])

  if (erreur !== null) {
    return (
      <div className="carte carte-absente" role="note" data-testid="carte-absente">
        {erreur}
      </div>
    )
  }
  const vue = apercu === null ? undefined : resultats.find((r) => r.brasserie.n === apercu)
  const etatDeLApercu = vue === undefined ? undefined : etatDeLaLigne(vue.brasserie, instant, moment?.quand === 'maintenant' ? undefined : moment)
  return (
    <div className="carte-cadre">
      <div className="carte-zone">
        <div
          ref={conteneur}
          className="carte"
          role="region"
          aria-label={t('Carte des brasseries (la liste contient les mêmes informations)')}
          data-testid="carte"
        />
        {vue !== undefined && (
          <section
            className="apercu-carte"
            aria-labelledby="apercu-titre"
            data-testid="apercu-carte"
            onKeyDown={(e) => {
              if (e.key === 'Escape') fermerApercu()
            }}
          >
            <h3 id="apercu-titre" tabIndex={-1} ref={titreApercu}>
              {vue.brasserie.n}
            </h3>
            <p>
              {vue.brasserie.c} ({vue.brasserie.d})
              {vue.distanceKm !== undefined && ` · ${formaterDistance(vue.distanceKm)}`}
            </p>
            {/* La même phrase que la ligne de liste (S434) : rien pour une
                fiche sans horaires ni pour une fermée, qui dit « Fermée »
                (S467, #418, choix de Cédric du 26/12). */}
            {etatDeLApercu !== undefined && (
              <p className="ligne-ouvert" data-testid="apercu-etat">
                {etatDeLApercu}
              </p>
            )}
            {vue.brasserie.fermee !== undefined && (
              <p className="badge-fermee" data-testid="apercu-fermee">
                {t('Fermée')}
              </p>
            )}
            {/* Fermée, « À confirmer » ferait douter de la fermeture (S600). */}
            {vue.brasserie.fermee === undefined && (
              <p className={`badge cat-${String(vue.brasserie.cat)}`}>
                <span className="pastille" aria-hidden="true">
                  <Picto cat={vue.brasserie.cat} />
                </span>
                {t(CATEGORIES[vue.brasserie.cat])}
                {estDeOsm(vue.brasserie) ? ' · OpenStreetMap' : ''}
              </p>
            )}
            <div className="depart-actions">
              <button
                type="button"
                className="bouton-principal"
                onClick={() => {
                  setApercu(null)
                  onChoisir(vue.brasserie.n)
                }}
                data-testid="apercu-voir-fiche"
              >
                {t('Voir la fiche')}
              </button>
              {/* Vers la partie « Y aller » de la fiche : le choix de
                  l'application reste à la personne (S19). */}
              {onYAller !== undefined && enActivite(vue.brasserie) && (
                <button
                  type="button"
                  onClick={() => {
                    setApercu(null)
                    onYAller(vue.brasserie.n)
                  }}
                  data-testid="apercu-y-aller"
                >
                  {t('Y aller')}
                  <span className="lecteur-seul">{t(' : choisir l’application pour {nom}', { nom: vue.brasserie.n })}</span>
                </button>
              )}
              <button type="button" onClick={fermerApercu} data-testid="apercu-fermer">
                {t('Fermer')}
              </button>
            </div>
          </section>
        )}
      </div>
      {/* La légende, visible sans ouvrir de fiche (S27 ; idée vue sur Open
          Brewery Map). Les couleurs sont celles des marqueurs. */}
      <ul className="legende-carte" aria-label={t('Légende de la carte')} data-testid="legende-carte">
        {ORDRE_CATEGORIES.map((cat) => (
          <li key={cat} className={`cat-${String(cat)}`}>
            <span className="pastille" aria-hidden="true">
              <Picto cat={cat} />
            </span>
            {t(CATEGORIES[cat])}
          </li>
        ))}
        {/* Fermée : seulement quand la carte en montre une (S600). */}
        {resultats.some((r) => !enActivite(r.brasserie)) && (
          <li className="cat-fermee">
            <span className="pastille" aria-hidden="true">
              <Picto cat="fermee" />
            </span>
            {t('Fermée')}
          </li>
        )}
        <li>
          <span className="pastille pastille-groupe" aria-hidden="true" />
          {moment === undefined ? t('Plusieurs brasseries') : t('Plusieurs brasseries : ouvertes / total')}
        </li>
        <li>
          <span className="pastille pastille-depart" aria-hidden="true" />
          {t('Point de départ')}
        </li>
        {/* S782 (#525, choix de Cédric du 29/12) : le pâle s'explique quand il y en a. */}
        {resultats.some((r) => r.groupe !== undefined && r.groupe !== 'ouvertes') && (
          <li data-testid="legende-pale">
            <span className="pastille pastille-pale marqueur-pale cat-1" aria-hidden="true">
              <Picto cat={1} />
            </span>
            {t('En pâle : horaires inconnus ou à confirmer')}
          </li>
        )}
      </ul>
      {fondAbsent && (
        <p className="carte-fond-absent" role="status" data-testid="fond-absent">
          {t('Fond de carte incomplet ou indisponible. Les brasseries restent placées, et la liste est complète. Hors connexion, seules les zones déjà affichées sur cet appareil restent visibles.')}
        </p>
      )}
    </div>
  )
}
