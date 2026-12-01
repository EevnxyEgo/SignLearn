FROM node:22-alpine

# Patch OS packages that are newer than the base image.
RUN apk upgrade --no-cache

ENV NODE_ENV=production
WORKDIR /app

# --chown keeps the files readable by the non-root user even when the
# checkout has restrictive permissions (e.g. umask 077 on the server).
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=node:node src ./src
COPY --chown=node:node scripts ./scripts

USER node
EXPOSE 4788
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD wget -qO- "http://127.0.0.1:${PORT:-4788}/api/health" > /dev/null || exit 1

CMD ["node", "src/server.js"]
