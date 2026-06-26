from abc import ABC, abstractmethod


class LLMProvider(ABC):
    @abstractmethod
    def complete(self, messages: list[dict[str, str]]) -> str:
        """Chat completion を実行し、テキストレスポンスを返す。"""


class LLMUnavailableError(Exception):
    """LLM プロバイダーが利用不可のときに送出する。"""
