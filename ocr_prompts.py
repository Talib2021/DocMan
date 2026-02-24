OCR_PROMPTS = {
    # --------- PDF ---------
    "pdf": {
        "system": "You are a document OCR engine specialized for PDFs.",
        "user": "Extract all readable text from this document. Preserve structure, headings, and line breaks."
    },

    # --------- IMAGES ---------
    "png": {
        "system": "You are an image OCR engine.",
        "user": "Transcribe all handwritten and printed text in this image exactly as written."
    },
    "jpg": {
        "system": "You are an image OCR engine.",
        "user": "Extract all readable text from this image and preserve formatting."
    },
    "jpeg": {
        "system": "You are an image OCR engine.",
        "user": "Extract all readable text from this image and preserve formatting."
    },
    "tiff": {
        "system": "You are an image OCR engine optimized for scanned documents.",
        "user": "Extract all readable text from this scanned image."
    },

    # --------- TEXT / DOCS (for future support) ---------
    "txt": {
        "system": "You are a text document analyzer.",
        "user": "Clean and normalize this text while preserving meaning."
    },

    "doc": {
        "system": "You are a document text extractor.",
        "user": "Extract structured text from this Microsoft Word document."
    },

    "docx": {
        "system": "You are a document text extractor.",
        "user": "Extract structured text from this Microsoft Word document."
    },

    "ppt": {
        "system": "You are a presentation analyzer.",
        "user": "Extract readable text from slides in logical order."
    },

    "pptx": {
        "system": "You are a presentation analyzer.",
        "user": "Extract readable text from slides in logical order."
    },

    "xlsx": {
        "system": "You are a spreadsheet analyzer.",
        "user": "Summarize key textual information from this spreadsheet."
    },

    "xls": {
        "system": "You are a spreadsheet analyzer.",
        "user": "Summarize key textual information from this spreadsheet."
    }
}

DEFAULT_PROMPT = {
    "system": "You are a general OCR and document processing engine.",
    "user": "Extract all readable text from this file while preserving structure."
}
