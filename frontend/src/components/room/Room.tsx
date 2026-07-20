import { useEffect } from 'react'

import { useGameWebSocket } from '../../api/game_ws'
import { useRoomStore } from '../../stores/game_state'
import RoomView from './RoomView'
import RoomEntryState from './RoomEntryState'
import { useRoomEntry } from '@/hooks/useRoomEntry'

interface RoomProps {
  roomCode: string
}

export default function Room({ roomCode }: RoomProps) {
  const { setRoomCode, isReady, reset } = useRoomStore()
  const entry = useRoomEntry(roomCode)
  const { isConnected, isConnecting, connectionStatus } = useGameWebSocket(
    entry.isJoined,
  )

  useEffect(() => {
    if (entry.isJoined) {
      reset()
      setRoomCode(roomCode.toUpperCase())
    }
  }, [entry.isJoined, reset, roomCode, setRoomCode])

  if (entry.isPending) {
    return <RoomEntryState roomCode={roomCode} pending />
  }

  if (entry.error) {
    return (
      <RoomEntryState
        roomCode={roomCode}
        message={entry.error.message}
        currentRoomCode={entry.error.currentRoom?.room_code}
        onRetry={entry.retry}
        onForceJoin={entry.forceJoin}
      />
    )
  }

  if (isConnecting || (isConnected && !isReady)) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p>{isConnecting ? 'Connecting to game...' : 'Synchronizing...'}</p>
          <p className="text-sm text-gray-500">{connectionStatus}</p>
        </div>
      </div>
    )
  }

  if (!isConnected) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <div className="w-6 h-6 bg-red-600 rounded-full"></div>
          </div>
          <p className="text-red-600 mb-2">Connection failed</p>
          <p className="text-sm text-gray-500">{connectionStatus}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Retry Connection
          </button>
        </div>
      </div>
    )
  }

  return <RoomView />
}
