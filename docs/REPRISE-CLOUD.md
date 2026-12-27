# Reprendre Mousse de Poche dans une session cloud (après un `/clear`)

Pendant de `docs/REPRISE-POWERSHELL.md` pour la session cloud où tournent les
deux tâches planifiées. Écrit le 21/12, à la demande de Cédric (« partir d'un
contexte propre avec un clear ; prépare tout ») : ce qui suit vivait
seulement dans la mémoire de la session.

## Ce qu'il faut lire, dans l'ordre

1. `CLAUDE.md` (et `AGENTS.md`, importé), section « État de reprise ».
2. `docs/APPRENTISSAGES.md`, puis l'état de la routine voulue :
   - « Département du jour » (7 h 47) : `docs/ROUTINE.md` ;
   - « Backlog autonome (1 jour sur 2) » (13 h 23) : `docs/BACKLOG-AUTONOME.md`.
3. Les notifications en attente (`ReadNotifications`).

## La mécanique GitHub de la session cloud

Le CLI `gh` ne passe que par l'API REST (`gh pr`, `gh issue` échouent) ; la
branche de travail est la seule où pousser.

- **Ouvrir une PR** (corps écrit dans un fichier, finissant par l'attribution) :
  `gh api repos/Opaland/Brewery-map/pulls -f title=… -f head=<branche> -f base=main -F body=@corps.md --jq .number`,
  puis s'y abonner (`subscribe_pr_activity`).
- **Attendre la CI** (en fond) : boucler jusqu'à ce qu'il y ait des
  lignes `porte` et `visuel`, et qu'aucune ne soit en attente (une de chaque
  depuis S621, §7bis). La commande rend alors `true`, ce qui veut dire
  « terminé », pas « vert » :
  `gh api repos/Opaland/Brewery-map/commits/<sha>/check-runs --jq '[.check_runs[]|select(.name=="porte" or .name=="visuel")]|(map(.name)|unique|length) == 2 and all(.status=="completed")'`.
  **Une PR en conflit avec `main` n'a aucun run**, et la boucle ne finirait
  pas : si aucune ligne ne paraît, lire
  `gh api repos/Opaland/Brewery-map/pulls/<n> --jq .mergeable_state` ; `dirty`
  veut dire conflit, fusionner `main` dans la branche.
- **Firefox et WebKit** : `navigateurs (firefox)` et `navigateurs (webkit)`
  sont informatifs (#250) et ne tournent que sur `main` (S621), ou à la main
  sur une branche.
- **Merger** quand toutes ces lignes sont vertes et que la branche n'est pas
  en retard (`gh api repos/Opaland/Brewery-map/compare/main...<branche> --jq .behind_by`
  rend 0) :
  `gh api -X PUT repos/Opaland/Brewery-map/pulls/<n>/merge -f merge_method=squash -f sha=<sha> -f commit_message="…"`
  (écrit à la main : un « [skip ci] » recopié couperait la CI de `main`).
- **Vérifier le déploiement** du commit mergé : attendre que tous les runs de
  `actions/runs?head_sha=<sha>` soient terminés, puis lire la conclusion de
  « CI et déploiement » et des jobs `page-publiee` et `deploiement`.
- **Repartir de `main`** après un merge : remettre la branche sur
  `origin/main`, fusionner l'ancienne tête avec la stratégie `ours`, pousser
  (jamais de poussée forcée).

## Les pièges de la session

- Le crochet avant commit lance la porte entière (environ 7 minutes) :
  `npm run build` d'abord, `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`.
- Le crochet reconnaît les mots de la commande de commit **n'importe où**
  dans une commande Bash, même dans un texte : écrire le message dans un
  fichier et committer avec `-F`, en une commande à part de `git add`.
- Aucun identifiant de modèle dans un commit ou une PR.
