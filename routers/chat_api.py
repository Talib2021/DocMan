from fastapi import APIRouter
from pydantic import BaseModel
from typing import List

from db import get_db
from search_doc import search_documents
from llm_client import ask_openai

router = APIRouter()

class ChatMultiRequest(BaseModel):
    doc_ids: List[int]
    question: str


from fastapi.responses import StreamingResponse

@router.post("/chat_multi")
def chat_multi(req: ChatMultiRequest, user_id: str):
    db = get_db()
    cur = db.cursor(dictionary=True)

    doc_key = ",".join(map(str, sorted(req.doc_ids)))

    # ---- Load memory ----
    cur.execute("""
        SELECT role, content FROM chat_memory
        WHERE user_id=%s AND doc_ids=%s
        ORDER BY created_at DESC LIMIT 20
    """, (user_id, doc_key))

    history = cur.fetchall()[::-1]

    memory_text = "\n".join(
        [f"{h['role']}: {h['content']}" for h in history]
    )

    context = search_documents(
        db=db,
        question=req.question,
        doc_ids=req.doc_ids
    )

    prompt = f"""
Conversation so far:
{memory_text}

Relevant document context:
{context}

User question:
{req.question}
"""

    # ---- Streaming Generator ----
    def generate():
        full_answer = ""

        for chunk in ask_openai(prompt):
            full_answer += chunk
            yield chunk   # <-- send token to frontend

        # Save full chat AFTER streaming finishes
        cur.execute("""
            INSERT INTO chat_memory (user_id, doc_ids, role, content)
            VALUES (%s, %s, 'user', %s),
                   (%s, %s, 'assistant', %s)
        """, (
            user_id, doc_key, req.question,
            user_id, doc_key, full_answer
        ))
        db.commit()

    return StreamingResponse(generate(), media_type="text/plain")
