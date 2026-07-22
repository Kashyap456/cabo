from services.game_manager import (
    ActionResolutionTimeoutMessage,
    CaboGame,
    CallStackMessage,
    Card,
    GamePhase,
    GameTimings,
    PlayDrawnCardMessage,
    Rank,
    ReplaceAndPlayMessage,
    Suit,
    SwapCardsMessage,
)


def make_game() -> CaboGame:
    game = CaboGame(
        ["alice", "bob"],
        ["Alice", "Bob"],
        timings=GameTimings(
            setup=1,
            action_resolution=0.1,
            turn_transition=1,
            stack_transition=1,
            stack_action=1,
            stack_give=1,
            special_action=1,
        ),
    )
    game.pending_timeouts.clear()
    game.state.setup_timer_id = None
    game.state.current_player_index = 0
    return game


def events_by_type(result: dict, event_type: str) -> list:
    return [
        event for event in result.get("events", [])
        if event.event_type == event_type
    ]


def test_replacement_locks_stack_until_resolution_completes() -> None:
    game = make_game()
    game.players[0].hand = [Card(Rank.FOUR, Suit.CLUBS)]
    game.state.drawn_card = Card(Rank.SIX, Suit.HEARTS)
    game.state.phase = GamePhase.CARD_DRAWN

    result = game._handle_message(
        ReplaceAndPlayMessage(player_id="alice", hand_index=0)
    )

    assert result["success"] is True
    assert game.state.phase == GamePhase.ACTION_RESOLUTION
    assert game.state.turn_transition_timer_id is None
    resolution = events_by_type(result, "action_resolution_started")[0]
    assert resolution.data["action_type"] == "card_replaced"
    assert resolution.data["played_card_id"] == "4_clubs"
    assert resolution.data["drawn_card_id"] == "6_hearts"

    stack_result = game._handle_message(CallStackMessage(player_id="bob"))
    assert stack_result == {
        "success": False,
        "error": "Cannot call stack while an action is resolving",
    }

    timeout_result = game._handle_message(ActionResolutionTimeoutMessage())
    assert timeout_result["success"] is True
    assert game.state.phase == GamePhase.TURN_TRANSITION
    assert game.state.action_resolution is None
    assert game.state.turn_transition_timer_id is not None


def test_special_action_timer_starts_after_card_presentation() -> None:
    game = make_game()
    game.state.drawn_card = Card(Rank.SEVEN, Suit.DIAMONDS)
    game.state.phase = GamePhase.CARD_DRAWN

    result = game._handle_message(PlayDrawnCardMessage(player_id="alice"))

    assert result["success"] is True
    assert game.state.phase == GamePhase.ACTION_RESOLUTION
    assert game.state.special_action_player == "alice"
    assert game.state.special_action_type == "view_own"
    assert game.state.special_action_timer_id is None

    timeout_result = game._handle_message(ActionResolutionTimeoutMessage())
    phase_event = events_by_type(
        timeout_result, "game_phase_changed"
    )[0]
    assert game.state.phase == GamePhase.WAITING_FOR_SPECIAL_ACTION
    assert game.state.special_action_timer_id is not None
    assert phase_event.data["special_action_type"] == "view_own"


def test_swap_resolution_uses_opaque_public_payload() -> None:
    game = make_game()
    game.players[0].hand = [Card(Rank.JACK, Suit.HEARTS)]
    game.players[1].hand = [Card(Rank.KING, Suit.SPADES)]
    game.state.phase = GamePhase.WAITING_FOR_SPECIAL_ACTION
    game.state.special_action_player = "alice"
    game.state.special_action_type = "swap_opponent"
    game.state.card_visibility = {
        "alice": [("alice", 0)],
        "bob": [("bob", 0)],
    }

    result = game._handle_message(SwapCardsMessage(
        player_id="alice",
        target_player_id="bob",
        own_index=0,
        target_index=0,
    ))

    assert result["success"] is True
    assert game.state.phase == GamePhase.ACTION_RESOLUTION
    swap_event = events_by_type(result, "cards_swapped")[0]
    assert swap_event.data == {
        "player": "Alice",
        "player_id": "alice",
        "target": "Bob",
        "target_id": "bob",
        "player_card_id": "11_hearts",
        "target_card_id": "13_spades",
        "player_index": 0,
        "target_index": 0,
    }
    assert "player_card" not in swap_event.data
    assert "target_card" not in swap_event.data
    assert "updated_visibility" not in swap_event.data
    assert game.state.card_visibility == {
        "alice": [("bob", 0)],
        "bob": [("alice", 0)],
    }

    timeout_result = game._handle_message(ActionResolutionTimeoutMessage())
    assert timeout_result["success"] is True
    assert game.state.phase == GamePhase.TURN_TRANSITION

