# Deployment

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

Check status:

```bash
curl -fsS https://cabo-dev.kashyap.ch/health-check
docker compose -f /var/www/cabo-dev/repo/docker-compose.dev.yml ps
docker compose -f /var/www/cabo-dev/repo/docker-compose.dev.yml logs -f backend
```
