"""Private document storage. Files keep a random name on disk and are only served through a permission check."""
import hashlib
import secrets
from pathlib import PurePath

from fastapi import HTTPException, UploadFile

from .config import config

_OFFICE = (b"PK\x03\x04",)
TYPES: dict[str, tuple[str, tuple[bytes, ...]]] = {
    ".pdf": ("application/pdf", (b"%PDF-",)),
    ".png": ("image/png", (b"\x89PNG\r\n\x1a\n",)),
    ".jpg": ("image/jpeg", (b"\xff\xd8\xff",)),
    ".jpeg": ("image/jpeg", (b"\xff\xd8\xff",)),
    ".docx": ("application/vnd.openxmlformats-officedocument.wordprocessingml.document", _OFFICE),
    ".xlsx": ("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", _OFFICE),
}


def save(upload: UploadFile) -> dict:
    name = PurePath((upload.filename or "document").replace("\\", "/")).name[-200:]
    extension = PurePath(name).suffix.lower()
    if extension not in TYPES:
        raise HTTPException(422, "Upload a PDF, PNG, JPG, DOCX or XLSX file.")
    limit = config.max_upload_mb * 1024 * 1024
    data = upload.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, f"The file is larger than {config.max_upload_mb} MB.")
    content_type, signatures = TYPES[extension]
    if not data.startswith(signatures):
        raise HTTPException(422, "The file content does not match its type.")
    key = secrets.token_hex(24)
    config.upload_dir.mkdir(parents=True, exist_ok=True)
    (config.upload_dir / key).write_bytes(data)
    return {"filename": name, "content_type": content_type, "size": len(data), "sha256": hashlib.sha256(data).hexdigest(), "storage_key": key}


def read(key: str, sha256: str) -> bytes:
    try:
        data = (config.upload_dir / key).read_bytes()
    except FileNotFoundError:
        raise HTTPException(410, "The stored file is missing. Contact the administrator.") from None
    if hashlib.sha256(data).hexdigest() != sha256:
        raise HTTPException(409, "The stored file has changed since it was uploaded. Contact the administrator.")
    return data
