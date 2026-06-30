from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from services import hearing as hearing_service
from services.llm.base import LLMUnavailableError

router = APIRouter()


class HearingCheckRequest(BaseModel):
    conversationText: str = Field(..., min_length=1, max_length=4000)
    customerType: str = Field(..., min_length=1)
    caseType: str = Field(..., min_length=1)


@router.get("/hearing/template", response_model=list[hearing_service.HearingTemplateItem])
def get_hearing_template(
    customerType: str = Query(..., min_length=1),
    caseType: str = Query(..., min_length=1),
):
    return hearing_service.get_hearing_template(customerType, caseType)


@router.post("/hearing/check", response_model=hearing_service.HearingCheckResponse)
def check_hearing(body: HearingCheckRequest):
    try:
        return hearing_service.check_hearing(
            body.conversationText,
            body.customerType,
            body.caseType,
        )
    except LLMUnavailableError:
        raise HTTPException(
            status_code=502,
            detail={
                "error": "llm_unavailable",
                "message": "ヒアリング確認を実行できませんでした。しばらくしてから再度お試しください。",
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
