import { X } from 'lucide-react'

import AnimatedCard from '../game/AnimatedCard'
import { cn } from '@/lib/utils'

export interface HandTrayCard {
  id?: string
  value?: number | string
  suit?: string
  isFaceDown: boolean
  isSelected?: boolean
  isSelectable?: boolean
  isBeingViewed?: boolean
}

export interface HandTrayPlayer {
  id: string
  nickname: string
  isCurrentPlayer: boolean
  cards: Array<HandTrayCard>
}

interface HandTrayProps {
  player: HandTrayPlayer
  actionPrompt?: string
  onClose: () => void
  onCardClick: (playerId: string, cardIndex: number) => void
}

export default function HandTray({
  player,
  actionPrompt,
  onClose,
  onCardClick,
}: HandTrayProps) {
  return (
    <section
      data-testid="hand-tray"
      data-player-id={player.id}
      className="fixed bottom-[calc(88px+env(safe-area-inset-bottom))] left-2 right-2 z-50 mx-auto max-w-3xl border-2 border-yellow-600 bg-amber-950/95 p-3 text-yellow-50 shadow-2xl backdrop-blur-sm lg:bottom-4 lg:left-1/2 lg:right-auto lg:w-[min(720px,calc(100vw-320px))] lg:-translate-x-1/2"
      aria-label={`${player.nickname}'s cards`}
    >
      <header className="mb-3 flex min-h-10 items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold">
            {player.nickname}
            {player.isCurrentPlayer ? ' - You' : ''}
          </h2>
          {actionPrompt && (
            <p className="truncate text-xs text-yellow-200">{actionPrompt}</p>
          )}
        </div>
        <button
          type="button"
          aria-label="Close hand"
          title="Close hand"
          onClick={onClose}
          className="grid h-10 w-10 shrink-0 place-items-center text-yellow-100 hover:bg-amber-800"
        >
          <X size={22} />
        </button>
      </header>

      <div className="flex min-h-24 gap-3 overflow-x-auto pb-1">
        {player.cards.map((card, index) => (
          <button
            key={`${player.id}-${card.id ?? index}`}
            type="button"
            data-testid="hand-card"
            data-player-id={player.id}
            data-card-index={index}
            data-card-id={card.id}
            data-face-down={card.isFaceDown}
            data-selectable={Boolean(card.isSelectable)}
            data-rank={!card.isFaceDown ? card.value : undefined}
            data-suit={!card.isFaceDown ? card.suit : undefined}
            disabled={!card.isSelectable}
            onClick={() => onCardClick(player.id, index)}
            className={cn(
              'relative h-24 w-16 shrink-0 disabled:cursor-default',
              card.isSelectable && 'ring-2 ring-blue-300',
              card.isSelected && 'ring-4 ring-yellow-300',
            )}
            aria-label={`Card ${index + 1}`}
          >
            <AnimatedCard
              value={card.value}
              suit={card.suit}
              isFaceDown={card.isFaceDown}
              isSelected={card.isSelected}
              isBeingViewed={card.isBeingViewed}
              motionMode="static"
              size="focus"
            />
          </button>
        ))}
      </div>
    </section>
  )
}
