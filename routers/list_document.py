from fastapi import APIRouter
from mysql.connector import Error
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


@router.get("/documents")
def list_documents():
    try:
        conn = get_db()
        cur = conn.cursor(dictionary=True)

        cur.execute("""
            SELECT id, usrdoc_name, doc_name, size, doc_status,
                   file_path, preproc_path, time_stamp
            FROM common
            ORDER BY id DESC
        """)

        results = cur.fetchall()

        cur.close()
        conn.close()

        return success_response(
            message="Documents retrieved",
            data=[{
                "total": len(results),
                "documents": results
            }]
        )

    except Error as e:
        return error_response("DB_ERROR", str(e))
