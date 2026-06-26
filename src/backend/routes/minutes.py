from fastapi import APIRouter, HTTPException

from services.llm.base import LLMUnavailableError
from services.minutes import MinutesRequest, MinutesResponse, build_fallback_minutes, generate_minutes

router = APIRouter()


@router.post("/minutes", response_model=MinutesResponse)
def create_minutes(body: MinutesRequest):
    try:
        return generate_minutes(body)
    except LLMUnavailableError:
        return build_fallback_minutes(body)
    except ValueError:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "internal_error",
                "message": "議事録の生成に失敗しました",
            },
        )
    except Exception:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "internal_error",
                "message": "議事録の生成に失敗しました",
            },
        )
