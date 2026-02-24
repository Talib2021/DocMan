from fastapi import APIRouter

router = APIRouter()

@router.get("/get_recent_activity")
def health_check():
    return {"name": "success_get_recent_activity"}
