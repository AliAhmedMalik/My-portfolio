from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import Depends, HTTPException, Request
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from .config import config
from .db import get_db
from .models import Contract, User

COOKIE = "s360_session"
CSRF_HEADER = "x-requested-with"
_hasher = PasswordHasher()
_bearer = OAuth2PasswordBearer(tokenUrl="/api/auth/token", auto_error=False)
_DUMMY_HASH = _hasher.hash("timing-equaliser")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, hashed: str | None) -> bool:
    try:
        return _hasher.verify(hashed or _DUMMY_HASH, password) and hashed is not None
    except (VerificationError, InvalidHashError):
        return False


def password_problem(password: str, email: str = "") -> str | None:
    if len(password) < 10:
        return "Use at least 10 characters."
    if not (any(c.isalpha() for c in password) and any(not c.isalpha() for c in password)):
        return "Include letters and at least one number or symbol."
    if email and email.split("@")[0].lower() in password.lower():
        return "Do not include your email name in the password."
    return None


def create_token(user: User) -> str:
    now = datetime.now(UTC)
    return jwt.encode(
        {"sub": str(user.id), "ver": user.token_version, "iat": now, "exp": now + timedelta(hours=config.session_hours)},
        config.secret_key, algorithm="HS256",
    )


def session_user(request: Request, bearer: str | None = Depends(_bearer), db: Session = Depends(get_db)) -> User:
    """The signed-in user, including one who still has to change a temporary password."""
    token = bearer or request.cookies.get(COOKIE)
    if not token:
        raise HTTPException(401, "Sign in to continue.")
    if not bearer and request.method not in ("GET", "HEAD", "OPTIONS") and CSRF_HEADER not in request.headers:
        raise HTTPException(403, "Missing X-Requested-With header.")
    try:
        claims = jwt.decode(token, config.secret_key, algorithms=["HS256"])
        user = db.get(User, int(claims["sub"]))
    except (jwt.PyJWTError, ValueError, KeyError):
        raise HTTPException(401, "Your session has expired. Sign in again.") from None
    if not user or not user.is_active or user.token_version != claims.get("ver"):
        raise HTTPException(401, "Your session has ended. Sign in again.")
    return user


def current_user(user: User = Depends(session_user)) -> User:
    if user.must_change_password:
        raise HTTPException(403, "Change your temporary password before continuing.")
    return user


def require(*codes: str):
    """Dependency: the user holds at least one of the listed permissions."""
    def dependency(user: User = Depends(current_user)) -> User:
        if not user.permissions.intersection(codes):
            raise HTTPException(403, "Your role does not allow this action.")
        return user
    return dependency


def check_contract_scope(user: User, contract: Contract) -> None:
    """Staff attached to an institution work only with that institution's contracts."""
    if user.entity_id is not None and contract.entity_id != user.entity_id:
        raise HTTPException(404, "Contract not found.")
