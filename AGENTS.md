# Cabo agent guide

## What this repository is

Cabo is a real-time, multiplayer implementation of the Cabo card game. The repository is one application with three main areas:

- `frontend/`: React 19, TypeScript, Vite, TanStack Router/Query, Zustand, Tailwind, and a WebSocket client.
- `backend/`: FastAPI, async SQLAlchemy/PostgreSQL, Redis, Alembic, and the authoritative game state machine.
- root/deployment files: Docker Compose topologies, Nginx configuration, and deployment notes.

The normal request path is browser -> `/api` for sessions/lobby operations and browser -> `/ws` for lobby updates and gameplay. PostgreSQL stores sessions, rooms, memberships, and game checkpoints. Redis holds active games, message queues, event streams, connection metadata, and short-lived coordination state.

## Instruction scope

Read the nearest `AGENTS.md` before editing an area. Deeper files refine this guide:

- `backend/AGENTS.md`: backend setup, persistence, API, migrations, and tests.
- `backend/services/AGENTS.md`: game-engine and event-stream invariants.
- `frontend/AGENTS.md`: frontend setup and application conventions.
- `frontend/src/AGENTS.md`: client state and WebSocket protocol invariants.
- `deploy/AGENTS.md`: deployment topology and safe verification.

## Repository map

- `backend/app/main.py`: FastAPI construction, lifespan, shared services, CORS, and health check.
- `backend/app/routers/`: HTTP session/room routes and the `/ws` endpoint.
- `backend/app/models/`: SQLAlchemy models.
- `backend/services/game_manager.py`: pure in-memory game rules and state machine.
- `backend/services/game_orchestrator.py`: Redis-backed message processing, persistence, checkpoints, and event publication.
- `frontend/src/api/`: HTTP hooks plus the WebSocket protocol adapter.
- `frontend/src/stores/`: auth, room/lobby, and gameplay state.
- `frontend/src/components/`: home, waiting-room, and game-table UI.
- `frontend/src/routes/`: TanStack file routes; `routeTree.gen.ts` is generated.
- `docker-compose.dev.yml`: host-served dev frontend with containerized backend/Postgres/Redis.
- `docker-compose.prod.yml`: containerized frontend/backend/Postgres/Redis.
- `deploy/`: host-Nginx development deployment notes and configuration.

## Cross-cutting invariants

- The backend is authoritative for game legality, turn progression, card visibility, scoring, and timeouts. Do not move those decisions into the client.
- Gameplay is a protocol shared by `backend/services/game_manager.py`, `backend/services/game_orchestrator.py`, `backend/app/routers/ws.py`, and `frontend/src/api/game_ws.ts`. When changing a message, event, phase, or payload, search all four areas and update focused tests.
- Keep hidden cards hidden. Checkpoints contain a per-viewer `card_visibility` map; UI convenience must never expose a card the backend has not made visible.
- Session authentication is cookie based. Axios must continue sending credentials, and WebSocket authentication relies on the `session_token` cookie.
- The active game is kept in memory by its orchestrator loop and persisted to Redis after processed messages/events. Reloading it on every loop iteration loses transient state such as `drawn_card`.
- Database schema changes require an Alembic migration. The backend container runs `alembic upgrade head` at startup.
- Preserve the SPA fallback and `/api`/`/ws` proxy behavior when changing Nginx or Compose configuration.

## Common workflows

Backend commands run from `backend/` and Python commands should use `uv run`:

```bash
uv sync
uv run uvicorn app.main:app --reload
./test.sh
./test.sh tests/game_manager/test_card_mechanics.py
```

`backend/test.sh` sources `backend/.env`, starts an ephemeral PostgreSQL service on port 5434, and tears it down. It requires `TEST_DATABASE_URL` in that `.env`. Pure game-manager tests do not connect to the database, but shared `tests/conftest.py` still requires a syntactically valid `TEST_DATABASE_URL` while tests are collected.

Frontend commands run from `frontend/`:

```bash
npm ci
npm run start
npm run test
npm run lint
npm run build
```

For a full local infrastructure stack, use `backend/docker-compose.yml`. The root Compose files model deployed environments, not the quickest edit/test loop.

## Change discipline

- Start with the smallest focused test, then broaden according to the affected boundary.
- Do not hand-edit generated output (`frontend/src/routeTree.gen.ts`, `frontend/dist/`) or dependencies (`frontend/node_modules/`, `backend/.venv/`).
- Do not commit `.env`, database volumes, build archives such as `dist.tgz`, or credentials.
- Treat `Makefile` deployment commands and `deploy/README.md` as operational/legacy helpers; inspect them before use rather than assuming they are safe local build commands.
- Leave unrelated working-tree changes untouched. This repository may be used with Conductor worktrees.

## Definition of done

- Behavior changes have focused tests at the owning layer.
- Protocol changes are implemented and named consistently on backend and frontend.
- Schema changes include a reviewed migration.
- Relevant lint/type/build checks pass, or any environmental blocker is reported precisely.
- Deployment changes validate rendered Compose config and Nginx syntax where those tools are available.
