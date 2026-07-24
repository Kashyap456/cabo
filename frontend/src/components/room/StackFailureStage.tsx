import { AnimatePresence, motion } from 'framer-motion'
import { Plus, X } from 'lucide-react'

import AnimatedCard from '../game/AnimatedCard'
import type { StackFailure } from '@/stores/game_play_state'

interface StackFailureStageProps {
  failure: StackFailure | null
}

function PublicCard({
  label,
  card,
  testId,
}: {
  label: string
  card: StackFailure['attemptedCard']
  testId: string
}) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <p className="text-xs font-bold uppercase text-zinc-300">{label}</p>
      <div
        data-testid={testId}
        data-card-id={card.id}
        data-rank={card.rank}
        data-suit={card.suit ?? undefined}
        data-face-down="false"
        className="h-24 w-16"
      >
        <AnimatedCard
          value={card.rank}
          suit={card.suit ?? undefined}
          isFaceDown={false}
          motionMode="static"
          size="focus"
        />
      </div>
    </div>
  )
}

export default function StackFailureStage({
  failure,
}: StackFailureStageProps) {
  return (
    <AnimatePresence>
      {failure && (
        <motion.section
          key={`${failure.playerId}-${failure.attemptedCard.id}`}
          data-testid="stack-failure-stage"
          data-player-id={failure.playerId}
          data-attempted-player-id={failure.attemptedPlayerId}
          data-attempted-index={failure.attemptedIndex}
          className="pointer-events-none fixed inset-x-2 bottom-24 top-14 z-[56] flex items-center justify-center bg-black/70 lg:bottom-4 lg:top-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          aria-label="Incorrect stack result"
        >
          <motion.div
            className="w-full max-w-xl border-2 border-red-500 bg-zinc-950 p-4 text-zinc-50 shadow-2xl sm:p-6"
            initial={{ y: 20, scale: 0.96 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 12, scale: 0.98 }}
          >
            <header className="mb-5 text-center">
              <div className="mb-2 flex items-center justify-center gap-2 text-red-400">
                <X size={28} strokeWidth={3} />
                <h2 className="text-xl font-black sm:text-2xl">
                  Incorrect stack
                </h2>
              </div>
              <p className="text-sm text-zinc-300">
                {failure.playerName} played the wrong rank
              </p>
            </header>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <PublicCard
                label="Needed"
                card={failure.expectedCard}
                testId="stack-expected-card"
              />

              <motion.div
                className="grid h-11 w-11 place-items-center rounded-full border-2 border-red-500 bg-red-950 text-red-300"
                initial={{ scale: 0 }}
                animate={{ scale: [0, 1.2, 1] }}
                transition={{ delay: 0.25, duration: 0.35 }}
              >
                <X size={25} strokeWidth={3} />
              </motion.div>

              <motion.div
                animate={{ x: [0, -9, 9, -7, 7, 0] }}
                transition={{ delay: 0.2, duration: 0.5 }}
              >
                <PublicCard
                  label="Attempted"
                  card={failure.attemptedCard}
                  testId="stack-attempted-card"
                />
              </motion.div>
            </div>

            <div className="my-5 h-px bg-zinc-700" />

            <div className="flex items-center justify-center gap-4">
              <motion.div
                data-testid="stack-penalty-card"
                data-card-id={failure.penaltyCardId}
                data-face-down="true"
                className="h-24 w-16"
                initial={{ y: -50, opacity: 0, rotate: -8 }}
                animate={{ y: 0, opacity: 1, rotate: 0 }}
                transition={{ delay: 0.55, duration: 0.45 }}
              >
                <AnimatedCard
                  isFaceDown
                  motionMode="static"
                  size="focus"
                />
              </motion.div>
              <div className="flex items-center gap-2 text-zinc-100">
                <Plus size={24} className="text-red-400" />
                <div>
                  <p className="text-lg font-black">1 penalty card</p>
                  <p className="text-xs text-zinc-400">
                    Added to {failure.playerName}&apos;s hand
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.section>
      )}
    </AnimatePresence>
  )
}
