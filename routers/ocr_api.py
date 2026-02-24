import os
import chardet
from fastapi import APIRouter
from db import get_db
from ocr_helper import extract_text_by_type

from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import Chroma

# ---------------- ROUTER ----------------
router = APIRouter()

# ---------------- DIRECTORIES ----------------
TEXT_OUTPUT_DIR = "ocr_text"
VECTOR_ROOT = "vectorstores"

os.makedirs(TEXT_OUTPUT_DIR, exist_ok=True)
os.makedirs(VECTOR_ROOT, exist_ok=True)

# ---------------- RESPONSE HELPERS ----------------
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

# ---------------- INTERNAL VECTORIZE FUNCTION ----------------
def vectorize_text(txt_path: str, doc_id: int):
    with open(txt_path, "rb") as f:
        raw = f.read()

    encoding = chardet.detect(raw)["encoding"] or "utf-8"
    text = raw.decode(encoding, errors="ignore")

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=300,
        chunk_overlap=30
    )
    chunks = splitter.split_text(text)

    embeddings = HuggingFaceEmbeddings(
        model_name="sentence-transformers/all-MiniLM-L6-v2"
    )

    vector_path = os.path.join(VECTOR_ROOT, f"doc_{doc_id}")
    os.makedirs(vector_path, exist_ok=True)

    vectordb = Chroma.from_texts(
        texts=chunks,
        embedding=embeddings,
        persist_directory=vector_path
    )

    return vector_path, len(chunks)


# ---------------- SINGLE PUBLIC API ----------------
@router.post("/ocr/{doc_id}")
def process_document(doc_id: int):
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)

        # -------- FETCH DOCUMENT --------
        cur.execute("""
            SELECT file_path, preproc_path, extract_text,
                   vector_path, doc_status, extension
            FROM common
            WHERE id=%s
        """, (doc_id,))
        doc = cur.fetchone()

        if not doc:
            return error_response("NOT_FOUND", "Document not found")

        # ======================================================
        #  CASE 1: ALREADY VECTORIZED → JUST RETURN TEXT FILE
        # ======================================================
        if doc["doc_status"] == "vectorized":
            txt_path = doc["extract_text"]

            if not txt_path or not os.path.exists(txt_path):
                return error_response(
                    "TEXT_FILE_MISSING",
                    "Extracted text file missing for processed document"
                )

            with open(txt_path, "r", encoding="utf-8", errors="ignore") as f:
                text = f.read()

            return success_response(
                "Document already processed",
                [{
                    "doc_id": doc_id,
                    "status": "vectorized",
                    "text_file": txt_path,
                    "vector_path": doc["vector_path"],
                    "text_length": len(text),
                    "extracted_text": text
                }]
            )

        # ======================================================
        #  CASE 2: NOT PROCESSED → OCR + VECTORIZE
        # ======================================================

        # -------- SELECT FILE PATH --------
        if doc["doc_status"] == "preprocessed":
            path = doc["preproc_path"]
        else:
            path = doc["file_path"]

        if not path or not os.path.exists(path):
            return error_response("FILE_NOT_FOUND", f"File not found: {path}")

        # -------- EXTENSION HANDLING --------
        ext = doc["extension"]
        if not ext:
            ext = os.path.splitext(path)[1].lower().replace(".", "")
        else:
            ext = ext.lower()

        # -------- STEP 1: OCR / TEXT EXTRACTION --------
        text = extract_text_by_type(path, ext)

        if not text.strip():
            return error_response("EMPTY_TEXT", "No text extracted from document")

        txt_path = os.path.join(TEXT_OUTPUT_DIR, f"doc_{doc_id}.txt")
        with open(txt_path, "w", encoding="utf-8") as f:
            f.write(text)

        # -------- STEP 2: VECTORIZE --------
        vector_path, chunks = vectorize_text(txt_path, doc_id)

        # -------- STEP 3: UPDATE DATABASE --------
        cur.execute("""
            UPDATE common
            SET extract_text=%s,
                vector_path=%s,
                doc_status=%s
            WHERE id=%s
        """, (txt_path, vector_path, "vectorized", doc_id))

        db.commit()
        cur.close()
        db.close()

        return success_response(
            "Document processed successfully",
            [{
                "doc_id": doc_id,
                "status": "vectorized",
                "text_file": txt_path,
                "vector_path": vector_path,
                "chunks": chunks,
                "text_length": len(text),
                "extracted_text": text
            }]
        )

    except Exception as e:
        return error_response("PROCESSING_ERROR", str(e))
