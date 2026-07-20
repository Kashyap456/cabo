# Deployment agent guide

This file applies to `deploy/` and complements the root guide.

## Topologies

- Development host (`cabo-dev.kashyap.ch`): host Nginx terminates TLS and serves the built frontend from `/var/www/cabo-dev/current`; `docker-compose.dev.yml` runs backend, PostgreSQL, and Redis; backend binds to `127.0.0.1:4101` by default.
- Production Compose (`docker-compose.prod.yml`): builds an Nginx frontend container and backend container, with PostgreSQL and Redis. The frontend proxies `/api/` and `/ws` internally to `backend:8000`. Host exposure defaults to frontend `127.0.0.1:8080` and backend `127.0.0.1:4001`.
- The backend container applies Alembic migrations before starting Uvicorn.

`deploy/README.md` documents the current manual dev-host deployment. Root `Makefile` contains a separate direct production upload/release flow and should be treated as an operational helper, not a generic local build target.

## Invariants

- Preserve `/api/` path semantics. Axios uses `/api` as its base and calls `/sessions` and `/rooms`.
- Preserve WebSocket upgrade headers and long read/send timeouts for `/ws`.
- Preserve the SPA fallback to `/index.html` for TanStack client routes.
- Backend ports should bind only to loopback unless an explicit architecture change requires public exposure.
- `FORWARDED_ALLOW_IPS` must cover only trusted proxy/container ranges. Do not use `*` casually.
- Do not put real passwords, tokens, host keys, or certificates in tracked files. Compose defaults are development conveniences, not production secrets.
- Named PostgreSQL/Redis volumes contain state. Do not run `down -v`, prune, or replace volumes during deployment unless data deletion is explicitly intended and backed up.
- A static frontend release must use matching `VITE_API_BASE_URL` and `VITE_WS_URL` values for its proxy topology.

## Safe validation

From the repository root, render configurations before deployment:

```bash
docker compose -f docker-compose.dev.yml config
docker compose -f docker-compose.prod.yml config
```

After rollout, verify container health, the public `/health-check`, a normal `/api` request, an upgraded `/ws` connection, and a direct client route refresh. For Nginx changes, run `nginx -t` in the actual host/container context before reload. Use `docker compose ps` and scoped service logs; avoid commands that recreate persistent services unless the change requires it.
