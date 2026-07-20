# Backend agent guide

This file applies to `backend/`. Also read the repository-root `AGENTS.md`. For game engine and Redis event-pipeline work, read `services/AGENTS.md` too.

## Runtime and setup

- Python 3.12+, managed with `uv`; use `uv run` for Python tools.
- FastAPI and Uvicorn serve HTTP and WebSocket traffic.
- SQLAlchemy is async and uses PostgreSQL through `asyncpg`.
- Redis is both active-game storage and coordination infrastructure.
- Alembic owns schema evolution.

From `backend/`:

```bash
cp .env.example .env             # then add TEST_DATABASE_URL for test.sh
uv sync
docker compose up -d postgres redis
uv run alembic upgrade head
uv run uvicorn app.main:app --reload
```

The example `.env` currently uses PostgreSQL port 5433, while `backend/docker-compose.yml` defaults to host port 5432 unless `POSTGRES_PORT` is set. Keep the values aligned in the local environment.

## Architecture and ownership

- `app/main.py`: creates singleton `ConnectionManager`; builds/restores `GameOrchestrator` during lifespan; injects both into routers; starts cleanup; registers middleware and routers.
- `app/core/database.py`: process-level async engine/session factory and health check.
- `app/middleware/session.py`: refresh/validation behavior for the HTTP-only session cookie.
- `app/routers/session.py`: session create/validate/nickname API.
- `app/routers/game.py`: authenticated room create/join/leave/start/config API. `RoomManager` owns lobby rules.
- `app/routers/ws.py`: authenticates the socket, joins its room, sends lobby state or reconnects an active game, answers ping/pong, and delegates gameplay messages.
- `app/models/`: database models for user sessions, rooms, membership, and checkpoints.
- `services/room_manager.py` and `session_manager.py`: database-backed domain operations.
- `services/connection_manager.py`: live socket membership and Redis-backed connection/session bookkeeping.
- `services/game_manager.py`: synchronous, deterministic domain state machine except for shuffle/clock inputs.
- `services/game_orchestrator.py`: async bridge between sockets/Redis/DB and the game manager.
- `services/redis_manager.py`, `redis_game_store.py`, `stream_manager.py`, `checkpoint_manager.py`: Redis primitives, serialized game state, event streams, and recovery snapshots.
- `services/cleanup_service.py`: stale room/session cleanup and client countdown/redirect behavior.

## Persistence and lifecycle

At application startup, Redis is connected, active games are restored, router dependencies are injected, and cleanup starts. Creating a game stores it in Redis, emits `game_started`, creates a checkpoint, starts one message-processing task, and starts stream broadcasting. Player actions are serialized into a Redis FIFO queue; the processing loop deserializes them, feeds the in-memory `CaboGame`, persists changed state, publishes resulting events, and creates a checkpoint. Reconnection uses checkpoints plus stream replay.

Keep these boundaries intact:

- HTTP routes mutate lobby/session state; WebSocket messages drive active gameplay.
- `CaboGame` must not depend on FastAPI, SQLAlchemy, sockets, or Redis.
- Service methods that touch SQLAlchemy or Redis remain async.
- IDs crossing API/Redis boundaries are strings even when database columns are UUIDs.
- Room codes are normalized to uppercase at the route boundary.
- Router-level service globals are initialized by lifespan. Tests that bypass lifespan must inject or override dependencies explicitly.

## Database work

- Import every model into `app/models/__init__.py` so metadata and Alembic autogeneration can see it.
- Use async sessions and explicit `await db.commit()`/`refresh()` following existing service patterns.
- Generate and inspect migrations; never rely on `Base.metadata.create_all()` in application startup.

```bash
uv run alembic revision --autogenerate -m "describe change"
uv run alembic upgrade head
uv run alembic downgrade -1
```

Tests create/drop metadata against `TEST_DATABASE_URL`, so they validate model behavior but not migration correctness. Review or exercise migrations separately for schema changes.

## Tests

Preferred test entry point:

```bash
./test.sh
./test.sh -v
./test.sh tests/test_room_management.py
./test.sh -k stack
```

`test.sh` always sources `.env` and manages `docker-compose.test.yml`. It checks for the legacy `docker-compose` executable even though it runs `docker compose`; be prepared to run the underlying Compose and `uv run pytest` commands manually if that check is the only blocker.

Test ownership:

- `tests/game_manager/`: pure card rules, phases, stack behavior, special effects, setup, endgame, and message flow.
- `tests/session_manager/`: session persistence and expiry.
- `tests/test_room_management.py`: room membership/host/start rules; requires PostgreSQL.
- `tests/test_health_check.py`: application health behavior.

Add a regression test beside the behavior being changed. Control shuffle or construct state directly when asserting exact cards. For timeout logic, avoid real sleeps; manipulate deadlines or inject queued timeout messages using existing helpers.

Known baseline issue: `tests/game_manager/utils.py` still passes a third `broadcast_callback` argument to `CaboGame`, while the current constructor accepts only `player_ids` and `player_names`. As a result, the 161 game-manager tests currently fail at game construction. Establish whether a change should restore callback compatibility or update the stale test helpers before treating that suite as a regression signal; do not attribute those failures to unrelated work.

## API and security checks

- Preserve cookie flags intentionally; local and production security requirements differ, so do not casually change `secure`, `httponly`, or `samesite`.
- Validate membership and host authority server-side even if the UI hides an action.
- Do not log tokens, full cookies, credentials, or hidden card state.
- Keep `/health-check` meaningful for both PostgreSQL and Redis because Compose health checks depend on it.
- When adding a new gameplay action, update deserialization/validation in the orchestrator and add state-machine tests before wiring the UI.
