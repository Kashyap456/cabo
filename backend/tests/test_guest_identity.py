import re
import uuid
from datetime import datetime, timedelta

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import UserSession
from services.room_manager import RoomManager, choose_unique_nickname
from services.session_manager import (
    NicknameConflictError,
    SessionManager,
    generate_guest_nickname,
)


def make_session(nickname: str) -> UserSession:
    now = datetime.now()
    return UserSession(
        user_id=uuid.uuid4(),
        nickname=nickname,
        token=uuid.uuid4(),
        created_at=now,
        expires_at=now + timedelta(days=180),
        last_accessed=now,
        is_active=True,
    )


def test_generate_guest_nickname_is_friendly_and_bounded():
    nickname = generate_guest_nickname()

    assert re.fullmatch(r"[A-Za-z ]+ \d{2}", nickname)
    assert len(nickname) <= 100


def test_choose_unique_nickname_is_case_insensitive():
    assert choose_unique_nickname("Baja Tide", ["baja tide"]) == "Baja Tide 2"
    assert choose_unique_nickname("Baja Tide", ["baja tide", "BAJA TIDE 2"]) == "Baja Tide 3"


@pytest.mark.asyncio
async def test_join_assigns_unique_nickname(async_session: AsyncSession):
    room_manager = RoomManager()
    host = make_session("Cabo Sunset")
    guest = make_session("cabo sunset")
    async_session.add_all([host, guest])
    await async_session.commit()

    room = await room_manager.create_room(async_session, str(host.user_id), {})
    joined_room = await room_manager.join_room(
        async_session,
        room.room_code,
        str(guest.user_id),
    )
    await async_session.refresh(guest)

    assert guest.nickname == "cabo sunset 2"
    assert joined_room.session_count == 2
    assert {membership.user_id for membership in joined_room.user_memberships} == {
        host.user_id,
        guest.user_id,
    }


@pytest.mark.asyncio
async def test_nickname_update_rejects_room_conflict(async_session: AsyncSession):
    room_manager = RoomManager()
    host = make_session("Pacific Drift")
    guest = make_session("Baja Breeze")
    async_session.add_all([host, guest])
    await async_session.commit()

    room = await room_manager.create_room(async_session, str(host.user_id), {})
    await room_manager.join_room(async_session, room.room_code, str(guest.user_id))

    with pytest.raises(NicknameConflictError):
        await SessionManager(async_session).update_nickname(
            guest.user_id,
            "pacific drift",
        )
