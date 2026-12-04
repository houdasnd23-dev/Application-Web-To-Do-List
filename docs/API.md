# API Taskly

Cette page décrit les 33 routes de l'API : 13 de la partie Dev A (authentification, administration, notifications, tableau de bord) et 20 de la partie Dev B (projets, colonnes, tâches, commentaires).

- Adresse de base en local : `http://127.0.0.1:8000/api`
- Format : JSON dans les deux sens. Envoyer l'en-tête `Accept: application/json` (sans lui, une erreur peut revenir en HTML) et, pour les routes avec un corps, `Content-Type: application/json`.
- Authentification : toutes les routes sont protégées, sauf `POST /register` et `POST /login`. Après une connexion, envoyer le token dans l'en-tête `Authorization: Bearer <token>`.

## Exemple complet

```bash
# 1. Se connecter
curl -X POST http://127.0.0.1:8000/api/login \
  -H "Accept: application/json" -H "Content-Type: application/json" \
  -d '{"email":"dev-chef@taskly.local","password":"password"}'

# 2. Utiliser le token reçu
curl http://127.0.0.1:8000/api/dashboard \
  -H "Accept: application/json" -H "Authorization: Bearer 1|abc..."
```

## Codes de réponse

| Code | Signification | Exemples |
| --- | --- | --- |
| 200 | Succès | Lecture, modification, suppression |
| 201 | Ressource créée | Inscription, création d'un projet, d'une tâche, d'un commentaire |
| 401 | Non authentifié | Token absent, invalide, expiré ou supprimé ; mauvais identifiants au login |
| 403 | Authentifié mais interdit | Rôle insuffisant, projet qui n'est pas le sien, action sur soi-même |
| 404 | Introuvable | Identifiant inexistant, notification d'un autre utilisateur |
| 422 | Données invalides ou action impossible | Champ manquant, rôle inexistant, colonne non vide |
| 429 | Trop de tentatives | Plus de 5 connexions par minute pour un même e-mail et une même adresse IP |

Une erreur 422 de validation renvoie le format standard de Laravel : un champ `message` et un objet `errors` qui liste, pour chaque champ, les problèmes détectés.

## Règles générales

- Le **token expire après 24 heures** (réglable avec la variable `SANCTUM_EXPIRATION`, en minutes). Passé ce délai, une route protégée répond 401 : il faut se reconnecter.
- Les listes d'utilisateurs et de notifications sont **paginées par 15**. La réponse est l'objet de pagination de Laravel : `data` (les éléments), `current_page`, `last_page`, `per_page`, `total`, etc. Pour demander une autre page : `?page=2`.
- Les **rôles** sont `admin`, `chef` et `membre`. L'inscription crée toujours un `membre`, quel que soit le corps de la requête.

## Toutes les routes

| Méthode | Route | Accès | Rôle de la route |
| --- | --- | --- | --- |
| POST | `/register` | Public | Créer un compte |
| POST | `/login` | Public (limité à 5 par minute) | Se connecter |
| POST | `/logout` | Connecté | Se déconnecter |
| GET | `/profile` | Connecté | Lire son profil |
| PUT | `/profile` | Connecté | Modifier son profil |
| GET | `/dashboard` | Connecté | Tableau de bord |
| GET | `/notifications` | Connecté | Lister ses notifications |
| GET | `/notifications/unread-count` | Connecté | Nombre de notifications non lues |
| PATCH | `/notifications/read-all` | Connecté | Tout marquer comme lu |
| PATCH | `/notifications/{id}/read` | Connecté | Marquer une notification comme lue |
| GET | `/users` | admin | Lister les utilisateurs |
| PUT | `/users/{user}/role` | admin | Changer le rôle d'un utilisateur |
| DELETE | `/users/{user}` | admin | Supprimer un utilisateur |
| GET | `/projects` | Connecté | Lister les projets |
| POST | `/projects` | admin ou chef | Créer un projet |
| GET | `/projects/{project}` | Connecté | Lire un projet |
| PUT | `/projects/{project}` | admin ou chef créateur | Modifier un projet |
| DELETE | `/projects/{project}` | admin ou chef créateur | Supprimer un projet |
| POST | `/projects/{project}/columns` | admin ou chef créateur | Ajouter une colonne |
| POST | `/projects/{project}/members` | admin ou chef créateur | Ajouter un membre |
| DELETE | `/projects/{project}/members/{user}` | admin ou chef créateur | Retirer un membre |
| PUT | `/columns/{column}` | admin ou chef créateur | Modifier une colonne |
| DELETE | `/columns/{column}` | admin ou chef créateur | Supprimer une colonne |
| POST | `/columns/{column}/tasks` | admin ou chef du projet | Créer une tâche |
| GET | `/tasks/{task}` | Membre du projet | Lire une tâche |
| PUT | `/tasks/{task}` | admin, chef du projet ou assigné | Modifier une tâche |
| DELETE | `/tasks/{task}` | admin ou chef du projet | Supprimer une tâche |
| PATCH | `/tasks/{task}/assign` | admin ou chef du projet | Assigner une tâche |
| PATCH | `/tasks/{task}/move` | admin, chef du projet ou assigné | Déplacer une tâche |
| GET | `/my-tasks` | Connecté | Lister les tâches qui me sont assignées |
| GET | `/tasks/{task}/comments` | Qui voit la tâche | Lister les commentaires |
| POST | `/tasks/{task}/comments` | Qui voit la tâche | Ajouter un commentaire |
| DELETE | `/comments/{comment}` | admin ou auteur | Supprimer un commentaire |

---

# Partie Dev A

## Authentification et profil

### POST /register

Crée un compte avec le rôle `membre`.

| Champ | Règle |
| --- | --- |
| `name` | Obligatoire, 255 caractères au plus |
| `email` | Obligatoire, adresse valide, unique |
| `password` | Obligatoire, 8 caractères au moins |
| `password_confirmation` | Obligatoire, identique à `password` |

Réponse **201** : `{ "user": { ... avec "role" ... }, "token": "..." }`. Un champ `role_id` envoyé par le client est ignoré.

### POST /login

| Champ | Règle |
| --- | --- |
| `email` | Obligatoire |
| `password` | Obligatoire |

Réponse **200** : `{ "user": { ... avec "role" ... }, "token": "..." }`.
Mauvais identifiants : **401** avec `{ "message": "Identifiants invalides." }`. Au-delà de 5 tentatives par minute pour un même e-mail et une même adresse IP : **429**.

### POST /logout

Supprime le token utilisé pour la requête (les autres tokens de l'utilisateur restent valables). Réponse **200** : `{ "message": "Deconnecte." }`. Le même token donne ensuite 401.

### GET /profile

Réponse **200** : l'utilisateur connecté avec son rôle (`id`, `name`, `email`, `phone`, `avatar`, `role_id`, `role`, ...).

### PUT /profile

Modifie son propre profil. Tous les champs sont optionnels : on n'envoie que ce qui change.

| Champ | Règle |
| --- | --- |
| `name` | Texte, 255 caractères au plus |
| `email` | Adresse valide et unique (son propre e-mail est accepté) |
| `phone` | Texte, 30 caractères au plus, peut être vide |
| `avatar` | Texte, 255 caractères au plus, peut être vide |
| `current_password` | Obligatoire si `password` est envoyé |
| `password` | 8 caractères au moins, avec `password_confirmation` |

Réponse **200** : l'utilisateur mis à jour. Un mauvais `current_password` donne **422** avec `{ "message": "Mot de passe actuel incorrect." }`. Le rôle ne peut pas être modifié par cette route.

## Tableau de bord

### GET /dashboard

Réponse **200** :

```json
{
  "user": { "id": 4, "name": "Test membre", "role": "membre" },
  "unread_notifications": 2,
  "my_projects": 1,
  "my_tasks": 1,
  "my_tasks_by_column": { "En cours": 1 }
}
```

Pour un **admin**, la réponse contient en plus des statistiques globales : `users_total`, `users_by_role` (par exemple `{ "admin": 2, "chef": 1, "membre": 1 }`), `projects_total` et `tasks_total`. Un chef ou un membre ne reçoit jamais ces quatre champs.

## Notifications

Une notification a les champs : `id`, `user_id`, `type`, `message`, `data` (objet libre, par exemple `{ "task_id": 1, "project_id": 1 }`), `read_at` (vide tant qu'elle n'est pas lue), `created_at` et `updated_at`. Les types émis sont `project_added`, `task_created`, `task_assigned` et `comment_added`, ainsi qu'un type pour le changement de statut d'une tâche. Un utilisateur ne voit que ses propres notifications.

### GET /notifications

Liste paginée par 15, de la plus récente à la plus ancienne. Paramètre optionnel : `?unread=1` pour ne garder que les non lues.

### GET /notifications/unread-count

Réponse **200** : `{ "count": 3 }`.

### PATCH /notifications/{id}/read

Marque une notification comme lue. Réponse **200** : la notification, avec `read_at` rempli. Une notification qui n'existe pas ou qui appartient à quelqu'un d'autre donne **404**.

### PATCH /notifications/read-all

Réponse **200** : `{ "message": "Toutes les notifications sont lues." }`.

## Administration des utilisateurs (admin)

Ces trois routes répondent **403** à un chef ou à un membre.

### GET /users

Liste paginée par 15, triée par nom, avec le rôle de chaque utilisateur.

### PUT /users/{user}/role

| Champ | Règle |
| --- | --- |
| `role_id` | Obligatoire, identifiant d'un rôle existant (1 admin, 2 chef, 3 membre avec les données de départ) |

Réponse **200** : l'utilisateur avec son nouveau rôle. Un rôle inexistant donne **422**, un utilisateur inexistant **404**. Un admin ne peut pas modifier **son propre** rôle (**403**).

### DELETE /users/{user}

Supprime l'utilisateur, ses tokens et ses notifications. Réponse **200** : `{ "message": "Utilisateur supprime." }`. Un admin ne peut pas supprimer **son propre** compte (**403**).

---

# Partie Dev B

Les droits décrits ici suivent le plan de répartition :

- **Consulter un projet** : admin, créateur du projet ou membre du projet.
- **Gérer le projet, ses colonnes et ses membres** : admin, ou chef créateur du projet. Le créateur ne peut pas être retiré du projet (422).
- **Créer, supprimer ou assigner une tâche** : admin ou chef du projet. La personne assignée doit être membre du projet (422).
- **Modifier ou déplacer une tâche** : admin, chef du projet ou membre assigné à la tâche.
- **Commentaires** : lire et ajouter pour quiconque voit la tâche, supprimer pour l'admin ou l'auteur.

## Projets

### POST /projects

Réservé aux rôles `admin` et `chef` (un membre reçoit 403).

| Champ | Règle |
| --- | --- |
| `name` | Obligatoire, 255 caractères au plus |
| `description` | Optionnel |
| `start_date` | Optionnel, date |
| `end_date` | Optionnel, date, pas avant `start_date` (sinon 422) |

Réponse **201** : le projet avec ses trois colonnes par défaut (À faire, En cours, Terminé) et ses membres (le créateur en fait partie). Exemple de forme :

```json
{
  "id": 1,
  "name": "Projet test",
  "description": "Test croise",
  "created_by": 3,
  "start_date": "2026-12-01",
  "end_date": "2026-12-31",
  "columns": [
    { "id": 1, "project_id": 1, "name": "À faire", "position": 0 }
  ],
  "members": [
    { "id": 3, "name": "Test chef", "email": "dev-chef@taskly.local" }
  ]
}
```

### GET /projects, GET /projects/{project}, PUT /projects/{project}, DELETE /projects/{project}

Lecture de la liste et d'un projet, modification (`name`, `description`, `start_date`, `end_date`, tous optionnels) et suppression. Un utilisateur qui n'est ni admin, ni créateur, ni membre du projet reçoit **403** sur la lecture.

### POST /projects/{project}/members

| Champ | Règle |
| --- | --- |
| `email` | Obligatoire, e-mail d'un utilisateur existant |

Réponse **201** : la liste des membres du projet. L'utilisateur ajouté reçoit une notification `project_added`.

### DELETE /projects/{project}/members/{user}

Retire un membre. Retirer le créateur du projet donne **422**.

## Colonnes

### POST /projects/{project}/columns

| Champ | Règle |
| --- | --- |
| `name` | Obligatoire, 255 caractères au plus |

### PUT /columns/{column}, DELETE /columns/{column}

Modification du nom, et suppression. Supprimer une colonne qui contient encore des tâches donne **422**.

## Tâches

Une tâche a les champs : `id`, `project_id`, `column_id`, `title`, `description`, `priority` (`moyenne` par défaut), `due_date`, `position`, `assigned_to`, `created_by`, `created_at` et `updated_at`. La colonne qui contient la tâche porte son statut (À faire, En cours, Terminé).

### POST /columns/{column}/tasks

| Champ | Règle |
| --- | --- |
| `title` | Obligatoire, 255 caractères au plus |
| `description` | Optionnel |
| `priority` | Optionnel, `basse`, `moyenne` ou `haute` (`moyenne` par défaut ; une valeur inconnue donne 422) |
| `due_date` | Optionnel, date |
| `assigned_to` | Optionnel, identifiant d'un utilisateur membre du projet (sinon 422) |

Réponse **201** : la tâche. Un membre du projet reçoit une notification `task_created`, et la personne assignée une notification `task_assigned`.

### GET /tasks/{task}, PUT /tasks/{task}, DELETE /tasks/{task}

Lecture, modification (`title`, `description`, `priority` parmi `basse`, `moyenne` ou `haute`, `due_date`, tous optionnels) et suppression.

### PATCH /tasks/{task}/assign

| Champ | Règle |
| --- | --- |
| `assigned_to` | Identifiant d'un utilisateur, ou `null` pour retirer l'assignation. Doit être membre du projet (sinon 422) |

### PATCH /tasks/{task}/move

| Champ | Règle |
| --- | --- |
| `column_id` | Obligatoire, colonne **du même projet** (la colonne d'un autre projet donne 422) |

Réponse **200** : la tâche. Le déplacement envoie une notification de changement de statut au chef.

### GET /my-tasks

Réponse **200** : la liste des tâches assignées à l'utilisateur connecté, chacune avec son `project` (`id`, `name`) et sa `column` (`id`, `name`).

## Commentaires

### GET /tasks/{task}/comments

Réponse **200** : la liste des commentaires de la tâche, chacun avec son auteur (`user` : `id`, `name`).

### POST /tasks/{task}/comments

| Champ | Règle |
| --- | --- |
| `content` | Obligatoire, 2000 caractères au plus |

Réponse **201** : le commentaire. Les personnes concernées (jamais l'auteur lui-même) reçoivent une notification `comment_added`.

### DELETE /comments/{comment}

Réservé à l'admin et à l'auteur du commentaire.
