import os
import sys
import subprocess
from fastapi import APIRouter
from db import get_db
import asyncio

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


@router.post("/preprocess/{doc_id}")
async def retrive(doc_id: int):
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)

        cur.execute("SELECT * FROM common WHERE id=%s", (doc_id,))
        doc = cur.fetchone()

        if not doc:
            return error_response("NOT_FOUND", "Document not found")

        input_path = doc.get("file_path")

        if not input_path or not os.path.exists(input_path):
            return error_response("NOT_FOUND", f"Input file missing: {input_path}")

        base = os.path.splitext(doc["doc_name"])[0]
        out_dir = "realesrgan_output"
        os.makedirs(out_dir, exist_ok=True)
        output_png = os.path.join(out_dir, base + ".png")

        # Mark as processing
        cur.execute("""
            UPDATE common SET doc_status=%s WHERE id=%s
        """, ("processing", doc_id))
        db.commit()

        try:
            subprocess.run(
                [sys.executable, "degain_esrgan_pipeline.py", input_path, output_png],
                check=True,
                capture_output=True,
                text=True,
                timeout=900
            )
        except subprocess.CalledProcessError as e:
            return error_response("PIPELINE_FAILED", e.stderr)
        except subprocess.TimeoutExpired:
            return error_response("TIMEOUT", "Pipeline timeout")

        pdf_path = os.path.join(out_dir, base + ".pdf")
        img_path = os.path.join(out_dir, base + "_page_1.png")

        if os.path.exists(pdf_path):
            processed_path = pdf_path
        elif os.path.exists(img_path):
            processed_path = img_path
        else:
            return error_response("PROCESSING_ERROR", "Preprocessed file not generated")

        with open(processed_path, "rb") as f:
            blob = f.read()

        # 🔹 NEW: update extension too
        new_ext = os.path.splitext(processed_path)[1].lower().replace(".", "")

        cur.execute("""
            UPDATE common
            SET preproc_path=%s,
                doc_status=%s,
                extension=%s
            WHERE id=%s
        """, (processed_path, "preprocessed", new_ext, doc_id))

        db.commit()
        cur.close()
        db.close()

        return success_response(
            message="Preprocessing complete",
            data=[{
                "doc_id": doc_id,
                "processed_path": processed_path,   
                "size": len(blob),
                "new_extension": new_ext
            }]
        )

    except Exception as e:
        return error_response("SERVER_ERROR", str(e))
