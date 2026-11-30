FROM node:24-bookworm-slim AS base
WORKDIR /home/meada/projetos/orbit
COPY app/package.json app/package-lock.json ./
COPY app/apps/api/package.json apps/api/package.json
COPY app/apps/web/package.json apps/web/package.json
RUN npm ci
COPY app/ .
RUN mkdir -p /data/config /data/backups && chown -R node:node /data

FROM base AS api
ENV HOME=/tmp CODEX_HOME=/tmp/codex
USER node
CMD ["npm", "run", "dev", "-w", "apps/api"]

FROM base AS web
ARG ORBIT_API_PROXY_URL=http://api:4000
ARG THEME=light
ARG ORBIT_PRODUCT=gastro-oceanica
ARG ORBIT_PRODUCT_NAME=Gastro-Oceanica
ENV ORBIT_API_PROXY_URL=${ORBIT_API_PROXY_URL} \
    THEME=${THEME} \
    ORBIT_PRODUCT=${ORBIT_PRODUCT} \
    NEXT_PUBLIC_ORBIT_THEME=${THEME} \
    NEXT_PUBLIC_ORBIT_PRODUCT_NAME=${ORBIT_PRODUCT_NAME} \
    WEB_HOSTNAME=0.0.0.0 \
    PORT=3000
USER node
CMD ["npm", "run", "dev:turbopack", "-w", "apps/web"]
