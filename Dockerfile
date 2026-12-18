# syntax=docker/dockerfile:1

# ---- Build stage ----
FROM node:24-bookworm-slim AS build
WORKDIR /app

RUN npm install -g pnpm@12.29.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

# ---- Runtime stage ----
FROM node:24-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=5879 \
    HOST=0.0.0.0 \
    NITRO_PORT=5879 \
    NITRO_HOST=0.0.0.0 \
    DATA_DIR=/data

RUN apk add --no-cache su-exec

COPY --from=build /app/.output ./.output
COPY --from=build /app/package.json ./package.json
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

RUN mkdir -p /data/videos && chmod +x /usr/local/bin/docker-entrypoint.sh

VOLUME ["/data"]
EXPOSE 5879

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", ".output/server/index.mjs"]
