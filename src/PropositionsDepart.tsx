import { TYPES_BIERE, type TypeCherche } from './core/bieres'
import { libelleDepartement } from './core/departements'
import { libellePartirDe, origineDeCommune, origineDeCommuneFrance, type CommuneConnue, type Origine } from './core/origine'
import type { Proposition } from './core/ou-quoi'
import { t } from './i18n'
import type { Propositions } from './usePropositions'

/**
 * Les propositions sous le champ de recherche (S810, sorties d'`App.tsx`) :
 * `usePropositions` les décide, `App` fait les gestes et tient la région
 * `status` qui les annonce. Chargé à part, dès l'ouverture.
 */
export function PropositionsDepart({ propositions, texte, type, montre, onDepartement, onType, onCommune, onCommuneExacte, onChoisirCommune, onTexte }: {
  propositions: Propositions
  texte: string
  /** Le type du filtre en cours. */
  type: TypeCherche | undefined
  /** Les genres que la liste du champ montre déjà : ils ne se répètent pas ici. */
  montre: ReadonlySet<Proposition['genre']>
  onDepartement: (code: string, type: TypeCherche | undefined) => void
  onType: (type: TypeCherche) => void
  onCommune: (origine: Origine, type: TypeCherche | undefined) => void
  onCommuneExacte: (commune: CommuneConnue) => void
  /** Chercher ce nom dans la liste des communes de France. */
  onChoisirCommune: (nom: string) => void
  /** Remplacer ce qui est cherché, ou l'effacer. */
  onTexte: (texte: string) => void
}) {
  const { exacte, typePropose, typeDuLieu, region, typeDuDepartement, departementCherche, departementRetape, communeTapee, communesProposees, proche } = propositions
  // « Lyon » tapé ici gardait Brignais comme départ, un nom que la
  // personne ne connaît pas (S295, Marie). Si le texte commence le
  // nom d'une commune, on propose d'en partir (S437) ; le choix exact
  // se fait dans la liste des communes.
  return (
    <>
      {/* S462 (#478) : « Ardèche » ou « 56 » ne donnaient que « Aucune
          brasserie ne correspond », le filtre étant replié plus bas. */}
      {departementCherche !== undefined && !(montre.has('departement') && typeDuDepartement === undefined) && (
        <div className="champ-aide" data-testid="departement-tape">
          <div className="depart-actions">
            {/* Un seul bouton plein : quand le texte est aussi une commune
                (« Paris », « Vienne »), « Partir de… » le garde. */}
            <button
              type="button"
              className={exacte === undefined ? 'bouton-principal' : undefined}
              onClick={() => {
                onDepartement(departementCherche, typeDuLieu === undefined ? type : typeDuDepartement?.type)
              }}
              data-testid="voir-departement"
            >
              {typeDuDepartement !== undefined && `${t(typeDuDepartement.libelle)} · `}
              {t('Voir le département {dep}', { dep: libelleDepartement(departementCherche) })}
            </button>
          </div>
        </div>
      )}
      {region !== undefined && (region.styleTape || !montre.has('departement')) && (
        <div className="champ-aide" data-testid="region-tapee">
          <p>
            {region.style !== undefined && `${t(TYPES_BIERE.find((ty) => ty.type === region.style)?.libelle ?? '')} · `}
            {t('Voir un département de cette région :')}
          </p>
          <div className="depart-actions">
            {region.codes.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  onDepartement(code, region.styleTape ? region.style : type)
                }}
              >
                {libelleDepartement(code)}
              </button>
            ))}
          </div>
        </div>
      )}
      {typePropose !== undefined && (
        <div className="champ-aide" data-testid="type-tape">
          <div className="depart-actions">
            <button
              type="button"
              onClick={() => {
                onType(typePropose.type)
              }}
            >
              {t('Filtrer par type : {type}', { type: t(typePropose.libelle) })}
            </button>
          </div>
        </div>
      )}
      {communesProposees.length > 0 && proche === undefined && (
        <div className="champ-aide" data-testid="communes-proposees">
          <div className="depart-actions">
            {communesProposees.map(({ commune, style }) => {
              const o = origineDeCommuneFrance(commune)
              return (
                <button
                  key={o.cle}
                  type="button"
                  className={communesProposees.length === 1 && departementCherche === undefined ? 'bouton-principal' : undefined}
                  onClick={() => {
                    onCommune(o, typeDuLieu === undefined ? type : style?.type)
                  }}
                >
                  {style !== undefined && `${t(style.libelle)} · `}
                  {libellePartirDe(o)}
                </button>
              )
            })}
          </div>
        </div>
      )}
      {proche !== undefined && (
        <div className="champ-aide">
          <div className="depart-actions">
            <button
              type="button"
              className="bouton-principal"
              onClick={() => {
                onTexte(proche)
              }}
              data-testid="texte-proche"
            >
              {t('Chercher « {texte} »', { texte: proche })}
            </button>
          </div>
        </div>
      )}
      {departementRetape !== undefined && (
        <div className="champ-aide" data-testid="departement-retape">
          <p>{t('Vous voyez déjà le département {dep}.', { dep: libelleDepartement(departementRetape) })}</p>
          <div className="depart-actions">
            <button
              type="button"
              className="bouton-principal"
              onClick={() => {
                onTexte('')
              }}
              data-testid="departement-retape-effacer"
            >
              {t('Effacer la recherche')}
            </button>
          </div>
        </div>
      )}
      {!montre.has('commune') && (communeTapee || exacte !== undefined) && (
        <div className="champ-aide" data-testid="compter-depuis">
          {/* Montré sans départ seulement (`peutProposerUnDepart`) : avant
              S488, la phrase nommait Brignais, que personne n'avait choisi. */}
          <p>{t('Aucun point de départ n’est choisi : les brasseries sont rangées par nom, sans distance.')}</p>
          <div className="depart-actions">
            {exacte !== undefined && (
              <button
                type="button"
                className="bouton-principal"
                onClick={() => {
                  onCommuneExacte(exacte)
                }}
                data-testid="partir-de"
              >
                {libellePartirDe(origineDeCommune(exacte))}
              </button>
            )}
            {/* Gardé à côté : une autre commune de France peut porter ce nom (revue adverse S441). */}
            <button
              type="button"
              onClick={() => {
                // Le nom seul : « st etienne 42 » ne cherchait que dans la Loire (S802).
                onChoisirCommune(exacte?.nom ?? texte.trim())
              }}
            >
              {exacte === undefined
                ? t('Compter depuis « {commune} »', { commune: texte.trim() })
                : t('Une autre commune nommée « {commune} »', { commune: exacte.nom })}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
