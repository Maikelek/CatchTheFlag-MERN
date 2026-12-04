# syntax=docker/dockerfile:1
# Build context: ctf_game/  (docker build -f frontend/Dockerfile .)

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --ignore-scripts -w frontend -w shared
COPY shared/ shared/
COPY frontend/ frontend/
RUN npm run build -w frontend

FROM nginx:1.31-alpine
# The API is proxied by nginx, so the browser talks to one origin (no CORS, SameSite cookies work).
ENV BACKEND_UPSTREAM=backend:1245 \
    CLIENT_MAX_BODY_SIZE=25m
# Files in /etc/nginx/templates are rendered with envsubst at start (only the variables above are replaced).
COPY frontend/nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/healthz || exit 1
