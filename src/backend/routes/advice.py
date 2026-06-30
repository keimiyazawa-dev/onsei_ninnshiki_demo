from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from config import settings
from services import advice as advice_service
from services import rag
from services.llm.base import LLMUnavailableError
from services.llm.factory import is_llm_configured

router = APIRouter()


class AdviceRequest(BaseModel):
    conversationText: str = Field(..., min_length=1, max_length=4000)
    sessionId: str | None = None
    meetingContext: advice_service.MeetingContext | None = None


@router.get("/health")
def health():
    chunks = rag.get_chunks() or rag.load_knowledge()
    return {
        "status": "ok",
        "knowledgeLoaded": len(chunks) > 0,
        "llmProvider": settings.llm_provider,
        "llmConfigured": is_llm_configured(),
    }


@router.post("/advice", response_model=advice_service.AdviceResponse)
def create_advice(body: AdviceRequest):
    try:
        return advice_service.generate_advice(
            body.conversationText,
            meeting_context=body.meetingContext,
        )
    except LLMUnavailableError:
        raise HTTPException(
            status_code=502,
            detail={
                "error": "llm_unavailable",
                "message": "アドバイスを生成できませんでした。しばらくしてから再度お試しください。",
            },
        )
    except ValueError:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "internal_error",
                "message": "サーバーでエラーが発生しました",
            },
        )
    except Exception:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "internal_error",
                "message": "サーバーでエラーが発生しました",
            },
        )
