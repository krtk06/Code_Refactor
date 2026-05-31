import os
import json
import asyncio
from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session
from openai import AsyncOpenAI
from database import engine, SessionLocal, get_db, Base
from models import User, Session as DBSession, Message
from auth import hash_password, verify_password, create_token, get_current_user, get_user_from_token

load_dotenv()

Base.metadata.create_all(bind=engine)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

client = AsyncOpenAI(
    api_key=os.getenv("GROQ_API_KEY"),
    base_url="https://api.groq.com/openai/v1",
)

SYSTEM_PROMPT = (
    "You are a code refactoring engine. Output ONLY raw code. "
    "No greetings, no explanations, no markdown code fences. "
    "Strip all comments. Condense to the shortest executable form. "
    "Preserve functionality exactly."
)


class AuthRequest(BaseModel):
    username: str
    password: str


class CreateSessionRequest(BaseModel):
    language: str = "python"
    title: str = "New Chat"


def save_messages(db: Session, session_id: int, pairs):
    for role, content in pairs:
        msg = Message(session_id=session_id, role=role, content=content)
        db.add(msg)
    db.commit()


def update_session_title(db: Session, session_id: int, source_code: str):
    session = db.query(DBSession).filter(DBSession.id == session_id).first()
    if not session:
        return
    msg_count = db.query(Message).filter(Message.session_id == session_id).count()
    if msg_count <= 1:
        first_line = source_code.strip().split("\n")[0][:60] if source_code.strip() else "New Chat"
        session.title = first_line
        db.commit()


@app.post("/api/auth/signup")
def signup(req: AuthRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.username == req.username).first():
        raise HTTPException(400, "Username already taken")
    user = User(username=req.username, password_hash=hash_password(req.password))
    db.add(user)
    db.commit()
    return {"token": create_token(user.id), "username": user.username}


@app.post("/api/auth/login")
def login(req: AuthRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == req.username).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(401, "Invalid username or password")
    return {"token": create_token(user.id), "username": user.username}


@app.get("/api/sessions")
def list_sessions(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    sessions = (
        db.query(DBSession)
        .filter(DBSession.user_id == user.id)
        .order_by(DBSession.updated_at.desc())
        .all()
    )
    return [
        {
            "id": s.id,
            "title": s.title,
            "language": s.language,
            "created_at": s.created_at.isoformat() if s.created_at else None,
            "updated_at": s.updated_at.isoformat() if s.updated_at else None,
        }
        for s in sessions
    ]


@app.post("/api/sessions")
def create_session(req: CreateSessionRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    session = DBSession(user_id=user.id, language=req.language, title=req.title)
    db.add(session)
    db.commit()
    db.refresh(session)
    return {
        "id": session.id,
        "title": session.title,
        "language": session.language,
    }


@app.delete("/api/sessions/{session_id}")
def delete_session(session_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    session = db.query(DBSession).filter(DBSession.id == session_id, DBSession.user_id == user.id).first()
    if not session:
        raise HTTPException(404, "Session not found")
    db.delete(session)
    db.commit()
    return {"ok": True}


@app.get("/api/sessions/{session_id}/messages")
def get_messages(session_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    session = db.query(DBSession).filter(DBSession.id == session_id, DBSession.user_id == user.id).first()
    if not session:
        raise HTTPException(404, "Session not found")
    messages = db.query(Message).filter(Message.session_id == session_id).order_by(Message.created_at).all()
    return [
        {
            "id": m.id,
            "role": m.role,
            "content": m.content,
            "created_at": m.created_at.isoformat() if m.created_at else None,
        }
        for m in messages
    ]


@app.websocket("/api/stream-refactor")
async def stream_refactor(websocket: WebSocket):
    await websocket.accept()
    db = SessionLocal()
    try:
        data = await websocket.receive_text()
        payload = json.loads(data)

        token = payload.get("token", "")
        user = await asyncio.to_thread(get_user_from_token, token, db)
        if not user:
            await websocket.send_text("ERROR:Invalid token")
            await websocket.close()
            return

        source_code = payload.get("source_code", "")
        language = payload.get("language", "python")
        session_id = payload.get("session_id")

        if not session_id:
            await websocket.send_text("ERROR:session_id required")
            await websocket.close()
            return

        session = db.query(DBSession).filter(DBSession.id == session_id, DBSession.user_id == user.id).first()
        if not session:
            await websocket.send_text("ERROR:Session not found")
            await websocket.close()
            return

        await asyncio.to_thread(save_messages, db, session_id, [("user", source_code)])
        await asyncio.to_thread(update_session_title, db, session_id, source_code)

        stream = await client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": f"Refactor this {language} code:\n\n{source_code}",
                },
            ],
            stream=True,
            temperature=0.1,
        )

        full_response = ""
        async for chunk in stream:
            delta = chunk.choices[0].delta.content
            if delta:
                full_response += delta
                await websocket.send_text(delta)

        await asyncio.to_thread(save_messages, db, session_id, [("assistant", full_response)])

        session.updated_at = __import__("datetime").datetime.utcnow()
        db.commit()

    except WebSocketDisconnect:
        pass
    except Exception as e:
        await websocket.send_text(f"ERROR:{str(e)}")
    finally:
        db.close()
        try:
            await websocket.close()
        except Exception:
            pass


@app.get("/api/health")
def health():
    return {"status": "ok"}
