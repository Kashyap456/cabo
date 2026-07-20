# Frontend application agent guide

This file applies to `frontend/src/`. Read `../AGENTS.md` and the root guide first.

## State boundaries

- `useAuthStore`: current nickname/session ID used to identify the viewer.
- `useRoomStore`: lobby data and room phase; reset it when leaving/redirecting.
- `useGamePlayStore`: active game/checkpoint/event-derived state; reset it at the end of the room lifecycle.
- TanStack Query: REST mutations for sessions and rooms; it is not the source of truth for live gameplay.

Avoid duplicating the same live value in component state and Zustand. Components should select the smallest store slices they need, while event handlers may use `Store.getState()` to apply ordered protocol updates without stale React closures.

## WebSocket protocol adapter

`api/game_ws.ts` is the client-side protocol boundary. It has three responsibilities:

1. Establish one credentialed connection and handle readiness, ping/pong, reconnect, cleanup, and redirects.
2. Apply full `game_checkpoint` snapshots, including the viewer-specific visibility map.
3. Apply ordered `game_event` deltas to the room/game stores.

When adding or changing an action/event:

- Match backend snake_case message, event, and phase names exactly at the wire boundary.
- Define/update the wire interface, outbound sender, checkpoint mapping, and event switch together.
- Use backend-provided player/card IDs; do not correlate by nickname or array position when an ID exists.
- Update deck, discard, hand, drawn card, selection/effect state, phase, and visibility as one coherent transition.
- Keep full checkpoints idempotent. A reconnect may replace local state and then replay events after the checkpoint stream position.
- Respect sequence/stream ordering and existing deduplication. Do not apply a stale event after a newer checkpoint.
- Handle both current and documented legacy payload shapes only where compatibility is intentional; do not silently introduce a third shape.

## Hidden information

The current viewer is `useAuthStore.getState().sessionId`. A checkpoint's `card_visibility[viewerId]` lists visible `(targetPlayerId, cardIndex)` pairs. `syncCardVisibility` mirrors this into card flags for rendering. Never infer visibility from whose turn it is, DOM state, a prior animation, or the presence of card data in a transport object.

When cards move or swap, review both the card arrays and visibility indices. Clearing setup/special-action visibility at phase boundaries is part of correctness, not just presentation.

## Components and actions

- `components/room/Room.tsx` owns loading/joining the room-level experience.
- `RoomView.tsx` coordinates the game table and direct draw/play/replace interactions.
- `ActionPanel.tsx` presents phase-appropriate actions such as stack, skip, and Cabo.
- `hooks/useSpecialActionHandler.ts` translates selected cards into view/swap/king messages.
- `components/game/AnimatedCard.tsx` and table/player components render card identity, visibility, and motion.

Keep action controls derived from phase, current player, selected cards, and server state. Disabling a control is usability only; backend validation remains required.

## UI verification checklist

For gameplay changes, exercise at least:

- initial four-card deal and two-card setup visibility;
- draw -> discard and draw -> replace flows;
- successful/failed own and opponent stacks;
- 7/8, 9/10, J/Q, and both king phases;
- Cabo call, final round, scores, and cleanup redirect;
- refresh/reconnect during a normal turn and a special/stack phase;
- two distinct sessions so hidden-card behavior can be compared;
- narrow/mobile layout if card selection or table geometry changed.

Prefer tests around pure mapping/store helpers. If a large new event handler is hard to test, extract its transition logic rather than adding more unstructured branches to `game_ws.ts`.
