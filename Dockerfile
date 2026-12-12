# syntax=docker/dockerfile:1

ARG NODE_VERSION=22

# ---- base ----
FROM node:${NODE_VERSION}-bookworm-slim AS base
WORKDIR /app

# ---- runtime-base: latest Debian security fixes, and Node without npm, corepack and yarn ----
FROM base AS runtime-base
RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get upgrade -y --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
    /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-*

# ---- rds-ca: trust bundle for TLS connections to RDS in Mumbai ----
FROM base AS rds-ca
ADD --chmod=0644 https://truststore.pki.rds.amazonaws.com/ap-south-1/ap-south-1-bundle.pem /certs/rds-ca-bundle.pem

# ---- deps: ALL dependencies, used only to build the app (cached until package files change) ----
FROM base AS deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# ---- migrator-deps: only what the migration script imports, at the exact lockfile versions ----
FROM base AS migrator-deps
COPY package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    DRIZZLE_ORM_VERSION="$(node -p "require('./package-lock.json').packages['node_modules/drizzle-orm'].version")" && \
    PG_VERSION="$(node -p "require('./package-lock.json').packages['node_modules/pg'].version")" && \
    printf '{"name":"migrator","private":true}' > package.json && \
    npm install --omit=dev --no-audit --no-fund --save-exact "drizzle-orm@${DRIZZLE_ORM_VERSION}" "pg@${PG_VERSION}"

# ---- builder: compile the app ----
FROM base AS builder
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Placeholder values exist only for this command so that env validation passes
# during the build. They are not stored in the final image; real values are
# supplied when the container starts.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build \
    BETTER_AUTH_SECRET=build-time-placeholder-0000000000000000000 \
    GEMINI_API_KEY=build-placeholder \
    GEMINI_MODEL=build-placeholder \
    npm run build

# ---- migrator: applies database migrations, then exits ----
FROM runtime-base AS migrator
ENV NODE_ENV=production
COPY --from=migrator-deps /app/node_modules ./node_modules
COPY drizzle ./drizzle
COPY scripts/migrate.mjs ./scripts/migrate.mjs
COPY --from=rds-ca /certs ./certs
USER node
CMD ["node", "scripts/migrate.mjs"]

# ---- runner: the production image (kept last so it is the default target) ----
FROM runtime-base AS runner
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN mkdir -p /app/storage && chown node:node /app/storage

COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=rds-ca --chown=node:node /certs ./certs

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]