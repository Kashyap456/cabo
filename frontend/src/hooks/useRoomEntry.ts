import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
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
  const [force, setForce] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const normalizedRoomCode = roomCode.toUpperCase()
  const roomEntry = useQuery({
    queryKey: [
      'room-entry',
      normalizedRoomCode,
      session.data?.user_id,
      force,
      attempt,
    ],
    queryFn: () => joinRoom(normalizedRoomCode, force),
    enabled: session.isSuccess,
    retry: false,
    gcTime: 0,
  })

  const retry = () => {
    if (session.isError) {
      session.refetch()
      return
    }
    setForce(false)
    setAttempt((value) => value + 1)
  }
  const forceJoin = () => {
    setForce(true)
    setAttempt((value) => value + 1)
  }

  return {
    isPending: session.isPending || (session.isSuccess && roomEntry.isPending),
    isJoined: roomEntry.isSuccess,
    error: session.error
      ? parseEntryError(session.error)
      : roomEntry.error
        ? parseEntryError(roomEntry.error)
        : null,
    retry,
    forceJoin,
  }
}
