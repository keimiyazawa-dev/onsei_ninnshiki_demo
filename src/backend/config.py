import os
from pathlib import Path

from dotenv import load_dotenv

_REPO_ROOT = Path(__file__).resolve().parent.parent.parent
load_dotenv(_REPO_ROOT / ".env")


class Settings:
    llm_provider: str = os.environ.get("LLM_PROVIDER", "openai")
    ollama_base_url: str = os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434")
    ollama_model: str = os.environ.get("OLLAMA_MODEL", "qwen2.5:7b")

    # Azure OpenAI Configuration（banq_test/config.py と同じ環境変数名）
    azure_openai_endpoint: str = os.environ.get("AZURE_OPENAI_ENDPOINT", "")
    azure_openai_api_key: str = os.environ.get("AZURE_OPENAI_API_KEY", "")
    azure_openai_deployment_name: str = os.environ.get("AZURE_OPENAI_DEPLOYMENT_NAME", "")
    azure_openai_api_version: str = os.environ.get(
        "AZURE_OPENAI_API_VERSION", "2024-02-15-preview"
    )
    azure_openai_max_tokens: int = int(os.environ.get("AZURE_OPENAI_MAX_TOKENS", "1500"))
    advice_context_max_chars: int = int(os.environ.get("ADVICE_CONTEXT_MAX_CHARS", "600"))
    advice_rag_top_n: int = int(os.environ.get("ADVICE_RAG_TOP_N", "3"))


settings = Settings()
