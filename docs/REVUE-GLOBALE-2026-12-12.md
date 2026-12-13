# Revue globale du 12/12/2026

Faite à la demande de Cédric (« Lance une code review globale sur
l'application »), selon le skill `revue-globale`, sur `main` après la relance
du Pas-de-Calais (PR #411). Cinq agents : `relecteur-de-promesses`,
`chasseur-de-jumeaux`, `relecteur-de-workflows`, `contributrice-externe`, et
`relecteur-adverse` sur le code entier (`src/`, `outils/`, `build/`), pas sur
un diff. Les issues encore ouvertes des revues précédentes ne sont pas
redites.

## Mesuré sans défaut

| Contrôle | Mesure |
|---|---|
| Déploiement | `main` vert sur ses douze derniers runs de « CI et déploiement » (9e80e09 : porte, visuel, déploiement, sonde) ; page publiée en 200 |
| Sécurité | aucun `innerHTML`, `dangerouslySetInnerHTML`, `eval(`, `new Function` dans `src/` ; `npm audit --omit=dev` : 0 vulnérabilité ; tout `href` externe passe par `LienExterne`, les numéros par `lienTelephone` |
| Confidentialité | un seul `fetch` dans `src/` (`communesFrance.ts`, le fichier entier, le même pour tous) ; `navigator.geolocation` seulement dans `PointDeDepart.tsx` ; la position n'entre dans aucune URL (Google Maps, Untappd, signalement, tournée, itinéraire) ni dans la sauvegarde |
| Données | 963 fiches : 352 « À confirmer », toutes avec leur note ; 334, 263, 13 et 1 en catégories 1 à 4 ; 9 fermées ; 351 au centre de leur commune ; garde de `data/` conforme (144 accords) |
| Poids | 5,4 Mo dans `dist/` ; la carte (1,1 Mo et son worker de 0,5 Mo) à la demande ; les fiches, 590 ko, en deux temps (S294) |
| Horaires | `ouvertMaintenant` et `prochaineOuverture` contre un oracle indépendant : 40 grilles aléatoires, créneaux passant minuit, une semaine d'hiver : 0 écart |
| Harnais IA (§13) | clé, SDK et `api.anthropic.com` hors de `src/` et `dist/` ; un seul `new Anthropic(` ; plafond de 1 $ par lancement ; aucun test n'appelle l'API ; workflows à la main, garde du propriétaire, plafond mensuel |
| Workflows | actions épinglées par SHA, aucun `pull_request_target`, aucune expression `${{ }}` dans un `run:`, droits au plus juste par job, `timeout-minutes` partout |
| Jumeaux | catégories, couleurs de la carte, jetons, point de rupture, hôte des tuiles, textes FR et EN, chiffres de la doc : d'accord et tenus par un test |
| Contribuer | `npm run lint` et `npx tsc -b --noEmit` passent sur un clone ; la garde de `data/` passe ; SECURITY.md, gabarit de PR et CONTRIBUTING disent la même chose |

## Corrigé dans cette PR

| # | Constat | Agent |
|---|---|---|
| W1 | Le job `rediger` des deux workflows qui appellent Claude installait les dépendances **avec leurs scripts**, dans le job qui reçoit la clé : une dépendance compromise aurait pu la lire. `npm ci --ignore-scripts`, comme le job `proposer` (tsx et le SDK se chargent sans, essayé sur un clone neuf). Tenu par `harnais-ia.test.ts` (CA5), vu rouge avant le correctif | workflows |
| P1 | « Chaque fiche cite sa source » (pied de page, README, `index.html`, image d'aperçu, `data/LICENCE.md`) : 42 fiches n'en ont aucune et le disent (« Source : aucune pour l'instant »). Devient « chaque fiche dit d'où elle vient » (« … ou qu'elle n'en a pas encore » dans la doc), en français et en anglais ; `public/og.jpg` refait | promesses |
| D1 | `docs/VEILLE.md` : « 398 fiches au 30/10, un tour complet en 40 mois » ; il y en a 611, soit plus de 60 mois. Le chiffre daté est retiré, la règle reste | jumeaux |
| C1 | CONTRIBUTING disait « Signaler une erreur sur cette fiche » sans dire que le lien est replié sous « D'où vient cette fiche, la signaler, l'imprimer » | contributrice |
| A1 | L'audit de l'arbre npm entier, le lundi (#226), était rouge depuis le 07/12 : 1 faille critique (`cross-spawn`) et 9 moyennes (`minimatch`), toutes dans les outils de lint. `npm audit fix`, sans majeure ; la nouvelle version de typescript-eslint signale le paramètre `message` de zod, déprécié : 18 `message:` deviennent `error:` (`src/core/schema.ts`, `src/core/curation.ts`), mêmes textes, 1247 tests verts | mesure |

## Inscrit dans une issue

| Issue | Constat |
|---|---|
| #413 | Une fiche fermée garde ses états d'ouverture (« ouvert jusqu'à 23 h 59 »), « Appeler » et le tableau, et quatre comptes de l'écran l'incluent. Latent (aucune fermée n'a d'horaires) ; question à Cédric |
| #414 | Le mot du mois compte les fiches fermées parmi les « fiches du mois » et dans le total |
| #415 | Les restes : numéros en 08 et dates lues comme numéros, `https:foo` accepté par `lienSchema`, fusion des réglages entre onglets, relance au-delà de `-r9`, quatre paires recopiées que rien ne tient, et trois questions à Cédric (secret dans un environnement limité à `main`, relance partielle qui saute la garde, règle « accueil / vente » propre aux grilles de l'IA) |
| #412 | (de la routine du matin) une fiche « À confirmer » n'invite pas la brasserie à la compléter |

## Non vérifié

- La porte entière sur un clone neuf, du point de vue de la contributrice (lint et types seulement).
- La relance partielle d'un workflow IA : décrite d'après le comportement connu de GitHub, pas rejouée.
- Les réglages du dépôt (protection de `main`, signalement privé) : non lisibles depuis cette session.
- `ouvertMaintenant` au passage à l'heure d'été : lu, pas rejoué par l'oracle.
