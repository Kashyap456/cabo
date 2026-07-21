import { motion, AnimatePresence } from 'framer-motion'
import AnimatedCard from './AnimatedCard'
import { GamePhase } from '../../stores/game_play_state'

interface DrawnCardSlotProps {
  drawnCard?: {
    id?: string
    rank: string | number
    suit: string
    isFaceDown?: boolean
  }
  isCurrentPlayer: boolean
  onCardClick?: () => void
  gamePhase?: GamePhase
}

const DrawnCardSlot = ({
  drawnCard,
  isCurrentPlayer,
  onCardClick,
  gamePhase,
}: DrawnCardSlotProps) => {
  const isSelectable =
    drawnCard && isCurrentPlayer && gamePhase === GamePhase.CARD_DRAWN
  return (
    <div
      className="relative w-8 h-12 lg:w-12 lg:h-18"
      data-testid="drawn-card-slot"
      data-has-card={Boolean(drawnCard)}
      data-face-down={drawnCard ? drawnCard.isFaceDown !== false : undefined}
      data-rank={
        drawnCard && !drawnCard.isFaceDown ? drawnCard.rank : undefined
      }
      data-suit={
        drawnCard && !drawnCard.isFaceDown ? drawnCard.suit : undefined
      }
    >
      {/* Label for drawn card area */}
      {drawnCard && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="absolute -top-6 lg:-top-8 left-1/2 -translate-x-1/2 text-white text-[10px] lg:text-xs font-bold whitespace-nowrap"
        >
          {isCurrentPlayer ? 'Your Draw' : 'Drawn Card'}
        </motion.div>
      )}

      {/* Card slot */}
      <div
        className="relative w-8 h-12 lg:w-12 lg:h-18"
        data-testid={drawnCard ? 'drawn-card' : 'drawn-card-empty'}
        onClick={isSelectable ? onCardClick : undefined}
      >
        <AnimatePresence>
          {drawnCard ? (
            <AnimatedCard
              key={drawnCard.id!}
              cardId={drawnCard.id}
              value={drawnCard.isFaceDown ? undefined : drawnCard.rank}
              suit={drawnCard.isFaceDown ? undefined : drawnCard.suit}
              isFaceDown={drawnCard.isFaceDown !== false}
              isFlipped={false} // Never use the flip that mirrors
              className="w-8 h-12 lg:w-12 lg:h-18 absolute inset-0"
              isSelectable={isSelectable}
            />
          ) : (
            // Empty slot placeholder
            <div className="w-8 h-12 lg:w-12 lg:h-18 border-2 border-dashed border-white/20 rounded-lg flex items-center justify-center text-center">
              <span className="text-white/30 text-[10px] lg:text-xs">
                Draw Slot
              </span>
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Hint text for current player */}
      {isSelectable && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
          className="absolute -bottom-6 lg:-bottom-8 left-1/2 -translate-x-1/2 text-green-400 text-[10px] lg:text-xs whitespace-nowrap"
        >
          Click to play
        </motion.p>
      )}
    </div>
  )
}

export default DrawnCardSlot
