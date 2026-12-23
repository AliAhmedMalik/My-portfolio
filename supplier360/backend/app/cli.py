"""python -m app.cli init | create-admin EMAIL "FULL NAME" | demo"""
import argparse
import getpass
import os
import sys

from sqlalchemy import select

from . import bootstrap, demo
from .audit import record
from .config import config
from .db import SessionLocal
from .models import Role, User
from .security import hash_password, password_problem


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("init", help="create roles, criteria and evaluation periods")
    admin = commands.add_parser("create-admin", help="create an administrator; reads ADMIN_PASSWORD or asks for a password")
    admin.add_argument("email")
    admin.add_argument("name")
    commands.add_parser("demo", help="load invented DEMO DATA into an empty database")
    args = parser.parse_args()
    with SessionLocal() as db:
        if args.command == "init":
            bootstrap.run(db)
            print("Reference data is ready.")
        elif args.command == "create-admin":
            bootstrap.run(db)
            if db.scalar(select(User.id).where(User.email == args.email.lower())):
                sys.exit("An account with this email already exists.")
            password = os.environ.get("ADMIN_PASSWORD") or getpass.getpass("Password: ")
            if problem := password_problem(password, args.email):
                sys.exit(problem)
            user = User(email=args.email.lower(), full_name=args.name, password_hash=hash_password(password), must_change_password=False,
                        role=db.scalar(select(Role).where(Role.code == "admin")))
            db.add(user)
            db.flush()
            record(db, None, "user_created", "user", user.id, summary=f"{user.full_name} as System Administrator (command line)")
            print("Administrator created.")
        else:
            if config.environment == "production":
                sys.exit("Demo data uses a public password, so it cannot be loaded in production.")
            try:
                demo.load(db)
            except RuntimeError as e:
                sys.exit(str(e))
            print(f"DEMO DATA loaded. Sign in as admin@example.com with the password {demo.PASSWORD}")
        db.commit()


if __name__ == "__main__":
    main()
