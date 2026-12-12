# Taskly

**Application web de gestion de projets de type To Do List (tableau Kanban).**
Projet 5 de la liste des projets PHP, réalisé à l'École Nationale des Sciences Appliquées (CCN-2), année universitaire 2026-2027.

Taskly permet à une équipe de créer des projets, d'organiser les tâches dans des colonnes (À faire, En cours, Terminé), de les assigner aux membres, de les commenter et de suivre l'avancement grâce aux notifications et à un tableau de bord.

---

## Sommaire

1. [État du projet](#état-du-projet)
2. [Fonctionnalités](#fonctionnalités)
3. [Rôles et droits](#rôles-et-droits)
4. [Architecture et technologies](#architecture-et-technologies)
5. [Structure du dépôt](#structure-du-dépôt)
6. [Base de données](#base-de-données)
7. [API REST](#api-rest)
8. [Sécurité](#sécurité)
9. [Installation en local](#installation-en-local)
10. [Frontend](#frontend)
11. [Tests](#tests)
12. [Déploiement](#déploiement)
13. [Organisation du travail et règles Git](#organisation-du-travail-et-règles-git)
14. [Limites connues et perspectives](#limites-connues-et-perspectives)
15. [Équipe](#équipe)

---

## État du projet

| Partie | État |
| --- | --- |
| Backend (API Laravel) | Livré : 33 routes, testé sur SQLite et MySQL |
| Base de données | Livrée : reproductible par migrations et seeders |
| Frontend (12 écrans) | **Prototype fonctionnel** sur données de démonstration (`localStorage`) |
| Raccordement frontend / API | **À faire** : `js/api.js` est prêt mais n'est pas encore inclus dans les pages |
| Déploiement | Fiche de déploiement et procédure validées sur une installation simulée |

## Fonctionnalités

- Inscription, connexion par token et gestion du profil.
- Trois rôles : `admin`, `chef` et `membre` (rôle par défaut à l'inscription).
- Administration des utilisateurs (admin uniquement) : liste, changement de rôle, suppression.
- Projets avec dates de début et de fin, membres et colonnes Kanban (À faire, En cours, Terminé créées par défaut).
- Tâches avec priorité, date limite, assignation et déplacement entre colonnes.
- Commentaires sur les tâches.
- Notifications : ajout à un projet, nouvelle tâche, assignation, changement de statut, nouveau commentaire (jamais envoyées à l'auteur de l'action).
- Tableau de bord : statistiques personnelles, et statistiques globales pour l'administrateur.

## Rôles et droits

| Action | admin | chef | membre |
| --- | --- | --- | --- |
| Gérer les utilisateurs et leurs rôles | Oui | Non | Non |
| Voir les statistiques globales | Oui | Non | Non |
| Créer un projet | Oui | Oui | Non |
| Consulter un projet | Tous | Ceux qu'il a créés ou où il est membre | Ceux où il est membre |
| Gérer un projet, ses colonnes et ses membres | Tous | Ses projets | Non |
| Créer, supprimer ou assigner une tâche | Toutes | Dans ses projets | Non |
| Modifier ou déplacer une tâche | Toutes | Dans ses projets | Celles qui lui sont assignées |
| Lire et ajouter un commentaire | Oui | Oui | Oui |
| Supprimer un commentaire | Tous | Les siens | Les siens |

Les droits sont appliqués **côté serveur** à deux niveaux : un `RoleMiddleware` (type d'utilisateur) et des `Policies` (relation avec le projet, la tâche ou le commentaire).

## Architecture et technologies

| Couche | Choix |
| --- | --- |
| Backend | Laravel 13 (PHP 8.3+), API REST JSON, ORM Eloquent |
| Authentification | Laravel Sanctum (token Bearer, expiration 24 h) |
| Base de données | SQLite en développement local, MySQL en production |
| Frontend | HTML5, Bootstrap 5.3.3, JavaScript ES6+ natif (sans outil de build) |
| Interface 3D | Three.js 0.147.0 avec repli Canvas 2D (page d'accueil) |
| Versionnement | Git / GitHub, branches de fonctionnalité, Pull Requests |

**Pourquoi une API REST plutôt que des vues Blade ?** Le backend est séparé de l'interface : les équipes travaillent en parallèle, chaque endpoint se teste par de simples requêtes HTTP, et la même API pourra servir d'autres clients (application mobile par exemple).

**Pourquoi un token plutôt qu'une session ?** Le frontend est un ensemble de pages statiques pouvant être servies par un autre serveur. Le token est envoyé à chaque requête, révocable à la déconnexion, expirant, et seule son empreinte est stockée côté serveur.

## Structure du dépôt

| Dossier | Contenu |
| --- | --- |
| `backend/` | L'API Laravel (code, migrations, seeders, scripts de test de l'API) |
| `frontend/` | L'interface web : 12 pages HTML, `css/`, `js/` |
| `database/` | Script SQL de référence du DBA (document de référence, ne remplace pas les migrations) |
| `docs/` | Documentation, dont [docs/API.md](docs/API.md) |

## Base de données

La base **ne se crée jamais à la main** : sa structure est décrite par les migrations (versionnées sur Git) et son contenu initial par les seeders.

**Tables métier**

| Table | Contenu |
| --- | --- |
| `roles` | Les trois rôles admin, chef, membre |
| `users` | Comptes, profil et rôle (clé étrangère vers `roles`) |
| `personal_access_tokens` | Tokens Sanctum |
| `notifications` | Messages destinés aux utilisateurs (champ `data` en JSON) |
| `projects` | Projets, dates de début et de fin, créateur |
| `project_user` | Table de liaison projets / membres |
| `columns` | Colonnes Kanban ordonnées d'un projet |
| `tasks` | Tâches : priorité, date limite, assignation, position, statut |
| `comments` | Commentaires rattachés à une tâche et à son auteur |

À ces tables s'ajoutent les tables techniques de Laravel (suivi des migrations, cache, files d'attente, etc.). La base finale compte **17 migrations, 17 tables, 2 triggers et 3 vues**.

- Les **2 triggers MySQL** maintiennent le statut des tâches (`a_faire`, `en_cours`, `termine`) synchronisé avec la colonne Kanban, même en cas de modification directe en SQL.
- Les **3 vues** fournissent des statistiques agrégées.
- Les rôles sont insérés par une migration dédiée (`insert_default_roles`) : un simple `migrate` produit donc une base utilisable.
- Suppressions : un projet supprime ses colonnes, tâches et liens de membres ; un utilisateur supprimé conserve ses projets et tâches (référence mise à vide) ; un rôle utilisé ne peut pas être supprimé.

## API REST

L'API compte **33 routes** : 13 pour la partie authentification / administration (zone A) et 20 pour le cœur métier (zone B).

| Zone A (Dev A) | Zone B (Dev B) |
| --- | --- |
| `register`, `login`, `logout` | Projets et membres |
| `profile` (lecture, modification) | Colonnes (création, ordonnancement) |
| `dashboard` | Tâches (CRUD, assignation, déplacement, `my-tasks`) |
| `notifications` (liste, non lues, marquage) | Commentaires |
| `users` (liste, rôle, suppression : admin) | |

Toutes les routes, leurs champs et leurs réponses sont décrits dans [docs/API.md](docs/API.md). L'API renvoie du JSON avec les codes suivants :

| Code | Signification |
| --- | --- |
| 200 / 201 | Succès / ressource créée |
| 401 | Non authentifié (token absent, expiré ou supprimé) |
| 403 | Action interdite |
| 404 | Élément introuvable |
| 422 | Données invalides |
| 429 | Trop de tentatives de connexion |

Les requêtes protégées envoient le token dans l'en-tête : `Authorization: Bearer <token>`.

## Sécurité

- Rôle imposé par le serveur à l'inscription (`membre`) ; `role_id` non modifiable en masse.
- Mots de passe hachés ; changement de mot de passe soumis à l'ancien.
- Token expirant après 24 h (`SANCTUM_EXPIRATION`), supprimé à la déconnexion.
- Limitation de la connexion : 5 tentatives par minute par e-mail et adresse IP (429 au-delà).
- Message d'erreur identique pour un e-mail inconnu et un mauvais mot de passe.
- Un administrateur ne peut ni modifier son propre rôle ni supprimer son compte.
- Accès aux données par Eloquent (protection contre l'injection SQL).
- Fichier `.env` ignoré par Git ; comptes de test créés uniquement en environnement local.

## Installation en local

**Prérequis** : PHP 8.3 ou plus (extension `pdo_sqlite` en local, `pdo_mysql` en production), Composer 2, Git.

```bash
git clone https://github.com/houdasnd23-dev/Application-Web-To-Do-List.git
cd Application-Web-To-Do-List/backend
git checkout develop
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
```

Sous Windows PowerShell, remplacez `cp .env.example .env` par `copy .env.example .env` et `touch database/database.sqlite` par `New-Item database\database.sqlite -ItemType File`.

Ouvrez ensuite `.env` et vérifiez ces lignes :

```
DB_CONNECTION=sqlite
ADMIN_EMAIL=admin@taskly.local
ADMIN_PASSWORD=choisis-un-mot-de-passe
```

Puis construisez la base et lancez le serveur :

```bash
php artisan migrate --seed
php artisan serve
```

L'API répond sur `http://127.0.0.1:8000/api`. Le fichier `.env` contient des secrets : ne l'envoyez jamais sur GitHub.

### Comptes de test

En environnement `local` uniquement, le seeder crée trois comptes avec le mot de passe `password` :

| Rôle | E-mail |
| --- | --- |
| admin | `dev-admin@taskly.local` |
| chef | `dev-chef@taskly.local` |
| membre | `dev-membre@taskly.local` |

Le premier administrateur est celui défini par `ADMIN_EMAIL` et `ADMIN_PASSWORD`. En production, les comptes de test ne sont pas créés.

## Frontend

Le dossier `frontend/` contient **12 écrans** réalisés à partir des maquettes Figma : accueil (scène 3D), connexion, inscription, tableau de bord, tableau Kanban (glisser-déposer, filtres), détail d'une tâche, administration des membres, gestion des colonnes, création de projet, administration des projets, profil et notifications.

- Pages statiques, sans framework ni outil de build ; ouvrez `frontend/index.html` ou servez le dossier avec n'importe quel serveur statique.
- Interface responsive (le tableau passe de 4 colonnes à 2 puis 1 ; menu latéral coulissant sous 992 px).
- Protection XSS (`esc()` avant toute insertion HTML), accessibilité (`aria-label`, `prefers-reduced-motion`).
- **État actuel** : les écrans lisent et écrivent dans le `localStorage` (clés `taskly.*`) avec des données de démonstration (projet « devWeb », 4 colonnes). Le client `js/api.js` (Auth, `apiFetch()`, `TasklyFmt`) est prêt, mais le branchement des écrans sur l'API reste à réaliser.
- Le jeu de démonstration comporte 4 colonnes, alors que l'API en crée 3 par défaut : l'alignement fait partie du raccordement.

## Tests

Les scripts de test de l'API sont dans `backend/tests/api`. Le serveur doit tourner (`php artisan serve`) et la base doit être fraîche (`php artisan migrate:fresh --seed`, **en local uniquement**).

```powershell
powershell -ExecutionPolicy Bypass -File .\tests\api\test_api.ps1
powershell -ExecutionPolicy Bypass -File .\tests\api\test_devb_recette.ps1
```

| Test | Portée | Résultat |
| --- | --- | --- |
| `test_api.ps1` | 46 contrôles : authentification, administration, projets, tâches, notifications, droits par rôle | Vert sur SQLite et MySQL |
| `test_devb_recette.ps1` | 11 contrôles : dates de projet, priorité, notifications, cohérence tâche-colonne-projet | Vert sur SQLite et MySQL |
| Tests croisés A et B | 14 scénarios (notifications, refus 403 et 422) | Conformes |
| Copie neuve de `main` | Clone, dépendances, `migrate --seed` | 17 migrations, 3 rôles, 4 utilisateurs |
| Production simulée | `APP_ENV=production`, `migrate --force` | 3 rôles, 1 seul utilisateur |

Chaque ligne affiche `OK` ou `ECHEC`, et le script se termine par un bilan. Un seul `ECHEC` bloque la fusion. La connexion est limitée à 5 tentatives par minute : en cas d'erreur 429, attendez une minute.

## Déploiement

La procédure complète (prérequis, base MySQL, variables du `.env`, vérifications, mise à jour, dépannage) est dans la fiche de déploiement. En résumé, sur un serveur vide (racine web : dossier `public`, base MySQL vide en `utf8mb4`, utilisateur autorisé à créer des triggers et des vues) :

```bash
composer install --no-dev --optimize-autoloader
cp .env.example .env
# renseigner le .env : APP_ENV=production, APP_DEBUG=false,
# accès MySQL, ADMIN_EMAIL, ADMIN_PASSWORD
php artisan key:generate
php artisan migrate --seed --force
```

**Vérifications après installation** : 17 tables présentes, 3 rôles, un seul utilisateur (l'administrateur), connexion de l'administrateur qui renvoie un token, profil en 200 avec token et 401 sans.

**Mise à jour** : récupérer `main`, `composer install --no-dev --optimize-autoloader`, puis `php artisan migrate --force`.

**À ne jamais faire en production**

| Interdit | Raison |
| --- | --- |
| `migrate:fresh`, `migrate:refresh`, `db:wipe` | Effacent toutes les données |
| `APP_DEBUG=true` | Expose des informations internes |
| Versionner `.env` | Contient des secrets |
| Régénérer la clé de l'application après la mise en service | Invalide les données chiffrées |
| Créer ou modifier des tables à la main | La base ne se définit que par les migrations |
| Exécuter les seeders de test | Créeraient des comptes connus de tous |

## Organisation du travail et règles Git

**Répartition**

| Rôle | Périmètre |
| --- | --- |
| Dev A | Authentification, profil, rôles, administration, notifications (lecture), tableau de bord, seeders, tests de l'API |
| Dev B | Projets, colonnes, tâches, assignation, commentaires, Policies, service de création des notifications |
| DBA | Conception du schéma, exécution des migrations en production |
| Frontend | 12 écrans HTML/Bootstrap/JavaScript, client API `api.js` |

**Règles**

- La base se définit **uniquement par les migrations**. On ne modifie jamais une migration déjà poussée : tout changement de structure passe par une nouvelle migration.
- Dev A pousse ses migrations avant Dev B (les clés étrangères de B pointent vers les tables de A).
- `routes/api.php` est découpé en deux zones : chacun ne modifie que la sienne.
- Une branche par livraison (`feature/devA-...`, `feature/devB-...`), fusionnée dans `develop` par Pull Request. `develop` est le point d'échange ; `main` reçoit les versions validées.
- Avant de fusionner, relire les fichiers modifiés et vérifier qu'aucun fichier de l'autre développeur n'est touché.
- Ne jamais forcer un push. Ne jamais commiter `.env` ni `database.sqlite`.
- Tester sur SQLite **et** sur MySQL, et vérifier sur une copie neuve du dépôt avant de livrer.

## Limites connues et perspectives

**Limites**

- Frontend non branché sur l'API (données de démonstration en `localStorage`).
- Pas de tests PHPUnit : les vérifications reposent sur des scripts.
- Tokens à durée fixe sans renouvellement ; limitation de connexion simple.
- Pas de réinitialisation du mot de passe par e-mail ni de vérification d'adresse.
- Tests MySQL réalisés sur XAMPP uniquement.
- API non versionnée (pas de préfixe `/v1`).

**Perspectives**

1. Brancher les écrans sur l'API (connexion, profil, tableau en priorité) et aligner les colonnes.
2. Ajouter PHPUnit exécuté automatiquement à chaque push.
3. Stocker le token dans un cookie HttpOnly, ajouter la réinitialisation du mot de passe et le versionnement de l'API.
4. Exploiter l'API pour une application mobile.

## Équipe

Réalisé par **SABSIBO Naama**, **TAZROUTI Imane**, **SANDOUBI Houda**, **ATIF Malak** et **ESSALHI Ilyas**.
Encadré par **Mme LAZAR Hajar**.

École Nationale des Sciences Appliquées / CCN-2, décembre 2026.
