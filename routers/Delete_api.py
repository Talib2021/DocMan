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


@router.delete("/delete/{doc_id}")
def delete_document(doc_id: int):
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)

        # First fetch paths so we can delete files too
        cur.execute("""
            SELECT file_path, preproc_path, extract_text 
            FROM common WHERE id=%s
        """, (doc_id,))

        doc = cur.fetchone()

        if not doc:
            return error_response("NOT_FOUND", f"Document {doc_id} not found")

        # Delete files from disk (best practice)
        for path in [doc["file_path"], doc["preproc_path"], doc["extract_text"]]:
            if path and os.path.exists(path):
                try:
                    os.remove(path)
                except Exception as e:
                    print(f"Warning: could not delete file {path}: {e}")

        # Now delete DB record
        cur.execute("DELETE FROM common WHERE id=%s", (doc_id,))
        db.commit()

        cur.close()
        db.close()

        return success_response(
            message="Document deleted successfully",
            data=[{"doc_id": doc_id}]
        )

    except Exception as e:
        return error_response("DELETE_ERROR", str(e))
