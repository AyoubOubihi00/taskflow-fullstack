# TaskFlow

TaskFlow est une application web full-stack de gestion de tâches développée avec Spring Boot, Angular et PostgreSQL. Elle permet à chaque utilisateur de gérer ses tâches personnelles depuis une interface moderne et responsive.

## Fonctionnalités

- Inscription, connexion et déconnexion
- Authentification sécurisée avec JWT
- Création, consultation, modification et suppression des tâches (CRUD)
- Tableau de bord avec statistiques et suivi de progression
- Recherche et filtrage des tâches par statut
- Gestion des erreurs et validation des données
- Isolation des données entre les utilisateurs

## Technologies utilisées

| Partie | Technologies |
| --- | --- |
| Backend | Java 21, Spring Boot, Spring Security, Spring Data JPA |
| Frontend | Angular, TypeScript, HTML, CSS |
| Base de données | PostgreSQL, Flyway |
| Sécurité | JWT, BCrypt |
| Tests | JUnit, Mockito, MockMvc |
| Outils | Maven, Docker, Docker Compose, Nginx, Git |

## Architecture

Le backend repose sur une architecture en couches :

- **Controller** : gestion des requêtes HTTP.
- **Service** : logique métier.
- **Repository** : accès aux données.
- **Entity** : représentation des données.
- **DTO** : transfert et validation des données.
- **Security** : authentification et autorisation.

## Installation et démarrage

### Avec Docker

Prérequis : Docker Desktop avec Docker Compose 2.39 ou supérieur.

Depuis la racine du projet, exécuter dans PowerShell :

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Start-TaskFlow.ps1 -Docker
```

Accéder à l'application : http://127.0.0.1:8088

Les trois services (Angular avec Nginx, Spring Boot et PostgreSQL) démarrent automatiquement. Les secrets sont générés automatiquement lors d'une nouvelle installation.

### En mode développement

Prérequis : Java 21, Maven 3.9+, Node.js 22.12+ (version 22.x) et Docker Desktop.

Démarrer le backend et PostgreSQL :

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Start-TaskFlow.ps1
```

Dans un deuxième terminal, démarrer Angular :

```powershell
cd frontend
npm.cmd ci
npm.cmd start
```

- Frontend : http://localhost:4200
- Backend : http://localhost:8080

Arrêter l'application avant de changer de mode de démarrage.

## API REST

| Méthode | Endpoint | Description |
| --- | --- | --- |
| POST | /api/auth/register | Inscription |
| POST | /api/auth/login | Connexion |
| GET | /api/tasks | Récupérer les tâches |
| GET | /api/tasks/{id} | Récupérer une tâche |
| POST | /api/tasks | Créer une tâche |
| PUT | /api/tasks/{id} | Modifier une tâche |
| DELETE | /api/tasks/{id} | Supprimer une tâche |

## Tests

### Frontend

Depuis la racine du dépôt, ces commandes installent les dépendances et lancent les tests Angular sans mode interactif.

```powershell
cd frontend
npm ci
npm test
npm run test:coverage
```

Le rapport HTML de couverture est généré dans `frontend/coverage/taskflow/index.html`.

### Backend

Le backend dispose de 32 tests automatisés couvrant l'authentification, les opérations CRUD, la validation des données et l'isolation des utilisateurs.

```powershell
cd backend
mvn clean test
```

## Sécurité

- Authentification par JWT.
- Hachage des mots de passe avec BCrypt.
- Accès limité aux tâches de l'utilisateur connecté.
- Stockage des secrets en dehors du dépôt Git.
- Backend et base de données non exposés directement en mode Docker.

## Objectif du projet

TaskFlow est un projet personnel réalisé dans le cadre de mon portfolio afin de mettre en pratique mes compétences en développement full-stack, conception d'API REST, sécurité, gestion de bases de données, tests automatisés et conteneurisation avec Docker.
