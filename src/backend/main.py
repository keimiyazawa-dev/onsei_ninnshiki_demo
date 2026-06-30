from pathlib import Path

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from routes.advice import router as advice_router
from routes.hearing import router as hearing_router
from routes.minutes import router as minutes_router
from services import rag

app = FastAPI(title="リアルタイム商談支援デモ")


@app.on_event("startup")
def startup_load_knowledge():
    rag.load_knowledge()


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request, _exc):
    return JSONResponse(
        status_code=400,
        content={"error": "invalid_request", "message": "conversationText は必須です"},
    )


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(_request, exc):
    if isinstance(exc.detail, dict) and "error" in exc.detail:
        return JSONResponse(status_code=exc.status_code, content=exc.detail)
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": "internal_error", "message": str(exc.detail)},
    )

app.add_middleware(    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(advice_router, prefix="/api")
app.include_router(hearing_router, prefix="/api")
app.include_router(minutes_router, prefix="/api")

_FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/", StaticFiles(directory=str(_FRONTEND_DIR), html=True), name="static")
