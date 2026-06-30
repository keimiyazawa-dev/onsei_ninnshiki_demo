import json
import re
import uuid
from datetime import datetime, timezone
from typing import Any

from pydantic import BaseModel

from config import settings
from services import rag
from services.llm.base import LLMProvider, LLMUnavailableError
from services.llm.factory import get_llm_provider
from services.rag import KnowledgeChunk

VALID_CATEGORIES = {"concern_response", "product_feature", "competitor_comparison"}
VALID_CONFIDENCE = {"high", "medium", "low"}

SYSTEM_PROMPT = """銀行営業支援AI。参考ナレッジと商談コンテキストに基づき、会話に最も関連する助言のみJSONで返す。

ルール:
- 最大2件、該当カテゴリのみ（concern_response / product_feature / competitor_comparison）
- title 20字以内、body 各100字以内
- 案件種別が指定されている場合、会話が案件とずれているときはその旨を body に含める
- 根拠なしは confidence: low、断定的表現禁止
- sources は参照ファイル名（例: faq/fees.md）、なければ []

出力形式:
{"advices":[{"category":"concern_response","title":"見出し","body":"本文","sources":["faq/fees.md"],"confidence":"high"}],"processingNote":null}"""

KNOWLEDGE_CHUNK_MAX_CHARS = 250

_DEFINITIVE_REPLACEMENTS = [
    (re.compile(r"必ず"), "場合があります"),
    (re.compile(r"絶対(?:に)?"), "一般的に"),
    (re.compile(r"間違いなく"), "おそらく"),
    (re.compile(r"間違いない"), "可能性が高い"),
    (re.compile(r"確実に"), "見込まれます"),
    (re.compile(r"保証(?:されます|する)"), "想定されます"),
]


class AdviceItem(BaseModel):
    id: str
    category: str
    title: str
    body: str
    sources: list[str]
    confidence: str
    generatedAt: str


class AdviceResponse(BaseModel):
    advices: list[AdviceItem]
    processingNote: str | None = None


class MeetingContext(BaseModel):
    customerType: str | None = None
    customerName: str | None = None
    meetingTitle: str | None = None
    caseType: str | None = None


def build_messages(
    conversation_text: str,
    chunks: list[KnowledgeChunk],
    meeting_context: MeetingContext | None = None,
) -> list[dict[str, str]]:
    knowledge_block = _format_knowledge(chunks)
    context_block = _format_meeting_context(meeting_context)
    user_content = (
        f"{context_block}"
        f"## 会話内容\n{conversation_text.strip()}\n\n"
        f"## 参考ナレッジ\n{knowledge_block or '（関連ナレッジなし）'}\n\n"
        "上記に基づき、営業担当者向けアドバイスを JSON で生成してください。"
        "案件種別がある場合は、会話が適切かどうかの観点も含めてください。"
    )
    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_content},
    ]


def parse_llm_response(raw: str) -> tuple[list[dict[str, Any]], str | None]:
    data = _extract_json(raw)
    advices = data.get("advices", [])
    if not isinstance(advices, list):
        raise ValueError("advices は配列である必要があります")
    note = data.get("processingNote")
    if note is not None and not isinstance(note, str):
        note = str(note)
    return advices, note


def normalize_advices(
    raw_advices: list[dict[str, Any]],
    chunks: list[KnowledgeChunk],
    llm_note: str | None,
) -> tuple[list[AdviceItem], str | None]:
    processing_note = llm_note
    if not chunks:
        processing_note = (
            processing_note
            or "関連するナレッジが見つかりませんでした。参考情報として慎重にご利用ください。"
        )

    generated_at = datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")
    known_sources = {chunk.source_file for chunk in chunks}
    result: list[AdviceItem] = []

    for index, item in enumerate(raw_advices[:3]):
        category = item.get("category", "concern_response")
        if category not in VALID_CATEGORIES:
            category = "concern_response"

        title = str(item.get("title", "")).strip() or "アドバイス"
        body = str(item.get("body", "")).strip()
        sources = _normalize_sources(item.get("sources"), known_sources)
        confidence = str(item.get("confidence", "medium"))
        if confidence not in VALID_CONFIDENCE:
            confidence = "medium"

        if not chunks or not sources:
            confidence = "low"

        if confidence == "low":
            body = soften_definitive_language(body)

        result.append(
            AdviceItem(
                id=f"adv-{uuid.uuid4().hex[:8]}",
                category=category,
                title=title[:100],
                body=body,
                sources=sources,
                confidence=confidence,
                generatedAt=generated_at,
            )
        )

    return result, processing_note


def soften_definitive_language(text: str) -> str:
    softened = text
    for pattern, replacement in _DEFINITIVE_REPLACEMENTS:
        softened = pattern.sub(replacement, softened)
    return softened


def generate_advice(
    conversation_text: str,
    llm: LLMProvider | None = None,
    meeting_context: MeetingContext | None = None,
) -> AdviceResponse:
    context = _truncate_conversation(conversation_text, settings.advice_context_max_chars)
    search_query = _build_search_query(context, meeting_context)
    chunks = rag.search(search_query, top_n=settings.advice_rag_top_n)
    messages = build_messages(context, chunks, meeting_context)
    provider = llm or get_llm_provider()

    try:
        raw = provider.complete(messages)
    except LLMUnavailableError:
        raise

    raw_advices, llm_note = parse_llm_response(raw)
    advices, processing_note = normalize_advices(raw_advices, chunks, llm_note)
    return AdviceResponse(advices=advices, processingNote=processing_note)


def _format_knowledge(chunks: list[KnowledgeChunk]) -> str:
    if not chunks:
        return ""
    parts = []
    for chunk in chunks:
        content = chunk.content
        if len(content) > KNOWLEDGE_CHUNK_MAX_CHARS:
            content = content[:KNOWLEDGE_CHUNK_MAX_CHARS] + "…"
        parts.append(f"### [{chunk.source_file}] {chunk.title}\n{content}")
    return "\n\n".join(parts)


def _format_meeting_context(meeting_context: MeetingContext | None) -> str:
    if not meeting_context:
        return ""
    lines = []
    if meeting_context.customerType:
        lines.append(f"- 顧客区分: {meeting_context.customerType}")
    if meeting_context.customerName:
        lines.append(f"- お客様名: {meeting_context.customerName}")
    if meeting_context.meetingTitle:
        lines.append(f"- 商談タイトル: {meeting_context.meetingTitle}")
    if meeting_context.caseType:
        lines.append(f"- 案件種別: {meeting_context.caseType}")
    if not lines:
        return ""
    return "## 商談コンテキスト\n" + "\n".join(lines) + "\n\n"


def _build_search_query(
    conversation_text: str,
    meeting_context: MeetingContext | None,
) -> str:
    parts = [conversation_text]
    if meeting_context:
        if meeting_context.customerType:
            parts.append(meeting_context.customerType)
        if meeting_context.caseType:
            parts.append(meeting_context.caseType)
        if meeting_context.meetingTitle:
            parts.append(meeting_context.meetingTitle)
    return " ".join(part.strip() for part in parts if part and part.strip())


def _truncate_conversation(text: str, max_chars: int) -> str:
    stripped = text.strip()
    if len(stripped) <= max_chars:
        return stripped
    return stripped[-max_chars:]


def _extract_json(raw: str) -> dict[str, Any]:
    text = raw.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
    if fence_match:
        text = fence_match.group(1)
    else:
        start = text.find("{")
        end = text.rfind("}")
        if start >= 0 and end > start:
            text = text[start : end + 1]

    data = json.loads(text)
    if not isinstance(data, dict):
        raise ValueError("LLM レスポンスは JSON オブジェクトである必要があります")
    return data


def _normalize_sources(raw_sources: Any, known_sources: set[str]) -> list[str]:
    if not isinstance(raw_sources, list):
        return []
    cleaned = [str(source).strip() for source in raw_sources if str(source).strip()]
    if known_sources:
        return [source for source in cleaned if source in known_sources]
    return cleaned
