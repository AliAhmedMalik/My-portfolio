from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import EmailStr
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..audit import record
from ..common import Body, pick
from ..config import config
from ..db import get_db
from ..models import User
from ..security import COOKIE, create_token, hash_password, password_problem, session_user, verify_password

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
BAD = "The email or password is not correct, or the account is temporarily locked."


class Login(Body):
    email: EmailStr
    password: str


class PasswordChange(Body):
    current_password: str
    new_password: str


class Preferences(Body):
    email_notifications: bool


def profile(user: User) -> dict:
    return pick(user, "id", "email", "full_name", "must_change_password", "email_notifications", "is_demo",
                role=user.role.code, role_name=user.role.name, permissions=sorted(user.permissions),
                entity=pick(user.entity, "id", "name") if user.entity else None,
                supplier=pick(user.supplier, "id", "name") if user.supplier else None)


def authenticate(db: Session, email: str, password: str, request: Request) -> User:
    user = db.scalar(select(User).where(func.lower(User.email) == email.lower()).with_for_update(of=User))
    now = datetime.now(UTC)
    locked = user is not None and user.locked_until is not None and user.locked_until > now
    valid = verify_password(password, user.password_hash if user else None)
    if not user or locked or not valid or not user.is_active:
        if user and not locked and not valid:
            user.failed_attempts += 1
            if user.failed_attempts >= config.max_failed_logins:
                user.locked_until, user.failed_attempts = now + timedelta(minutes=config.lockout_minutes), 0
                record(db, None, "account_locked", "user", user.id, summary=f"Too many failed sign-ins for {user.email}", request=request)
        record(db, None, "login_failed", "user", user.id if user else None, summary=f"Failed sign-in for {email[:200]}", request=request)
        db.commit()
        raise HTTPException(401, BAD)
    user.failed_attempts, user.locked_until, user.last_login_at = 0, None, now
    record(db, user, "login", "user", user.id, request=request)
    db.commit()
    return user


@router.post("/login", summary="Sign in and receive a session cookie")
def login(body: Login, request: Request, response: Response, db: Session = Depends(get_db)):
    user = authenticate(db, body.email, body.password, request)
    response.set_cookie(COOKIE, create_token(user), max_age=config.session_hours * 3600, httponly=True,
                        samesite="strict", secure=config.cookie_secure, path="/")
    return profile(user)


@router.post("/token", summary="Sign in with a form and receive a bearer token for API clients")
def token(request: Request, form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    return {"access_token": create_token(authenticate(db, form.username, form.password, request)), "token_type": "bearer"}


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, user: User = Depends(session_user), db: Session = Depends(get_db)):
    """Ends every session of this user, so a copied token stops working too."""
    user.token_version += 1
    record(db, user, "logout", "user", user.id, request=request)
    db.commit()
    response.delete_cookie(COOKIE, path="/")


@router.get("/me")
def me(user: User = Depends(session_user)):
    return profile(user)


@router.patch("/me")
def preferences(body: Preferences, user: User = Depends(session_user), db: Session = Depends(get_db)):
    user.email_notifications = body.email_notifications
    db.commit()
    return profile(user)


@router.post("/change-password")
def change_password(body: PasswordChange, request: Request, response: Response, user: User = Depends(session_user),
                    db: Session = Depends(get_db)):
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(422, "The current password is not correct.")
    if body.new_password == body.current_password:
        raise HTTPException(422, "Choose a password that differs from the current one.")
    if problem := password_problem(body.new_password, user.email):
        raise HTTPException(422, problem)
    user.password_hash, user.must_change_password = hash_password(body.new_password), False
    user.token_version += 1  # other sessions end
    record(db, user, "password_changed", "user", user.id, request=request)
    db.commit()
    response.set_cookie(COOKIE, create_token(user), max_age=config.session_hours * 3600, httponly=True,
                        samesite="strict", secure=config.cookie_secure, path="/")
    return profile(user)
