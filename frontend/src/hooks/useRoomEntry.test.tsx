import { StrictMode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PropsWithChildren } from 'react'

import { useSessionBootstrap } from '@/api/auth'
import { joinRoom } from '@/api/rooms'
import { useRoomEntry } from '@/hooks/useRoomEntry'

vi.mock('@/api/auth', () => ({
  useSessionBootstrap: vi.fn(),
}))

vi.mock('@/api/rooms', () => ({
  joinRoom: vi.fn(),
}))

const mockedSessionBootstrap = vi.mocked(useSessionBootstrap)
const mockedJoinRoom = vi.mocked(joinRoom)

describe('useRoomEntry', () => {
  beforeEach(() => {
    mockedSessionBootstrap.mockReturnValue({
      data: { user_id: 'host-1' },
      error: null,
      isError: false,
      isPending: false,
      isSuccess: true,
      refetch: vi.fn(),
    } as ReturnType<typeof useSessionBootstrap>)
    mockedJoinRoom.mockResolvedValue({
      success: true,
      room: { room_code: 'CAB123', room_id: 'room-1' },
      player: { user_id: 'host-1', nickname: 'James Bond' },
    })
  })

  it('finishes entry when the room creator is already a member', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const wrapper = ({ children }: PropsWithChildren) => (
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      </StrictMode>
    )

    const { result } = renderHook(() => useRoomEntry('cab123'), { wrapper })

    await waitFor(() => expect(result.current.isJoined).toBe(true))
    expect(result.current.isPending).toBe(false)
    expect(mockedJoinRoom).toHaveBeenCalledWith('CAB123', false)
  })
})
