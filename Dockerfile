# syntax=docker/dockerfile:1

# ---- Build stage ----
# Debian (glibc) build stage ensures pnpm/esbuild/rolldown native bindings
# resolve cleanly on linux/arm64 (Raspberry Pi) as well as linux/amd64.
# Node 24 LTS >= 24.15 is required by Nuxt 4.7.
FROM node:24-bookworm-slim AS build
WORKDIR /app

RUN npm install -g pnpm@12.29.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

# ---- Runtime stage ----
# The Nitro node-server output is pure JS and Node 24 includes `node:sqlite`
# unflagged, so the smaller Alpine/musl runtime works on arm64 and amd64.
FROM node:24-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=5879 \
    HOST=0.0.0.0 \
    NITRO_PORT=5879 \
    NITRO_HOST=0.0.0.0 \
    DATA_DIR=/data

RUN apk add --no-cache su-exec tzdata

COPY --from=build /app/.output ./.output
COPY --from=build /app/package.json ./package.json
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

RUN mkdir -p /data && chmod +x /usr/local/bin/docker-entrypoint.sh

VOLUME ["/data"]
EXPOSE 5879

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", ".output/server/index.mjs"]
