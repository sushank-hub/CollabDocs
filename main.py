from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal
from uuid import uuid4
from fastapi import FastAPI, Depends, Header, HTTPException, UploadFile, File
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select, or_, update
from sqlalchemy.orm import Session
from .database import Base, database_url, make_database
from .models import User, Document, Permission, now
from .content import blank, paragraph, import_content, validate_content, MAX_FILE

DEMO_USERS = [
    {"id": "alice", "name": "Alice Morgan", "email": "alice@example.com"},
    {"id": "bob", "name": "Bob Chen", "email": "bob@example.com"},
    {"id": "casey", "name": "Casey Rivera", "email": "casey@example.com"},
]

class CreateDocument(BaseModel):
    title: str = Field(default="Untitled document", max_length=120)
    @field_validator("title")
    @classmethod
    def title_valid(cls, title):
        if not title.strip(): raise ValueError("Title cannot be empty.")
        return title.strip()

class SaveDocument(CreateDocument):
    title: str = Field(max_length=120)
    content: dict
    revision: int = Field(ge=1)
    @field_validator("content")
    @classmethod
    def content_valid(cls, content):
        return validate_content(content)

class ShareDocument(BaseModel):
    email: str = Field(min_length=3, max_length=150)
    role: Literal["editor", "viewer"]

def user_json(user):
    return {"id": user.id, "name": user.name, "email": user.email}

def doc_json(doc, role, db, full=False):
    owner = db.get(User, doc.owner_id)
    output = {"id": doc.id, "title": doc.title, "owner": user_json(owner), "role": role,
              "revision": doc.revision, "updated_at": doc.updated_at.isoformat() + ("Z" if doc.updated_at.tzinfo is None else "")}
    if full: output["content"] = doc.content
    return output

def create_app(url=None, serve_frontend=True):
    engine, sessions = make_database(url or database_url())
    @asynccontextmanager
    async def lifespan(_):
        Base.metadata.create_all(engine)
        with sessions.begin() as db:
            fresh = db.get(User, "alice") is None
            for user in DEMO_USERS:
                if not db.get(User, user["id"]): db.add(User(**user))
            db.flush()
            if fresh:
                doc = Document(id="welcome", owner_id="alice", title="Welcome to CollabDocs", content={"type":"doc","content":[
                    {"type":"heading","attrs":{"level":1},"content":[{"type":"text","text":"A little space for big ideas."}]},
                    paragraph("Create a document, give it a title and start writing. Your changes save automatically."),
                    {"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Try it with a teammate"}]},
                    {"type":"bulletList","content":[{"type":"listItem","content":[paragraph("Share this document with Bob as an editor.")]},{"type":"listItem","content":[paragraph("Switch accounts and make a change.")]},{"type":"listItem","content":[paragraph("Import a Markdown or text file to start a new draft.")]}]},
                    paragraph("This is a demo workspace. Please use fictional content only.")
                ]})
                db.add(doc)
        yield
        engine.dispose()

    app = FastAPI(title="CollabDocs API", lifespan=lifespan)
    def get_db():
        with sessions() as db: yield db
    def current_user(x_demo_user: str | None = Header(default=None), db: Session = Depends(get_db)):
        user = db.get(User, x_demo_user) if x_demo_user else None
        if not user: raise HTTPException(401, "Select a demo account.")
        return user
    def access(db, user, doc_id, required="viewer"):
        doc = db.get(Document, doc_id)
        if not doc: raise HTTPException(404, "Document not found.")
        grant = db.get(Permission, (doc_id, user.id))
        role = "owner" if doc.owner_id == user.id else grant.role if grant else None
        if not role: raise HTTPException(404, "Document not found.")
        if required == "owner" and role != "owner": raise HTTPException(403, "Only the owner can manage sharing.")
        if required == "editor" and role == "viewer": raise HTTPException(403, "You have view-only access.")
        return doc, role

    @app.get("/api/health")
    def health(): return {"status": "ok"}

    @app.get("/api/users")
    def users(db: Session = Depends(get_db)):
        return [user_json(u) for u in db.scalars(select(User).order_by(User.name))]

    @app.get("/api/documents")
    def documents(db: Session = Depends(get_db), user: User = Depends(current_user)):
        grants = {p.document_id: p.role for p in db.scalars(select(Permission).where(Permission.user_id == user.id))}
        rows = db.scalars(select(Document).where(or_(Document.owner_id == user.id, Document.id.in_(grants))).order_by(Document.updated_at.desc()))
        return [doc_json(d, "owner" if d.owner_id == user.id else grants[d.id], db) for d in rows]

    def insert_document(db, user, title, content):
        doc = Document(id=str(uuid4()), owner_id=user.id, title=title, content=content)
        db.add(doc)
        db.commit()
        return doc_json(doc, "owner", db, True)

    @app.post("/api/documents", status_code=201)
    def create(body: CreateDocument, db: Session = Depends(get_db), user: User = Depends(current_user)):
        return insert_document(db, user, body.title, blank())

    @app.post("/api/import", status_code=201)
    async def import_file(file: UploadFile = File(...), db: Session = Depends(get_db), user: User = Depends(current_user)):
        try:
            raw = await file.read(MAX_FILE + 1)
            name = (file.filename or "").replace(chr(92), "/").split("/")[-1]
            content = import_content(name, raw)
            title = name.rsplit(".", 1)[0].strip()[:120] or "Imported document"
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from None
        finally:
            await file.close()
        return insert_document(db, user, title, content)

    @app.get("/api/documents/{doc_id}")
    def read(doc_id: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
        doc, role = access(db, user, doc_id)
        return doc_json(doc, role, db, True)

    @app.put("/api/documents/{doc_id}")
    def save(doc_id: str, body: SaveDocument, db: Session = Depends(get_db), user: User = Depends(current_user)):
        doc, role = access(db, user, doc_id, "editor")
        # Atomic compare-and-swap; include current write authorization in the UPDATE.
        allowed = select(Permission.document_id).where(Permission.document_id == doc_id, Permission.user_id == user.id, Permission.role == "editor").exists()
        result = db.execute(update(Document).where(Document.id == doc_id, Document.revision == body.revision,
            or_(Document.owner_id == user.id, allowed)).values(title=body.title, content=body.content,
            revision=Document.revision + 1, updated_at=now()).execution_options(synchronize_session=False))
        if result.rowcount != 1:
            db.rollback()
            access(db, user, doc_id, "editor")
            raise HTTPException(409, "Someone saved a newer version. Copy your unsaved text before reloading.")
        db.commit()
        db.refresh(doc)
        return doc_json(doc, role, db, True)

    @app.get("/api/documents/{doc_id}/shares")
    def shares(doc_id: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
        access(db, user, doc_id, "owner")
        return [{"user": user_json(db.get(User, p.user_id)), "role": p.role} for p in db.scalars(select(Permission).where(Permission.document_id == doc_id))]

    @app.put("/api/documents/{doc_id}/shares")
    def grant(doc_id: str, body: ShareDocument, db: Session = Depends(get_db), user: User = Depends(current_user)):
        access(db, user, doc_id, "owner")
        target = db.scalar(select(User).where(User.email == body.email.strip().lower()))
        if not target: raise HTTPException(404, "No demo account with that email.")
        if target.id == user.id: raise HTTPException(422, "The owner already has full access.")
        permission = db.get(Permission, (doc_id, target.id))
        if permission: permission.role = body.role
        else: db.add(Permission(document_id=doc_id, user_id=target.id, role=body.role))
        db.commit()
        return {"user": user_json(target), "role": body.role}

    @app.delete("/api/documents/{doc_id}/shares/{target_id}", status_code=204)
    def revoke(doc_id: str, target_id: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
        access(db, user, doc_id, "owner")
        permission = db.get(Permission, (doc_id, target_id))
        if permission:
            db.delete(permission)
            db.commit()

    dist = Path(__file__).resolve().parent.parent / "frontend" / "dist"
    if serve_frontend and dist.is_dir():
        app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
    return app

app = create_app()
