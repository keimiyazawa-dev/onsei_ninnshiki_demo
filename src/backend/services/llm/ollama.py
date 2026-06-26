import httpx

from config import settings
from services.llm.base import LLMProvider, LLMUnavailableError


class OllamaProvider(LLMProvider):
    def complete(self, messages: list[dict[str, str]]) -> str:
        url = f"{settings.ollama_base_url.rstrip('/')}/v1/chat/completions"
        payload = {
            "model": settings.ollama_model,
            "messages": messages,
            "stream": False,
            "format": "json",
        }

        try:
            response = httpx.post(url, json=payload, timeout=30.0)
            response.raise_for_status()
            data = response.json()
            return data["choices"][0]["message"]["content"]
        except (httpx.HTTPError, KeyError, IndexError) as exc:
            raise LLMUnavailableError("Ollama API が利用できません") from exc
