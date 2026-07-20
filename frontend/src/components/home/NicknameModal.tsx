import * as Dialog from '@radix-ui/react-dialog'
import axios from 'axios'
import { useState } from 'react'

import useCreateSession, { useUpdateNickname } from '@/api/auth'
import { useAuthStore } from '@/stores/auth'

interface NicknameModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onNicknameUpdated?: (nickname: string) => void
}

const NicknameModal = ({
  open,
  onOpenChange,
  onNicknameUpdated,
}: NicknameModalProps) => {
  const [nickname, setNickname] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const createSession = useCreateSession()
  const updateNickname = useUpdateNickname()
  const { nickname: currentNickname, sessionId } = useAuthStore()

  const getErrorMessage = (error: unknown) => {
    if (axios.isAxiosError(error)) {
      return error.response?.data?.detail || 'Unable to update nickname'
    }
    return 'Unable to update nickname'
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setNickname('')
      setErrorMessage(null)
    }
    onOpenChange(nextOpen)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (nickname.trim()) {
      const trimmedNickname = nickname.trim()
      setErrorMessage(null)

      if (currentNickname && sessionId) {
        updateNickname.mutate(trimmedNickname, {
          onSuccess: () => {
            onNicknameUpdated?.(trimmedNickname)
            setNickname('')
            onOpenChange(false)
          },
          onError: (error) => setErrorMessage(getErrorMessage(error)),
        })
      } else {
        createSession.mutate(trimmedNickname, {
          onSuccess: () => {
            setNickname('')
            onOpenChange(false)
          },
          onError: (error) => setErrorMessage(getErrorMessage(error)),
        })
      }
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 border-4 border-yellow-500/80 p-8 rounded-lg shadow-wood-deep w-96 overflow-hidden"
          style={{
            background:
              'linear-gradient(180deg, #D2B48C 0%, #C19A6B 50%, #D2B48C 100%)',
          }}
        >
          {/* Wood grain texture overlay */}
          <div className="absolute inset-0 opacity-40 pointer-events-none wood-texture" />

          <div className="relative">
            <Dialog.Title className="text-2xl font-black text-yellow-100 mb-2 text-center uppercase tracking-wider text-shadow-painted">
              {currentNickname ? 'Change Nickname' : 'Enter Nickname'}
            </Dialog.Title>

            {currentNickname && (
              <p className="text-center mb-4 font-bold text-yellow-100 text-shadow-dark">
                Current: {currentNickname}
              </p>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder={currentNickname ? 'New nickname' : 'Your nickname'}
                className="px-4 py-3 bg-white border-3 border-wood-dark rounded text-wood-darker placeholder-wood-medium/60 focus:outline-none focus:border-yellow-500/80 focus:shadow-gold-glow font-semibold shadow-wood-inset"
                autoFocus
                maxLength={100}
              />
              {errorMessage && (
                <p className="text-sm font-semibold text-red-900" role="alert">
                  {errorMessage}
                </p>
              )}
              <button
                type="submit"
                disabled={createSession.isPending || updateNickname.isPending}
                className="px-6 py-3 border-4 border-yellow-500/80 text-yellow-100 font-black uppercase tracking-wider rounded shadow-wood-deep hover:shadow-button-hover hover:border-yellow-400 hover:scale-105 active:scale-95 transition-all duration-200 text-shadow-painted"
                style={{
                  background:
                    'linear-gradient(180deg, #B45309 0%, #92400E 50%, #78350F 100%)',
                }}
              >
                {updateNickname.isPending
                  ? 'Changing...'
                  : currentNickname
                    ? 'Change'
                    : 'Submit'}
              </button>
            </form>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export default NicknameModal
