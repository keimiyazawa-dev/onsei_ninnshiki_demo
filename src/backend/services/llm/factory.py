from config import settings
from services.llm.base import LLMProvider
from services.llm.ollama import OllamaProvider
from services.llm.openai import OpenAIProvider

_provider: LLMProvider | None = None


def is_llm_configured() -> bool:
    if settings.llm_provider == "openai":
        return bool(
            settings.azure_openai_endpoint.strip()
            and settings.azure_openai_api_key.strip()
            and settings.azure_openai_deployment_name.strip()
        )
    return True


def create_llm_provider() -> LLMProvider:
    if settings.llm_provider == "openai":
        return OpenAIProvider()
    return OllamaProvider()


def get_llm_provider() -> LLMProvider:
    global _provider
    if _provider is None:
        _provider = create_llm_provider()
    return _provider
