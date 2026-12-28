# Signaler une faille

Mousse de Poche est une page statique (pas de serveur, pas de compte) ; une
faille peut toutefois toucher la vie privée (la position de la personne ne
doit jamais quitter le navigateur), un lien qui part dans la page, ou les
workflows qui publient le site.

## Comment la signaler

Par le **signalement privé de GitHub** (ouvert le 31/10/2026) : onglet
« Security » du dépôt, puis « Report a vulnerability ». Seul le mainteneur,
Cédric (@Opaland), lit ce que vous y écrivez. Aucun délai de réponse n'est
promis.

Ne publiez ni preuve de concept, ni étapes pour reproduire, ni adresse de
page piégée dans une issue ou une PR.

## Ce qui est déjà vérifié

- La politique de sécurité du contenu : `tests/e2e/securite.spec.ts`.
- Aucune requête qui emporte la position : mesuré dans `docs/AUDIT.md`
  (0 requête sur 215, géolocalisation simulée).
- Les liens qui partent dans la page sont filtrés par leur protocole
  (`lienSchema`, `src/core/schema.ts`) : `tests/unit/schema.test.ts`.

## Vérifier que la page publiée vient de ce dépôt

À chaque publication, la CI pose à côté de la page :

- `SHA256SUMS`, l'empreinte de chaque fichier servi ;
- `build.json`, le commit, la date, le run et l'empreinte de `SHA256SUMS`.

### La preuve signée : l'attestation de provenance

La CI atteste chaque fichier servi (GitHub et Sigstore signent son empreinte).
Avec [`gh`](https://cli.github.com/) connecté à un compte GitHub, depuis un
dossier vide :

```bash
base=https://opaland.github.io/Brewery-map
curl -sO $base/index.html -sO $base/sw.js
for f in index.html sw.js; do
  gh attestation verify "$f" --repo Opaland/Brewery-map \
    --signer-workflow Opaland/Brewery-map/.github/workflows/ci.yml \
    --source-ref refs/heads/main
done
```

La commande vaut pour tout fichier téléchargé de la page, les scripts
`assets/` compris. Elle doit réussir : les octets reçus sortent alors de
`ci.yml`, lancé sur `main`. Un échec juste après une publication peut venir du
cache de la page, qui sert encore l'ancienne version, ou d'une attestation qui
a échoué (run rouge) : la publication ne l'attend pas. `--format json` dit de
quel commit et de quel run. L'attestation ne dit pas que le code est sans
faille, ni qu'une autre machine retrouverait les mêmes octets.

### Les empreintes, sans la signature

Ce que le serveur dit de lui-même, depuis un dossier vide :

```bash
base=https://opaland.github.io/Brewery-map
curl -sO $base/build.json -sO $base/SHA256SUMS -sO $base/index.html
cat build.json && sha256sum SHA256SUMS   # la somme doit être `sha256sums`
grep ' index.html$' SHA256SUMS | sha256sum -c -
```

Contre le dépôt : construire le commit nommé, puis comparer la page d'accueil,
le service worker et les scripts.

```bash
git checkout <commit de build.json> && npm ci && npm run build
GITHUB_SHA=$(git rev-parse HEAD) npx tsx outils/empreintes.ts dist
grep -E '  (index.html|sw.js|assets/)' dist/SHA256SUMS   # à comparer au SHA256SUMS publié
```

Les pages `departements/` et `brasseries/` dépendent du jour de la
construction (fermetures passées) : construites un autre jour, elles peuvent
différer. Ces empreintes ne sont pas des signatures : qui publierait une autre
page publierait aussi ses empreintes ; la signature, c'est l'attestation
ci-dessus.
