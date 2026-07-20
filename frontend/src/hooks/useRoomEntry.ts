import { useEffect, useRef } from 'react'
import { useMutation } from '@tanstack/react-query'
import axios from 'axios'

import type { ConflictError } from '@/api/rooms'
import { useSessionBootstrap } from '@/api/auth'
import { joinRoom } from '@/api/rooms'

interface RoomEntryError {
  message: string
  status?: number
  currentRoom?: ConflictError['current_room']
}

const parseEntryError = (error: unknown): RoomEntryError => {
  if (!axios.isAxiosError(error)) {
    return { message: 'Unable to join this room' }
  }

  const detail = error.response?.data?.detail
  if (detail?.error_type === 'already_in_room') {
    return {
      message: detail.message,
      status: error.response?.status,
      currentRoom: detail.current_room,
    }
  }

  return {
    message: typeof detail === 'string' ? detail : 'Unable to join this room',
    status: error.response?.status,
  }
}

export const useRoomEntry = (roomCode: string) => {
  const session = useSessionBootstrap()
  const attemptedEntry = useRef<string | null>(null)
  const joinMutation = useMutation({
    mutationFn: (force: boolean) => joinRoom(roomCode.toUpperCase(), force),
  })

  useEffect(() => {
    if (!session.data) return

    const entryKey = `${session.data.user_id}:${roomCode.toUpperCase()}`
    if (attemptedEntry.current === entryKey) return

    attemptedEntry.current = entryKey
    joinMutation.reset()
    joinMutation.mutate(false)
  }, [roomCode, session.data?.user_id])

  const retry = () => {
    if (session.isError) {
      session.refetch()
      return
    }
    joinMutation.mutate(false)
  }
  const forceJoin = () => joinMutation.mutate(true)

  return {
    isPending:
      session.isPending ||
      (session.isSuccess && (joinMutation.isIdle || joinMutation.isPending)),
    isJoined: joinMutation.isSuccess,
    error: session.error
      ? parseEntryError(session.error)
      : joinMutation.error
        ? parseEntryError(joinMutation.error)
        : null,
    retry,
    forceJoin,
  }
}
