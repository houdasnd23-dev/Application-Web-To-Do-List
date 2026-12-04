# Taskly

Application web de gestion de projets de type To Do List (Kanban). Elle correspond au projet 5 de la liste des projets PHP : des projets, des colonnes, des tâches assignées aux membres, des commentaires et des notifications.

Ce dépôt contient le **backend** : une API REST en Laravel. L'interface web viendra la consommer.

## Fonctionnalités

- Inscription, connexion par token et gestion du profil.
- Trois rôles : `admin`, `chef` et `membre` (rôle par défaut à l'inscription).
- Administration des utilisateurs (réservée aux admins) : liste, changement de rôle, suppression.
- Projets avec dates de début et de fin, membres et colonnes Kanban (À faire, En cours, Terminé créées par défaut).
- Tâches avec priorité, date limite, assignation et déplacement entre colonnes.
- Commentaires sur les tâches.
- Notifications : ajout à un projet, nouvelle tâche, assignation, changement de statut, nouveau commentaire.
- Tableau de bord (statistiques personnelles, et globales pour l'admin).

## Technologies

- Laravel 13 (PHP) et API REST
- Laravel Sanctum pour l'authentification par token
- SQLite en développement local, MySQL en production

## Structure du dépôt

| Dossier | Contenu |
| --- | --- |
| `backend/` | L'API Laravel (code, migrations, seeders, tests de l'API) |
| `database/` | Dossier réservé à la base de données |
| `frontend/` | Dossier réservé à l'interface (à construire) |

## Prérequis

- PHP 8.3 ou plus, avec l'extension `pdo_sqlite` en local (et `pdo_mysql` en production)
- Composer 2
- Git

## Installation en local

```bash
git clone https://github.com/houdasnd23-dev/Application-Web-To-Do-List.git
cd Application-Web-To-Do-List/backend
git checkout develop
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
```

Sous Windows PowerShell, remplace `cp .env.example .env` par `copy .env.example .env` et `touch database/database.sqlite` par `New-Item database\database.sqlite -ItemType File`.

Ouvre ensuite le fichier `.env` et vérifie ces lignes :

```
DB_CONNECTION=sqlite
ADMIN_EMAIL=admin@taskly.local
ADMIN_PASSWORD=choisis-un-mot-de-passe
```

Puis construis la base et lance le serveur :

```bash
php artisan migrate --seed
php artisan serve
```

L'API répond sur `http://127.0.0.1:8000/api`. Le fichier `.env` contient des secrets : ne l'envoie jamais sur GitHub.

### Comptes de test

En local uniquement (environnement `local`), le seeder crée trois comptes avec le mot de passe `password` :

| Rôle | E-mail |
| --- | --- |
| admin | `dev-admin@taskly.local` |
| chef | `dev-chef@taskly.local` |
| membre | `dev-membre@taskly.local` |

Le premier administrateur est celui défini par `ADMIN_EMAIL` et `ADMIN_PASSWORD`. En production, les comptes de test ne sont pas créés.

## Documentation de l'API

Toutes les routes, leurs champs et leurs réponses sont décrits dans [docs/API.md](docs/API.md).

## Tests

Les scripts de test de l'API sont dans `backend/tests/api`. Le serveur doit tourner (`php artisan serve`) et la base doit être fraîche (`php artisan migrate:fresh --seed`, **en local uniquement**).

```powershell
powershell -ExecutionPolicy Bypass -File .\tests\api\test_api.ps1
powershell -ExecutionPolicy Bypass -File .\tests\api\test_devb_recette.ps1
```

- `test_api.ps1` : 46 contrôles (authentification, administration, projets, tâches, notifications, droits par rôle).
- `test_devb_recette.ps1` : 11 contrôles sur les dates de projet, la priorité, les notifications et la cohérence tâche-colonne.

Chaque ligne affiche `OK` ou `ECHEC`, et le script se termine par un bilan. La connexion est limitée à 5 tentatives par minute : en cas d'erreur 429, attends une minute.

## Règles de travail en équipe

- La base de données se définit **uniquement par les migrations**. On ne modifie jamais une migration déjà poussée : un changement de structure passe par une nouvelle migration.
- `routes/api.php` est découpé en deux zones : chacun ne modifie que la sienne.
- Une branche par livraison (`feature/devA-...`, `feature/devB-...`), fusionnée dans `develop` par Pull Request. `develop` est le point d'échange ; `main` reçoit les versions validées.
- Avant de fusionner, relire les fichiers modifiés et vérifier qu'aucun fichier de l'autre développeur n'est touché.
- Ne jamais commiter `.env` ni `database.sqlite`.

## Déploiement

La procédure complète (prérequis, base MySQL, variables du `.env`, vérifications, mise à jour) est dans la fiche de déploiement. En résumé, sur un serveur vide :

```bash
composer install --no-dev --optimize-autoloader
cp .env.example .env
# renseigner le .env (APP_ENV=production, APP_DEBUG=false, base MySQL, ADMIN_EMAIL, ADMIN_PASSWORD)
php artisan key:generate
php artisan migrate --seed --force
```

N'utilise **jamais** `migrate:fresh`, `migrate:refresh` ni `db:wipe` en production : ces commandes effacent toutes les données.
