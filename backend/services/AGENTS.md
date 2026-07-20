# Game services agent guide

This file applies to `backend/services/`. Read `../AGENTS.md` and the root guide first.

## Core model

`game_manager.py` is the authoritative rules engine. `CaboGame` owns players, deck/discard/drawn cards, phase, current player, queued messages, deadlines, stack state, special-action state, Cabo/final-round state, and visibility. It accepts typed `GameMessage` objects and returns `GameEvent` objects; it must remain usable without infrastructure.

The major phases are `setup`, `draw_phase`, `card_drawn`, special/king phases, stack phases, turn transitions, and `ended`. Phase checks are part of action validation. A code path that changes cards without moving/retaining the correct phase is incomplete.

## Game invariants

- The end of `Deck.cards` is the top of the deck.
- A normal player begins with four face-down cards and sees only the setup visibility granted by the engine.
- Jokers score 0. Red kings score -1. Other cards score their rank.
- 7/8 view own; 9/10 view an opponent; J/Q swap; K views first and may then swap.
- Only the current player can perform turn actions; stack calls are the deliberate exception and still obey stack windows/eligibility.
- A player who called Cabo is protected from later stack/effect targeting, and the game ends after the final round returns to the caller.
- Card mutations, visibility mutations, phase changes, and emitted events must describe one coherent transition.
- Timeout messages are scheduled domain messages. Preserve cancellation/staleness checks so an old deadline cannot mutate a newer phase.
- Card `identity` is used by the client for animation/reconciliation. Preserve it through serialization and only generate a new identity when a genuinely new card object enters the represented state.

## Message/event protocol

Player JSON enters `GameOrchestrator.handle_player_message`, is validated/deserialized into a typed message, queued in Redis, processed by `CaboGame`, then emitted as stream events and rendered by `frontend/src/api/game_ws.ts`.

For any protocol change:

1. Add/change the `MessageType` and dataclass in `game_manager.py`.
2. Update handler dispatch and phase/actor/target validation.
3. Update orchestrator JSON deserialization and any serialization needed for Redis restoration.
4. Emit an event payload containing enough stable IDs and card data for incremental client updates.
5. Update checkpoints/complete state if the new state must survive reconnect.
6. Update the frontend event/action mapping and focused backend tests.

Never expose another player's hidden rank/suit in a targeted or broadcast payload. Reconnection checkpoints are filtered logically through `card_visibility`; review both event payloads and checkpoint state for leaks.

## Orchestrator and Redis invariants

- There is one processing task per active room.
- The processing loop loads the game once, then keeps that instance in memory. Do not reload every iteration.
- Redis queue ordering is FIFO via the existing push/pop pairing; preserve it.
- Save the game after processed messages/events and before clients rely on a checkpoint representing that transition.
- Stream IDs/positions and checkpoint sequence values support replay and deduplication. Do not replace them with process-local counters.
- Endgame schedules delayed cleanup; normal processing must exit once Redis marks the game ended.
- Restoration must rebuild processing and broadcasting for active rooms without duplicating tasks.
- Connection state may span processes/reconnects, so do not replace Redis-backed membership/announcement state with only in-memory maps.

## Testing strategy

Run the pure suite first:

```bash
cd backend
TEST_DATABASE_URL=postgresql+asyncpg://unused:unused@localhost/unused uv run pytest tests/game_manager
```

The placeholder URL is sufficient for this pure suite because it does not request the database fixture; shared `tests/conftest.py` nevertheless requires the variable during collection. Use `backend/test.sh` from the repository root (or `./test.sh` from `backend/`) and its real test-database URL for any database-backed tests.

The current pure suite has a known baseline mismatch: `tests/game_manager/utils.py` constructs `CaboGame` with a removed third `broadcast_callback` argument. Until that helper or constructor compatibility is fixed, all game-manager tests fail at setup rather than exercising their assertions.

Use the closest module for a rule change: setup, card mechanics, stack mechanics, special effects, endgame, error conditions, or message flow. Assert both state and events, including negative cases for wrong player, wrong phase, invalid index/target, and stale timeout. Add integration coverage when changing Redis serialization, orchestration, or reconnection; pure state-machine coverage alone is insufficient for those boundaries.
