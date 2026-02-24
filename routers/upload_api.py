import os, uuid
from fastapi import APIRouter, UploadFile, File
from db import get_db

UPLOAD_FOLDER = "image_for_enhancement"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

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


# ======== ALLOWED EXTENSIONS (UPDATED) ========
ALLOWED_EXTENSIONS = {
    # Documents
    ".pdf", ".doc", ".docx", ".txt",
    ".ppt", ".pptx", ".xlsx", ".xls",

    # Images
    ".jpg", ".jpeg", ".png", ".tiff"
}
# ==============================================


@router.post("/upload")
async def upload(
    file: UploadFile = File(None),
    image: UploadFile = File(None)
):
    try:
        uploaded = file or image

        if not uploaded:
            return error_response("INVALID_INPUT", "No file provided")

        # Extract extension correctly
        ext = os.path.splitext(uploaded.filename)[1].lower()
        ext_clean = ext.replace(".", "")

        if ext not in ALLOWED_EXTENSIONS:
            return error_response(
                "INVALID_INPUT",
                f"Unsupported type: {ext}. Allowed: {list(ALLOWED_EXTENSIONS)}"
            )

        stored_name = f"{uuid.uuid4()}{ext}"
        file_path = os.path.join(UPLOAD_FOLDER, stored_name)

        with open(file_path, "wb") as f:
            f.write(await uploaded.read())

        size = os.path.getsize(file_path)

        db = get_db()
        cur = db.cursor()

        cur.execute("""
            INSERT INTO common (
                preproc_path, extract_text, usrdoc_name, doc_name,
                size, doc_status, file_path, extension
            ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
        """, (
            "",
            "",
            uploaded.filename,
            stored_name,
            size,
            "uploaded",
            file_path,
            ext_clean
        ))

        db.commit()
        doc_id = cur.lastrowid
        cur.close()
        db.close()

        return success_response(
            message="File uploaded successfully",
            data=[{
                "doc_id": doc_id,
                "original_name": uploaded.filename,
                "stored_name": stored_name,
                "file_path": file_path,
                "size": size,
                "extension": ext_clean,
                "doc_status": "uploaded"
            }]
        )

    except Exception as e:
        return error_response("UPLOAD_ERROR", str(e))
