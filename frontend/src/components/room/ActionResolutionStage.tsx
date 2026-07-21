import { AnimatePresence, motion } from 'framer-motion'

import AnimatedCard from '../game/AnimatedCard'
import type { ActionResolution } from '@/stores/game_play_state'
import type { HandTrayPlayer } from './HandTray'
import { cn } from '@/lib/utils'

interface ActionResolutionStageProps {
  resolution: ActionResolution | null
  players: Array<HandTrayPlayer>
}

const swapActions = new Set(['cards_swapped', 'king_cards_swapped'])

export default function ActionResolutionStage({
  resolution,
  players,
}: ActionResolutionStageProps) {
  const participantIds = resolution
    ? [resolution.playerId, resolution.targetId].filter(
        (id): id is string => Boolean(id),
      )
    : []
  const participants = participantIds
    .map((id) => players.find((player) => player.id === id))
    .filter((player): player is HandTrayPlayer => Boolean(player))
  const isSwap = Boolean(
    resolution && swapActions.has(resolution.actionType),
  )

  return (
    <AnimatePresence>
      {resolution && participants.length > 0 && (
        <motion.section
          key={resolution.actionId}
          data-testid="action-stage"
          data-action-id={resolution.actionId}
          data-action-type={resolution.actionType}
          className="pointer-events-none fixed inset-x-2 bottom-24 top-14 z-[55] flex items-center justify-center bg-black/60 lg:bottom-4 lg:top-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          aria-label="Resolved game action"
        >
          <motion.div
            className={cn(
              'grid max-h-full w-full max-w-4xl gap-2 overflow-y-auto border-2 border-yellow-500 bg-amber-950 p-3 text-yellow-50 shadow-2xl sm:p-4',
              participants.length === 2
                ? 'grid-cols-1 md:grid-cols-2'
                : 'grid-cols-1',
            )}
            initial={{ y: 24, scale: 0.96 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 18, scale: 0.97 }}
            transition={{ duration: 0.2 }}
          >
            <div className="col-span-full text-center">
              <p className="text-xs font-bold uppercase text-yellow-300">
                {isSwap ? 'Cards swapped' : 'Card played'}
              </p>
            </div>

            {participants.map((player, participantIndex) => {
              const selectedIndex =
                participantIndex === 0
                  ? resolution.playerIndex ?? resolution.handIndex
                  : resolution.targetIndex

              return (
                <div
                  key={player.id}
                  data-testid="action-stage-hand"
                  data-player-id={player.id}
                  className="min-w-0 border border-amber-700 bg-amber-900/80 p-2"
                >
                  <h2 className="mb-2 truncate text-center text-sm font-bold sm:text-base">
                    {player.nickname}
                    {player.isCurrentPlayer ? ' - You' : ''}
                  </h2>
                  <div className="flex min-h-24 gap-2 overflow-x-auto py-1">
                    {player.cards.map((card, cardIndex) => {
                      const isMoving = isSwap && cardIndex === selectedIndex
                      const travelDirection = participantIndex === 0 ? 1 : -1

                      return (
                        <motion.div
                          key={`${player.id}-${card.id ?? cardIndex}`}
                          data-testid="action-stage-card"
                          data-player-id={player.id}
                          data-card-index={cardIndex}
                          data-card-id={card.id}
                          data-face-down={card.isFaceDown}
                          data-rank={!card.isFaceDown ? card.value : undefined}
                          data-suit={!card.isFaceDown ? card.suit : undefined}
                          data-transition-role={isMoving ? 'swap' : 'stable'}
                          className={cn(
                            'h-24 w-16 shrink-0',
                            isMoving && 'z-10 ring-4 ring-yellow-300',
                          )}
                          initial={
                            isMoving
                              ? {
                                  x: travelDirection * 120,
                                  rotate: travelDirection * 8,
                                  scale: 1.08,
                                }
                              : { opacity: 0.75 }
                          }
                          animate={{ x: 0, rotate: 0, scale: 1, opacity: 1 }}
                          transition={{
                            duration: isMoving ? 0.65 : 0.2,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        >
                          <AnimatedCard
                            value={card.value}
                            suit={card.suit}
                            isFaceDown={card.isFaceDown}
                            isBeingViewed={card.isBeingViewed}
                            motionMode="static"
                            size="focus"
                          />
                        </motion.div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </motion.div>
        </motion.section>
      )}
    </AnimatePresence>
  )
}
