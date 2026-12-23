import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import text

from .alerts import run_cycle
from .config import config
from .db import engine
from .routers import admin, auth, contracts, documents, evaluations, followup, intelligence, portal, suppliers

log = logging.getLogger("supplier360")


async def _alert_loop() -> None:
    while True:
        try:
            result = await asyncio.to_thread(run_cycle)
            log.info("Alert scan: %s", result)
        except Exception:
            log.exception("Alert scan failed; it will run again at the next interval")
        await asyncio.sleep(config.alert_interval_minutes * 60)


@asynccontextmanager
async def lifespan(_: FastAPI):
    config.check()
    task = asyncio.create_task(_alert_loop()) if config.alert_interval_minutes > 0 else None
    yield
    if task:
        task.cancel()


app = FastAPI(
    title="Supplier360 Rwanda API", version="1.0.0", lifespan=lifespan, docs_url="/api/docs", redoc_url=None, openapi_url="/api/openapi.json",
    description="Supplier performance evaluation for public procurement. Sign in at `/api/auth/token` to use a bearer token. "
                "Not officially integrated with RPPA, Umucyo or any other government system.",
)
if config.allowed_origins:
    app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in config.allowed_origins.split(",")], allow_credentials=True,
                       allow_methods=["*"], allow_headers=["*"])


@app.middleware("http")
async def headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "same-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    if request.url.path.startswith("/api"):
        response.headers["Cache-Control"] = "no-store"
    if not request.url.path.startswith("/api/docs"):
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; "
            "frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
    if config.cookie_secure:
        response.headers["Strict-Transport-Security"] = "max-age=31536000"
    return response


@app.exception_handler(RequestValidationError)
async def invalid(_: Request, e: RequestValidationError):
    """One readable sentence per field, instead of the raw validation structure."""
    problems = []
    for x in e.errors():
        name = str(next((p for p in reversed(x["loc"]) if isinstance(p, str)), "Request")).replace("_", " ").capitalize()
        problems.append(f"{name}: {x['msg'].removeprefix('Value error, ')}")
    return JSONResponse({"detail": {"message": "Check the highlighted information.", "problems": problems,
                                    "fields": [str(x["loc"][-1]) for x in e.errors()]}}, 422)


for module in (auth, admin, suppliers, contracts, evaluations, documents, followup, portal, intelligence):
    app.include_router(module.router)


@app.get("/api/health", tags=["Reference data"])
def health():
    with engine.connect() as c:
        c.execute(text("select 1"))
    return {"status": "ok"}


@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str):
    """Serve the built interface; unknown paths return index.html so page links work after a refresh."""
    root = config.frontend_dist.resolve()
    if path.startswith("api/") or not (root / "index.html").exists():
        raise HTTPException(404, "Not found.")
    target = (root / path).resolve()
    if path and target.is_relative_to(root) and target.is_file():
        return FileResponse(target)
    return FileResponse(root / "index.html", headers={"Cache-Control": "no-cache"})
