# Deployment

## GitHub Actions

Pushes to `main` automatically deploy that exact commit to
`https://cabo-dev.kashyap.ch`. The **Deploy development** workflow can also be
run manually with the name of any pushed branch. Production deployments are
started manually from the **Deploy production** workflow and require the full
SHA of a commit on `main` that has already run successfully in development.

To deploy a feature branch from the CLI, run the workflow definition from
`main` and pass the pushed branch name:

```bash
gh workflow run deploy-dev.yml --ref main \
  -f target_branch=codex/waiting-room-first
```

Create `development` and `production` environments in the GitHub repository and
add these environment secrets to both:

- `DROPLET_HOST`: the droplet hostname or IP address
- `DROPLET_USER`: the SSH deployment user (currently `root`)
- `DROPLET_SSH_PRIVATE_KEY`: a private key authorized on the droplet
- `DROPLET_KNOWN_HOSTS`: a pinned `known_hosts` entry for `DROPLET_HOST`

Optionally set the environment variable `DROPLET_SSH_PORT`; it defaults to `22`.
Configure required reviewers on the `production` environment to add an approval
step before GitHub releases a production deployment.

Both workflows run `deploy/scripts/deploy.sh` over SSH. The script:

- accepts development commits reachable from a pushed origin branch
- accepts production commits only when they are contained in `origin/main`
- prevents overlapping deployments to the same environment
- builds and health-checks the backend before publishing the frontend
- publishes frontend assets through a release symlink
- records the active SHA in `/var/www/cabo[-dev]/deployed-commit`

The production deployment intentionally starts only the backend Compose service
with `--no-deps`. The existing production Postgres and Redis containers remain
outside the automated deployment lifecycle for now.

## cabo-dev.kashyap.ch

The dev environment uses host Nginx for TLS/static assets and Docker Compose for
the backend, Postgres, and Redis.

- Checkout: `/var/www/cabo-dev/repo`
- Static root: `/var/www/cabo-dev/current`
- Compose file: `docker-compose.dev.yml`
- Compose project: `cabo_dev`
- Backend bind: `127.0.0.1:4101`
- Nginx site: `/etc/nginx/sites-available/cabo-dev.kashyap.ch`

Deploy a branch:

```bash
cd /var/www/cabo-dev/repo
git fetch origin
git checkout <branch>
git reset --hard origin/<branch>
docker compose -f docker-compose.dev.yml up -d --build

cd frontend
npm ci
VITE_API_BASE_URL=/api VITE_WS_URL= npm exec vite build
sudo rsync -a --delete dist/ /var/www/cabo-dev/current/
```

This manual workflow is retained for troubleshooting. Normal development
deployments should go through GitHub Actions.

The host Nginx virtual hosts are tracked under `deploy/nginx/`. Install a
production proxy change from the production checkout, validate it, and only
then reload Nginx:

```bash
sudo install -m 644 deploy/nginx/cabo.kashyap.ch \
  /etc/nginx/sites-available/cabo.kashyap.ch
sudo nginx -t
sudo systemctl reload nginx
```

Check status:

```bash
curl -fsS https://cabo-dev.kashyap.ch/health-check
docker compose -f /var/www/cabo-dev/repo/docker-compose.dev.yml ps
docker compose -f /var/www/cabo-dev/repo/docker-compose.dev.yml logs -f backend
```
