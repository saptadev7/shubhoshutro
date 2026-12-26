# Production deployment — Hostinger KVM 2 + Coolify

Target stack for Shubhoshutro v1:

| Layer | Service |
| --- | --- |
| App server | Hostinger KVM 2 (Ubuntu 24.04, India region) |
| Deploy manager | Coolify (self-hosted, Docker) |
| Database | Neon PostgreSQL (Launch, usage-based) |
| Email | Resend (Free initially) |
| Photo storage | Cloudflare R2 (private bucket) |
| SMS OTP | 2Factor Business OTP (+ DLT registration) |
| DNS / proxy / WAF | Cloudflare Free |
| Backups | Neon restore window + scheduled `pg_dump` → R2 |
| Domain | `https://shubhasutra.com` |

The app ships with a production `Dockerfile` (`output: "standalone"`), a `/api/health` endpoint, a
container entrypoint that runs `pnpm db:migrate` before starting Next.js, and R2 photo storage
with a Postgres fallback for local development.

---

## 1. Cloudflare DNS

1. Add `shubhasutra.com` to Cloudflare and set the registrar's nameservers to the Cloudflare pair.
2. Create proxied records:
   - `A` `@` → VPS IPv4 (and `AAAA` if the VPS has IPv6)
   - `CNAME` `www` → `shubhasutra.com`
3. SSL/TLS mode: **Full (strict)**.
   - Easiest: create a Cloudflare Origin CA certificate for `shubhasutra.com` and `www.shubhasutra.com`,
     then install it in Coolify for the app (Custom SSL Certificate).
   - Alternative: Coolify Let's Encrypt via DNS-01 (Cloudflare API token).
4. Add Resend's domain verification records (DKIM, SPF, DMARC) in Cloudflare DNS — see step 6.
5. Optional: Cloudflare WAF rate-limiting rule on `/login`, `/onboarding`, and auth server actions;
   enable Turnstile (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`).

Keep DNS TTL low (Auto / 5 min) during cutover.

## 2. Provision and harden the VPS

1. Order **Hostinger KVM 2**, **Ubuntu 24.04**, **India** data centre. Note the IPv4 address.
2. Point your SSH key at the server during provisioning. Then on the server:

```bash
# As root
adduser --disabled-password --gecos "" deploy
usermod -aG sudo deploy
mkdir -p /home/deploy/.ssh
# paste your public key into /home/deploy/.ssh/authorized_keys, then:
chown -R deploy:deploy /home/deploy/.ssh
chmod 700 /home/deploy/.ssh && chmod 600 /home/deploy/.ssh/authorized_keys

# SSH hardening
sed -i 's/^#\?PasswordAuthentication .*/PasswordAuthentication no/' /etc/ssh/sshd_config
sed -i 's/^#\?PermitRootLogin .*/PermitRootLogin prohibit-password/' /etc/ssh/sshd_config
systemctl restart ssh

# Firewall: only SSH + HTTP/HTTPS. Coolify's own dashboard is reached via its domain or an SSH tunnel.
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# Automatic security updates
dpkg-reconfigure -plow unattended-upgrades   # or enable unattended-upgrades manually
```

Do **not** open Coolify's port 8000 publicly long-term. Either add a DNS record for the Coolify
dashboard (e.g. `coolify.shubhasutra.com`, proxied by Cloudflare) or reach it via SSH tunnel.

## 3. Install Coolify

```bash
ssh deploy@<VPS_IP>
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash
```

Open the Coolify dashboard (port 8000 on first boot), create the owner account, and finish onboarding.
Keep Coolify updated from **Settings → Updates**.

## 4. Push the repository to GitHub

Coolify deploys from Git.

```bash
git remote add origin git@github.com:<you>/shubhoshutro.git
git push -u origin HEAD
```

Make sure `.env.local` and `.data/` are never committed (they are in `.gitignore`).

## 5. Create the Coolify application

1. **Project** → New Project → Production.
2. Add a resource → **Application** → **Private/Public Git repository** → pick the repo and branch.
3. Build pack: **Dockerfile** (path `Dockerfile`).
4. Port: `3000`. Health check path: `/api/health` (the image also defines a Docker `HEALTHCHECK`).
5. Domain: `https://shubhasutra.com` (and `https://www.shubhasutra.com` redirected to the apex).
6. **Build variables / build args** (inlined by Next.js at build time — changing these requires a rebuild):
   - `NEXT_PUBLIC_APP_URL=https://shubhasutra.com`
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (only if Turnstile is enabled)
7. **Environment variables** (runtime): see the table below.
8. Deploy. The container entrypoint runs `pnpm db:migrate` and then `node server.js`.
   - Set `RUN_DB_MIGRATIONS=false` only if you want to run migrations manually.

### Runtime environment variables

| Variable | Value / notes |
| --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection string. Use the **pooled** URL for the app (`...-pooler...`), with `?sslmode=require`. |
| `AUTH_SECRET` | 64-char hex random string (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). |
| `DEMO_MODE` | `false` |
| `ALLOW_DEMO_OTP_FALLBACK` | leave **unset/false** in production. Without SMS credentials, OTP requests fail closed with `sms_not_configured`. |
| `NEXT_PUBLIC_APP_URL` | `https://shubhasutra.com` (must also be available at build time). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Same OAuth client as the current production app; add the new redirect URI (step 7). |
| `GOOGLE_REDIRECT_URI` | Optional. Defaults to `<NEXT_PUBLIC_APP_URL>/api/auth/google/callback`. |
| `RESEND_API_KEY` | Resend API key scoped for `shubhasutra.com`. |
| `EMAIL_FROM` | `Shubhoshutro <noreply@shubhasutra.com>` |
| `TWOFACTOR_API_KEY` | 2Factor API key (Business OTP). |
| `TWOFACTOR_TEMPLATE_NAME` | Optional template name if your 2Factor account uses one. |
| `GOOGLE_CLOUD_VISION_API_KEY` | Optional photo moderation key. |
| `GOOGLE_MAPS_API_KEY` | Optional geocoding fallback. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Optional Turnstile. |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` | R2 credentials and bucket (step 8). |
| `R2_ENDPOINT` | Optional; defaults to `https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com`. |
| `R2_KEY_PREFIX` | Optional; defaults to `profile-photos`. |
| `BACKUP_R2_PREFIX` | Optional; defaults to `backups/postgres`. |
| `BACKUP_RETENTION_DAYS` | Optional; defaults to `14`. |

Leave `MSG91_*` unset so 2Factor is used. Never put `ADMIN_PHONE` in the runtime env; pass it only
for the one-time bootstrap command.

## 6. Resend (email verification + password reset)

1. In Resend → **Domains** → add `shubhasutra.com`.
2. Add the displayed DKIM/SPF/DMARC records to Cloudflare DNS (all DNS-only / unproxied).
3. Wait for verification, then set `EMAIL_FROM="Shubhoshutro <noreply@shubhasutra.com>"` and redeploy.
4. Remove the stale `shubhoshutro.in` domain from Resend.
5. Test register → verification email → forgot-password → reset link on the new domain.

## 7. Google OAuth

In Google Cloud Console, open the OAuth 2.0 Web client that matches the configured
`GOOGLE_CLIENT_ID`, and add:

```
https://shubhasutra.com/api/auth/google/callback
```

Keep the old `https://shubhoshutro.vercel.app/api/auth/google/callback` temporarily during cutover,
then remove it. If the original Cloud project (`604183331380`) is inaccessible, create a new OAuth
client, update `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` in Coolify, and register the same callback.
Existing Google-linked users stay linked by Google subject id, but note that a **different** client
issues a different subject id — prefer recovering access to the original project if possible.

## 8. Neon (database)

1. Confirm the project is on the **Launch** plan (usage-based). Watch compute hours; idle
   databases can suspend to keep cost down. Set a spend cap / usage alert.
2. Use the **direct** (non-pooled) URL for `pnpm db:migrate`, `pnpm db:bootstrap`, and
   `pnpm backup:db`. Use the pooled URL for the running app if needed.
3. On deploy, `pnpm db:migrate` applies migrations `0000`–`0008` (including `media_objects.object_key`
   and nullable `media_objects.data`).
4. **Never run `pnpm db:seed` in production.**
5. Create the first admin once:

```bash
# from a machine with .env.local pointing at the production DATABASE_URL
ADMIN_PHONE=<mobile> ADMIN_EMAIL=<email> pnpm db:bootstrap
```

## 9. Cloudflare R2 (private profile photos)

1. Cloudflare dashboard → **R2** → create bucket `shubhoshutro-media` (private, no public access).
2. Create an **R2 API token** with Object Read & Write permission scoped to this bucket.
3. Set in Coolify: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`.
4. With those env vars loaded, move existing photos out of Postgres:

```bash
pnpm media:to-r2
```

The script is idempotent, copies every row with `data` set, records `object_key`, and clears
`data`. Re-run it if some rows fail. New uploads go to R2 automatically once configured; if R2 is
not configured, uploads fall back to Postgres (local development only).

Photos remain **private**: they are served only through `/api/media/[id]` after the existing
authorization checks (owner, staff, or member with the right connection/visibility). Deleting a
photo or account also deletes the R2 object.

## 10. 2Factor + DLT (real SMS OTP)

1. Create a **2Factor Business OTP** account and complete KYC.
2. Complete DLT registration (individual/sole proprietor is accepted by several portals; a
   registered company is not strictly required, but PAN/KYC details are). Get:
   - Entity ID
   - Sender ID / header (6 characters)
   - Approved OTP template
3. Copy the 2Factor API key into `TWOFACTOR_API_KEY` (and `TWOFACTOR_TEMPLATE_NAME` if applicable),
   then redeploy.
4. Confirm `DEMO_MODE=false` and `ALLOW_DEMO_OTP_FALLBACK` unset. The app now sends real OTPs and
   refuses to issue a fixed OTP if SMS is misconfigured.
5. End-to-end test: register → onboarding → OTP send/receive/verify → access `/home`.
6. **Note:** OTP currently supports Indian mobile numbers (`+91`). International numbers are not
   enabled in the UI or the 2Factor adapter yet; that is a separate change.

## 11. Backups, monitoring and recovery

### Automated backup to R2

The runtime image includes `pg_dump` 18 (required for Neon's PostgreSQL 18 server).

In Coolify → application → **Scheduled Tasks**, add a daily task:

```
node_modules/.bin/tsx scripts/backup-db-to-r2.ts
```

It dumps the direct `DATABASE_URL` with `pg_dump --format=custom`, uploads to
`R2://<bucket>/backups/postgres/shubhoshutro-<timestamp>.dump`, and prunes archives older than
`BACKUP_RETENTION_DAYS` (default 14).

### Test a restore (required before launch)

```bash
# Using a scratch database or local Postgres, never production:
pg_restore --clean --if-exists --no-owner --dbname "<scratch-or-local-DB-URL>" backup.dump
```

To fetch a backup: Cloudflare R2 dashboard or an authenticated S3 client. Verify table counts and
that a profile/photo loads after restore.

### Monitoring

- **Uptime:** external check on `https://shubhasutra.com/api/health` every 1–5 minutes (expects
  HTTP 200 with `{"ok":true,"db":"ok"}`); alert to email/Telegram.
- **Host:** Coolify container metrics; optionally Uptime Kuma on a separate small host watching
  `/api/health`, disk, RAM, CPU.
- **Neon:** compute/storage usage alerts and spend cap.
- **R2:** storage/operations alerts; bucket is private.
- **Logs:** Coolify application logs (no secrets should be logged).

## 12. Security checklist

- [ ] SSH key auth only; root password login disabled; firewall allows only 22/80/443 publicly.
- [ ] Coolify dashboard behind Cloudflare/SSO or SSH tunnel, not open on port 8000.
- [ ] `DEMO_MODE=false`, `ALLOW_DEMO_OTP_FALLBACK` unset, `ALLOW_PGLITE_IN_PROD` unset.
- [ ] `.env.local` not committed; production secrets exist only in Coolify/Neon/Cloudflare/Resend.
- [ ] Cloudflare proxy ON, SSL Full (strict), origin certificate valid.
- [ ] R2 bucket private; no public bucket URL anywhere in the app.
- [ ] Database backup task ran successfully and a restore was tested.
- [ ] `/api/health` monitored externally.
- [ ] Old Vercel token revoked; old deployment project removed after cutover.

## 13. Cutover order

1. Buy `shubhasutra.com`, configure Cloudflare DNS, and point `A` to the new VPS.
2. Harden the VPS, install Coolify, push the repo to GitHub.
3. Create the Coolify app with build + runtime env vars; deploy to a temporary hostname (for example
   the server IP or `staging.shubhasutra.com`) and test with `DEMO_MODE=false` once 2Factor is ready.
4. Verify Resend domain, Google callback, Neon migrations, and the admin bootstrap.
5. Move existing photos: `pnpm media:to-r2` (needs a machine with production env vars).
6. Run end-to-end smoke: register (email/password), email verification, login, forgot/reset
   password, Google sign-in and account linking, complete onboarding, mobile OTP, photo upload +
   admin approval, profile visibility, chat.
7. Switch Cloudflare DNS for `shubhasutra.com` to the VPS (it may already point there). Keep Vercel
   live for 24–48 hours as fallback.
8. Monitor logs/health for 48 hours, confirm backups, then remove the Vercel project and the stale
   Resend domain.

## 14. Local development

Nothing changes:

```bash
pnpm install
pnpm setup     # local PGlite + demo seed data
pnpm dev
```

Local demo OTP remains `123456` when `DEMO_MODE` is unset/true. R2 is optional locally; without R2
env vars photos are stored in the local PGlite database.
