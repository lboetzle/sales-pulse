# Sales Pulse — tableau de bord des ventes assisté par IA

Tableau de bord qui transforme un export de transactions en **lecture immédiate** pour une réunion de
bilan mensuel : performance par région, par commercial et par produit, points d'attention, et une
synthèse en langage simple prête à coller dans le rapport.

Réalisé pour la tâche « Sales Performance Insights » du cours Kodree **Ingénieur Vibe Coding** (module 4).

## Contraintes du scénario et réponses apportées

| Contrainte | Réponse |
|---|---|
| Les données doivent rester privées | Le CSV est lu **dans le navigateur** (`FileReader`) ; aucune requête réseau, aucun serveur, aucun stockage distant. Le fichier peut même être ouvert hors ligne. |
| Le tableau de bord doit être facilement partageable | Trois fichiers statiques sans dépendance : on partage le dossier, on l'ouvre depuis n'importe quel navigateur, ou on le publie sur GitHub Pages. |

## Fonctionnalités

- **Bascule de métrique** : revenus · affaires conclues · montant moyen par affaire.
- **Filtre par mois** alimenté automatiquement par les données chargées.
- **Trois classements** (région, commercial, produit) en barres proportionnelles ; le premier est mis
  en vert, le dernier en rouge.
- **Points d'attention** calculés, pas décoratifs : région sous 60 % de la moyenne, panier moyen sous
  70 % de celui de l'équipe, taux de perte supérieur de 10 points à la moyenne (à partir de
  5 affaires), produit le plus faible.
- **Synthèse en langage simple** : total, taux de réussite, meilleure et moins bonne région, meilleur
  commercial, produit phare — avec un bouton « Copier ».

## Utilisation

```bash
npx serve .        # ou tout autre serveur statique
```

Puis « Charger le jeu de démonstration », ou déposer son propre CSV avec les colonnes :

```
date, region, commercial, produit, montant, statut
```

`statut` vaut « gagnée » ou « perdue » ; le séparateur `,` ou `;` est détecté automatiquement, et les
montants acceptent l'espace, la virgule décimale et le symbole €.

## Jeu de démonstration

`sample-sales.csv` — 111 transactions sur trois mois, quatre régions, six commerciaux, quatre produits,
générées avec un tirage déterministe pour que les chiffres du README restent vrais :
81 affaires gagnées, 846 300 €, taux de réussite 73 %, Occitanie en retrait.

## Notes de workflow

Construit avec **Claude Code** (agent IA en terminal) à partir d'un cahier des charges court : d'abord
la lecture CSV et les agrégats, ensuite le rendu, enfin la synthèse en langage naturel. La première
version des « points d'attention » signalait presque tous les commerciaux (seuil absolu de trois
affaires perdues) — c'est en regardant le rendu sur le jeu de démonstration que le défaut est apparu.
Le seuil est devenu relatif à la moyenne de l'équipe : un tableau de bord qui alerte sur tout le monde
n'alerte sur personne.
