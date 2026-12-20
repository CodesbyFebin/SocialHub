# Hostinger deployment

## Requirements and rationale
Hostinger documents that FFmpeg/codecs require VPS hosting:
- https://www.hostinger.com/support/which-media-compression-and-web-applications-are-supported-at-hostinger/
- https://www.hostinger.com/support/8306612-how-to-use-the-docker-vps-template-at-hostinger/
- https://www.hostinger.com/support/node-js-24-22-1-security-update-on-hostinger-hosting/

The supplied deployment is configured for Docker-based VPS hosting. It has not been deployed onto a live account or tested on Docker in the build environment. Node 24.22.1+ is required, with the base image updated at build time. Shared Web/Cloud plans are not assumed to provide FFmpeg.

1. In hPanel select VPS with Ubuntu Docker template or install Docker Engine and Compose plugin on an authorized VPS. Set DNS A record for a dedicated domain/subdomain to the VPS public address (AAAA only if IPv6 works).
2. Allow TCP 80 and 443 and authorized SSH access; UDP 443 optional. No public port 3000. Make sure ports 80/443 are not occupied by another server. Do not overwrite other hosted sites or DNS.
3. Upload/unzip the deployment archive to a private directory e.g. `~/ai-video-factory`. Use a non-root deployment user with the necessary Docker permissions (Docker group is effectively privileged).
4. Configure:
   ```sh
   cd ~/ai-video-factory
   cp deploy/hostinger.env.example .env
   chmod 600 .env
   openssl rand -hex 32
   nano .env
   ```
   Set DOMAIN to your DNS hostname, **without** https://. Paste the generated value as REGISTRATION_KEY; give it only to approved account creators. Optionally set OPENAI_API_KEY and OPENAI_MODEL using a supported model available to your authorized account. Never commit .env. Do not include keys in client code or deployment ZIP. 
5. Deploy:
   ```sh
   docker compose config --quiet
   docker compose up -d --build --wait
   docker compose ps
   docker compose logs --tail=50 factory caddy
   ```
   Compose brings up the private app and Caddy TLS proxy. DNS and reachability must be correct before a certificate can be issued. Check `https://YOUR_DOMAIN/api/health`, then register with the invitation and render a short sample from an authorized upload.
6. Confirm HTTPS, authorization on every asset/output, real video playback, disk and memory usage. Rotate the invitation on suspected sharing; rotating does not delete existing users.

## Optional GitHub Actions deployment
Create/import a repository under CodesbyFebin if desired. Workflows are supplied, not executed on GitHub here. CI installs real dependencies, runs typed backend/browser tests, security scan, Docker build and uploads the ZIP artifact. The manually triggered Deploy Hostinger VPS workflow runs only on main and uses environment `production`. Configure environment approvals and these repository/environment secrets:
- HOSTINGER_HOST, HOSTINGER_USER
- HOSTINGER_SSH_KEY (restricted deployment credential)
- HOSTINGER_KNOWN_HOSTS (verified public host key; check against administrator-confirmed fingerprint)
Initialize the deployment folder and its .env manually first. The workflow transfers tracked source only and runs Docker Compose --wait; it does not transfer API keys or change DNS. Protect main and the production environment. After deployment also check the public URL and authenticated render flow.

## Persistence, backup and rollback
Docker named volume factory_data contains SQLite, assets and exports. Never use `docker compose down -v` unless intentionally deleting all data. For a consistent backup: stop factory (wait for render), back up its named volume to a private encrypted backup destination, restart; verify restore in an isolated test stack. Protect Caddy volumes too. Retain previous release source and a matching volume backup; roll back by restoring tested source and running Compose; schema changes require a backup/restore plan. Never expose uploaded media or database using a static public folder. Keep OS and Docker patched. Use a single factory replica.
