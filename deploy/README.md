# Hope's Musicbox — Production Self-Hosting Guide

This `deploy/` directory contains the **production reference deployment**
for the original Turborepo + Express + PostgreSQL + Caddy + Cloudflare Tunnel
architecture. The Next.js app in `/src` is a live-preview adaptation; these
files are what you actually use to deploy to a home lab.

> The Docker build contexts are `../apps/api` and `../apps/frontend`, i.e. a
> sibling `apps/` directory next to `deploy/`. If you check this `deploy/`
> folder out as the root of a fresh repo (the Turborepo layout), that's already
> the case. If you're copying it elsewhere, keep `deploy/` next to `apps/`.

## What's in here

```
deploy/
├── docker-compose.yml      # db + backend + frontend + caddy + cloudflared
├── Caddyfile               # auto-HTTPS reverse proxy
├── .env.example            # all required env vars
├── turbo.json              # Turborepo pipeline
├── package.json            # workspace root
├── README.md               # this file
├── apps/
│   ├── api/
│   │   ├── Dockerfile      # multi-stage Node build (tsc + prisma generate)
│   │   ├── package.json    # express, prisma, multer, jwt, music-metadata, ...
│   │   ├── prisma/schema.prisma   # PostgreSQL schema (same models as sandbox)
│   │   └── src/index.ts    # complete Express port of the Next.js API
│   └── frontend/
│       ├── Dockerfile      # vite build -> nginx:alpine
│       ├── nginx.conf      # SPA fallback + /api proxy to backend:8080
│       ├── package.json    # react, zustand, react-router, react-h5-audio-player
│       ├── vite.config.ts
│       ├── tailwind.config.js
│       └── tsconfig.json
└── packages/
    ├── shared/             # @hopes-musicbox/shared — DTO types (matches src/lib/types.ts)
    └── typescript-config/  # @hopes-musicbox/typescript-config — shared tsconfig base
```

## 1. Host prerequisites

On the host machine (your home lab / NUC / mini-PC):

1. Install Docker Engine 24+ and the Docker Compose v2 plugin.
2. Create the on-disk dirs for media + DB:

   ```sh
   sudo mkdir -p /mnt/musicbox/{audio,artwork,db}
   sudo chown -R 1000:1000 /mnt/musicbox
   ```

   (UID 1000 is what the Node and Postgres images run as by default; adjust
   to match your deployment if you've overridden the container user.)

3. Make sure ports 80 and 443 are free on the host (Caddy binds them).

## 2. Configure environment

```sh
cd deploy
cp .env.example .env
$EDITOR .env
```

Set, at minimum:

| Var                                                 | Why                                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------ |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | DB credentials                                                                 |
| `MUSICBOX_ADMIN_PASSWORD`                           | The password the admin UI sends to `/api/auth/login`                           |
| `MUSICBOX_JWT_SECRET`                               | Used to sign JWTs — `openssl rand -hex 48`                                     |
| `CF_TUNNEL_TOKEN`                                   | Cloudflare Tunnel install token (see step 4)                                   |
| `DOMAIN`                                            | The public hostname (informational; Cloudflare Tunnel uses it for DNS routing) |

Also edit `Caddyfile` and replace `hopes-musicbox.mydomain.com` with your real
domain.

## 3. Build & start

```sh
docker compose up -d --build
```

The first build runs `prisma generate` + `tsc` for the API and `vite build`
for the frontend; it'll take a few minutes. Once up:

- DB is reachable only inside the docker network (no host port published).
- The Express API listens on port 8080 inside the network.
- nginx serves the React SPA on port 80 inside the network.
- Caddy fronts the public domain on 80/443 with automatic HTTPS.
- `cloudflared` opens an outbound tunnel to Cloudflare.

## 4. Cloudflare Tunnel setup

This stack uses a Cloudflare Tunnel (rather than router port-forwarding) to
expose your home lab to the internet. From the Cloudflare Zero Trust dashboard:

1. **Networks → Tunnels → Create a tunnel.** Choose `Cloudflared` type.
2. Name it `hopes-musicbox` and copy the install token into `CF_TUNNEL_TOKEN`.
3. Under **Public Hostnames** for the tunnel, add:
   - Subdomain: `hopes-musicbox` (or whatever you want)
   - Domain: `mydomain.com`
   - Service: `http://caddy:80` (the caddy service name on the docker network)
4. Cloudflare creates the DNS CNAME automatically.

> Why `http://caddy:80` and not the public 443? Inside the docker network the
> `cloudflared` and `caddy` containers share `musicbox-net`. The tunnel only
> needs to talk to Caddy, which in turn does the TLS to the outside world.

(If you prefer, you can also run `cloudflared tunnel create` +
`cloudflared tunnel route dns` from a CLI; the container takes the same
token via the env var.)

For TLS between Cloudflare and your origin you have two options:

- **Flexible / Full**: Cloudflare accepts whatever Caddy serves (Caddy's
  automatic Let's Encrypt cert works fine — it just needs to reach Let's
  Encrypt via the tunnel for HTTP-01).
- **Full (strict)** with a Cloudflare Origin CA cert: generate one in the
  dashboard, drop `cert.pem` + `key.pem` into `deploy/caddy-certs/`, uncomment
  the volume in `docker-compose.yml`, and uncomment the `tls` line in
  `Caddyfile`.

## 5. Database migrations

The first time the backend starts it will need its schema applied. Two ways:

- **Quick start (development / first deploy)**: after `docker compose up -d`,

  ```sh
  docker compose exec backend npx prisma db push
  ```

  This syncs the schema to PostgreSQL without generating migration history.

- **Proper migrations**: from `apps/api` on a dev machine,

  ```sh
  npx prisma migrate dev --name init
  ```

  then commit `apps/api/prisma/migrations/` and run
  `docker compose exec backend npx prisma migrate deploy` in production.

## 6. Backups

- **DB**: `docker compose exec db pg_dump -U $POSTGRES_USER $POSTGRES_DB | gzip > backup.sql.gz`
- **Audio + artwork**: copy `/mnt/musicbox/audio` and `/mnt/musicbox/artwork`
  (these are also mounted straight into the backend container).

## 7. Logs / status

```sh
docker compose ps
docker compose logs -f backend
docker compose logs -f caddy
docker compose logs -f cloudflared
```

## 8. Updating

```sh
git pull
docker compose up -d --build
docker compose exec backend npx prisma migrate deploy
```

## 9. Differences from the live Next.js preview

The Next.js app in `/src` of this repo is a single-project adaptation that
exists purely so you can live-preview the UI without a full docker stack.
The production deployment here is a faithful 1:1 port: same Prisma schema,
same shared DTO types, same API endpoints, and — critically — the same
`fs.createReadStream`-based byte-range audio streaming on `/api/songs/:id/stream`.
