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

###### Troubleshoting Errerus critiques et Correction

- trouve un processus et le kill
  _netstat -ano | findstr :3000_
  _taskkill /PID 14820 /F_

remplacer le ID 14820 par celui du processus en cours

- Lenteur et duree longue de la creation de l'image docker par terraform apply
  Build le projet manuellement a la racine du projet avec detail lors de l'execution
  et lancer pendance temps le terraform apply dans le dossier terraform

_docker build --progress=plain -t receiptforge:local ._

une fois le build ressui, terraform execute le container rapidement, qlq secondes.

**Le CICD**

je viens d'obtenir deux erreurs critiques de securite sur:

- Job: qualite du code

6s
Run npm run typecheck

> receiptforge@1.0.0 typecheck
> tsc -b --noEmit false --emitDeclarationOnly false

Error: tsconfig.json(9,35): error TS5096: Option 'allowImportingTsExtensions' can only be used when either 'noEmit' or 'emitDeclarationOnly' is set.
Error: Process completed with exit code 1.

- job: Audit des dependences

zod <4.6.6
Severity: high
Zod can exhaust memory while validating oversized constrained collections - https://github.com/advisories/GHSA-mrhx-c7xc-m3w5
fix available via `npm audit fix --force`
Will install zod@4.6.7, which is a breaking change
node_modules/zod

15 vulnerabilities (6 moderate, 4 high, 5 critical)

To address issues that do not require attention, run:
npm audit fix

To address all issues (including breaking changes), run:
npm audit fix --force
Error: Process completed with exit code 1.

**Resolution**

- Erreur TypeScript

L'option _allowImportingTsExtensions_ du _tsconfig.json_ exige que TypeScript n'émette aucun fichier (_noEmit: true_), alors il faut que le script typecheck passe actuellement _--noEmit false_.

Dnas le fichier package.json, je remplace le script "typecheck" par :
_"typecheck": "tsc --noEmit"_

et j'efface _--emitDeclarationOnly false_ à la fin de cette ligne : ils écrasent le _"noEmit": true_ du tsconfig.json et entrent en conflit avec _"allowImportingTsExtensions": true_.

puis je le teste manuellement en local avec :
_npm run typecheck_

- Erreur des vulnérabilités

Le pipeline lance _npm audit --audit-level=high_, qui échoue car il y a 4 vulnérabilités high et 5 critical, notamment sur zod < 4.6.6 (corrigée dans 4.6.6 / 4.6.7).

je lance le correctif avec :

_npm audit fix_ ou _npm audit fix --force_

ou faire la mise a jour de zod si ca persiste

_npm install zod@latest_
_npm run typecheck_
_npm test_
_npm run build_

ensuite je verifie manuellement que ca marche avant le nouveau push avec :
_npm audit --audit-level=high_

**Vérifier que npm ci, les tests et le build passent en local**

j'exécution exactement la même séquence que le Job 1 sur GitHub Actions pour voir si ca passe :

_npm ci_
_npm run typecheck_
_npm test_
_npm run build_

_npm ci_ échoue sur le conflit _@vitejs/plugin-react / vite@8_, je met à jour le plugin React pour aligner les peer dependencies :
_npm install -D @vitejs/plugin-react@latest_

**Erreur de vulnerbilite de l'image trvouve par Trivy**

026-12-25T16:19:09Z INFO [vuln] Vulnerability scanning is enabled
2026-12-25T16:19:09Z INFO [secret] Secret scanning is enabled
2026-12-25T16:19:09Z INFO [secret] If your scanning is slow, please try '--scanners vuln' to disable secret scanning
2026-12-25T16:19:09Z INFO [secret] Please see https://trivy.dev/docs/v0.77/guide/scanner/secret#recommendation for faster secret detection
2026-12-25T16:19:17Z INFO Detected OS family="alpine" version="3.24.4"
2026-12-25T16:19:17Z INFO [alpine] Detecting vulnerabilities... os_version="3.24" repository="3.24" pkg_num=71
2026-12-25T16:19:17Z INFO Number of language-specific files num=0
2026-12-25T16:19:17Z WARN Using severities from other vendors for some vulnerabilities. Read https://trivy.dev/docs/v0.77/guide/scanner/vulnerability#severity-selection for details.

Report Summary

┌───────────────────────────────────┬────────┬─────────────────┬─────────┐
│ Target │ Type │ Vulnerabilities │ Secrets │
├───────────────────────────────────┼────────┼─────────────────┼─────────┤
│ receiptforge:scan (alpine 3.24.4) │ alpine │ 9 │ - │
└───────────────────────────────────┴────────┴─────────────────┴─────────┘
Legend:

- '-': Not scanned
- '0': Clean (no security findings detected)

**Correction**
Trivy fonctionne parfaitement et a bloqué le pipeline comme prévu à cause de 3 failles HIGH dans les paquets système Alpine de l'image nginx:stable-alpine (busybox, busybox-binsh et ssl_client en version 1.37.0-r31, corrigées dans 1.37.0-r35).

La correction en 1 ligne dans ton Dockerfile

L'image officielle _nginx:stable-alpine_ embarque un paquet busybox qui n'est pas encore à jour. En ajoutant _RUN apk upgrade --no-cache_ dans l'étape production du Dockerfile, Alpine installe immédiatement la version corrigée (_1.37.0-r35_).

Dans Dockerfile, j'ajoute cette ligne juste après _FROM nginx:stable-alpine_ pour mettre à jour les paquets Alpine pour corriger les CVE (ex. busybox) :

_RUN apk update && apk upgrade --no-cache_

Puis je lance le teste de verification en local :
_docker build -t receiptforge:scan ._

_docker run --rm -v //var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest image --severity CRITICAL,HIGH --exit-code 1 --ignore-unfixed receiptforge:scan_

**Correction du DNS dans Docker Desktop sur Windows (pour tes builds locaux)**

1. Ouvre Docker Desktop > Settings (icône engrenage en haut à droite) > Docker Engine.
2. Ajoute la clé "dns" dans le bloc JSON :json
   {
   "dns": ["8.8.8.8", "1.1.1.1"],
   "builder": {
   "gc": {
   "defaultKeepStorage": "20GB",
   "enabled": true
   }
   }
   }

(Conserve tes autres clés existantes et ajoute simplement "dns": ["8.8.8.8", "1.1.1.1"],.)
