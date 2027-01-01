import { lazy, Suspense, useRef } from 'react'
import { ouvrirAide } from './ouvrirAide'
import { usePartage } from './partager'
import { Titre } from './Titre'
import { idAcces } from './core/acces'
import { enActivite } from './core/activite'
import { t } from './i18n'
import { EnFrancais } from './EnFrancais'
import { AnglaisAbsent } from './AnglaisAbsent'
import { proposerAnglais, useDemandeDeLangue } from './langue'
import { LienExterne } from './LienExterne'
import { LimiteDeChargement } from './LimiteDeChargement'
import { Icone } from './Icone'
import { mouvementReduit } from './mouvement'
import { motsExpliques } from './core/lexique'
import {
  avertissementHoraires,
  ceQuiManque,
  hoteDeSource,
  idFiche,
  lecturesDeLaFiche,
  type Lecture,
  libelleVerification,
  lienTelephone,
  origineDuNumero,
  phraseAchatSeulement,
  phraseConfiance,
  phraseDuManque,
} from './core/fiche'
import { rechercheGoogleMaps } from './core/google-maps'
import { estDeOsm, noteCitee, noteDeFiche, siteOsm } from './core/osm-france'
import { lienAPartager } from './core/partage'
import { NOTE_MAX } from './core/preferences'
import type { Brasserie } from './core/schema'
import { lienSignalement, mentionSignalement } from './core/signalement'
import { rechercheUntappd } from './core/untappd'
import { Bieres } from './Bieres'
import { Contact } from './Contact'
import { Acces } from './Acces'
import { Cuisine } from './Cuisine'
import { EnBref } from './EnBref'
import { Horaires } from './Horaires'
import { Visite } from './Visite'
import { YAller } from './YAller'

const CorrigerOsm = lazy(() => import('./CorrigerOsm'))

/** À combien de caractères de la fin la note prévient (S670) : une demi-phrase, au jugé. */
const NOTE_PREVIENT = 50

const VoirOsm = lazy(() => import('./VoirOsm'))
const ArretProche = lazy(() => import('./ArretProche'))

/**
 * Un bouton au libellé court pour l'œil, au nom complet pour qui écoute
 * (S646) : à quatre par rangée, « Visitée le 27 décembre 2026 — retirer cette
 * visite » coupait ses mots. Le nom contient le mot affiché, pour qui commande
 * à la voix (WCAG 2.5.3) : `tests/e2e/fiche-actions.spec.ts` le vérifie.
 */
function Court({ nom, children }: { nom: string; children: string }) {
  return (
    <>
      <span className="lecteur-seul">{nom}</span>
      <span aria-hidden="true">{children}</span>
    </>
  )
}

/** Vers une partie de la fiche, plus bas : le focus, puis le défilement (S399, S805). */
function allerALaPartie(id: string) {
  const cible = document.getElementById(id)
  cible?.focus({ preventScroll: true })
  cible?.scrollIntoView({ block: 'start', behavior: mouvementReduit() ? 'auto' : 'smooth' })
}

/**
 * Partager une fiche (S27) : le menu de partage du téléphone, ou le lien
 * copié. C'est la page de la brasserie (S796, `core/partage.ts`).
 */
function BoutonPartager({ brasserie }: { brasserie: Brasserie }) {
  const nom = brasserie.n
  const { etat, partager: remettre } = usePartage()
  const partager = () => {
    const url = lienAPartager(window.location.href, brasserie)
    remettre({ title: `${nom} — Mousse de Poche`, url }, url)
  }
  return (
    <>
      <button type="button" className="fiche-tuile" onClick={partager} data-testid="bouton-partager">
        <Icone nom="partager" />
        {t('Partager')}
        <span className="lecteur-seul"> {nom}</span>
      </button>
      <span className="fiche-aide" role="status" data-testid="partage-etat">
        {/* Le menu de partage ouvert se voit : rien à en dire (S27). */}
        {(etat.dit === 'copie' || etat.dit === 'echec') && (
          <span key={etat.n}>{etat.dit === 'copie' ? t('Lien copié.') : t('Copie impossible ici.')}</span>
        )}
      </span>
    </>
  )
}

/**
 * Ce que la fiche ne sait pas encore, dit une fois, avec où le chercher
 * (S308, Cédric : « personne ne parle comme cela »). Avant, chaque partie
 * disait son propre vide : l'adresse absente l'était trois fois.
 */
export function CeQuiManque({ brasserie }: { brasserie: Brasserie }) {
  const manque = ceQuiManque(brasserie)
  if (manque.length === 0) return null
  const pour = <span className="lecteur-seul"> {brasserie.n}</span>
  // Google Maps : une recherche par le nom et la commune (S267). Pas pour une
  // fiche OpenStreetMap, dont la commune est souvent déduite de la position
  // (revue adverse S267).
  const parMaps = !estDeOsm(brasserie) && manque.some((m) => m !== 'bieres')
  const parUntappd = manque.includes('bieres')
  // La phrase, puis les recherches en liens à part : un lien de la fiche a
  // 44 px de haut (`.fiche a`), et au milieu d'une phrase il étirait chaque
  // ligne (vu sur la capture de S308). Phrase complète dans chaque cas (revue
  // adverse S308 : bières seules, elle finissait en « . ses bières sur
  // Untappd. »).
  return (
    <div className="fiche-manque" data-testid="fiche-manque">
      <p>{phraseDuManque(manque)}</p>
      {(parMaps || parUntappd) && (
        <p className="fiche-liens">
          {parMaps && (
            <LienExterne href={rechercheGoogleMaps(brasserie.n, brasserie.c)} testid="telephone-google-maps">
              {t('Chercher sur Google Maps')}
              {pour}
            </LienExterne>
          )}
          {parUntappd && (
            <LienExterne href={rechercheUntappd(brasserie.n)} testid="chercher-untappd">
              {t('Ses bières sur Untappd')}
              {pour}
            </LienExterne>
          )}
        </p>
      )}
      {parMaps && (
        <p className="fiche-aide">{t('Google Maps cherche par le nom et la commune : vérifiez que c’est la bonne brasserie.')}</p>
      )}
    </div>
  )
}

/**
 * Une fiche en activité invite la brasserie à la corriger (S808, #439) ou,
 * « À confirmer », à dire ce qu'on peut faire chez elle (S500, #412) : à la
 * vue, hors du repli final où est « Signaler une erreur ». La phrase, puis le lien à part : un lien de la fiche a 44 px
 * de haut et étire la ligne qui le porte (S308).
 */
export function InvitationBrasserie({ brasserie }: { brasserie: Brasserie }) {
  if (!enActivite(brasserie)) return null
  const aConfirmer = brasserie.cat === 0
  return (
    <div className="fiche-manque" data-testid="fiche-invitation">
      <p className="fiche-aide">
        {aConfirmer
          ? t('Vous êtes cette brasserie ? Dites ce qu’on peut faire chez vous (vente, bar, horaires), avec un lien vers votre site. Il faut un compte GitHub, gratuit, et votre message sera public.')
          : t('Vous êtes cette brasserie ? Dites ce qui est faux ou manque (compte GitHub gratuit, message public).')}
      </p>
      <p className="fiche-liens">
        <LienExterne href={lienSignalement(brasserie)} testid="fiche-inviter">
          {aConfirmer ? t('Compléter cette fiche') : t('Corriger cette fiche')}
          <span className="lecteur-seul"> {brasserie.n}</span>
        </LienExterne>
      </p>
    </div>
  )
}

/** « Acheter seulement », nuancé dans les mots de la page web (`phraseAchatSeulement`, S600, S806). */
export function AideAchatSeulement({ brasserie }: { brasserie: Brasserie }) {
  const phrase = phraseAchatSeulement(brasserie)
  if (phrase === '') return null
  return (
    <p className="fiche-aide" data-testid="fiche-achat-seulement">
      {phrase}
    </p>
  )
}

// Des fonctions : la langue est choisie après le chargement du module.
const CE_QUI_EST_LU: Readonly<Record<Lecture['quoi'], () => string>> = {
  fiche: () => t('la fiche'),
  coordonnees: () => t('les coordonnées'),
  horaires: () => t('les horaires'),
}

/**
 * D'où vient la fiche, en une phrase (S308), chaque site cité une fois avec
 * ce qu'on y a lu et quand (S312 ; revue Marie S308 : trois dates, le même
 * site trois fois). Aussi rendue par l'aperçu des lots (`src/apercu.ts`).
 */
export function Provenance({ brasserie, sansConfiance = false }: { brasserie: Brasserie; sansConfiance?: boolean }) {
  const groupes = lecturesDeLaFiche(brasserie)
  const site = siteOsm(brasserie)
  return (
    <p className="fiche-provenance" data-testid="fiche-provenance">
      <span data-testid="fiche-source">
        {groupes.length === 0
          ? t('Source : aucune pour l’instant. Si c’est votre brasserie, envoyez le lien de votre site par « Signaler une erreur », plus bas.')
          : groupes.map((g, i) => {
              // Sans date de lecture, la source seule : rien d'inventé, et pas
              // de phrase qui ne dit qu'un trou (revue Marie S308).
              const datees = g.lectures.filter((l) => l.date !== undefined)
              const dates = new Set(datees.map((l) => l.date))
              const lien = (
                <>
                  <LienExterne href={g.url}>{g.hote}</LienExterne>
                  {g.office === true && t(' (office de tourisme)')}
                </>
              )
              // Une seule date pour tout ce qui a été lu sur ce site : dite une
              // fois. Sinon, chaque lecture, avec sa date si elle en a une ;
              // une lecture sans date n'en reçoit pas d'une autre (revue adverse S312).
              const uneDate = dates.size === 1 && datees.length === g.lectures.length
              return (
                <span key={g.hote}>
                  {i > 0 && ' '}
                  {datees.length === 0 ? (
                    <>
                      {t('Source : ')}
                      {lien}
                    </>
                  ) : uneDate ? (
                    <>
                      {t('Lu sur ')}
                      {lien}
                      {t(' le {date}', { date: libelleVerification(datees[0]?.date) })}
                    </>
                  ) : (
                    <>
                      {t('Lu sur ')}
                      {lien}
                      {t(' : ')}
                      {/* Chaque lecture, datée ou non : une non datée d'un site
                          qui en a une datée disparaissait (S331). Les datées
                          d'abord, la non datée le dit : « la fiche, les
                          horaires le 18 octobre » prêtait la date à la fiche
                          (revue Hugo S331). */}
                      {[...datees, ...g.lectures.filter((l) => l.date === undefined)].map((l, j) => (
                        <span key={`${l.quoi}-${l.date ?? ''}`}>
                          {j > 0 && ', '}
                          {/* La page précise, quand ce n'est pas celle du site
                              (revue adverse S312 : le lien du contact se perdait). */}
                          {l.url === g.url ? (
                            CE_QUI_EST_LU[l.quoi]()
                          ) : (
                            <LienExterne href={l.url}>{CE_QUI_EST_LU[l.quoi]()}</LienExterne>
                          )}
                          {l.date !== undefined
                            ? t(' le {date}', { date: libelleVerification(l.date) })
                            : t(' (sans date de lecture)')}
                        </span>
                      ))}
                    </>
                  )}
                  .
                </span>
              )
            })}
        {site !== undefined && (
          <>
            {t(' Site indiqué par OpenStreetMap : ')}
            <LienExterne href={site} testid="fiche-site-osm">
              {hoteDeSource(site) ?? t('site')}
            </LienExterne>
            .
          </>
        )}
      </span>
      {!sansConfiance && (
        <>
          {' '}
          <span data-testid="fiche-confiance">{phraseConfiance(brasserie)}</span>
        </>
      )}
    </p>
  )
}

/**
 * La fiche détaillée, dépliée sous sa ligne. Pas de fenêtre par-dessus : sur
 * un téléphone, la liste reste le fil, et le retour est le même geste.
 *
 * S308 : ce qu'on sait s'affiche ; ce qu'on ne sait pas se dit une fois, en
 * tête ; une partie sans contenu disparaît ; la provenance tient en une
 * phrase. Chaque partie garde son titre : un lecteur d'écran saute de l'une
 * à l'autre (S295, Inès).
 */
export function Fiche({
  brasserie,
  favori,
  onBasculerFavori,
  visite,
  retiree,
  onBasculerVisite,
  note,
  onEcrireNote,
  onImprimer,
  onRefermer,
}: {
  brasserie: Brasserie
  favori: boolean
  onBasculerFavori: () => void
  visite: string | undefined
  /** Le jour d'une visite qu'on vient de retirer : la noter de nouveau écrirait aujourd'hui. */
  retiree: string | undefined
  /** `date` : celle d'une visite retirée par erreur, qu'on remet. */
  onBasculerVisite: (date?: string) => void
  note: string
  onEcrireNote: (texte: string) => void
  onImprimer: () => void
  onRefermer: () => void
}) {
  // Le nom de la brasserie, pour qui parcourt les boutons sans la ligne (S295, Inès).
  const pour = <span className="lecteur-seul"> {brasserie.n}</span>
  const titre = `${idFiche(brasserie.n)}-titre`
  const origine = enActivite(brasserie) ? origineDuNumero(brasserie) : undefined
  const idYAller = `${idFiche(brasserie.n)}-y-aller`
  const reste = NOTE_MAX - note.length
  const boutonVisite = useRef<HTMLButtonElement>(null)
  const { absent: anglaisAbsent, demander: demanderLangue } = useDemandeDeLangue()
  return (
    <section className="fiche" id={idFiche(brasserie.n)} aria-labelledby={titre} data-testid="fiche">
      <Titre className="lecteur-seul" id={titre} tabIndex={-1}>
        {t('Fiche de {nom}', { nom: brasserie.n })}
      </Titre>
      {proposerAnglais() && (
        <>
          <p lang="en">
            <button
              type="button"
              className="lien-bouton"
              onClick={(e) => {
                const bouton = e.currentTarget
                void demanderLangue('en').then((fait) => {
                  // Le bouton disparaît : le focus passe au titre de la fiche
                  // (S788, Inès), sauf si la personne est déjà ailleurs.
                  const ici = document.activeElement
                  if (fait && (ici === null || ici === document.body || ici === bouton)) document.getElementById(titre)?.focus({ preventScroll: true })
                })
              }}
              data-testid="fiche-en-anglais"
            >
              Read this in English
            </button>
          </p>
          {anglaisAbsent && <AnglaisAbsent className="fiche-aide" />}
        </>
      )}
      {/* Une fiche fermée le dit avant « Y aller » (code review du 03/12 :
          sous les actions, on partait sans l'avoir vu). */}
      {brasserie.fermee !== undefined && (
        <p data-testid="fiche-fermee">
          {t('Fermée, selon')}{' '}
          <LienExterne href={brasserie.fermee.source}>
            {hoteDeSource(brasserie.fermee.source) ?? t('la source')}
          </LienExterne>
          {t(', lue le {date}.', { date: libelleVerification(brasserie.fermee.verifieLe) })}{' '}
          {/* Fermée à tort : le recours, là où on le lit (S600, une brasserie). */}
          <LienExterne href={lienSignalement(brasserie)} testid="fiche-rouverte">
            {t('Elle est ouverte ? Dites-le')}
          </LienExterne>
        </p>
      )}
      {/* Les actions d'abord (S399, #343, audit du 02/12 : « J'y suis
          allé·e » était à 1 434 px, sous l'affichette). Hugo, sur le trottoir,
          les trouve sans défiler. Une action sans donnée n'est pas là. */}
      <div
        className="depart-actions fiche-actions"
        role="group"
        aria-label={t('Actions pour {nom}', { nom: brasserie.n })}
        data-testid="fiche-actions"
      >
        {/* Deux rangées sur téléphone (S646, #473) : partir et appeler, puis
            les tuiles. Le retour à la ligne est dans la feuille de style :
            l'ordre du document reste celui de la lecture. */}
        {/* Fermée, « Y aller » reste (choix de Cédric) mais à l'allure
            secondaire : la fiche n'y invite plus (S467, #418). */}
        <a
          className={brasserie.fermee === undefined ? 'bouton-action bouton-principal' : 'bouton-action'}
          href={`#${idYAller}`}
          onClick={(e) => {
            // Vers la partie « Y aller », qui garde le choix de l'application
            // et dit que le lien n'emporte que la destination (S19).
            e.preventDefault()
            allerALaPartie(idYAller)
          }}
        >
          <Icone nom="itineraire" />
          {t('Y aller')}
          {/* Il mène au choix de l'application, il ne la lance pas : dit à
              qui écoute (revue Hugo S399). */}
          <span className="lecteur-seul">{t(' : choisir l’application pour {nom}', { nom: brasserie.n })}</span>
        </a>
        {brasserie.contact?.tel !== undefined && enActivite(brasserie) && (
          <a className="bouton-action" href={lienTelephone(brasserie.contact.tel)}>
            <Icone nom="appeler" />
            <Court nom={t('Appeler le {tel}', { tel: brasserie.contact.tel })}>{brasserie.contact.tel}</Court>
          </a>
        )}
        {brasserie.contact?.site !== undefined && (
          <LienExterne className="bouton-action fiche-tuile" href={brasserie.contact.site}>
            <Icone nom="site" />
            {t('Site')}
            <span className="lecteur-seul">
              {' '}
              {t('de la brasserie')}
              {pour}
            </span>
          </LienExterne>
        )}
        {/*
          Le libellé dit l'action, sans `aria-pressed` : les deux ensemble
          s'annonçaient « Retirer…, activé », contradictoire (revue code S9).
        */}
        <button type="button" className="fiche-tuile" data-fait={favori || undefined} onClick={onBasculerFavori} data-testid="bouton-favori">
          <Icone nom={favori ? 'favori' : 'favori-vide'} />
          <Court nom={favori ? t('Favori : retirer {nom}', { nom: brasserie.n }) : t('Favori : ajouter {nom}', { nom: brasserie.n })}>{t('Favori')}</Court>
        </button>
        {/* Mon carnet (S35) : le jour seulement, gardé sur l'appareil. */}
        <button type="button" className="fiche-tuile"
          data-fait={visite !== undefined || undefined}
          ref={boutonVisite}
          onClick={() => {
            onBasculerVisite()
          }}
          data-testid="bouton-visite"
        >
          <Icone nom={visite === undefined ? 'lieu' : 'visite'} />
          {visite === undefined ? (
            <>
              {t('J’y suis allé·e')}
              {pour}
            </>
          ) : (
            <Court nom={`${t('Visitée le {date} — retirer cette visite', { date: libelleVerification(visite) })} ${brasserie.n}`}>{t('Visitée')}</Court>
          )}
        </button>
        <BoutonPartager brasserie={brasserie} />
        {/* « Visitée » est un mot d'état : le toucher retire la visite. Son
            jour se lit ici, et se remet (revue Marie, S646). */}
        {visite !== undefined ? (
          <p className="fiche-aide" data-testid="visite-jour">
            {t('Visitée le {date}', { date: libelleVerification(visite) })}
          </p>
        ) : (
          retiree !== undefined && (
            <p className="fiche-aide" data-testid="visite-retiree">
              {t('Visite du {date} retirée.', { date: libelleVerification(retiree) })}{' '}
              <button
                type="button"
                className="lien-bouton"
                onClick={() => {
                  onBasculerVisite(retiree)
                  boutonVisite.current?.focus()
                }}
                data-testid="visite-remettre"
              >
                {t('La remettre')}
                {pour}
              </button>
            </p>
          )
        )}
      </div>
      {/* Un office de tourisme n'est pas la brasserie : le nom du site le dit
          sans liste d'offices à tenir (S560, #257, Bernard). */}
      {origine !== undefined && (
        <p className="fiche-aide" data-testid="origine-du-numero">
          {brasserie.contact?.officeDeTourisme === true
            ? t('Numéro lu sur {hote}, un office de tourisme.', { hote: origine })
            : t('Numéro lu sur {hote}.', { hote: origine })}
        </p>
      )}
      <EnBref brasserie={brasserie} sansCategorie />
      {/* Le relevé est sous l'itinéraire (S805, #613, Nadia). Le renvoi n'en
          dit rien : sans sa source, une entrée affirmée ici promettrait. */}
      {brasserie.acces !== undefined && enActivite(brasserie) && (
        <a
          href={`#${idAcces(brasserie)}`}
          onClick={(e) => {
            e.preventDefault()
            allerALaPartie(idAcces(brasserie))
          }}
          data-testid="renvoi-acces"
        >
          {t('L’entrée et les toilettes, plus bas')}
        </a>
      )}
      <CeQuiManque brasserie={brasserie} />
      {/* S486 (#472, choix de Cédric du 26/12) : la citation a quitté la ligne
          de liste, elle se lit ici, entière. Libellé : décision de Cédric du
          15/10, `note` n'est pas une note chiffrée. Pas en catégorie 0 : la
          raison reste sur la ligne, ou dans le bloc d'une fiche OSM plus bas. */}
      {brasserie.cat !== 0 && !estDeOsm(brasserie) && (
        <div className="fiche-source-dit" data-testid="fiche-source-dit">
          {/* Un titre : au lecteur d'écran, on y saute (Inès, revue S486). */}
          <Titre partie className="fiche-titre">{t('Ce que dit la source')}</Titre>
          <p data-testid="fiche-source-texte">
            <EnFrancais>{brasserie.note}</EnFrancais>
          </p>
        </div>
      )}
      {/* Les mots du métier de la note, en langue courante (S295, Marie). */}
      {motsExpliques(brasserie.note).length > 0 && (
        <dl className="fiche-lexique" data-testid="fiche-lexique">
          {motsExpliques(brasserie.note).map((m) => (
            <div key={m.mot}>
              <dt>{t('« {mot} »', { mot: m.mot })}</dt>
              <dd>{t(m.sens)}</dd>
            </div>
          ))}
        </dl>
      )}
      {/* Joindre, Horaires, Bières : chacune se tait sans rien à dire (S308).
          Les horaires avant l'itinéraire : savoir si c'est ouvert avant d'y
          aller (revue Hugo S19). */}
      <Contact brasserie={brasserie} horsActions />
      <Horaires brasserie={brasserie} />
      <Cuisine brasserie={brasserie} />
      <Visite brasserie={brasserie} />
      <Titre partie className="fiche-titre" id={idYAller} tabIndex={-1} data-testid="fiche-y-aller-titre">
        {t('Y aller')}
      </Titre>
      <YAller brasserie={brasserie} />
      <LimiteDeChargement secours={null}>
        <Suspense>
          <ArretProche brasserie={brasserie} />
        </Suspense>
      </LimiteDeChargement>
      <Acces brasserie={brasserie} />
      <Bieres brasserie={brasserie} />
      {/* La confiance porte sur la catégorie, jamais sur les horaires (revue
          métier S3) : dit en clair dès qu'il y a des horaires. Sans horaires,
          rien à prévenir (revue Marie S308 : la phrase parlait d'horaires
          absents). Pas dans le repli : la revue adverse S308 l'y a vue cachée. */}
      {/* Ce que vaut la fiche, en une phrase (S320) : à la vue, hors du repli
          final où est la provenance (revue adverse S399 : une confiance
          moyenne n'avait plus aucune réserve visible). */}
      {brasserie.fermee === undefined && (
        <>
          <p className="fiche-aide" data-testid="fiche-confiance">
            {phraseConfiance(brasserie)}
          </p>
          <button
            type="button"
            className="lien-bouton fiche-aide"
            onClick={() => {
              ouvrirAide('confiance')
            }}
            data-testid="voir-confiance"
          >
            {t('Comment les fiches sont vérifiées')}
          </button>
        </>
      )}
      <AideAchatSeulement brasserie={brasserie} />
      <InvitationBrasserie brasserie={brasserie} />
      {brasserie.horaires !== undefined && enActivite(brasserie) && (
        <p className="fiche-aide" data-testid="fiche-avertissement">
          {avertissementHoraires(brasserie)}
        </p>
      )}
      {/* La note entière d'une fiche OSM, que la ligne abrège (S25) ;
          hors du repli : elle dit pourquoi la fiche n'est pas sûre (S399). */}
      {estDeOsm(brasserie) && (
        <p data-testid="fiche-note-osm-bloc">
          <strong>{t('Pourquoi « À confirmer » : ')}</strong>
          <EnFrancais testid="fiche-note-osm" cite={noteCitee(brasserie, 'fiche')}>{noteDeFiche(brasserie)}</EnFrancais>
        </p>
      )}
      <Titre partie className="fiche-titre">{t('Pour moi')}</Titre>
      {/* Ma note (S36) : pour soi, gardée à la saisie, jamais envoyée. */}
      <label className="champ fiche-note">
        <span>{t('Ma note (sur cet appareil seulement)')}</span>
        <textarea
          value={note}
          maxLength={NOTE_MAX}
          rows={2}
          onChange={(e) => {
            onEcrireNote(e.target.value)
          }}
          placeholder={t('ex. la blanche était excellente')}
          data-testid="ma-note"
          aria-describedby={reste <= NOTE_PREVIENT ? `${titre}-reste` : undefined}
        />
      </label>
      {/* Dit une fois à qui écoute, au seuil puis à la fin : le compte exact,
          lu à chaque frappe, couvrirait ce qu'on écrit (Inès, S670). */}
      <span className="lecteur-seul" role="status" data-testid="note-annonce">
        {reste === 0 ? t('Votre note est pleine : la suite n’est pas gardée.') : reste <= NOTE_PREVIENT ? t('Votre note approche de sa fin.') : ''}
      </span>
      {reste <= NOTE_PREVIENT && (
        <p className="fiche-aide" id={`${titre}-reste`} data-testid="note-reste">
          {reste === 0 ? t('Votre note est pleine : la suite n’est pas gardée.') : reste === 1 ? t('Encore 1 caractère.') : t('Encore {n} caractères.', { n: reste })}
        </p>
      )}
      {/* Ce qui sert rarement, replié en fin de fiche (S399, #343) : d'où
          vient la fiche, la signaler, la corriger sur OpenStreetMap,
          l'affichette. L'avertissement sur les horaires et « Fermée » restent
          dehors, à la vue (revue adverse S308). */}
      <details className="fiche-repli-final" data-testid="fiche-repli-final">
        <summary>{t('D’où vient cette fiche, la signaler, l’imprimer')}</summary>
        <Provenance brasserie={brasserie} sansConfiance />
        {/* Avant GitHub : l'erreur se corrige là-bas (S413). Non chargé, il
            laisse le lien vers l'objet OSM, dans la provenance. */}
        {estDeOsm(brasserie) && (
          <LimiteDeChargement secours={null}>
            <Suspense fallback={null}>
              <CorrigerOsm brasserie={brasserie} />
            </Suspense>
          </LimiteDeChargement>
        )}
        <p className="fiche-signaler" data-testid="fiche-signaler">
          <LienExterne href={lienSignalement(brasserie)}>
            {t('Signaler une erreur sur cette fiche')}
          </LienExterne>
          <span className="fiche-aide">{mentionSignalement(true, estDeOsm(brasserie))}</span>
          {/* Corrigée ici seulement, l'erreur reviendrait à la lecture
              suivante (S560, #292). */}
          {(brasserie.src !== '' || brasserie.fermee !== undefined) && !estDeOsm(brasserie) && (
            <span className="fiche-aide" data-testid="corriger-a-la-source">
              {t('Si l’erreur vient de la page que nous avons lue, faites-la corriger là-bas aussi : elle pourrait revenir.')}
            </span>
          )}
        </p>
        {/* Un lien de plus : la fiche se lit sans lui s'il ne se charge pas (S412). */}
        <LimiteDeChargement secours={null}>
          <Suspense>
            <VoirOsm brasserie={brasserie} />
          </Suspense>
        </LimiteDeChargement>
        {/* L'affichette de comptoir (S38) : pour la brasserie elle-même.
            Pas sur une fermée : elle imprimait « À confirmer » (S600). */}
        {brasserie.fermee === undefined && (
        <p className="fiche-aide">
          <button type="button" className="bouton-lien" onClick={onImprimer} data-testid="imprimer-affichette">
            {t('Imprimer une affichette avec QR code')}
          </button>{' '}
          {t('Pour le comptoir de la brasserie : ce que dit cette fiche, et un QR code qui l’ouvre.')}
        </p>
        )}
      </details>
      {/* La fiche dépasse un écran : refermer sans remonter jusqu'à sa ligne
          (revue UI/UX du 16/10, 1 073 px pour 839). */}
      <div className="depart-actions fiche-refermer">
        <button type="button" onClick={onRefermer} data-testid="refermer-fiche">
          <Icone nom="refermer" />
          {t('Refermer la fiche')}
        </button>
      </div>
    </section>
  )
}
