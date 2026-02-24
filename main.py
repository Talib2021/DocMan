import os
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.middleware.cors import CORSMiddleware

from routers import (
    upload_api,
    preprocess_api,
    list_document,
    get_recent_activity,
    document_query_summary,
    file_retriver,
    ocr_api,
    vectorize_api,
    text_fetch_api,
    Delete_api,
    chat_api,
)

app = FastAPI()

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(upload_api.router, tags=["Upload"])
app.include_router(preprocess_api.router, tags=["Processing"])
app.include_router(list_document.router, tags=["List Document"])
app.include_router(get_recent_activity.router, tags=["Recent Activity"])
app.include_router(document_query_summary.router, tags=["Document Query Summary"])
app.include_router(file_retriver.router, tags=["File Retrieval"])
app.include_router(ocr_api.router, tags=["OCR"])
app.include_router(vectorize_api.router, tags=["Vectorize"])
app.include_router(text_fetch_api.router, tags=["Text"])
app.include_router(Delete_api.router, tags=["Delete"])
app.include_router(chat_api.router, tags=["Chat"])

# Folders
UPLOAD_FOLDER = "image_for_enhancement"
OUTPUT_FOLDER = "realesrgan_output"

os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(OUTPUT_FOLDER, exist_ok=True)

# Static files
app.mount(
    "/realesrgan_output",
    StaticFiles(directory=OUTPUT_FOLDER),
    name="realesrgan_output",
)

app.mount(
    "/image_for_enhancement",
    StaticFiles(directory=UPLOAD_FOLDER),
    name="uploads",
)

# Templates
templates = Jinja2Templates(directory="docman")

# Home
@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})