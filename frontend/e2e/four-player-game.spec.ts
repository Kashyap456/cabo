import { devices, expect, test } from '@playwright/test'
import type { Browser, BrowserContext, Locator, Page } from '@playwright/test'

const backendUrl = 'http://127.0.0.1:4201'

type Client = {
  name: string
  id: string
  context: BrowserContext
  page: Page
}

const handCard = (page: Page, playerId: string, index: number) =>
  page.locator(
    `[data-testid="hand-card"][data-player-id="${playerId}"][data-card-index="${index}"]`,
  )

async function openHand(page: Page, playerId: string) {
  const tray = page.getByTestId('hand-tray')
  const getOpenPlayerId = async () =>
    (await tray.count()) ? await tray.getAttribute('data-player-id') : null
  const openPlayerId = await getOpenPlayerId()
  if (openPlayerId !== playerId) {
    if (openPlayerId) {
      await page.getByRole('button', { name: 'Close hand' }).click()
    }
    try {
      await page
        .locator(`[data-testid="player"][data-player-id="${playerId}"]`)
        .click({ timeout: 1_000 })
    } catch (error) {
      if ((await getOpenPlayerId()) !== playerId) throw error
    }
  }
  await expect(tray).toHaveAttribute('data-player-id', playerId)
}

async function visibleCard(
  page: Page,
  playerId: string,
  index: number,
  rank: number,
  suit: string,
) {
  await openHand(page, playerId)
  const locator = handCard(page, playerId, index)
  await expect(locator).toHaveAttribute('data-face-down', 'false')
  await expect(locator).toHaveAttribute('data-rank', String(rank))
  await expect(locator).toHaveAttribute('data-suit', suit)
}

async function hiddenCard(page: Page, playerId: string, index: number) {
  await openHand(page, playerId)
  const locator = handCard(page, playerId, index)
  await expect(locator).toHaveAttribute('data-face-down', 'true')
  await expect(locator).not.toHaveAttribute('data-rank', /.+/)
  await expect(locator).not.toHaveAttribute('data-suit', /.+/)
}

async function visibleLocatorCard(
  locator: Locator,
  rank: number,
  suit: string,
) {
  await expect(locator).toHaveAttribute('data-face-down', 'false')
  await expect(locator).toHaveAttribute('data-rank', String(rank))
  await expect(locator).toHaveAttribute('data-suit', suit)
}

async function hiddenLocatorCard(locator: Locator) {
  await expect(locator).toHaveAttribute('data-face-down', 'true')
  await expect(locator).not.toHaveAttribute('data-rank', /.+/)
  await expect(locator).not.toHaveAttribute('data-suit', /.+/)
}

async function selectCard(page: Page, playerId: string, index: number) {
  await openHand(page, playerId)
  const locator = handCard(page, playerId, index)
  await expect(locator).toHaveAttribute('data-selectable', 'true')
  await locator.click()
}

async function waitForState(
  clients: Array<Client>,
  phase: string,
  currentPlayerId?: string,
) {
  await Promise.all(
    clients.map(async ({ page }) => {
      const room = page.getByTestId('room-view')
      await expect(room).toHaveAttribute('data-game-phase', phase)
      if (currentPlayerId) {
        await expect(room).toHaveAttribute(
          'data-current-player-id',
          currentPlayerId,
        )
      }
    }),
  )
}

async function createClient(
  browser: Browser,
  name: string,
  mobile = false,
): Promise<Client> {
  const context = await browser.newContext(
    mobile ? { ...devices['iPhone 13'] } : undefined,
  )
  const sessionResponse = await context.request.post(
    `${backendUrl}/api/sessions/`,
    { data: { nickname: name } },
  )
  expect(sessionResponse.ok()).toBeTruthy()
  const session = await sessionResponse.json()
  return { name, id: session.user_id, context, page: await context.newPage() }
}

test('four clients complete a deterministic game with private card views', async ({
  browser,
}, testInfo) => {
  const clients = await Promise.all(
    ['Alice', 'Bob', 'Carmen', 'Dmitri'].map((name, index) =>
      createClient(browser, name, index === 0),
    ),
  )
  const [alice, bob, carmen, dmitri] = clients

  try {
    const createResponse = await alice.context.request.post(
      `${backendUrl}/api/rooms/`,
      { data: { config: { min_players: 4, max_players: 4 } } },
    )
    expect(createResponse.ok()).toBeTruthy()
    const room = await createResponse.json()

    for (const client of [bob, carmen, dmitri]) {
      const response = await client.context.request.post(
        `${backendUrl}/api/rooms/${room.room_code}/join`,
      )
      expect(response.ok()).toBeTruthy()
    }

    await Promise.all(
      clients.map(({ page }) => page.goto(`/${room.room_code}`)),
    )
    await Promise.all(
      clients.map(({ page }) =>
        expect(page.getByTestId('player')).toHaveCount(4),
      ),
    )

    await alice.page.getByTestId('start-game').click()
    await waitForState(clients, 'setup', alice.id)

    const openingCards = [
      [
        alice,
        [
          [7, 'hearts'],
          [5, 'clubs'],
        ],
      ],
      [
        bob,
        [
          [9, 'hearts'],
          [5, 'diamonds'],
        ],
      ],
      [
        carmen,
        [
          [11, 'hearts'],
          [6, 'diamonds'],
        ],
      ],
      [
        dmitri,
        [
          [13, 'spades'],
          [8, 'diamonds'],
        ],
      ],
    ] as const
    for (const [viewer, expectedCards] of openingCards) {
      await visibleCard(
        viewer.page,
        viewer.id,
        0,
        expectedCards[0][0],
        expectedCards[0][1],
      )
      await visibleCard(
        viewer.page,
        viewer.id,
        1,
        expectedCards[1][0],
        expectedCards[1][1],
      )
      await hiddenCard(viewer.page, viewer.id, 2)
      await hiddenCard(viewer.page, viewer.id, 3)
    }
    await hiddenCard(bob.page, alice.id, 0)

    await waitForState(clients, 'draw_phase', alice.id)
    for (const viewer of clients) {
      for (const player of clients) {
        for (const index of [0, 1, 2, 3]) {
          await hiddenCard(viewer.page, player.id, index)
        }
      }
    }

    // Alice replaces 7H with AH, then privately views her red king.
    await alice.page.getByTestId('draw-deck').click()
    await visibleLocatorCard(
      alice.page.getByTestId('drawn-card-slot'),
      1,
      'hearts',
    )
    await hiddenLocatorCard(bob.page.getByTestId('drawn-card-slot'))
    await selectCard(alice.page, alice.id, 0)
    await waitForState(clients, 'action_resolution', alice.id)
    await Promise.all(
      clients.map(async ({ page }) => {
        const stage = page.getByTestId('action-stage')
        await expect(stage).toHaveAttribute('data-action-type', 'card_replaced')
        await expect(stage.getByTestId('action-stage-hand')).toHaveCount(1)
        await expect(stage.getByTestId('action-stage-hand')).toHaveAttribute(
          'data-player-id',
          alice.id,
        )
      }),
    )
    await waitForState(clients, 'waiting_for_special_action', alice.id)
    await Promise.all(
      clients.map(({ page }) =>
        expect(page.getByTestId('action-stage')).toHaveCount(0),
      ),
    )
    await selectCard(alice.page, alice.id, 3)
    await visibleCard(alice.page, alice.id, 3, 13, 'hearts')
    await hiddenCard(bob.page, alice.id, 3)

    // Bob replaces 9H with 2H and views Alice's king.
    await waitForState(clients, 'draw_phase', bob.id)
    await bob.page.getByTestId('draw-deck').click()
    await selectCard(bob.page, bob.id, 0)
    await waitForState(clients, 'waiting_for_special_action', bob.id)
    await selectCard(bob.page, alice.id, 3)
    await visibleCard(bob.page, alice.id, 3, 13, 'hearts')
    await hiddenCard(carmen.page, alice.id, 3)

    // Carmen replaces JH with 3H, swapping 6D for Dmitri's black king.
    await waitForState(clients, 'draw_phase', carmen.id)
    await carmen.page.getByTestId('draw-deck').click()
    await selectCard(carmen.page, carmen.id, 0)
    await waitForState(clients, 'waiting_for_special_action', carmen.id)
    await selectCard(carmen.page, carmen.id, 1)
    await selectCard(carmen.page, dmitri.id, 0)
    await waitForState(clients, 'action_resolution', carmen.id)
    await Promise.all(
      clients.map(async ({ page }) => {
        const stage = page.getByTestId('action-stage')
        await expect(stage).toHaveAttribute('data-action-type', 'cards_swapped')
        await expect(stage.getByTestId('action-stage-hand')).toHaveCount(2)
        await expect(
          stage.locator(
            `[data-testid="action-stage-hand"][data-player-id="${carmen.id}"]`,
          ),
        ).toBeVisible()
        await expect(
          stage.locator(
            `[data-testid="action-stage-hand"][data-player-id="${dmitri.id}"]`,
          ),
        ).toBeVisible()
        await expect(
          stage.locator('[data-transition-role="swap"]'),
        ).toHaveCount(2)
      }),
    )
    await alice.page.waitForTimeout(700)
    await testInfo.attach('public-two-hand-swap', {
      body: await carmen.page.screenshot(),
      contentType: 'image/png',
    })

    // Dmitri discards KC, sees Carmen's new king, and skips the optional swap.
    await waitForState(clients, 'draw_phase', dmitri.id)
    await dmitri.page.getByTestId('draw-deck').click()
    await visibleLocatorCard(
      dmitri.page.getByTestId('drawn-card-slot'),
      13,
      'clubs',
    )
    await dmitri.page.getByTestId('drawn-card').click()
    await waitForState(clients, 'king_view_phase', dmitri.id)
    await selectCard(dmitri.page, carmen.id, 1)
    await waitForState(clients, 'king_swap_phase', dmitri.id)
    await visibleCard(dmitri.page, carmen.id, 1, 13, 'spades')

    // Alice reserves the stack during the king action, then fails with 5C.
    await alice.page.getByTestId('action-stack').click()
    await dmitri.page.getByTestId('action-skip').click()
    await waitForState(clients, 'stack_called', dmitri.id)
    await selectCard(alice.page, alice.id, 1)
    await waitForState(clients, 'stack_turn_transition', dmitri.id)
    await Promise.all(
      clients.map(async ({ page }) => {
        const stage = page.getByTestId('stack-failure-stage')
        await expect(stage).toHaveAttribute('data-player-id', alice.id)
        await visibleLocatorCard(
          stage.getByTestId('stack-expected-card'),
          13,
          'clubs',
        )
        await visibleLocatorCard(
          stage.getByTestId('stack-attempted-card'),
          5,
          'clubs',
        )
        await hiddenLocatorCard(stage.getByTestId('stack-penalty-card'))
        await expect(page.getByTestId('action-stack')).toBeDisabled()
      }),
    )
    await alice.page.waitForTimeout(1_000)
    await testInfo.attach('incorrect-stack-result', {
      body: await alice.page.screenshot(),
      contentType: 'image/png',
    })

    await waitForState(clients, 'draw_phase', alice.id)
    await Promise.all(
      clients.map(({ page }) =>
        expect(page.getByTestId('stack-failure-stage')).toHaveCount(0),
      ),
    )
    await openHand(alice.page, alice.id)
    await expect(handCard(alice.page, alice.id, 4)).toBeVisible()

    // Alice discards 5H; Bob correctly self-stacks his 5D.
    await alice.page.getByTestId('draw-deck').click()
    await alice.page.getByTestId('drawn-card').click()
    await waitForState(clients, 'action_resolution', alice.id)
    await expect(bob.page.getByTestId('action-stack')).toBeDisabled()
    await waitForState(clients, 'turn_transition', alice.id)
    await bob.page.getByTestId('action-stack').click()
    await waitForState(clients, 'stack_called', alice.id)
    await selectCard(bob.page, bob.id, 1)
    await waitForState(clients, 'stack_turn_transition', alice.id)
    await openHand(bob.page, bob.id)
    await expect(
      bob.page.locator(
        `[data-testid="hand-card"][data-player-id="${bob.id}"]`,
      ),
    ).toHaveCount(3)

    // Bob calls Cabo. Each remaining player gets exactly one final turn.
    await waitForState(clients, 'draw_phase', bob.id)
    await bob.page.getByTestId('action-cabo').click()
    await waitForState(clients, 'draw_phase', carmen.id)

    // Carmen replaces KS with a joker; the discarded king grants a view.
    await carmen.page.getByTestId('draw-deck').click()
    await visibleLocatorCard(
      carmen.page.getByTestId('drawn-card-slot'),
      0,
      'hearts',
    )
    await selectCard(carmen.page, carmen.id, 1)
    await waitForState(clients, 'king_view_phase', carmen.id)
    await selectCard(carmen.page, dmitri.id, 0)
    await visibleCard(carmen.page, dmitri.id, 0, 6, 'diamonds')
    await waitForState(clients, 'king_swap_phase', carmen.id)
    await carmen.page.getByTestId('action-skip').click()

    // Dmitri replaces 8D with 2S and uses the discarded 8 to view 6D.
    await waitForState(clients, 'draw_phase', dmitri.id)
    await dmitri.page.getByTestId('draw-deck').click()
    await selectCard(dmitri.page, dmitri.id, 1)
    await waitForState(clients, 'waiting_for_special_action', dmitri.id)
    await selectCard(dmitri.page, dmitri.id, 0)
    await visibleCard(dmitri.page, dmitri.id, 0, 6, 'diamonds')

    // Alice's final discard closes the round.
    await waitForState(clients, 'draw_phase', alice.id)
    await alice.page.getByTestId('draw-deck').click()
    await alice.page.getByTestId('drawn-card').click()
    await waitForState(clients, 'ended')

    for (const client of clients) {
      await expect(client.page.getByTestId('winner-name')).toHaveText('Carmen')
      await openHand(client.page, alice.id)
      await expect(handCard(client.page, alice.id, 0)).toHaveAttribute(
        'data-face-down',
        'false',
      )
      await expect(
        client.page.locator(
          `[data-testid="player"][data-player-id="${alice.id}"]`,
        ),
      ).toHaveAttribute('data-score', '17')
      await expect(
        client.page.locator(
          `[data-testid="player"][data-player-id="${bob.id}"]`,
        ),
      ).toHaveAttribute('data-score', '9')
      await expect(
        client.page.locator(
          `[data-testid="player"][data-player-id="${carmen.id}"]`,
        ),
      ).toHaveAttribute('data-score', '6')
      await expect(
        client.page.locator(
          `[data-testid="player"][data-player-id="${dmitri.id}"]`,
        ),
      ).toHaveAttribute('data-score', '15')
    }
  } finally {
    await Promise.all(
      clients.map(({ context }) => context.close().catch(() => undefined)),
    )
  }
})
