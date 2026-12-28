# Audit « agentic » — 28/12/2026

Demande de Cédric du 28/12. Lu sur `main` (`f8cd032`).

## Ce qui existait

17 agents (personas, relecteurs, vérificateurs), 7 skills, des crochets (porte
avant commit, `dist/` à jour, état de `main`), un harnais pour les appels à
Claude (§13), deux workflows d'IA lancés à la main, des essais d'agents
(`outils/essais-agents.ts`), des données ouvertes en JSON, CSV et GeoJSON.

## Les manques, et ce qui en est fait

| Manque | Fait |
|---|---|
| Mettre en ligne et release : des documents, aucun skill | skills `publier` et `release` (S752) |
| Vérifier la PWA : ni skill ni agent | skill `verifier-pwa`, agent `verificateur-de-pwa` (S752) |
| Un assistant extérieur devait lire les pages | `llms.txt` (S752) |
| La nouvelle version n'était annoncée qu'à une navigation | S750 |
| Manifeste sans `id` ni captures | S751 |

## Écarté, avec la raison

| Idée | Pourquoi pas |
|---|---|
| Un assistant dans la page | la clé ne peut pas y être (§13) : il faut un serveur, et le oui de Cédric (#329) |
| Un serveur MCP des brasseries | même serveur ; les fichiers ouverts et `llms.txt` couvrent la lecture |
| Un workflow d'IA sur les signalements | un coût par lancement, pour un besoin qu'aucune mesure ne montre |
| Des agents pour la routine et la maintenance | elles sont tenues par leurs documents et des tâches planifiées ; un agent de plus les recopierait (§4ter) |

## Ce qui n'est pas vérifié

Aucun essai de bout en bout de `verificateur-de-pwa` (`docs/ESSAIS-AGENTS.md` :
sur l'accord de Cédric, chaque essai coûte).
