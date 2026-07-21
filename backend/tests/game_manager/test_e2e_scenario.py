from services.e2e_scenarios import get_e2e_scenario
from services.game_manager import CaboGame, GamePhase, Rank, Suit


def test_four_player_contract_deal_and_start_are_deterministic():
    scenario = get_e2e_scenario("four-player-contract-v1")
    assert scenario.player_names == ("Alice", "Bob", "Carmen", "Dmitri")
    game = CaboGame(
        ["alice", "bob", "carmen", "dmitri"],
        ["Alice", "Bob", "Carmen", "Dmitri"],
        deck_cards=scenario.deck_cards,
        starting_player_index=scenario.starting_player_index,
        timings=scenario.timings,
    )

    assert [
        [(card.rank, card.suit) for card in player.hand]
        for player in game.players
    ] == [
        [
            (Rank.SEVEN, Suit.HEARTS),
            (Rank.FIVE, Suit.CLUBS),
            (Rank.TWO, Suit.DIAMONDS),
            (Rank.KING, Suit.HEARTS),
        ],
        [
            (Rank.NINE, Suit.HEARTS),
            (Rank.FIVE, Suit.DIAMONDS),
            (Rank.THREE, Suit.CLUBS),
            (Rank.FOUR, Suit.SPADES),
        ],
        [
            (Rank.JACK, Suit.HEARTS),
            (Rank.SIX, Suit.DIAMONDS),
            (Rank.TWO, Suit.CLUBS),
            (Rank.ACE, Suit.SPADES),
        ],
        [
            (Rank.KING, Suit.SPADES),
            (Rank.EIGHT, Suit.DIAMONDS),
            (Rank.THREE, Suit.DIAMONDS),
            (Rank.FOUR, Suit.CLUBS),
        ],
    ]

    game.pending_timeouts[game.state.setup_timer_id] = 0
    events = game.process_messages()

    assert game.state.phase == GamePhase.DRAW_PHASE
    assert game.get_current_player().player_id == "alice"
    assert events[-1].data["current_player"] == "alice"
