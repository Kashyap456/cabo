import { devices, expect, test } from '@playwright/test'
import type { Browser, BrowserContext, Page } from '@playwright/test'

const backendUrl = 'http://127.0.0.1:4201'

type Client = {
  id: string
  context: BrowserContext
  page: Page
}

async function createMobileClient(
  browser: Browser,
  nickname: string,
): Promise<Client> {
  const context = await browser.newContext({ ...devices['iPhone 13'] })
  const response = await context.request.post(`${backendUrl}/api/sessions/`, {
    data: { nickname },
  })
  expect(response.ok()).toBeTruthy()
  const session = await response.json()
  return { id: session.user_id, context, page: await context.newPage() }
}

test('a mobile player opens table-position hands without losing actions', async ({
  browser,
}, testInfo) => {
  const clients = await Promise.all(
    ['Alice', 'Bob', 'Carmen', 'Dmitri'].map((nickname) =>
      createMobileClient(browser, nickname),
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
    await expect(dmitri.page.getByTestId('player')).toHaveCount(4)

    const startResponse = await alice.context.request.post(
      `${backendUrl}/api/rooms/${room.room_code}/start`,
    )
    expect(startResponse.ok()).toBeTruthy()

    const roomView = dmitri.page.getByTestId('room-view')
    await expect(roomView).toHaveAttribute('data-game-phase', 'draw_phase')
    await expect(dmitri.page.getByTestId('mobile-player-rail')).toHaveCount(0)

    const viewport = dmitri.page.viewportSize()
    expect(viewport).not.toBeNull()
    for (const player of await dmitri.page.getByTestId('player').all()) {
      const box = await player.boundingBox()
      expect(box).not.toBeNull()
      expect(box!.x).toBeGreaterThanOrEqual(0)
      expect(box!.x + box!.width).toBeLessThanOrEqual(viewport!.width)
      expect(box!.height).toBeGreaterThanOrEqual(48)
    }

    const dock = dmitri.page.getByTestId('mobile-action-dock')
    await expect(dock).toBeVisible()
    for (const action of ['action-stack', 'action-skip', 'action-cabo']) {
      const box = await dmitri.page.getByTestId(action).boundingBox()
      expect(box).not.toBeNull()
      expect(box!.height).toBeGreaterThanOrEqual(56)
    }

    await dmitri.page
      .locator(`[data-testid="player"][data-player-id="${dmitri.id}"]`)
      .click()
    const tray = dmitri.page.getByTestId('hand-tray')
    await expect(tray).toHaveAttribute('data-player-id', dmitri.id)
    await expect(dmitri.page.getByTestId('hand-card')).toHaveCount(4)

    for (const focusedCard of await dmitri.page
      .getByTestId('hand-card')
      .all()) {
      const box = await focusedCard.boundingBox()
      expect(box).not.toBeNull()
      expect(box!.width).toBeGreaterThanOrEqual(64)
      expect(box!.height).toBeGreaterThanOrEqual(96)
    }

    await dmitri.page
      .locator(`[data-testid="player"][data-player-id="${bob.id}"]`)
      .click()
    await expect(tray).toHaveAttribute('data-player-id', bob.id)
    await testInfo.attach('mobile-player-hand', {
      body: await dmitri.page.screenshot(),
      contentType: 'image/png',
    })

    const sheetBox = await tray.boundingBox()
    const dockBox = await dock.boundingBox()
    expect(sheetBox).not.toBeNull()
    expect(dockBox).not.toBeNull()
    expect(sheetBox!.y + sheetBox!.height).toBeLessThanOrEqual(dockBox!.y)
  } finally {
    await Promise.all(clients.map(({ context }) => context.close()))
  }
})
