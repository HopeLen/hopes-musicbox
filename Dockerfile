# Dockerfile — Hope's Musicbox (Next.js app)
#
# Bundles ffmpeg + yt-dlp so YouTube import works out of the box.
# Uses Next.js standalone output (already enabled in next.config.ts) for a
# minimal production image.
#
# Persistent data lives in /app/data — mount a volume there in production:
#   - SQLite DB:       /app/data/custom.db
#   - Audio files:     /app/data/audio/
#   - Cover artwork:   /app/data/artwork/
#
# Build:  docker build -t hopes-musicbox .
# Run:    docker run -p 3000:3000 -v musicbox_data:/app/data \
#           -e MUSICBOX_ADMIN_PASSWORD=secret -e MUSICBOX_JWT_SECRET=secret \
#           hopes-musicbox

# ──────────────────── Base ────────────────────
FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat

# ──────────────────── Dependencies ────────────────────
FROM base AS deps
RUN apk add --no-cache python3 make g++
WORKDIR /app
COPY package.json ./
# npm install reads package.json; bun.lock is ignored by npm (harmless)
RUN npm install --legacy-peer-deps

# ──────────────────── Build ────────────────────
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Generate the Prisma client (for SQLite by default; change provider in
# prisma/schema.prisma to "postgresql" before building if you want Postgres)
RUN npx prisma generate
# Build Next.js standalone
RUN npm run build

# ──────────────────── Runtime tools ────────────────────
# Separate stage so we can install ffmpeg + yt-dlp cleanly
FROM node:20-alpine AS tools
RUN apk add --no-cache ffmpeg wget ca-certificates
# yt-dlp standalone binary (works on Alpine/musl)
RUN wget -qO /usr/local/bin/yt-dlp \
      https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp \
    && chmod +x /usr/local/bin/yt-dlp

# ──────────────────── Production runner ────────────────────
FROM tools AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

# Next.js standalone server
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

# Prisma — schema + generated client + CLI (for `prisma db push` on boot)
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /app/node_modules/prisma ./node_modules/prisma

# Persistent data directory — mount a volume here in production
RUN mkdir -p /app/data/audio /app/data/artwork
ENV DATABASE_URL=file:/app/data/custom.db
ENV MUSICBOX_AUDIO_DIR=/app/data/audio
ENV MUSICBOX_ARTWORK_DIR=/app/data/artwork

EXPOSE 3000

# Create/migrate the DB schema on boot, then start the server.
# `--skip-generate` because the client is already baked into the image.
CMD ["sh", "-c", "npx prisma db push --skip-generate && node server.js"]
