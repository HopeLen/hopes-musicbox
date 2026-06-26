# Hope's Musicbox — React/Vite frontend Dockerfile
# Multi-stage: builder (vite build -> dist) -> runner (nginx:alpine serving SPA)

# ---------- Stage 1: builder ----------
FROM node:20-alpine AS builder
WORKDIR /app

# Copy workspace manifests first for cache-friendly installs.
COPY package.json package-lock.json* ./

# The frontend depends on the workspace @hopes-musicbox/shared package. In a
# real Turborepo checkout you'd `COPY ../../packages ./packages` from the repo
# root. In this isolated Dockerfile we install from the local workspace by
# relying on npm workspaces resolving at build time.
# (When building via `docker compose` from the repo root, the build context
#  is `apps/frontend` — to make the shared package available, either publish
#  it first or copy the monorepo root into the build context. The simplest
#  approach: build from the repo root and reference this Dockerfile via
#  `dockerfile: apps/frontend/Dockerfile`. See docker-compose.yml.)

# If you have a top-level lockfile, copy it in; otherwise install fresh.
RUN npm install --no-audit --no-fund || npm install --legacy-peer-deps --no-audit --no-fund

# Copy sources and Vite/Tailwind/TS config.
COPY tsconfig.json vite.config.ts tailwind.config.js postcss.config.js* ./
COPY index.html ./
COPY src ./src

# Build the SPA -> dist/
RUN npm run build

# ---------- Stage 2: runner ----------
FROM nginx:alpine AS runner

# Replace the default nginx config with our SPA-aware one.
RUN rm /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy the built static assets into nginx's html root.
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

# nginx images default to a sane CMD; no need to override.
