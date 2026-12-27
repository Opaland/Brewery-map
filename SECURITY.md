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

Depuis un dossier vide :

```bash
base=https://opaland.github.io/Brewery-map
curl -sO $base/build.json -sO $base/SHA256SUMS
curl -sO $base/index.html && grep ' index.html$' SHA256SUMS | sha256sum -c -
```

On peut aussi construire le commit nommé (`npm ci && npm run build`) et
comparer. Ce ne sont pas des signatures : qui publierait une autre page
publierait aussi ses empreintes. L'attestation de provenance reste à faire
(issue #277).
