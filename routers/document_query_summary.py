from fastapi import APIRouter

router = APIRouter()

@router.get("/document_query_summary")
def health_check():
    return {"name": "success_documents_query_summary"}
