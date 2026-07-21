from dataclasses import dataclass
from typing import List

from services.game_manager import Card, GameTimings, Rank, Suit


@dataclass(frozen=True)
class E2EGameScenario:
    deck_cards: List[Card]
    starting_player_index: int
    timings: GameTimings
    player_names: tuple[str, ...]


def _card(rank: Rank, suit: Suit) -> Card:
    return Card(rank, suit)


def _four_player_contract() -> E2EGameScenario:
    # Cabo draws from the end of Deck.cards. This list is written in actual
    # draw order, then reversed for the engine.
    draw_order = [
        # Initial hands: Alice, Bob, Carmen, Dmitri.
        _card(Rank.SEVEN, Suit.HEARTS),
        _card(Rank.FIVE, Suit.CLUBS),
        _card(Rank.TWO, Suit.DIAMONDS),
        _card(Rank.KING, Suit.HEARTS),
        _card(Rank.NINE, Suit.HEARTS),
        _card(Rank.FIVE, Suit.DIAMONDS),
        _card(Rank.THREE, Suit.CLUBS),
        _card(Rank.FOUR, Suit.SPADES),
        _card(Rank.JACK, Suit.HEARTS),
        _card(Rank.SIX, Suit.DIAMONDS),
        _card(Rank.TWO, Suit.CLUBS),
        _card(Rank.ACE, Suit.SPADES),
        _card(Rank.KING, Suit.SPADES),
        _card(Rank.EIGHT, Suit.DIAMONDS),
        _card(Rank.THREE, Suit.DIAMONDS),
        _card(Rank.FOUR, Suit.CLUBS),
        # Turn draws and stack penalty.
        _card(Rank.ACE, Suit.HEARTS),
        _card(Rank.TWO, Suit.HEARTS),
        _card(Rank.THREE, Suit.HEARTS),
        _card(Rank.KING, Suit.CLUBS),
        _card(Rank.TEN, Suit.CLUBS),
        _card(Rank.FIVE, Suit.HEARTS),
        _card(Rank.JOKER, Suit.HEARTS),
        _card(Rank.TWO, Suit.SPADES),
        _card(Rank.SIX, Suit.SPADES),
    ]
    return E2EGameScenario(
        deck_cards=list(reversed(draw_order)),
        starting_player_index=0,
        player_names=("Alice", "Bob", "Carmen", "Dmitri"),
        timings=GameTimings(
            setup=4.0,
            action_resolution=1.5,
            turn_transition=3.0,
            stack_transition=2.0,
            stack_action=5.0,
            stack_give=5.0,
            special_action=5.0,
        ),
    )


SCENARIOS = {
    "four-player-contract-v1": _four_player_contract,
}


def get_e2e_scenario(name: str) -> E2EGameScenario:
    try:
        return SCENARIOS[name]()
    except KeyError as error:
        raise ValueError(f"Unknown E2E game scenario: {name}") from error
