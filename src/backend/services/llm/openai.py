from openai import APIError, AzureOpenAI

from config import settings
from services.llm.base import LLMProvider, LLMUnavailableError


class OpenAIProvider(LLMProvider):
    def __init__(self) -> None:
        self._client: AzureOpenAI | None = None

    def _get_client(self) -> AzureOpenAI:
        if not (
            settings.azure_openai_endpoint
            and settings.azure_openai_api_key
            and settings.azure_openai_deployment_name
        ):
            raise LLMUnavailableError(
                "Azure OpenAI の環境変数（AZURE_OPENAI_ENDPOINT / "
                "AZURE_OPENAI_API_KEY / AZURE_OPENAI_DEPLOYMENT_NAME）が未設定です。"
            )
        if self._client is None:
            self._client = AzureOpenAI(
                api_key=settings.azure_openai_api_key,
                api_version=settings.azure_openai_api_version,
                azure_endpoint=settings.azure_openai_endpoint,
            )
        return self._client

    def complete(self, messages: list[dict[str, str]]) -> str:
        try:
            # chat-model（GPT-5 系）は max_tokens / temperature 非対応
            response = self._get_client().chat.completions.create(
                model=settings.azure_openai_deployment_name,
                messages=messages,
                response_format={"type": "json_object"},
                max_completion_tokens=settings.azure_openai_max_tokens,
                reasoning_effort="minimal",
                timeout=20.0,
            )
            content = response.choices[0].message.content
            if not content:
                raise LLMUnavailableError("Azure OpenAI API から空のレスポンスが返されました")
            return content
        except APIError as exc:
            raise LLMUnavailableError("Azure OpenAI API が利用できません") from exc
