import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

interface AnimatedCardProps {
  cardId?: string // Unique card identity for layoutId
  value?: number | string
  suit?: string
  isFlipped?: boolean
  isFaceDown?: boolean
  onClick?: () => void
  className?: string
  animationDelay?: number
  isSelected?: boolean
  isSelectable?: boolean
  isBeingViewed?: boolean // True when someone is viewing this card
  size?: 'table' | 'focus'
  motionMode?: 'shared' | 'local' | 'static'
}

const AnimatedCard = ({
  cardId,
  value,
  suit,
  isFlipped = false,
  isFaceDown = true,
  onClick,
  className,
  animationDelay = 0,
  isSelected = false,
  isSelectable = false,
  isBeingViewed = false,
  size = 'table',
  motionMode = 'shared',
}: AnimatedCardProps) => {
  const [isAnimatingFlip, setIsAnimatingFlip] = useState(false)
  const [showFace, setShowFace] = useState(!isFaceDown)

  useEffect(() => {
    if (!isFaceDown && !showFace) {
      setIsAnimatingFlip(true)
      setTimeout(() => {
        setShowFace(true)
        setIsAnimatingFlip(false)
      }, 300)
    } else if (isFaceDown && showFace) {
      setIsAnimatingFlip(true)
      setTimeout(() => {
        setShowFace(false)
        setIsAnimatingFlip(false)
      }, 300)
    }
  }, [isFaceDown, showFace])

  const getRankDisplay = (rank: number | string | undefined) => {
    if (rank === undefined) return '?'

    const rankValue = typeof rank === 'string' ? rank.toUpperCase() : rank

    switch (rankValue) {
      case 'ACE':
      case 1:
        return 'A'
      case 'JACK':
      case 11:
        return 'J'
      case 'QUEEN':
      case 12:
        return 'Q'
      case 'KING':
      case 13:
        return 'K'
      case 'JOKER':
      case 0:
        return '🃏'
      default:
        return rankValue.toString()
    }
  }

  const getSuitSymbol = (cardSuit?: string) => {
    if (!cardSuit) return ''
    switch (cardSuit.toLowerCase()) {
      case 'hearts':
        return '♥'
      case 'diamonds':
        return '♦'
      case 'clubs':
        return '♣'
      case 'spades':
        return '♠'
      default:
        return ''
    }
  }

  const getSuitColor = () => {
    if (!suit) return ''
    const suitLower = suit.toLowerCase()
    if (suitLower === 'hearts' || suitLower === 'diamonds') {
      return 'text-red-500'
    }
    if (suitLower === 'clubs' || suitLower === 'spades') {
      return 'text-gray-900'
    }
    return ''
  }

  const isFocusSize = size === 'focus'
  const sizeClasses = isFocusSize ? 'w-16 h-24' : 'w-8 h-12 lg:w-12 lg:h-18'

  const cardBack = (
    <div className="w-full h-full bg-gradient-to-br from-blue-600 to-blue-700 border border-gray-300 rounded-md lg:rounded-lg flex flex-col items-center justify-center shadow-lg">
      <div
        className={
          isFocusSize
            ? 'text-base font-bold text-white'
            : 'text-[8px] font-bold text-white lg:text-xs'
        }
      >
        CABO
      </div>
      <div
        className={
          isFocusSize ? 'text-3xl text-white' : 'text-sm text-white lg:text-2xl'
        }
      >
        🌴
      </div>
    </div>
  )

  const isJoker = value === 'JOKER' || value === 0
  const rankDisplay = getRankDisplay(value)

  const cardFace = (
    <div
      className={cn(
        `${sizeClasses} border border-gray-300 rounded-md lg:rounded-lg flex flex-col items-center justify-center shadow-lg`,
        // Set background based on whether it's a joker or regular card
        isJoker && suit?.toLowerCase() === 'spades'
          ? 'bg-black text-white'
          : isJoker && suit?.toLowerCase() === 'hearts'
            ? 'bg-red-500 text-white'
            : 'bg-white',
        // Apply text color for regular cards
        !isJoker && getSuitColor(),
        className,
      )}
    >
      {isJoker ? (
        <div className={isFocusSize ? 'text-4xl' : 'text-lg lg:text-4xl'}>
          🃏
        </div>
      ) : (
        <>
          <div
            className={
              isFocusSize
                ? 'text-2xl font-bold'
                : 'font-bold text-xs lg:text-xl'
            }
          >
            {rankDisplay}
          </div>
          {suit && (
            <div
              className={
                isFocusSize
                  ? 'text-3xl -mt-1'
                  : 'text-sm lg:text-2xl -mt-0 lg:-mt-1'
              }
            >
              {getSuitSymbol(suit)}
            </div>
          )}
        </>
      )}
    </div>
  )

  return (
    // OUTER: shared-layout container, no custom transforms
    <motion.div
      layoutId={motionMode === 'shared' ? cardId : undefined}
      layout={motionMode !== 'static'}
      initial={false}
      animate={{ scale: isSelected ? 1.05 : 1, opacity: 1 }}
      // Only apply exit animation if there's no layoutId (no FLIP animation)
      exit={motionMode === 'shared' && cardId ? undefined : { opacity: 0 }}
      className={cn(
        `${sizeClasses} rounded-md lg:rounded-lg`,
        className,
        isSelectable ? 'cursor-pointer' : 'cursor-default',
        // Add glowing purple ring and pulse animation when being viewed
        isBeingViewed &&
          'ring-4 ring-purple-500 ring-opacity-75 animate-pulse shadow-lg shadow-purple-500/50',
      )}
      whileHover={isSelectable ? { scale: 1.05 } : {}}
      whileTap={isSelectable ? { scale: 0.95 } : {}}
      onClick={isSelectable ? onClick : undefined}
    >
      {/* INNER: flip-only wrapper */}
      <AnimatePresence mode="popLayout" initial={false}>
        {showFace ? (
          <motion.div
            key="face"
            initial={{ rotateY: -90 }}
            animate={{ rotateY: 0 }}
            exit={{ rotateY: 90 }}
            transition={{ duration: 0.3 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="w-full h-full"
          >
            {cardFace}
          </motion.div>
        ) : (
          <motion.div
            key="back"
            initial={{ rotateY: 90 }}
            animate={{ rotateY: 0 }}
            exit={{ rotateY: -90 }}
            transition={{ duration: 0.3 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="w-full h-full"
          >
            {cardBack}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export default AnimatedCard
