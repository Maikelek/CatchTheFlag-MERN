# syntax=docker/dockerfile:1
# Build context: ctf_game/  (docker build -f backend/Dockerfile .)

FROM node:25-alpine AS build
WORKDIR /app
# Workspace manifests first, so the dependency layer is cached until they change.
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --omit=dev --ignore-scripts -w backend -w shared && npm cache clean --force
COPY shared/ shared/
COPY backend/ backend/

FROM node:25-alpine
RUN apk add --no-cache tini
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app /app
RUN mkdir -p /app/backend/uploads && chown node:node /app/backend/uploads
WORKDIR /app/backend
USER node
EXPOSE 1245
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||1245)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# tini forwards SIGTERM so server.js can shut down gracefully (finish requests, close the DB pool).
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "server.js"]
