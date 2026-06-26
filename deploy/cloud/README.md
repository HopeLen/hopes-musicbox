# Deploying Hope's Musicbox to the Cloud

Can't self-host on a home lab? No problem. The app ships as a single Docker
container with everything bundled (ffmpeg + yt-dlp), so it runs on any cloud
platform that gives you **persistent storage** + **Docker**. Here are the best
options, ranked by ease and cost.

---

## TL;DR — which should I pick?

| Platform | Cost | Difficulty | Why |
|---|---|---|---|
| **[Fly.io](#option-a-flyio--recommended-free-tier)** | **Free** tier (then ~$2/mo) | Easy | Persistent volumes, Docker, free HTTPS, no timeouts. **Best fit.** |
| **[Oracle Cloud VPS](#option-c-vps--cheapest-long-term)** | **Free** forever | Medium | Always-free ARM VM (24GB RAM!), run Docker Compose directly |
| **[Railway](#option-b-railway--easiest-paid)** | ~$5/mo | Easiest | Git push → deployed. Managed Postgres plugin |
| **[Hetzner / DO VPS](#option-c-vps--cheapest-long-term)** | ~€4/mo | Medium | Cheap VPS, full control, Docker Compose |

**If you want zero cost**: Fly.io free tier or Oracle Cloud free tier.
**If you want zero effort**: Railway.
**If you want full control + cheap**: Hetzner VPS + Docker Compose.

---

## What's in the Docker image

The `Dockerfile` (repo root) bundles:

- **Next.js standalone** — the entire app in a minimal Node.js image
- **ffmpeg** — for YouTube import transcoding + demo audio generation
- **yt-dlp** — for YouTube downloads
- **Prisma CLI** — runs `prisma db push` on boot to create/migrate the DB

All persistent data lives in `/app/data` inside the container:
- `custom.db` — the SQLite database
- `audio/` — uploaded/imported audio files
- `artwork/` — cover-art images

**You must mount a persistent volume at `/app/data`** — otherwise everything is
lost on restart.

---

## Option A: Fly.io — recommended (free tier)

Fly.io is the best fit: persistent volumes, Docker support, automatic HTTPS,
no serverless timeouts (so YouTube downloads work), and a generous free tier.

### Steps

```bash
# 1. Install the Fly CLI
curl -L https://fly.io/install.sh | sh

# 2. Sign up + log in
fly auth signup   # or: fly auth login

# 3. Clone your repo
git clone <your-repo> hopes-musicbox
cd hopes-musicbox

# 4. Launch the app (creates the Fly app + reads fly.toml)
fly launch --no-deploy
#   - Choose a region near you
#   - Say YES to "create a volume" if prompted

# 5. Create a 1GB persistent volume (if not created in step 4)
fly volumes create musicbox_data --size 1

# 6. Set your secrets
fly secrets set MUSICBOX_ADMIN_PASSWORD="your-strong-password"
fly secrets set MUSICBOX_JWT_SECRET="$(openssl rand -hex 32)"

# 7. Deploy!
fly deploy

# 8. Open it
fly open
```

Your app is now at `https://hopes-musicbox.fly.dev` (or whatever name you chose).

### Why Fly.io works for this app

| Requirement | Fly.io | Vercel/Netlify |
|---|---|---|
| Persistent filesystem (audio files) | ✅ volumes | ❌ ephemeral |
| ffmpeg / yt-dlp | ✅ Docker | ❌ not installable |
| Long requests (YouTube download 30s+) | ✅ no timeout | ❌ 10-60s timeout |
| SQLite | ✅ on volume | ❌ ephemeral |
| Automatic HTTPS | ✅ | ✅ |

### Managing your data

```bash
# SSH into the running container
fly ssh console

# Check the data dir
ls /app/data/

# Back up the whole library (DB + audio + art) to your machine
fly ssh sftp get /app/data ./musicbox-backup
```

### Scaling notes

- The free tier gives you ~3 shared-CPU VMs. One is plenty for personal use.
- `auto_stop_machines = true` pauses the VM when idle (saves free-tier
  allowance). It wakes in ~1s on the next request.
- If your library grows past 1GB, resize the volume:
  `fly volumes extend musicbox_data --size 5`

---

## Option B: Railway — easiest (paid)

Railway is the simplest "git push → deployed" experience. ~$5/mo after the
free trial.

### Steps

1. Push your repo to GitHub.
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub.
3. Railway auto-detects the `Dockerfile` and builds it.
4. Add a **persistent volume**: Settings → Volumes → add `/app/data`.
5. Set variables:
   - `MUSICBOX_ADMIN_PASSWORD` = your password
   - `MUSICBOX_JWT_SECRET` = a random string
6. Railway gives you a `xxx.up.railway.app` URL with HTTPS automatically.

### With PostgreSQL instead of SQLite

If you prefer a managed DB (so you don't depend on the volume):

1. In Railway, add a **PostgreSQL** plugin.
2. Copy the `DATABASE_URL` it gives you.
3. Change `prisma/schema.prisma`: `provider = "postgresql"`.
4. Set the `DATABASE_URL` variable on the app service.
5. Rebuild. The Dockerfile's `prisma db push` will create the tables in Postgres.

---

## Option C: VPS — cheapest long-term

A Virtual Private Server gives you a full Linux box with a public IP. You run
Docker Compose directly — no platform lock-in, full control.

### Best VPS deals

| Provider | Price | Specs | Notes |
|---|---|---|---|
| **[Oracle Cloud Free Tier](https://www.oracle.com/cloud/free/)** | **$0 forever** | 4 ARM cores, 24GB RAM, 200GB disk | Ampere A1 — amazing for free. Must claim quickly (limited). |
| **[Hetzner Cloud](https://www.hetzner.com/cloud)** | **€4/mo** | 2 vCPU, 4GB RAM, 40GB disk | EU-based, excellent value |
| **[DigitalOcean](https://www.digitalocean.com/)** | $4-6/mo | 1 vCPU, 512MB-1GB RAM, 10-25GB | Simple, well-documented |
| **[Vultr](https://www.vultr.com/)** | $2.50/mo | 1 vCPU, 512MB RAM | Cheapest paid option |

> **512MB RAM is tight** for this app (Next.js + ffmpeg + Prisma). 1GB+ is
> comfortable. The Oracle free tier's 24GB is overkill but free.

### Steps (any VPS)

```bash
# 1. Create a VPS (Ubuntu 22.04 or 24.04). SSH in.

# 2. Install Docker + Docker Compose
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# log out + back in for the group to take effect

# 3. Clone your repo
git clone <your-repo> hopes-musicbox
cd hopes-musicbox

# 4. Create your env file
cp deploy/cloud/.env.cloud.example .env.cloud
nano .env.cloud   # set MUSICBOX_ADMIN_PASSWORD + MUSICBOX_JWT_SECRET

# 5. Launch
docker compose -f docker-compose.cloud.yml --env-file .env.cloud up -d --build

# 6. Check it's running
docker compose -f docker-compose.cloud.yml logs -f
```

Your app is at `http://YOUR-VPS-IP:3000`.

### Adding HTTPS (free, with a domain)

If you have a domain:

1. Point an **A record** at your VPS's public IP.
2. Edit `Caddyfile.cloud` — replace `musicbox.example.com` with your domain.
3. Uncomment the `caddy` service in `docker-compose.cloud.yml`.
4. `docker compose -f docker-compose.cloud.yml --env-file .env.cloud up -d`

Caddy obtains + renews a Let's Encrypt certificate automatically. Your app is
now at `https://musicbox.example.com`.

### Without a domain (Cloudflare proxy)

If you don't have a domain but still want HTTPS:

1. Get a free domain (e.g. from [Freenom](https://freenom.com) — or use a
   `.tk`/`.ml`), OR use the VPS IP directly over HTTP (fine for personal use).
2. Alternatively, use **Cloudflare Tunnel** (free) to expose the VPS without
   opening any ports — same as the home-lab design, just on rented hardware:
   ```bash
   docker run -d --name cloudflared --restart unless-stopped \
     cloudflare/cloudflared:latest tunnel --no-autoupdate run \
     --token YOUR_TUNNEL_TOKEN
   ```
   Point the tunnel at `http://musicbox:3000` (put them on the same Docker
   network).

---

## Option D: Vercel — NOT recommended

Vercel is great for typical Next.js apps but **does not work well** for
Hope's Musicbox because:

- ❌ **No persistent filesystem** — uploaded audio files would vanish. You'd
  need to rewrite `src/lib/storage.ts` to use S3/R2/B2 object storage.
- ❌ **No ffmpeg / yt-dlp** — the YouTube import feature is impossible.
- ❌ **10-second timeout** on Hobby plan (60s on Pro) — YouTube downloads of
  long videos would fail.
- ❌ **No SQLite** — the DB is ephemeral. You'd need a managed PostgreSQL
  (Neon, Supabase, etc.).

If you really want Vercel, you'd need to:
1. Set up a managed PostgreSQL (Neon free tier works).
2. Set up object storage (Cloudflare R2 free tier, 10GB).
3. Rewrite `storage.ts` to upload/download from R2 instead of the local FS.
4. Remove the YouTube import feature (or move it to a separate worker).
5. Change the Prisma provider to `postgresql`.

This is a significant rewrite. Use Fly.io or a VPS instead — they run the
exact same code as your local dev, zero changes needed.

---

## Environment variables reference

| Variable | Required? | Default in Docker | Purpose |
|---|---|---|---|
| `MUSICBOX_ADMIN_PASSWORD` | ✅ | — | Your login password (bcrypt-hashed at runtime) |
| `MUSICBOX_JWT_SECRET` | ✅ | — | Signs JWT auth tokens (use `openssl rand -hex 32`) |
| `DATABASE_URL` | optional | `file:/app/data/custom.db` | SQLite path; or `postgresql://...` for Postgres |
| `MUSICBOX_AUDIO_DIR` | optional | `/app/data/audio` | Where audio files are stored |
| `MUSICBOX_ARTWORK_DIR` | optional | `/app/data/artwork` | Where cover art is stored |
| `MUSICBOX_YT_DLP_BIN` | optional | `yt-dlp` | Path to yt-dlp binary (already in PATH in Docker) |
| `MUSICBOX_YT_COOKIES` | optional | (empty) | Path to cookies.txt for YouTube bot-detection workaround |

---

## Backing up your library

Your entire library is the contents of `/app/data` (or your volume mount):

```bash
# On Fly.io
fly ssh sftp get /app/data ./musicbox-backup

# On a VPS (from the host)
tar czf musicbox-backup-$(date +%F).tar.gz ./data/

# Or just copy the Docker volume
docker run --rm -v musicbox_data:/data -v $(pwd):/backup alpine \
  tar czf /backup/musicbox-backup.tar.gz /data
```

The backup contains: the SQLite DB, all audio files, all artwork. Restore by
copying them back to `/app/data` on a fresh deploy.

---

## Updating to a new version

```bash
# Fly.io
git pull
fly deploy

# VPS
git pull
docker compose -f docker-compose.cloud.yml --env-file .env.cloud up -d --build

# Railway
git push   # auto-deploys
```

The `prisma db push` in the Docker CMD applies any schema changes
automatically on boot. Your data (in the volume) is never touched.

---

## Troubleshooting

### "prisma db push" fails on boot

- **SQLite**: make sure the volume is mounted at `/app/data` and is writable.
  Check: `fly ssh console` → `ls -la /app/data/`.
- **PostgreSQL**: make sure `DATABASE_URL` is set correctly and the DB is
  reachable from the container. You also need to change the Prisma provider
  to `postgresql` in `schema.prisma` before building the image.

### YouTube import fails ("bot detection")

This happens on datacenter IPs (most cloud providers). Two fixes:

1. **Use cookies**: export a `cookies.txt` from a browser logged into
   YouTube, upload it to the server, and set `MUSICBOX_YT_COOKIES=/app/data/cookies.txt`.
2. **Accept it**: file uploads still work perfectly; only YouTube import is
   affected. You can always import from YouTube on your laptop and the file
   will be in the cloud library.

### Out of memory (OOM) on large uploads

ffmpeg transcoding can spike memory. If the container gets killed:

- Fly.io: `fly scale memory 1024`
- VPS: edit `docker-compose.cloud.yml`, add `mem_limit: 1g` to the service
- Railway: scale up the RAM in the dashboard

### Port 3000 is already in use (VPS)

Change the host port in `docker-compose.cloud.yml`:
```yaml
ports:
  - "8080:3000"   # expose on host port 8080 instead
```
