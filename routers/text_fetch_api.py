import os
from fastapi import APIRouter
from db import get_db

router = APIRouter()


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


@router.get("/text/{doc_id}")
def get_text(doc_id: int):
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)

        cur.execute("SELECT extract_text FROM common WHERE id=%s", (doc_id,))
        row = cur.fetchone()

        if not row or not row["extract_text"]:
            return error_response("NOT_FOUND", "Text file not found for this document")

        txt_path = row["extract_text"]

        if not os.path.exists(txt_path):
            return error_response("NOT_FOUND", "Text file does not exist on disk")

        with open(txt_path, "r", encoding="utf-8", errors="ignore") as f:
            text = f.read()

        cur.close()
        db.close()

        return success_response(
            message="Text retrieved successfully",
            data=[{
                "doc_id": doc_id,
                "text": text
            }]
        )

    except Exception as e:
        return error_response("TEXT_FETCH_ERROR", str(e))
