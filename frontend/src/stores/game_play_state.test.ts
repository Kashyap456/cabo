import { beforeEach, describe, expect, it } from 'vitest'

import {
  GamePhase,
  Rank,
  Suit,
  useGamePlayStore,
} from './game_play_state'

describe('game play state swaps', () => {
  beforeEach(() => {
    useGamePlayStore.getState().resetGameState()
  })

  it('moves viewer visibility with swapped card identities', () => {
    useGamePlayStore.setState({
      phase: GamePhase.WAITING_FOR_SPECIAL_ACTION,
      players: [
        {
          id: 'alice',
          nickname: 'Alice',
          hasCalledCabo: false,
          cards: [{
            id: '11_hearts',
            rank: Rank.JACK,
            suit: Suit.HEARTS,
            isTemporarilyViewed: true,
          }],
        },
        {
          id: 'bob',
          nickname: 'Bob',
          hasCalledCabo: false,
          cards: [{
            id: '13_spades',
            rank: '?',
            suit: '?',
            isTemporarilyViewed: false,
          }],
        },
      ],
      cardVisibility: {
        alice: [['alice', 0]],
        bob: [['bob', 0]],
      },
    })

    useGamePlayStore.getState().swapCards('alice', 'bob', 0, 0)

    const state = useGamePlayStore.getState()
    expect(state.players[0].cards[0].id).toBe('13_spades')
    expect(state.players[1].cards[0].id).toBe('11_hearts')
    expect(state.players[1].cards[0].isTemporarilyViewed).toBe(true)
    expect(state.cardVisibility).toEqual({
      alice: [['bob', 0]],
      bob: [['alice', 0]],
    })
  })
})
