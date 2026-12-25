# Architecture du DEVOPS du projet

Les elements implementes dans ce projet sont les suivants:

1. Push GitHub : déclenchement automatique du pipeline
2. Gitleaks : détection des secrets dans le dépôt.
3. Checkov : analyse de la configuration Terraform.
4. Node.js : installation des dépendances et exécution des tests.
5. Docker : construction de l'image de l'application.
6. Trivy : analyse des vulnérabilités de l'image.
7. Security Gate : arrêt du pipeline si un contrôle obligatoire échoue.
8. Docker Hub : publication de l'image uniquement après validation

## Dockeriser le projet et le mettre en production avec le serveur nginx

Build le projet :
_docker build -t receiptforge:1.0.0 ._

cette commande

- Télécharge l'image Node.js.
- Installe les dépendances.
- Exécute npm run build.
- Copie les fichiers compilés dans l'image Nginx.

Executer le contenaire:
docker run -d \
 --name receiptforge \
 -p 3000:80 \
 --restart unless-stopped \
 receiptforge:1.0.0

ou
_docker run -d --name receiptforge -p 3000:80 --restart unless-stopped receiptforge:1.0.0_

L'application est accessible a l'adresse http://localhost:3000

descriptions
-d Exécution en arrière-plan
--name receiptforge Nom du conteneur
-p 3000:80 Port 3000 de l'hôte vers le port 80 du conteneur
--restart unless-stopped Redémarrage automatique sauf arrêt volontaire

consulter les logs
_docker logs -f receiptforge_

Vérifier que Nginx fonctionne
_docker exec receiptforge nginx -t_

### Création du pipeline DevSecOps CICD

le lien .github/workflows/devsecops.yml

le devsecops.yml comprend 5 jobs :

- Quality & Tests : TypeScript, Vitest et compilation (Objectif :Qualité du code et tests).
- Dependency Security : analyse de la vulnerabilite des dépendances avec npm audit.
- Security : détection des secrets avec Gitleaks et analyse la configuration de Terraform avec Checkov.
- Docker Security : construction de l'image et analyse de la vulnerabilite de l'image avec Trivy.
- Publish : publication de l'image sur Docker Hub uniquement si toutes les vérifications réussissent.

Ainsi,

**Gitleaks**

- Analyse les secrets potentiellement exposés dans le code et l'historique Git (tokens, clés API, mots de passe).
- Utilise fetch-depth: 0 pour récupérer l'historique Git complet.
- Fait échouer le job lorsqu'il détecte des secrets selon sa configuration.

**Checkov**

- Analyse les configurations Infrastructure as Code (IaC), notamment les fichiers Terraform présents dans le dépôt.
- Recherche les mauvaises configurations de sécurité.
- soft_fail: false permet de faire échouer le job lorsqu'une vérification échoue.

**Trivy**

- recherche les vulnérabilités élevées et critiques
- Si les vérifications réussissent, l'image est publiée sur Docker Hub

**Points mportants**

- Gitleaks bloque le pipeline si des secrets sont détectés.
- Checkov bloque le pipeline si les configurations Terraform présentent des problèmes de sécurité. Il faut naturellement avoir des fichiers Terraform dans le dépôt pour que cette analyse soit utile.
- npm audit bloque le pipeline sur les vulnérabilités de niveau HIGH ou CRITICAL.
- Trivy bloque le pipeline sur les vulnérabilités HIGH ou CRITICAL disposant d'un correctif.
- Docker Hub reçoit les images uniquement lorsque tous les jobs précédents réussissent.

#### Creation du fichier de l'infrastructure du code terraform

Ici, j'utilise Terraform pour déployer et gérer ton conteneur Docker localement, sans AWS ni autre serveur cloud car je n'ai pas encore acheté le serveur

J'utilise le provider officiel du registre Terraform kreuzwerker/docker, qui permet de gérer les images et les conteneurs Docker

- vérifier que Docker fonctionne

_docker info_

- accéder au dossier Terraform

_cd terraform_

- initialiser Terraform

_terraform init_

- vérifier la configuration

_terraform fmt_
_terraform validate_

- prévisualiser les changements

_terraform plan_

- déployer le conteneur

_terraform apply_

Terraform construira l'image Docker et créera le conteneur.
L'application sera accessible sur le localhost http://localhost:3000

- Pour supprimer le conteneur géré par Terraform :

_terraform destroy_

##### Structure du deployement du projet

receiptforge/
│
├── .github/
│ └── workflows/
│ └── devsecops.yml
│
├── terraform/
│ └── main.tf
│
├── src/
├── public/
│
├── Dockerfile
├── .dockerignore
├── nginx.conf
├── .gitignore
│
├── package.json
├── package-lock.json
└── vite.config.ts
