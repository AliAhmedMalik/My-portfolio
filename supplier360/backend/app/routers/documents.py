from typing import Literal
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, Response, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import storage
from ..audit import record
from ..common import found, pick
from ..db import get_db
from ..models import Contract, Delivery, Dispute, Document, Evaluation, Supplier, User
from ..reference import DOCUMENT_TYPES
from ..security import current_user
from .evaluations import EDITABLE, visible

router = APIRouter(prefix="/api/documents", tags=["Documents"])
Owner = Literal["supplier", "contract", "delivery", "evaluation", "dispute"]
MODELS = {"supplier": Supplier, "contract": Contract, "delivery": Delivery, "evaluation": Evaluation, "dispute": Dispute}


def authorise(db: Session, user: User, owner: str, owner_id: int, *, write: bool) -> None:
    """Every document inherits the access rules of the record it belongs to."""
    obj = found(db.get(MODELS[owner], owner_id), "Record")
    if user.can("portal.access"):
        mine = (owner == "supplier" and obj.id == user.supplier_id) or (owner == "dispute" and obj.supplier_id == user.supplier_id)
        if not mine:
            raise HTTPException(404, "Record not found.")
        return
    if write and not user.can("documents.upload"):
        raise HTTPException(403, "Your role does not allow uploading documents.")
    if owner == "supplier":
        allowed = user.can("suppliers.view_sensitive")
    elif owner in ("contract", "delivery"):
        contract = obj if owner == "contract" else db.get(Contract, obj.contract_id)
        allowed = user.can("contracts.view") and user.entity_id in (None, contract.entity_id)
    elif owner == "evaluation":
        allowed = user.can("evaluations.view") and visible(user, obj)
        if write and allowed and (obj.evaluator_id != user.id or obj.status not in EDITABLE):
            raise HTTPException(409, "Only the assigned evaluator can add evidence, and only before submission.")
    else:
        allowed = user.can("evaluations.view") and (obj.evaluation is None or user.entity_id in (None, obj.evaluation.contract.entity_id))
    if not allowed:
        raise HTTPException(403, "Your role does not allow access to these documents.")


def out(d: Document) -> dict:
    return pick(d, "id", "filename", "document_type", "content_type", "size", "created_at", uploaded_by=d.uploaded_by.full_name)


@router.get("")
def list_documents(owner: Owner, owner_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    authorise(db, user, owner, owner_id, write=False)
    column = getattr(Document, f"{owner}_id")
    return [out(d) for d in db.scalars(select(Document).where(column == owner_id).order_by(Document.id.desc()))]


@router.post("", status_code=201, summary="Upload a PDF, image, DOCX or XLSX file")
def upload(request: Request, owner: Owner = Form(), owner_id: int = Form(), document_type: str = Form(), file: UploadFile = File(),
           user: User = Depends(current_user), db: Session = Depends(get_db)):
    authorise(db, user, owner, owner_id, write=True)
    if document_type not in DOCUMENT_TYPES:
        raise HTTPException(422, "Choose a listed document type.")
    saved = storage.save(file)
    d = Document(**{f"{owner}_id": owner_id}, document_type=document_type, uploaded_by_id=user.id, **saved)
    db.add(d)
    db.flush()
    record(db, user, "document_uploaded", "document", d.id, summary=f"{d.filename} to {owner} {owner_id}",
           new={"owner": owner, "owner_id": owner_id, "type": document_type, "sha256": d.sha256}, request=request)
    db.commit()
    return out(d)


@router.get("/{document_id}/download")
def download(document_id: int, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    d = found(db.get(Document, document_id), "Document")
    owner = next(o for o in MODELS if getattr(d, f"{o}_id"))
    authorise(db, user, owner, getattr(d, f"{owner}_id"), write=False)
    data = storage.read(d.storage_key, d.sha256)
    record(db, user, "document_downloaded", "document", d.id, summary=d.filename, request=request)
    db.commit()
    return Response(data, media_type=d.content_type, headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(d.filename)}"})
