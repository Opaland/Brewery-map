# Ce qui change

Demande de Cédric du 26/12 : quatre rubriques, et l'application à part du moteur.

- **Application** : ce qu'on voit sur la page (écrans, textes, fiches).
- **Moteur** : ce qui produit, contrôle et calcule les données (outils, calculs, tests, CI).

| Rubrique | Ce qu'on y met |
|---|---|
| Nouveauté feature | une possibilité ou un contenu nouveau |
| Nouveauté enabler | ce qui prépare ou alimente une feature, sans la montrer encore |
| Nouveauté bug | un défaut corrigé |
| Nouveauté technical enabler | un changement technique : outil, test, CI, architecture |

Une rubrique vide ne s'écrit pas. L'historique d'avant le 26/12 est dans `docs/SPRINTS.md`.

## 2026-12-26

### Application

#### Nouveauté feature

- Trois brasseries de plus dans le Haut-Rhin : Réservoir (Oltingue), Vallon (Bollwiller), Nagala (Bourbach-le-Bas).
- Les bières de quatre brasseries : Autour de la Bière, Monts d'Or, Archimalt, Beauseigne.

#### Nouveauté bug

- S431 : la fiche ne dit plus « La source ne dit pas quand elle rouvre » quand un jour ouvert est publié sans heures.

### Moteur

#### Nouveauté bug

- S430 : le contrôle retrouve sur la page un extrait qui garde des liens ; l'adresse d'un lien ne prouve plus rien.

#### Nouveauté technical enabler

- S432 : ce changelog, et un test qui refuse un sprint qui n'y est pas.
