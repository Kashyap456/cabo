# Cabo browser E2E

Run the isolated Chromium suite from the repository root:

```bash
npm --prefix frontend run test:e2e
```

The runner builds `docker-compose.e2e.yml`, starts ephemeral PostgreSQL and
Redis services, runs the Vite frontend on port 3100, and tears the stack down
after the test. Install the browser once with:

```bash
npm --prefix frontend exec playwright install chromium
```

## Four-player contract

`four-player-game.spec.ts` creates four isolated browser contexts for Alice,
Bob, Carmen, and Dmitri. The backend's `four-player-contract-v1` scenario fixes
the deck, first player, and transition timings only when `APP_ENV=e2e`.

The script covers:

- per-viewer setup visibility and hidden opponent cards;
- draw, discard, and replacement state on all four clients;
- 7/8 own views, 9/10 opponent views, J/Q swaps, and both king stages;
- a failed stack with penalty and a successful self-stack;
- a Cabo call, one final turn per remaining player, final scores, and winner;
- private card views remaining hidden in every other browser's rendered DOM.

Spectator coverage is intentionally deferred until the application has an
explicit spectator role and protocol contract.
