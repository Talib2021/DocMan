import os
import chardet
from fastapi import APIRouter
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_community.vectorstores import Chroma
from db import get_db

router = APIRouter()

VECTOR_ROOT = "vectorstores"
os.makedirs(VECTOR_ROOT, exist_ok=True)


def success_response(message="", data=None):
    return {
        "success": True,
        "message": message,
        "data": data or [],
        "error": {"code": None, "details": None}
    }


def error_response(code, details, message="Request failed"):
    return {
        "success": False,
        "message": message,
        "data": [],
        "error": {"code": code, "details": details}
    }


@router.post("/vectorize/{doc_id}")
def vectorize(doc_id: int):
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)

        # 1️ Get extracted text file path
        cur.execute("SELECT extract_text FROM common WHERE id=%s", (doc_id,))
        row = cur.fetchone()

        if not row or not row["extract_text"]:
            return error_response("NOT_FOUND", "No extracted text file for this document")

        txt_path = row["extract_text"]

        if not os.path.exists(txt_path):
            return error_response("NOT_FOUND", "Text file not found on disk")

        # 2️ Read text with encoding detection
        with open(txt_path, "rb") as f:
            raw = f.read()

        encoding = chardet.detect(raw)["encoding"] or "utf-8"
        text = raw.decode(encoding, errors="ignore")

        if not text.strip():
            return error_response("EMPTY_TEXT", "Text file is empty")

        # 3️ Split text
        splitter = RecursiveCharacterTextSplitter(chunk_size=300, chunk_overlap=30)
        chunks = splitter.split_text(text)

        # 4️ Create embeddings
        embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")

        # 5️ Create vector store folder
        vector_path = os.path.join(VECTOR_ROOT, f"doc_{doc_id}")
        os.makedirs(vector_path, exist_ok=True)

        # 6️ Store vectors
        vectordb = Chroma.from_texts(
            texts=chunks,
            embedding=embeddings,
            persist_directory=vector_path
        )
        vectordb.persist()

        # 7️ Save vector path in DB
        cur.execute(
            "UPDATE common SET vector_path=%s WHERE id=%s",
            (vector_path, doc_id)
        )
        db.commit()

        cur.close()
        db.close()

        return success_response(
            message="Text vectorization complete",
            data=[{
                "doc_id": doc_id,
                "chunks": len(chunks),
                "vector_path": vector_path
            }]
        )

    except Exception as e:
        return error_response("VECTORIZE_ERROR", str(e))
