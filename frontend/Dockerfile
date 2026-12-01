# Builds the static site into /app/dist (URLs come from .env.production);
# deploy/release-frontend.sh copies it to the Nginx web root.
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build
