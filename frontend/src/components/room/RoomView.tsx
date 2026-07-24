import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion'
import { Pencil } from 'lucide-react'
import { RoomPhase, useIsHost, useRoomStore } from '../../stores/game_state'
import { useAuthStore } from '../../stores/auth'
import { useStartGame } from '../../api/rooms'
import GameTable from '../game/GameTable'
import Deck from '../game/Deck'
import WoodButton from '../ui/WoodButton'
import GameStatus from '../game/GameStatus'
import NicknameModal from '../home/NicknameModal'
import ActionPanel from './ActionPanel'
import ActionResolutionStage from './ActionResolutionStage'
import HandTray from './HandTray'
import PlayerPosition from './PlayerPosition'
import StackFailureStage from './StackFailureStage'
import { calculatePlayerPositions } from '@/utils/tablePositions'
import { useIsMobile } from '@/hooks/useIsMobile'
import { useCardVisibility } from '@/hooks/useCardVisibility'
import { useSpecialActionHandler } from '@/hooks/useSpecialActionHandler'
import { useGameWebSocket } from '@/api/game_ws'
import { GamePhase, useGamePlayStore } from '@/stores/game_play_state'

export default function RoomView() {
  // Room state
  const { players, roomCode, phase: roomPhase } = useRoomStore()
  const isHost = useIsHost()
  const { sessionId, nickname } = useAuthStore()
  const startGameMutation = useStartGame()
  const navigate = useNavigate()
  const [nicknameModalOpen, setNicknameModalOpen] = useState(false)
  const [focusedPlayerId, setFocusedPlayerId] = useState<string | null>(null)

  // Game state (only used when in game)
  const gamePlayState = useGamePlayStore()
  const { sendMessage, disconnect } = useGameWebSocket()
  const { isCardVisible } = useCardVisibility()

  // Table dimensions
  const [tableDimensions, setTableDimensions] = useState({
    width: 1000,
    height: 600,
  })

  // Special action handler for game
  useSpecialActionHandler()

  // Check if we're on mobile and orientation
  const { isMobile, isLandscape } = useIsMobile()

  useEffect(() => {
    const updateDimensions = () => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      const mobileLayout = vw < 1024 || vh < 500
      const width = mobileLayout ? vw - 16 : Math.min(vw * 0.85, 1200)
      const height = mobileLayout ? vh - 104 : Math.min(vh * 0.75, 700)
      setTableDimensions({ width, height })
    }

    updateDimensions()
    window.addEventListener('resize', updateDimensions)
    return () => window.removeEventListener('resize', updateDimensions)
  }, [])

  // Game logic helpers
  const isInGame =
    roomPhase === RoomPhase.IN_GAME || roomPhase === RoomPhase.ENDED
  const isEndGame =
    roomPhase === RoomPhase.ENDED ||
    (isInGame && gamePlayState.phase === GamePhase.ENDED)
  const endGameData = gamePlayState.endGameData

  // Client-side countdown timer
  const [clientCountdown, setClientCountdown] = useState<number | null>(null)

  useEffect(() => {
    if (isEndGame && endGameData?.countdownSeconds) {
      // Initialize client countdown
      setClientCountdown(endGameData.countdownSeconds)

      const interval = setInterval(() => {
        setClientCountdown((prev) => {
          if (prev === null || prev <= 0) {
            clearInterval(interval)
            return 0
          }
          return prev - 1
        })
      }, 1000)

      return () => clearInterval(interval)
    }
  }, [isEndGame, endGameData?.countdownSeconds])

  // Update client countdown when we get updates from server
  useEffect(() => {
    if (endGameData?.countdownSeconds !== undefined) {
      setClientCountdown(endGameData.countdownSeconds)
    }
  }, [endGameData?.countdownSeconds])

  // Get the actual player list we'll be rendering
  const displayPlayers = isInGame ? gamePlayState.players : players

  // Calculate rankings from endgame scores
  const playerRankings = endGameData?.finalScores
    ? [...endGameData.finalScores]
        .sort((a, b) => a.score - b.score)
        .map((score, index) => ({
          ...score,
          rank: index + 1,
        }))
    : []

  // Calculate player positions based on the actual players we're showing
  const currentPlayerIndex = displayPlayers.findIndex((p) => p.id === sessionId)
  const positions = calculatePlayerPositions(
    displayPlayers.length || 1,
    currentPlayerIndex >= 0 ? currentPlayerIndex : 0,
    tableDimensions.width,
    tableDimensions.height,
  )
  const currentPlayer = isInGame
    ? gamePlayState.players.find((p) => p.id === sessionId)
    : null
  const isMyTurn =
    isInGame &&
    currentPlayer &&
    currentPlayer.id === gamePlayState.currentPlayerId
  const gamePhase = isInGame ? gamePlayState.phase : null

  useEffect(() => {
    if (!sessionId || !isInGame) return

    if (
      gamePhase === GamePhase.CARD_DRAWN ||
      (gamePlayState.specialAction?.playerId === sessionId &&
        gamePlayState.specialAction.type === 'VIEW_OWN') ||
      (gamePhase === GamePhase.STACK_GIVE_CARD &&
        gamePlayState.stackGiveTarget?.fromPlayer === sessionId)
    ) {
      setFocusedPlayerId(sessionId)
    }
  }, [
    gamePhase,
    gamePlayState.specialAction,
    gamePlayState.stackGiveTarget,
    isInGame,
    sessionId,
  ])

  useEffect(() => {
    if (gamePlayState.actionResolution || gamePlayState.stackFailure) {
      setFocusedPlayerId(null)
    }
  }, [gamePlayState.actionResolution, gamePlayState.stackFailure])

  // Handle deck click
  const handleDeckClick = () => {
    if (
      isMyTurn &&
      gamePhase === GamePhase.DRAW_PHASE &&
      !gamePlayState.drawnCard
    ) {
      sendMessage({ type: 'draw_card' })
    }
  }

  // Handle drawn card actions
  const handleDrawnCardClick = () => {
    if (
      gamePlayState.drawnCard &&
      isMyTurn &&
      gamePhase === GamePhase.CARD_DRAWN
    ) {
      sendMessage({ type: 'play_drawn_card' })
    }
  }

  // Handle leaving the game
  const handleLeaveGame = () => {
    // Disconnect WebSocket first
    disconnect()
    // Navigate to homepage
    navigate({ to: '/' })
    // Clear game state after a short delay
    setTimeout(() => {
      gamePlayState.resetGameState()
      useRoomStore.getState().reset()
    }, 100)
  }

  // Handle hand card replacement
  const handleHandCardClick = (playerId: string, cardIndex: number) => {
    const player = isInGame
      ? gamePlayState.players.find((p) => p.id === playerId)
      : null
    if (!player) return

    // Handle card replacement during CARD_DRAWN phase
    if (
      playerId === sessionId &&
      isMyTurn &&
      gamePhase === GamePhase.CARD_DRAWN &&
      gamePlayState.drawnCard
    ) {
      sendMessage({
        type: 'replace_and_play',
        hand_index: cardIndex,
      })
      return
    }

    // Handle special actions and stack selection
    if (gamePlayState.isCardSelectable(playerId, cardIndex, sessionId)) {
      gamePlayState.selectCard(playerId, cardIndex)

      // Handle stack execution
      if (
        gamePhase === GamePhase.STACK_CALLED &&
        gamePlayState.stackCaller?.playerId === sessionId
      ) {
        if (playerId === sessionId) {
          sendMessage({
            type: 'execute_stack',
            card_index: cardIndex,
          })
        } else {
          sendMessage({
            type: 'execute_stack',
            card_index: cardIndex,
            target_player_id: playerId,
          })
        }
        gamePlayState.clearSelectedCards()
        return
      }

      // Handle giving card after successful opponent stack
      if (
        gamePhase === GamePhase.STACK_GIVE_CARD &&
        gamePlayState.stackGiveTarget?.fromPlayer === sessionId &&
        playerId === sessionId // Can only select own cards to give
      ) {
        sendMessage({
          type: 'give_stack_card',
          card_index: cardIndex,
        })
        gamePlayState.clearSelectedCards()
        return
      }
    }
  }

  const getDisplayCards = (player: (typeof displayPlayers)[number]) => {
    const cards = isInGame && 'cards' in player ? player.cards : []

    return cards.map((card: any, cardIndex: number) => {
      const visible = isEndGame || isCardVisible(player.id, cardIndex, card)
      const canReplace =
        gamePhase === GamePhase.CARD_DRAWN &&
        player.id === sessionId &&
        Boolean(gamePlayState.drawnCard) &&
        Boolean(isMyTurn)

      return {
        id: card.id,
        value: visible ? card.rank : undefined,
        suit: visible ? card.suit : undefined,
        isFaceDown: !visible,
        isSelected: gamePlayState.selectedCards.some(
          (selection) =>
            selection.playerId === player.id &&
            selection.cardIndex === cardIndex,
        ),
        isBeingViewed:
          gamePlayState.viewingIndicator?.playerId === player.id &&
          gamePlayState.viewingIndicator.cardIndex === cardIndex,
        isSelectable:
          isInGame &&
          !isEndGame &&
          (canReplace ||
            gamePlayState.isCardSelectable(
              player.id,
              cardIndex,
              sessionId ?? undefined,
            )),
      }
    })
  }

  const unifiedPlayers = displayPlayers.map((player) => {
    const roomPlayer = players.find((candidate) => candidate.id === player.id)
    return {
      id: player.id,
      nickname: player.nickname || roomPlayer?.nickname || 'Unknown',
      isCurrentPlayer: player.id === sessionId,
      isHost: roomPlayer?.isHost || false,
      isTurn: isInGame && player.id === gamePlayState.currentPlayerId,
      cards: getDisplayCards(player),
    }
  })
  const focusedPlayer = unifiedPlayers.find(
    (player) => player.id === focusedPlayerId,
  )

  const handActionPrompt = (() => {
    if (gamePhase === GamePhase.CARD_DRAWN) return 'Choose a card to replace'
    if (gamePhase === GamePhase.STACK_CALLED) return 'Choose a card to stack'
    if (gamePhase === GamePhase.STACK_GIVE_CARD) return 'Choose a card to give'
    switch (gamePlayState.specialAction?.type) {
      case 'VIEW_OWN':
        return 'Choose one of your cards'
      case 'VIEW_OPPONENT':
        return 'Choose a card to view'
      case 'SWAP_CARDS':
      case 'KING_SWAP':
        return 'Choose a card to swap'
      case 'KING_VIEW':
        return 'Choose a card to view'
      default:
        return undefined
    }
  })()

  // Use the same layout for both mobile and desktop
  return (
    <GameTable
      isMobile={isMobile}
      showPositionGuides={false}
      data-table-container
      data-testid="room-view"
      data-room-phase={roomPhase}
      data-game-phase={gamePhase ?? ''}
      data-current-player-id={gamePlayState.currentPlayerId}
    >
      <NicknameModal
        open={nicknameModalOpen}
        onOpenChange={setNicknameModalOpen}
        onNicknameUpdated={(updatedNickname) =>
          sendMessage({
            type: 'update_nickname',
            nickname: updatedNickname,
          })
        }
      />
      <LayoutGroup>
        {/* Nickname board - show in waiting room or when game status not visible */}
        {(!isInGame || isEndGame) && nickname && (
          <div className="fixed top-4 left-4 bg-amber-100 border-4 border-amber-900 rounded-lg p-3 shadow-lg z-50">
            <div className="flex items-center gap-2">
              <span className="text-amber-900 text-sm">Playing as:</span>
              <span className="text-amber-900 font-bold text-lg">
                {nickname}
              </span>
              <button
                onClick={() => setNicknameModalOpen(true)}
                aria-label="Change nickname"
                title="Change nickname"
                className="text-amber-700 hover:text-amber-900 transition-colors cursor-pointer"
              >
                <Pencil size={18} />
              </button>
            </div>
          </div>
        )}

        {/* Game status - show in top left during game (but not endgame) */}
        {/* On mobile portrait, position below deck; on landscape, keep top left */}
        {isInGame && !isEndGame && (
          <GameStatus isMobile={isMobile} isLandscape={isLandscape} />
        )}

        {/* Room info display - hide during gameplay */}
        {!isInGame && (
          <div className="fixed top-4 right-4 z-20">
            <div
              className="border-4 border-yellow-500/80 px-4 py-3 rounded-lg shadow-wood-deep"
              style={{
                background:
                  'linear-gradient(180deg, #D2B48C 0%, #C19A6B 50%, #D2B48C 100%)',
              }}
            >
              <div className="flex flex-col gap-2">
                <div>
                  <p className="text-wood-darker font-bold text-xs uppercase">
                    Room Code
                  </p>
                  <p className="text-yellow-100 font-black text-xl tracking-wider text-shadow-painted">
                    <span data-testid="room-code">{roomCode}</span>
                  </p>
                </div>
                <div className="border-t-2 border-wood-medium pt-2">
                  <p className="text-yellow-100 font-bold text-sm">
                    {players.length} / 8 Players
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="absolute inset-0">
          {unifiedPlayers.map((player, index) => {
            const playerRanking = playerRankings.find(
              (ranking) => ranking.player_id === player.id,
            )

            return (
              <PlayerPosition
                key={player.id}
                playerId={player.id}
                nickname={player.nickname}
                cardCount={player.cards.length}
                isHost={player.isHost}
                isCurrentPlayer={player.isCurrentPlayer}
                isTurn={player.isTurn}
                isFocused={focusedPlayerId === player.id}
                isDisabled={Boolean(
                  gamePlayState.actionResolution || gamePlayState.stackFailure,
                )}
                score={playerRanking?.score}
                rank={playerRanking?.rank}
                isEndGame={isEndGame}
                position={positions[index]}
                tableDimensions={tableDimensions}
                onClick={() => setFocusedPlayerId(player.id)}
              />
            )
          })}
        </div>

        {isInGame &&
          focusedPlayer &&
          !gamePlayState.actionResolution &&
          !gamePlayState.stackFailure && (
            <HandTray
              player={focusedPlayer}
              onClose={() => setFocusedPlayerId(null)}
              onCardClick={handleHandCardClick}
              actionPrompt={handActionPrompt}
            />
          )}

        <ActionResolutionStage
          resolution={gamePlayState.actionResolution}
          players={unifiedPlayers}
        />
        <StackFailureStage failure={gamePlayState.stackFailure} />

        {/* Center content - changes based on phase */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
          <AnimatePresence>
            {/* Waiting phase content */}
            {roomPhase === RoomPhase.WAITING && (
              <motion.div
                key="waiting"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="text-center"
              >
                {players.length < 2 ? (
                  <div>
                    <p className="text-white/80 text-lg font-semibold mb-2">
                      Waiting for players...
                    </p>
                    <p className="text-white/60 text-sm">
                      Need at least {2 - players.length} more player
                      {2 - players.length > 1 ? 's' : ''}
                    </p>
                  </div>
                ) : isHost ? (
                  <WoodButton
                    data-testid="start-game"
                    variant="large"
                    onClick={() => startGameMutation.mutate(roomCode)}
                    disabled={startGameMutation.isPending}
                    className="min-w-[200px]"
                  >
                    {startGameMutation.isPending ? 'Starting...' : 'Start Game'}
                  </WoodButton>
                ) : (
                  <div>
                    <p className="text-white/80 text-lg font-semibold">
                      Waiting for host to start
                    </p>
                  </div>
                )}
              </motion.div>
            )}

            {/* In-game content (only show deck during active play) */}
            {roomPhase === RoomPhase.IN_GAME && !isEndGame && (
              <motion.div
                key="playing"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="flex items-center justify-center"
              >
                {/* Deck with integrated drawn card slot and discard pile */}
                <Deck
                  deckCount={gamePlayState.deckCards.length}
                  deckCardIds={gamePlayState.deckCards} // Pass all card IDs in deck
                  discardPile={
                    gamePlayState.topDiscardCard
                      ? [
                          {
                            id: gamePlayState.topDiscardCard.id,
                            value: gamePlayState.topDiscardCard.rank,
                            suit: gamePlayState.topDiscardCard.suit,
                          },
                        ]
                      : []
                  }
                  drawnCard={
                    gamePlayState.drawnCard
                      ? {
                          id: gamePlayState.drawnCard.id,
                          rank: gamePlayState.drawnCard.rank,
                          suit: gamePlayState.drawnCard.suit,
                          // Show face based on visibility
                          isFaceDown:
                            !gamePlayState.drawnCard.isTemporarilyViewed,
                        }
                      : null
                  }
                  onDrawFromDeck={handleDeckClick}
                  onDrawnCardClick={handleDrawnCardClick}
                  isCurrentPlayerTurn={isMyTurn}
                  gamePhase={gamePhase}
                />
              </motion.div>
            )}

            {/* Endgame content - simple progress bar */}
            {isEndGame && endGameData && clientCountdown !== null && (
              <motion.div
                key="endgame"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="flex flex-col items-center gap-4"
              >
                {/* Winner text */}
                <div className="text-center">
                  <h3 className="text-2xl font-bold text-yellow-300 text-shadow-lg mb-1">
                    <span data-testid="winner-name">
                      {endGameData.winnerName}
                    </span>{' '}
                    Wins!
                  </h3>
                  <p className="text-sm text-yellow-100">
                    Redirecting in {clientCountdown}s...
                  </p>
                </div>

                {/* Progress bar */}
                <div className="w-64 h-3 bg-wood-darker/50 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-yellow-400 to-yellow-600"
                    initial={{ width: '100%' }}
                    animate={{ width: `${(clientCountdown / 30) * 100}%` }}
                    transition={{ duration: 1, ease: 'linear' }}
                  />
                </div>

                {/* Leave button */}
                <WoodButton
                  variant="small"
                  onClick={handleLeaveGame}
                  className="px-4 py-1 text-xs"
                >
                  Leave Now
                </WoodButton>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {isInGame && !isEndGame && currentPlayer && (
          <div
            data-testid={isMobile ? 'mobile-action-dock' : undefined}
            className={
              isMobile
                ? 'fixed inset-x-0 bottom-0 z-[60] bg-amber-950/95 p-2 pb-[calc(8px+env(safe-area-inset-bottom))] shadow-2xl'
                : 'fixed bottom-4 right-4 z-10'
            }
          >
            <ActionPanel isMobile={isMobile} />
          </div>
        )}
      </LayoutGroup>
    </GameTable>
  )
}
