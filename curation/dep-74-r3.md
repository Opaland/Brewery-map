# Lot dep-74-r3 — la Haute-Savoie (S341)

Ce lot ajoute **0 fiche nouvelle**, par la règle de Cédric du 21/10 (`docs/DECISIONS.md`).

**Décompte** : 2 candidats = 0 proposés + 2 non proposés (tableau ci-dessous).
Catégories proposées : 0 « acheter et consommer », 0 « acheter seulement », 0 « pas de vente », 0 « à confirmer », 0 « consommer sur place seulement ».

**Comment le lot a été fait** (`.claude/skills/campagne-departement/SKILL.md`) : candidats du registre SIRENE et de la couche OpenStreetMap ; lecture par les agents (site officiel, puis Untappd et office de tourisme, au moins deux recherches par candidat ; un annuaire, un article ou un réseau social seuls ne suffisent pas) ; chaque extrait contrôlé sur sa page par `controler` ; positions par le géocodeur de l’IGN.

**Limite** : « rien sous ce nom » veut dire que ces recherches n’ont rien trouvé, pas que la brasserie n’existe pas.

## Non proposés, et pourquoi

| Candidat | Raison |
|---|---|
| BRASSERIE ARTISANALE DU LEMAN (`sirene:500259270`) | relu le 02/12 : le site répond 200 et publie magasin, TapRoom, horaires et téléphone, mais à `controler` (en-tête de navigateur) il sert une vérification de l'âge (« ES-TU MAJEUR•E ? ») : extrait, téléphone et horaires sortent ABSENTS ; ne pas contourner ; à relancer quand l'outil saura lire une page derrière une vérification de l'âge (BACKLOG) |
| Brasserie BE HERE Factory (`way/158604347`) | relu le 02/12 : le site be-here.fr répond encore 503 (déjà les 22/10 et 27/10) ; aucune trace ailleurs (Untappd, offices d'Annemasse) ; seul un homonyme bruxellois : à relancer si le site revient |

## Les fiches proposées

## Lot dep-74-r3 — 0 proposition(s)

Empreinte du lot : ac31b1b0b51c
