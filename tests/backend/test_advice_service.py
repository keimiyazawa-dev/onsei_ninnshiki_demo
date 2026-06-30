import json

import pytest

from services.advice import (
    MeetingContext,
    build_messages,
    normalize_advices,
    parse_llm_response,
    soften_definitive_language,
)
from services.llm.base import LLMProvider
from services.rag import KnowledgeChunk


class MockLLMProvider(LLMProvider):
    def __init__(self, response: str) -> None:
        self.response = response
        self.messages: list[dict[str, str]] | None = None

    def complete(self, messages: list[dict[str, str]]) -> str:
        self.messages = messages
        return self.response


def test_build_messages_includes_conversation_and_knowledge():
    chunks = [
        KnowledgeChunk(
            id="faq/fees.md#0:0",
            source_file="faq/fees.md",
            source_type="faq",
            title="手数料 FAQ",
            content="信託報酬は年率0.55%程度です。",
            keywords=["手数料"],
        )
    ]
    messages = build_messages("手数料が心配です", chunks)

    assert messages[0]["role"] == "system"
    assert "手数料が心配です" in messages[1]["content"]
    assert "faq/fees.md" in messages[1]["content"]


def test_build_messages_includes_meeting_context():
    chunks = []
    context = MeetingContext(
        customerName="山田 太郎",
        meetingTitle="投資信託のご提案",
        caseType="投資信託",
    )
    messages = build_messages("手数料が心配です", chunks, context)

    content = messages[1]["content"]
    assert "山田 太郎" in content
    assert "投資信託のご提案" in content
    assert "案件種別: 投資信託" in content
    assert "会話が適切かどうか" in content


def test_parse_llm_response_from_json_string():
    raw = json.dumps(
        {
            "advices": [
                {
                    "category": "concern_response",
                    "title": "手数料への対応",
                    "body": "信託報酬について説明してください。",
                    "sources": ["faq/fees.md"],
                    "confidence": "high",
                }
            ],
            "processingNote": None,
        },
        ensure_ascii=False,
    )
    advices, note = parse_llm_response(raw)
    assert len(advices) == 1
    assert advices[0]["category"] == "concern_response"
    assert note is None


def test_parse_llm_response_from_markdown_fence():
    raw = """```json
{
  "advices": [],
  "processingNote": "テスト"
}
```"""
    advices, note = parse_llm_response(raw)
    assert advices == []
    assert note == "テスト"


def test_normalize_advices_downgrades_without_sources():
    chunks = [
        KnowledgeChunk(
            id="faq/fees.md#0:0",
            source_file="faq/fees.md",
            source_type="faq",
            title="手数料",
            content="内容",
            keywords=["手数料"],
        )
    ]
    raw_advices = [
        {
            "category": "concern_response",
            "title": "テスト",
            "body": "必ず安心です。",
            "sources": [],
            "confidence": "high",
        }
    ]
    advices, note = normalize_advices(raw_advices, chunks, None)

    assert len(advices) == 1
    assert advices[0].confidence == "low"
    assert "必ず" not in advices[0].body


def test_normalize_advices_sets_note_when_no_knowledge():
    advices, note = normalize_advices([], [], None)
    assert advices == []
    assert note is not None


def test_soften_definitive_language():
    text = soften_definitive_language("必ず儲かり、絶対に安全です。")
    assert "必ず" not in text
    assert "絶対" not in text


def test_generate_advice_with_mock_llm():
    from services import advice as advice_service

    mock_response = json.dumps(
        {
            "advices": [
                {
                    "category": "product_feature",
                    "title": "投資信託の特徴",
                    "body": "分散投資型の商品です。",
                    "sources": ["products/investment-trust.md"],
                    "confidence": "high",
                }
            ],
            "processingNote": None,
        },
        ensure_ascii=False,
    )
    llm = MockLLMProvider(mock_response)
    result = advice_service.generate_advice("投資信託について教えてください", llm=llm)

    assert len(result.advices) == 1
    assert result.advices[0].category == "product_feature"
    assert llm.messages is not None
