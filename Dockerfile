# My dockerfile best pratice for this project multi stage (build stage + production stage)

# Stage 1: builder

FROM node:22-alpine AS builder

# Définition du répertoire de travail
WORKDIR /app

# Copie des fichiers de gestion des dépendances
COPY package*.json ./

# Instalation des dependences
RUN npm ci

# Copie des fichiers crees dans le rep du projet /app fixer
COPY . .

# Build du projet et génèration des fichiers statiques dans /app/dist
RUN npm run build



# Stage 2: production avec nginx pour servir les fichiers HTML, CSS et JavaScript en production
FROM nginx:stable-alpine AS production

# Mettre à jour les paquets Alpine pour corriger les CVE (ex. busybox)
RUN apk update && apk upgrade --no-cache

# Suppression de la configuration Nginx par défaut
RUN rm /etc/nginx/conf.d/default.conf

# Copie de ma configuration Nginx
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copie uniquement des fichiers compilés depuis le stage builder
COPY --from=builder /app/dist /usr/share/nginx/html

# Port HTTP a utiliser par nginx
EXPOSE 80


# Démarrage de Nginx au premier plan
CMD ["nginx", "-g", "daemon off;"]
