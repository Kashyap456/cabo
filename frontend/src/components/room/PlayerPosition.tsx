import { motion } from 'framer-motion'

import { cn } from '@/lib/utils'

interface PlayerPositionProps {
  playerId: string
  nickname: string
  cardCount: number
  position: { x: number; y: number }
  tableDimensions: { width: number; height: number }
  isCurrentPlayer?: boolean
  isHost?: boolean
  isTurn?: boolean
  isFocused?: boolean
  isDisabled?: boolean
  score?: number
  rank?: number
  isEndGame?: boolean
  onClick: () => void
}

export default function PlayerPosition({
  playerId,
  nickname,
  cardCount,
  position,
  tableDimensions,
  isCurrentPlayer = false,
  isHost = false,
  isTurn = false,
  isFocused = false,
  isDisabled = false,
  score,
  rank,
  isEndGame = false,
  onClick,
}: PlayerPositionProps) {
  const left = (position.x / tableDimensions.width) * 100
  const top = (position.y / tableDimensions.height) * 100

  return (
    <motion.button
      type="button"
      data-testid="player"
      data-player-position="true"
      data-player-id={playerId}
      data-nickname={nickname}
      data-score={score}
      data-focused={isFocused}
      disabled={isDisabled}
      onClick={onClick}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      whileTap={isDisabled ? undefined : { scale: 0.96 }}
      className={cn(
        'absolute z-20 min-h-12 w-[84px] border-2 border-amber-950 px-2 py-1 text-center shadow-lg transition-colors sm:w-[104px]',
        isCurrentPlayer
          ? 'bg-yellow-500 text-amber-950'
          : 'bg-amber-800 text-yellow-50',
        isTurn && !isEndGame && 'ring-4 ring-yellow-300',
        isFocused && 'border-yellow-200 bg-amber-700 ring-2 ring-yellow-200',
        isDisabled && 'cursor-default',
      )}
      style={{ left: `${left}%`, top: `${top}%`, translate: '-50% -50%' }}
      aria-label={`Show ${nickname}'s hand`}
    >
      <span className="block truncate text-xs font-bold sm:text-sm">
        {nickname}
      </span>
      <span className="block text-[10px] font-semibold opacity-80 sm:text-xs">
        {isEndGame && rank ? `#${rank} - ${score} pts` : `${cardCount} cards`}
        {!isEndGame && isHost ? ' - Host' : ''}
      </span>
    </motion.button>
  )
}
