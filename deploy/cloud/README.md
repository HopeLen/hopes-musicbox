# Deploying Hope's Musicbox to the Cloud

Can't self-host on a home lab? No problem. The app ships with **two
Docker-based deployment options**, both runnable on any cloud platform with
persistent storage + Docker.

---

## First: pick your architecture

This repo contains **two implementations** of the same product. You can deploy
either one to the cloud. They have identical features.

### Option 1 — Next.js single container (simplest)

|                |                                                                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **What**       | The Next.js 16 app (API routes + UI in one process), SQLite, all bundled in one Docker image                                             |
| **Files**      | [`Dockerfile`](../../Dockerfile) (repo root), [`fly.toml`](../../fly.toml), [`docker-compose.cloud.yml`](../../docker-compose.cloud.yml) |
| **Containers** | **1** (the Next.js app)                                                                                                                  |
| **Database**   | SQLite (one file on the volume) — or Postgres if you set `DATABASE_URL`                                                                  |
| **Pros**       | Simplest; fewest moving parts; this is the exact code running in the preview sandbox                                                     |
| **Cons**       | Single process; SQLite (fine for one user, less so for many concurrent writers)                                                          |
| **Best for**   | Personal use, fastest setup, free tiers                                                                                                  |

### Option 2 — Express + PostgreSQL stack (the original spec)

|                |                                                                                                                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **What**       | The Turborepo monorepo: separate Express+Prisma API, React+Vite SPA, PostgreSQL 15, Caddy reverse proxy                                                                                                |
| **Files**      | [`deploy/docker-compose.express-cloud.yml`](../docker-compose.express-cloud.yml), [`deploy/apps/api/`](../apps/api/), [`deploy/apps/frontend/`](../apps/frontend/), [`deploy/Caddyfile`](../Caddyfile) |
| **Containers** | **4** (db + backend + frontend + caddy)                                                                                                                                                                |
| **Database**   | PostgreSQL 15 (managed in a container)                                                                                                                                                                 |
| **Pros**       | Matches the architecture you originally specified; separate frontend/backend (scale independently); Postgres is more robust                                                                            |
| **Cons**       | More moving parts; heavier (4 containers); the Express code was ported but not runtime-tested in this sandbox                                                                                          |
| **Best for**   | When you want the production architecture as specced, or expect concurrent access                                                                                                                      |

> **Honest note on Option 2:** the Express backend in `deploy/apps/api/src/index.ts`
> is a faithful ~1,300-line port of the Next.js API routes (same streaming logic,
> same upload/metadata pipeline, same auth). It was written carefully but could
> not be executed in this sandbox (no Docker runtime here), so treat it as
> "should work" rather than "verified working". The Next.js image (Option 1) is
> the verified path.

### Which should I pick?

- **Just want it running, free, now** → Option 1 on Fly.io (5-minute setup)
- **Want the original Express + Postgres architecture** → Option 2 on a VPS
- **Not sure** → Start with Option 1; you can always migrate later (the data
  model + API contract are identical, so the frontend doesn't care which
  backend serves it)

---

## Pick your cloud platform

| Platform                                  | Cost                         | Difficulty | Works with                    |
| ----------------------------------------- | ---------------------------- | ---------- | ----------------------------- |
| **[Fly.io](#flyio)**                      | **Free** tier (~$2/mo after) | Easy       | Option 1 (best fit)           |
| **[VPS](#vps--oracle-free--hetzner--do)** | **Free** (Oracle) or ~€4/mo  | Medium     | **Both** options              |
| **[Railway](#railway)**                   | ~$5/mo                       | Easiest    | Option 1 (+ managed Postgres) |

**Zero cost** → Fly.io free tier, or Oracle Cloud free VPS.
**Zero effort** → Railway.
**Full control + cheap** → Hetzner VPS + Docker Compose.

---

## Option 1: Next.js single container

### What's in the image

The [`Dockerfile`](../../Dockerfile) (repo root) bundles:

- **Next.js standalone** — the entire app in a minimal Node.js image
- **ffmpeg** — for YouTube import transcoding
- **yt-dlp** — for YouTube downloads
- **Prisma CLI** — runs `prisma db push` on boot to create/migrate the DB

All persistent data lives in `/app/data`:

- `custom.db` — the SQLite database
- `audio/` — uploaded/imported audio files
- `artwork/` — cover-art images

### Fly.io

Fly.io is the best fit: persistent volumes, Docker, free HTTPS, no serverless
timeouts (so YouTube downloads work).

```bash
# 1. Install + auth
curl -L https://fly.io/install.sh | sh
fly auth signup

# 2. From the repo root
fly launch --no-deploy      # creates the app + reads fly.toml

# 3. Persistent volume (survives restarts)
fly volumes create musicbox_data --size 1

# 4. Secrets
fly secrets set MUSICBOX_ADMIN_PASSWORD="your-strong-password"
fly secrets set MUSICBOX_JWT_SECRET="$(openssl rand -hex 32)"

# 5. Deploy + open
fly deploy
fly open
```

Your app is at `https://<app-name>.fly.dev`.

### VPS (Oracle / Hetzner / DO)

```bash
# SSH into your VPS, then:
git clone <your-repo> hopes-musicbox && cd hopes-musicbox
cp deploy/cloud/.env.cloud.example .env.cloud
nano .env.cloud   # set MUSICBOX_ADMIN_PASSWORD + MUSICBOX_JWT_SECRET

docker compose -f docker-compose.cloud.yml --env-file .env.cloud up -d --build
```

App is at `http://YOUR-VPS-IP:3000`. For HTTPS, see
[`Caddyfile.cloud`](../../Caddyfile.cloud) + the commented Caddy service in
`docker-compose.cloud.yml`.

### Railway

1. Push to GitHub → Railway → Deploy from GitHub repo.
2. Railway auto-detects the root `Dockerfile`.
3. Add a persistent volume: Settings → Volumes → `/app/data`.
4. Set `MUSICBOX_ADMIN_PASSWORD` + `MUSICBOX_JWT_SECRET` variables.

---

## Option 2: Express + PostgreSQL stack (VPS)

This deploys the full `deploy/` Turborepo stack: PostgreSQL + Express API +
React/Vite SPA + Caddy, as four cooperating containers.

### Prerequisites

- A Linux VPS (Oracle Cloud free tier, Hetzner, DigitalOcean, etc.) with
  Docker + Docker Compose installed:
  ```bash
  curl -fsSL https://get.docker.com | sh
  sudo usermod -aG docker $USER   # log out + back in after
  ```
- (Optional) A domain pointing at the VPS, for automatic HTTPS.

### Steps

```bash
# 1. Clone + enter the deploy/ directory
git clone <your-repo> hopes-musicbox && cd hopes-musicbox/deploy

# 2. Configure environment
cp .env.example .env
nano .env
#   Set:
#     MUSICBOX_ADMIN_PASSWORD = a strong password
#     MUSICBOX_JWT_SECRET     = output of `openssl rand -hex 32`
#     POSTGRES_PASSWORD       = a strong DB password
#     DOMAIN                  = your domain (e.g. musicbox.example.com)
#                               or :80 for plain HTTP (no domain)

# 3. Build + launch all four services
docker compose -f docker-compose.express-cloud.yml --env-file .env up -d --build

# 4. Watch it come up
docker compose -f docker-compose.express-cloud.yml logs -f backend
```

Your app is at:

- `https://<your-domain>` if you set `DOMAIN=musicbox.example.com` (Caddy
  obtains a Let's Encrypt cert automatically)
- `http://<vps-ip>` if you set `DOMAIN=:80` (plain HTTP, for testing)

### What runs

| Service    | Image                         | Port                 | Purpose                              |
| ---------- | ----------------------------- | -------------------- | ------------------------------------ |
| `db`       | `postgres:15-alpine`          | internal only        | PostgreSQL, data in `pg_data` volume |
| `backend`  | builds `deploy/apps/api`      | internal `:8080`     | Express + Prisma + ffmpeg + yt-dlp   |
| `frontend` | builds `deploy/apps/frontend` | internal `:80`       | nginx serving the Vite SPA           |
| `caddy`    | `caddy:alpine`                | `:80`, `:443` public | Reverse proxy + auto HTTPS           |

All persistent data lives in named volumes (`pg_data`, `audio_data`,
`artwork_data`) — survives restarts and redeploys.

### Express stack on managed platforms (Fly.io / Railway)

The `docker-compose.express-cloud.yml` is designed for a VPS where one host
runs all four containers. On managed platforms:

- **Railway**: create four services (one per compose service), add a Postgres
  plugin instead of the `db` container, set each service's env vars, and point
  the frontend's nginx at the backend's internal hostname.
- **Fly.io**: Fly runs one app = one process. You'd deploy the backend and
  frontend as separate Fly apps, use Fly Postgres for the DB, and put Fly's
  built-in HTTPS in front (no Caddy needed). This is more setup than Option 1
  on Fly — that's why Option 1 is recommended for Fly.io.

For managed platforms, **Option 1 (Next.js single container) is simpler**. Use
Option 2 when you want the Express architecture on a VPS you control.

---

## Environment variables reference

### Required (both options)

| Variable                  | Purpose                                        |
| ------------------------- | ---------------------------------------------- |
| `MUSICBOX_ADMIN_PASSWORD` | Your login password (bcrypt-hashed at runtime) |
| `MUSICBOX_JWT_SECRET`     | Signs JWT auth tokens (`openssl rand -hex 32`) |

### Option 1 (Next.js) — optional

| Variable               | Default in Docker          | Purpose                                                  |
| ---------------------- | -------------------------- | -------------------------------------------------------- |
| `DATABASE_URL`         | `file:/app/data/custom.db` | SQLite path; or `postgresql://...` for Postgres          |
| `MUSICBOX_AUDIO_DIR`   | `/app/data/audio`          | Audio file storage                                       |
| `MUSICBOX_ARTWORK_DIR` | `/app/data/artwork`        | Cover-art storage                                        |
| `MUSICBOX_YT_COOKIES`  | (empty)                    | Path to cookies.txt for YouTube bot-detection workaround |

### Option 2 (Express) — additional

| Variable                                            | Purpose                                                    |
| --------------------------------------------------- | ---------------------------------------------------------- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | PostgreSQL credentials                                     |
| `DOMAIN`                                            | Your domain (for Caddy auto-HTTPS) or `:80` for plain HTTP |

---

## Backing up your library

### Option 1 (Next.js, single volume at `/app/data`)

```bash
# Fly.io
fly ssh sftp get /app/data ./musicbox-backup

# VPS (Docker volume named musicbox_data)
docker run --rm -v musicbox_data:/data -v $(pwd):/backup alpine \
  tar czf /backup/musicbox-backup.tar.gz /data
```

### Option 2 (Express, separate volumes)

```bash
# On the VPS — back up DB, audio, artwork together
docker run --rm \
  -v pg_data:/pg -v audio_data:/audio -v artwork_data:/artwork \
  -v $(pwd):/backup alpine \
  tar czf /backup/musicbox-backup.tar.gz /pg /audio /artwork

# Or dump Postgres to SQL (smaller, portable)
docker compose -f docker-compose.express-cloud.yml exec db \
  pg_dump -U $POSTGRES_USER $POSTGRES_DB > backup.sql
```

---

## Updating to a new version

```bash
# Option 1 — Fly.io
git pull && fly deploy

# Option 1 — VPS
git pull && docker compose -f docker-compose.cloud.yml --env-file .env.cloud up -d --build

# Option 2 — VPS
cd deploy
git pull && docker compose -f docker-compose.express-cloud.yml --env-file .env up -d --build
```

Both options run `prisma db push` on boot, applying any schema changes
automatically. Your data (in volumes) is never touched.

---

## Why not Vercel / Netlify?

Vercel is great for typical Next.js apps but **does not work** for Hope's
Musicbox:

- ❌ **No persistent filesystem** — uploaded audio would vanish (would need
  S3/R2 rewrite of `storage.ts`)
- ❌ **No ffmpeg / yt-dlp** — YouTube import impossible
- ❌ **10-60s timeout** — YouTube downloads of long videos would fail
- ❌ **No SQLite** — DB is ephemeral (would need managed Postgres)

Fly.io and VPS platforms don't have these limitations — they run the exact
Docker image with persistent storage that survives restarts.

---

## Troubleshooting

### `prisma db push` fails on boot

- **SQLite (Option 1)**: ensure the volume is mounted at `/app/data` and
  writable. `fly ssh console` → `ls -la /app/data/`.
- **PostgreSQL (Option 2)**: ensure `DATABASE_URL` is correct + the `db`
  service is healthy before the backend starts (compose handles this with
  `depends_on: condition: service_healthy`).

### YouTube import fails ("bot detection")

Common on datacenter IPs. Fixes:

1. Export a `cookies.txt` from a logged-in browser, upload to the server,
   set `MUSICBOX_YT_COOKIES=/app/data/cookies.txt` (Option 1) or mount it
   into the backend container (Option 2).
2. Or just upload files instead — file uploads always work.

### Out of memory on large uploads

ffmpeg transcoding spikes memory. If the container gets killed:

- **Fly.io**: `fly scale memory 1024`
- **VPS**: add `mem_limit: 1g` to the service in the compose file

### Port already in use (VPS)

Change the host port in the compose file: `"8080:3000"` instead of `"3000:3000"`.
