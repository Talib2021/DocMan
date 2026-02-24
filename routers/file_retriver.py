from fastapi import APIRouter
from fastapi.responses import FileResponse
from mysql.connector import Error
import os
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


@router.get("/retrieve/{doc_id}")
async def retrieve_document_info(doc_id: int):
    try:
        connection = get_db()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT id, preproc_path, extract_text, usrdoc_name, doc_name,
                   size, doc_status, file_path, time_stamp
            FROM common WHERE id=%s
        """, (doc_id,))
        result = cursor.fetchone()

        cursor.close()
        connection.close()

        if not result:
            return error_response("NOT_FOUND", f"Document with ID {doc_id} not found")

        if result.get("time_stamp"):
            result["time_stamp"] = result["time_stamp"].isoformat()

        return success_response("Document retrieved", [result])

    except Error as e:
        return error_response("DB_ERROR", str(e))


@router.get("/retrieve/{doc_id}/path")
async def retrieve_document_path(doc_id: int):
    try:
        connection = get_db()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT preproc_path, file_path FROM common WHERE id=%s
        """, (doc_id,))
        result = cursor.fetchone()

        cursor.close()
        connection.close()

        if not result:
            return error_response("NOT_FOUND", f"Document with ID {doc_id} not found")

        return success_response("Paths retrieved", [{
            "doc_id": doc_id,
            "preproc_path": result["preproc_path"],
            "output_path": result["file_path"]
        }])

    except Error as e:
        return error_response("DB_ERROR", str(e))


@router.get("/retrieve/{doc_id}/file")
async def retrieve_document_file(doc_id: int, file_type: str = "output"):
    try:
        connection = get_db()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT preproc_path, file_path, doc_name, usrdoc_name FROM common WHERE id=%s
        """, (doc_id,))
        result = cursor.fetchone()

        cursor.close()
        connection.close()

        if not result:
            return error_response("NOT_FOUND", f"Document with ID {doc_id} not found")

        if file_type == "preproc":
            file_path = result["preproc_path"]
            filename = result["usrdoc_name"]
        else:
            file_path = result["file_path"].replace("/realesrgan_output/", "realesrgan_output/")
            filename = result["doc_name"]

        if not os.path.exists(file_path):
            return error_response("NOT_FOUND", f"File not found at path: {file_path}")

        return FileResponse(path=file_path, filename=filename)

    except Error as e:
        return error_response("DB_ERROR", str(e))


@router.get("/retrieve/list/all")
async def list_all_documents():
    try:
        connection = get_db()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT id, usrdoc_name, doc_name, size, doc_status, time_stamp
            FROM common ORDER BY time_stamp DESC
        """)
        results = cursor.fetchall()

        cursor.close()
        connection.close()

        return success_response("Documents listed", results)

    except Error as e:
        return error_response("DB_ERROR", str(e))


@router.get("/retrieve/search")
async def search_documents(filename: str = None, status: str = None):
    try:
        connection = get_db()
        cursor = connection.cursor(dictionary=True)

        query = "SELECT id, usrdoc_name, doc_name, size, doc_status, time_stamp FROM common WHERE 1=1"
        params = []

        if filename:
            query += " AND usrdoc_name LIKE %s"
            params.append(f"%{filename}%")

        if status:
            query += " AND doc_status = %s"
            params.append(status)

        query += " ORDER BY time_stamp DESC"

        cursor.execute(query, params)
        results = cursor.fetchall()

        cursor.close()
        connection.close()

        return success_response("Search results", results)

    except Error as e:
        return error_response("DB_ERROR", str(e))
