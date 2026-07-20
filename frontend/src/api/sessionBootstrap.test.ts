import { afterEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'

import { getOrCreateSession } from '@/api/auth'
import { joinRoom } from '@/api/rooms'
import { useAuthStore } from '@/stores/auth'

const session = {
  user_id: 'session-1',
  nickname: 'Baja Breeze 42',
  expires_at: '2026-12-01T00:00:00',
  created_at: '2026-07-20T00:00:00',
}

afterEach(() => {
  vi.restoreAllMocks()
  useAuthStore.setState({ nickname: '', sessionId: null })
})

describe('session bootstrap', () => {
  it('keeps a valid existing session', async () => {
    const get = vi.spyOn(axios, 'get').mockResolvedValue({ data: session })
    const post = vi.spyOn(axios, 'post')

    await expect(getOrCreateSession()).resolves.toEqual(session)
    expect(get).toHaveBeenCalledWith('/sessions/validate')
    expect(post).not.toHaveBeenCalled()
    expect(useAuthStore.getState()).toMatchObject({
      nickname: session.nickname,
      sessionId: session.user_id,
    })
  })

  it('requests a generated nickname when no session exists', async () => {
    vi.spyOn(axios, 'get').mockRejectedValue({
      isAxiosError: true,
      response: { status: 401 },
    })
    vi.spyOn(axios, 'isAxiosError').mockReturnValue(true)
    const post = vi
      .spyOn(axios, 'post')
      .mockResolvedValue({ data: session })

    await expect(getOrCreateSession()).resolves.toEqual(session)
    expect(post).toHaveBeenCalledWith('/sessions/', { nickname: null })
  })
})

describe('room entry', () => {
  it('adopts the nickname returned by the room join', async () => {
    const post = vi.spyOn(axios, 'post').mockResolvedValue({
      data: {
        success: true,
        room: { room_code: 'CAB123', room_id: 'room-1' },
        player: { user_id: 'session-1', nickname: 'Baja Breeze 42 2' },
      },
    })

    await joinRoom('CAB123')

    expect(post).toHaveBeenCalledWith('/rooms/CAB123/join', null, {
      params: { force: false },
    })
    expect(useAuthStore.getState()).toMatchObject({
      nickname: 'Baja Breeze 42 2',
      sessionId: 'session-1',
    })
  })
})
