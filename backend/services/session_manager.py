import uuid
import secrets
from datetime import datetime, timedelta
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete, update, func
from app.models.session import UserSession
from app.models.room import GameRoom
from app.models.user_to_room import UserToRoom


GUEST_NAME_PLACES = (
    "Baja",
    "Cabo",
    "Pacific",
    "Sierra",
    "Todos Santos",
)

GUEST_NAME_MOODS = (
    "Breeze",
    "Cactus",
    "Drift",
    "Dune",
    "Marina",
    "Oasis",
    "Sunrise",
    "Sunset",
    "Tide",
)


class NicknameConflictError(ValueError):
    """Raised when a nickname is already used in the current room."""


def generate_guest_nickname() -> str:
    """Generate a friendly provisional name for a new session."""
    place = secrets.choice(GUEST_NAME_PLACES)
    mood = secrets.choice(GUEST_NAME_MOODS)
    number = secrets.randbelow(90) + 10
    return f"{place} {mood} {number}"


class SessionManager:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create_session(self, nickname: str, ttl_days: int = 180) -> UserSession:
        """
        Create a new session for a user with the given nickname.
        Deactivates any existing sessions for the same user.
        """
        user_id = uuid.uuid4()
        token = uuid.uuid4()
        now = datetime.utcnow()
        expires_at = now + timedelta(days=ttl_days)

        # Create new session
        new_session = UserSession(
            user_id=user_id,
            nickname=nickname,
            token=token,
            created_at=now,
            expires_at=expires_at,
            last_accessed=now,
            is_active=True
        )

        self.session.add(new_session)
        await self.session.commit()
        await self.session.refresh(new_session)

        return new_session

    async def validate_session(self, token: uuid.UUID, refresh_threshold_days: int = 7) -> Optional[UserSession]:
        """
        Validate a session token and optionally refresh it if needed.
        Returns the session if valid, None if invalid or expired.
        """
        # Find active session by token
        result = await self.session.execute(
            select(UserSession).where(
                UserSession.token == token,
                UserSession.is_active == True
            )
        )
        session = result.scalar_one_or_none()

        if not session:
            return None

        # Check if session is expired
        if session.is_expired():
            # Mark session as inactive
            session.is_active = False
            self.session.add(session)
            await self.session.commit()
            return None

        # Update last accessed time
        session.last_accessed = datetime.utcnow()

        # Check if token needs refresh
        if session.needs_refresh(refresh_threshold_days):
            session.refresh_token()

        self.session.add(session)
        await self.session.commit()
        await self.session.refresh(session)

        return session

    async def get_session_by_token(self, token: uuid.UUID) -> Optional[UserSession]:
        """
        Retrieve an active session by token without updating last_accessed.
        """
        result = await self.session.execute(
            select(UserSession).where(
                UserSession.token == token,
                UserSession.is_active == True
            )
        )
        return result.scalar_one_or_none()

    async def get_session_by_user_id(self, user_id: uuid.UUID) -> Optional[UserSession]:
        """
        Retrieve an active session by user_id.
        """
        result = await self.session.execute(
            select(UserSession).where(
                UserSession.user_id == user_id,
                UserSession.is_active == True
            )
        )
        return result.scalar_one_or_none()

    async def update_nickname(self, user_id: uuid.UUID, new_nickname: str) -> Optional[UserSession]:
        """
        Update the nickname for a user's session without invalidating it.
        """
        result = await self.session.execute(
            select(UserSession).where(
                UserSession.user_id == user_id,
                UserSession.is_active == True
            )
        )
        session = result.scalar_one_or_none()

        if not session:
            return None

        membership_result = await self.session.execute(
            select(UserToRoom).where(UserToRoom.user_id == user_id)
        )
        membership = membership_result.scalar_one_or_none()

        if membership:
            # Serialize nickname changes within a room so concurrent updates
            # cannot both claim the same case-insensitive name.
            await self.session.execute(
                select(GameRoom)
                .where(GameRoom.room_id == membership.room_id)
                .with_for_update()
            )
            conflict_result = await self.session.execute(
                select(UserSession.user_id)
                .join(UserToRoom, UserToRoom.user_id == UserSession.user_id)
                .where(
                    UserToRoom.room_id == membership.room_id,
                    UserSession.user_id != user_id,
                    func.lower(UserSession.nickname) == new_nickname.lower(),
                )
            )
            if conflict_result.scalar_one_or_none():
                raise NicknameConflictError(
                    "That nickname is already taken in this room"
                )

        session.nickname = new_nickname
        session.last_accessed = datetime.utcnow()

        self.session.add(session)
        await self.session.commit()
        await self.session.refresh(session)

        return session

    async def invalidate_session(self, token: uuid.UUID) -> bool:
        """
        Invalidate a session by marking it as inactive.
        Returns True if session was found and invalidated, False otherwise.
        """
        result = await self.session.execute(
            select(UserSession).where(
                UserSession.token == token,
                UserSession.is_active == True
            )
        )
        session = result.scalar_one_or_none()

        if not session:
            return False

        session.is_active = False
        self.session.add(session)
        await self.session.commit()

        return True

    async def invalidate_user_sessions(self, user_id: uuid.UUID) -> int:
        """
        Invalidate all sessions for a user.
        Returns the number of sessions invalidated.
        """
        result = await self.session.execute(
            update(UserSession)
            .where(UserSession.user_id == user_id, UserSession.is_active == True)
            .values(is_active=False)
        )
        await self.session.commit()
        return result.rowcount

    async def cleanup_expired_sessions(self) -> int:
        """
        Remove expired and inactive sessions from the database.
        Returns the number of sessions cleaned up.
        """
        now = datetime.utcnow()

        # Delete sessions that are either inactive or expired
        result = await self.session.execute(
            delete(UserSession).where(
                (UserSession.is_active == False) | (
                    UserSession.expires_at < now)
            )
        )
        await self.session.commit()

        return result.rowcount

    async def refresh_session_token(self, user_id: uuid.UUID, ttl_days: int = 180) -> Optional[UserSession]:
        """
        Manually refresh a session token and extend expiration.
        """
        result = await self.session.execute(
            select(UserSession).where(
                UserSession.user_id == user_id,
                UserSession.is_active == True
            )
        )
        session = result.scalar_one_or_none()

        if not session:
            return None

        session.refresh_token(ttl_days)
        self.session.add(session)
        await self.session.commit()
        await self.session.refresh(session)

        return session
