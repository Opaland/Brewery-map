# Les moteurs autres que Chromium (S234)

La porte tourne sur Chromium (profil Pixel 7). Le job CI `navigateurs`
relance la suite e2e sur deux autres moteurs, choisis par `PW_NAVIGATEUR`
dans `playwright.config.ts` (un nom inconnu fait échouer, il ne retombe pas
sur Chromium) :

| `PW_NAVIGATEUR` | Projet | Profil |
|---|---|---|
| `webkit` | `webkit-iphone` | Safari d'iPhone 13 (WebKit) |
| `firefox` | `firefox-android` | Firefox pour Android : écran 412 × 839, toucher, agent Android (Firefox n'émule pas `isMobile`) |

Le job est **informatif** (`continue-on-error`) tant que ses échecs ne sont
pas triés, et ne tourne que sur `main` ou à la main (S621) ; le rapport HTML est gardé sept jours en artefact.

## Règle de tri

Chaque échec est rangé dans une de ces cases, et la décision s'écrit dans
le test ou ici :

1. **défaut de l'application** → corrigé ;
2. **API propre à un moteur** (`beforeinstallprompt`, `isMobile`) → le test
   est restreint, raison écrite dans le test ;
3. **différence du moteur sans défaut** → notée ici.

Une taille d'écran n'est **pas** une raison de restreindre : `viewport` et
`setViewportSize` se posent sur tous les moteurs (revue adverse S234 : trois
sauts disaient le contraire, retirés).

## Ce qui est trié

**WebKit (iPhone 13)**
- presse-papiers : pas de permission `clipboard-write` → les tests relèvent
  ce que l'application copie (`releverCopies`), sur tous les moteurs ;
- « Installer » : `beforeinstallprompt` n'existe que dans Chrome → Chromium
  seulement ;
- premier écran calibré sur le Pixel 7 → projet `mobile` seulement ;
  **constat réel** : sur iPhone 13, la première brasserie passe sous la
  barre (BACKLOG) ;
- ligne enfoncée au toucher : la pression simulée ne donne pas `:active`
  sous WebKit émulé → Chromium seulement ; le correctif de `main.tsx`
  (écoute de `touchstart`) reste à prouver sur un iPhone réel (S96) ;
- carte : le morceau MapLibre arrive plus lentement → `versLaCarte` attend
  15 s (attente de test).
- couleurs forcées (`contraste.spec.ts`) : Safari n'a pas ce mode → sauté
  sous WebKit (S625) ;
- écran plus court : la carte se dézoome plus, et une brasserie seule sur un
  Pixel 7 peut y entrer dans un groupe. Aucun défaut ; le test pose sa
  taille d'écran (S625) ;
- focus posé par le code après un toucher : Safari ne le montre pas comme un
  focus au clavier ; le test passe par Tab (S625).
- **départ sur une ligne : un vrai défaut**, corrigé en S628. La légende d'un
  `fieldset` en `flex` se pose sur le bord du cadre ; un groupe nommé par son
  titre, sans `fieldset`, ne l'a pas. À ne pas refaire ailleurs ;
- première tabulation, pictogrammes de la carte, molette derrière l'aide :
  une fraction de pixel, un écran plus court, une molette que Playwright ne
  simule pas (S628). Aucun défaut.

**Firefox (Android)**
- sans écran en CI, Firefox n'a pas WebGL : la carte dit qu'elle ne peut
  pas s'afficher, ce qui est le bon comportement. `versLaCarte` saute alors
  les tests qui ont besoin de la carte dessinée, **seulement si la page n'a
  vraiment pas WebGL** ; avec WebGL, une carte absente échoue sur tout
  moteur. `carte-moteurs.spec.ts` exige la carte là où WebGL existe, le
  message ailleurs.
- localisation refusée : sans autorisation posée, Firefox attend une réponse
  que personne ne donne ; le test pose lui-même le refus (S628) ;
- aide à 320 px, texte à 200 % : un vrai défaut avec une police large, un mot
  de titre dépassait de 17 px ; il se coupe maintenant (S628).

## Pas encore trié (CI du 27/12, commit 750429e)

`trois-zones.spec.ts` (#539) attendait une carte que Firefox, sans WebGL en CI,
ne peut pas dessiner : sauté avec sa raison (S627).

`barre-du-bas.spec.ts` CA4 et CA8 sous WebKit : **un vrai défaut**, corrigé en
S629. L'application ne suivait pas toujours sa largeur ; de dix instables à un,
qui tenait au test. Les tests de S643, S647 et S648 : `load` attendu derrière
une requête retenue exprès (attendre `domcontentloaded`), carte sans WebGL,
service worker que Playwright n'intercepte que sous Chromium.

Les deux jobs restent informatifs tant qu'ils n'ont pas été verts plusieurs
fois de suite.
