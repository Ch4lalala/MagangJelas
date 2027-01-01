FROM node:24-trixie-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build
COPY . .
# Dipasang ke JavaScript halaman saat build, jadi tidak bisa diisi di server
ARG NEXT_PUBLIC_POSTHOG_TOKEN
RUN npm run build

FROM node:24-trixie-slim AS web
WORKDIR /app
# Docker mengisi HOSTNAME dengan nomor container, padahal Next.js membacanya sebagai alamat
ENV NODE_ENV=production HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# Next.js tetap menulis ke sini, walaupun gambarnya tidak diolah
RUN mkdir -p .next/cache && chown node .next/cache
USER node
CMD ["node", "server.js"]

FROM node:24-trixie-slim AS worker
WORKDIR /app
ENV NODE_ENV=production
# pg_dump harus sama atau lebih baru dari versi servernya
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates openssl postgresql-common \
  && /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y \
  && apt-get install -y --no-install-recommends postgresql-client-18 \
  && rm -rf /var/lib/apt/lists/*
COPY --from=rclone/rclone:1 /usr/local/bin/rclone /usr/local/bin/
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY deploy/backup.sh deploy/
COPY drizzle drizzle
COPY src src
USER node
CMD ["node", "src/worker/index.ts"]
