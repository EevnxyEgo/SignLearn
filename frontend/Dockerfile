FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Same-origin URLs: the Caddy proxy below forwards both paths.
ARG VITE_API_BASE_URL=/api/v1
ARG VITE_BISINDO_AI_URL=/bisindo-ai
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_BISINDO_AI_URL=$VITE_BISINDO_AI_URL
RUN npm run build

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
