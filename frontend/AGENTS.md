# Frontend agent guide

This file applies to `frontend/`. Also read the repository-root `AGENTS.md`. For application state or gameplay protocol work, read `src/AGENTS.md` too.

## Stack and commands

- React 19 + TypeScript in strict mode.
- Vite 6 with the TanStack Router plugin and Tailwind CSS 4.
- TanStack Router for file-based routes and TanStack Query for HTTP server state/mutations.
- Zustand for auth, room, and active-game client state.
- `react-use-websocket` for lobby/game transport.
- Framer Motion for card/table animation and Radix primitives for accessible UI building blocks.

From `frontend/`:

```bash
npm ci
npm run start        # Vite on port 3000
npm run test         # Vitest, jsdom
npm run lint
npm run build        # Vite build, then TypeScript check
```

`npm run check` writes formatting changes and applies ESLint fixes across the project. Do not use it as a read-only verification command when unrelated edits are present; use `npm run lint`, `npm run test`, and `npm run build` instead.

## Structure

- `src/main.tsx`: QueryClient, generated router, rendering, global axios base URL/credentials.
- `src/routes/`: `/` landing page, `/$roomCode` room/game page, and root layout.
- `src/api/auth.ts` and `rooms.ts`: TanStack Query mutations for cookie-backed REST operations.
- `src/api/game_ws.ts`: socket URL/connection lifecycle, wire types, checkpoints, room messages, game events, ping/pong, and state-store updates.
- `src/stores/auth.ts`: nickname/session ID convenience state backed by readable client cookies.
- `src/stores/game_state.ts`: lobby room code, phase, players, readiness, and stream sequence.
- `src/stores/game_play_state.ts`: active game state, phases, card collections, selection, effects, visibility, and endgame.
- `src/components/home/`: landing and create/join/nickname/conflict dialogs.
- `src/components/room/`: room lifecycle, waiting/game views, and action controls.
- `src/components/game/`: board, players, cards, deck, and status UI.
- `src/hooks/`: visibility, special-action selection, and responsive behavior.
- `src/styles.css`: global theme/layout utilities.

## Configuration and routing

- `VITE_API_BASE_URL` controls Axios. In production it is normally `/api`; Axios appends `/sessions` and `/rooms`.
- `VITE_WS_URL` can explicitly provide the socket URL. Preserve the existing same-origin fallback for deployments that proxy `/ws`.
- Axios must keep `withCredentials = true`; authentication comes from the backend HTTP-only `session_token` cookie.
- Add routes under `src/routes/`. Let the TanStack plugin regenerate `src/routeTree.gen.ts`; never edit the generated tree manually.
- Use the `@/` alias for source imports, matching Vite and `tsconfig.json`.

## Conventions

- Use TanStack Query mutations for REST writes and Zustand for socket-fed, interactive game state.
- Keep game legality and hidden-information decisions on the backend. The UI may derive whether to render/enable controls, but the server remains authoritative.
- Prefer existing `WoodButton`/Radix patterns and preserve keyboard/focus behavior in modals.
- Preserve stable card IDs and Framer Motion layout IDs; they are essential to understandable card movement.
- Keep responsive table positioning centralized in `utils/tablePositions.ts` and mobile detection in `hooks/useIsMobile.ts`.
- Do not edit or commit `dist/`, `node_modules/`, `.env`, `.env.production`, `.tanstack/`, or build archives.

## Verification

There are currently few or no checked-in frontend test modules despite Vitest configuration. Add focused tests for extracted state/event logic when practical, and always run at least `npm run lint` plus `npm run build` for TypeScript/UI changes. For socket or animation behavior, also exercise create/join, refresh/reconnect, and both desktop and narrow layouts in a browser.
