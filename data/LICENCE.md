# Licence des fiches de brasseries (`data/breweries.json`)

Les fiches de Mousse de Poche sont mises à disposition sous la licence
**Open Database License (ODbL) 1.0**
(<https://opendatacommons.org/licenses/odbl/1-0/>). Le contenu de chaque
fiche relève de la **Database Contents License (DbCL) 1.0**
(<https://opendatacommons.org/licenses/dbcl/1-0/>).

Ce que cela veut dire, en bref (le texte de la licence fait foi) :
- **Partager** : vous pouvez copier, distribuer et utiliser les fiches.
- **Créer** : vous pouvez en tirer d'autres travaux.
- **Adapter** : vous pouvez les modifier et les compléter.

Trois conditions :
- **Attribution** : citer « Mousse de Poche (https://opaland.github.io/Brewery-map/) » ;
- **Partage à l'identique** : une base dérivée publique reste sous ODbL ;
- **Garder ouvert** : pas de verrou technique qui empêche la réutilisation.

Choisie le 21/10/2026 sur la demande de Cédric (« fait les points moins
urgent », `docs/stories/S339.md`), selon la recommandation écrite depuis le
16/10 (`docs/DECISIONS.md`, #34) : la même licence que la couche
OpenStreetMap (© contributeurs OpenStreetMap, ODbL) que les fiches
côtoient. Chaque fiche dit sa source, ou qu'elle n'en a pas encore ; une information reprise d'une
source garde les droits de celle-ci. Le contenu des champs `acces` vient
d'acceslibre, qui publie ses données sous
[Licence Ouverte 2.0](https://www.data.gouv.fr/pages/legal/licences/etalab-2.0) ;
qui reprend ces champs ajoute « accès : acceslibre (Licence Ouverte 2.0), lu aux dates indiquées ».

Les fiches se téléchargent en JSON, CSV et GeoJSON sur
<https://opaland.github.io/Brewery-map/donnees/> (S408), sans les numéros de
téléphone. La version, la date et la licence du CSV sont dans
`fiches-csv.json`, à côté de lui (S791).
