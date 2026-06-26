# Hope's Musicbox — Express+Prisma backend Dockerfile
# Multi-stage build: builder (tsc + prisma generate) -> runner (runtime image).

# ---------- Stage 1: builder ----------
FROM node:20-alpine AS builder
WORKDIR /app

# Install build-time deps for `music-metadata` / `bcryptjs` (which sometimes
# pulls in optional native bits) — most of these are no-ops on alpine but
# harmless to include.
RUN apk add --no-cache python3 make g++

# Copy workspace manifests first for cache-friendly installs.
COPY package.json package-lock.json* ./
COPY prisma ./prisma

# Install all deps (including devDeps needed by tsc + prisma).
RUN npm install --no-audit --no-fund

# Copy the rest of the source.
COPY tsconfig.json ./
COPY src ./src

# Generate the Prisma client from the bundled schema.
RUN npx prisma generate

# Compile TypeScript -> dist/.
RUN npx tsc

# Prune to production deps for the runner image.
RUN npm prune --omit=dev

# ---------- Stage 2: runner ----------
FROM node:20-alpine AS runner
WORKDIR /app

# tini gives us proper PID-1 signal handling so the process shuts down cleanly
# when `docker compose down` is called. ffmpeg + yt-dlp are needed for the
# YouTube import feature (yt-dlp downloads; ffmpeg transcodes to mp3).
RUN apk add --no-cache tini ffmpeg wget ca-certificates \
    && wget -qO /usr/local/bin/yt-dlp \
       https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp \
    && chmod +x /usr/local/bin/yt-dlp

# Copy built artifacts + production deps + prisma schema (needed at runtime
# so `prisma db push` / `prisma migrate deploy` work inside the container).
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/package.json ./package.json

# Mountpoints for audio + artwork (see docker-compose.yml).
RUN mkdir -p /app/audio /app/artwork

ENV NODE_ENV=production
ENV PORT=8080
ENV MUSICBOX_AUDIO_DIR=/app/audio
ENV MUSICBOX_ARTWORK_DIR=/app/artwork
EXPOSE 8080

# Run the DB migration on boot, then start the server.
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["sh", "-c", "npx prisma db push --skip-generate && node dist/index.js"]
