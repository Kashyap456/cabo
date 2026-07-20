import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft, LogIn, RotateCw } from 'lucide-react'

import CaboBackground from '@/assets/cabo-background.png'
import CaboLogo from '@/assets/cabo-logo.png'
import WoodButton from '@/components/ui/WoodButton'

interface RoomEntryStateProps {
  roomCode: string
  pending?: boolean
  message?: string
  currentRoomCode?: string
  onRetry?: () => void
  onForceJoin?: () => void
}

export default function RoomEntryState({
  roomCode,
  pending = false,
  message,
  currentRoomCode,
  onRetry,
  onForceJoin,
}: RoomEntryStateProps) {
  const navigate = useNavigate()

  return (
    <main
      className="min-h-screen bg-cover bg-center flex items-center justify-center px-4"
      style={{ backgroundImage: `url(${CaboBackground})` }}
    >
      <section className="w-full max-w-md text-center">
        <img src={CaboLogo} alt="Cabo" className="h-40 mx-auto mb-6" />
        <div className="border-4 border-yellow-500/80 bg-amber-100 p-6 rounded-lg shadow-wood-deep">
          <p className="text-xs font-black uppercase text-amber-800 mb-2">
            Room {roomCode.toUpperCase()}
          </p>
          {pending ? (
            <>
              <div className="h-8 w-8 mx-auto mb-4 rounded-full border-4 border-amber-800 border-t-transparent animate-spin" />
              <h1 className="text-xl font-black text-amber-950">
                Joining waiting room
              </h1>
            </>
          ) : (
            <>
              <h1 className="text-xl font-black text-amber-950 mb-2">
                Could not join room
              </h1>
              <p className="text-sm font-semibold text-amber-900 mb-5">
                {message}
              </p>
              <div className="flex flex-col gap-3">
                {currentRoomCode && (
                  <>
                    <WoodButton
                      onClick={() =>
                        navigate({
                          to: '/$roomCode',
                          params: { roomCode: currentRoomCode },
                        })
                      }
                      className="w-full"
                    >
                      <span className="inline-flex items-center gap-2">
                        <LogIn size={18} /> Current room
                      </span>
                    </WoodButton>
                    <WoodButton onClick={onForceJoin} className="w-full">
                      <span className="inline-flex items-center gap-2">
                        <RotateCw size={18} /> Join this room
                      </span>
                    </WoodButton>
                  </>
                )}
                {!currentRoomCode && onRetry && (
                  <WoodButton onClick={onRetry} className="w-full">
                    <span className="inline-flex items-center gap-2">
                      <RotateCw size={18} /> Retry
                    </span>
                  </WoodButton>
                )}
                <WoodButton
                  onClick={() => navigate({ to: '/' })}
                  className="w-full"
                >
                  <span className="inline-flex items-center gap-2">
                    <ArrowLeft size={18} /> Home
                  </span>
                </WoodButton>
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  )
}
