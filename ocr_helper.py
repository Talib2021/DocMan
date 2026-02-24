import os
import base64
from pathlib import Path
import fitz   # PyMuPDF
from PIL import Image
import pandas as pd
from docx import Document
from pptx import Presentation
from openai import OpenAI
from ocr_prompts import OCR_PROMPTS, DEFAULT_PROMPT

client = OpenAI(api_key="your openai_key")   # USE ENV VARIABLE FOR KEY


def get_prompt_by_extension(ext: str):
    return OCR_PROMPTS.get(ext, DEFAULT_PROMPT)


# ---------- IMAGE OCR ----------
def extract_text_from_image(image_path: str) -> str:
    ext = Path(image_path).suffix.lower().lstrip(".")
    prompt = get_prompt_by_extension(ext)

    with open(image_path, "rb") as f:
        image_b64 = base64.b64encode(f.read()).decode("utf-8")

    mime = "image/png" if ext == "png" else "image/jpeg"

    response = client.chat.completions.create(
        model="gpt-4o",
        messages=[
            {"role": "system", "content": prompt["system"]},
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt["user"]},
                    {
                        "type": "image_url",
                        "image_url": {"url": f"data:{mime};base64,{image_b64}"}
                    }
                ]
            }
        ],
        temperature=0,
        max_tokens=2000
    )

    return response.choices[0].message.content.strip()


# ---------- PDF OCR ----------
def extract_text_from_pdf(pdf_path: str) -> str:
    doc = fitz.open(pdf_path)
    full_text = ""

    for i, page in enumerate(doc):
        page_num = i + 1

        # ---- 1) Get direct text (typed text) ----
        direct_text = page.get_text().strip()

        page_text = f"\n\n--- Page {page_num} ---\n"

        if direct_text:
            page_text += "\n[TEXT LAYER]\n" + direct_text + "\n"

        # ---- 2) Extract images from the page ----
        image_list = page.get_images(full=True)

        if image_list:
            page_text += "\n[IMAGE / HANDWRITTEN LAYER]\n"

        for img_index, img in enumerate(image_list):
            xref = img[0]
            base_image = doc.extract_image(xref)
            image_bytes = base_image["image"]
            img_ext = base_image["ext"]  # png, jpeg, etc.

            temp_img = f"_temp_p{page_num}_img{img_index}.{img_ext}"

            with open(temp_img, "wb") as f:
                f.write(image_bytes)

            # OCR the image
            img_text = extract_text_from_image(temp_img)

            page_text += f"\n-- Image {img_index+1} --\n{img_text}\n"

            os.remove(temp_img)

        full_text += page_text

    return full_text.strip()



# ---------- TXT ----------
def extract_text_from_txt(path: str) -> str:
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        return f.read()


# ---------- DOCX ----------
def extract_text_from_docx(path: str) -> str:
    doc = Document(path)
    return "\n".join([p.text for p in doc.paragraphs]).strip()


# ---------- PPTX ----------
def extract_text_from_pptx(path: str) -> str:
    prs = Presentation(path)
    text = ""

    for i, slide in enumerate(prs.slides):
        text += f"\n\n--- Slide {i+1} ---\n"
        for shape in slide.shapes:
            if hasattr(shape, "text"):
                text += shape.text + "\n"

    return text.strip()


# ---------- XLSX / XLS ----------
def extract_text_from_excel(path: str) -> str:
    sheets = pd.read_excel(path, sheet_name=None)
    text = ""

    for sheet, data in sheets.items():
        text += f"\n\n--- Sheet: {sheet} ---\n"
        text += data.to_string(index=False)

    return text.strip()


# ---------- MASTER ROUTER ----------
def extract_text_by_type(path: str, ext: str) -> str:

    ext = ext.lower()

    if ext == "pdf":
        return extract_text_from_pdf(path)

    elif ext in ["png", "jpg", "jpeg", "tiff"]:
        return extract_text_from_image(path)

    elif ext == "txt":
        return extract_text_from_txt(path)

    elif ext in ["doc", "docx"]:
        return extract_text_from_docx(path)

    elif ext in ["ppt", "pptx"]:
        return extract_text_from_pptx(path)

    elif ext in ["xls", "xlsx"]:
        return extract_text_from_excel(path)

    else:
        raise ValueError(f"Unsupported file type: {ext}")
