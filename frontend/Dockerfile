# Web app image, for local development and demos (see docker-compose.yml).
# Stage 1 builds the static site; stage 2 serves it with nginx.

# Capacitor 9 needs Node.js 24 or newer (same as CI).
FROM node:24-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# Vite bakes these into the JavaScript at build time, so changing them needs a
# rebuild (`docker compose build frontend`). The API URL is the one the *browser*
# uses, so it is a localhost address, not the compose service name.
ARG VITE_APP_MODE=api
ARG VITE_API_BASE_URL=http://localhost:8000/api/v1
ENV VITE_APP_MODE=${VITE_APP_MODE} \
    VITE_API_BASE_URL=${VITE_API_BASE_URL}

RUN npm run build


FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
