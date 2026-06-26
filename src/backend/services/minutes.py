import json
import uuid
from datetime import datetime, timezone
from typing import Any

from pydantic import BaseModel, Field

from services.advice import _extract_json
from services.llm.base import LLMProvider, LLMUnavailableError
from services.llm.factory import get_llm_provider

SYSTEM_PROMPT = """銀行商談の議事録作成AI。会話スレッドとアドバイス履歴から、営業担当者向けの議事録をJSONで返す。

ルール:
- 事実に基づき、会話にない内容を創作しない
- summary は150字以内、各 keyPoint / nextAction は60字以内
- topics は会話から抽出した主要トピック（最大5件）
- threadSummaries は各スレッドの要約（各80字以内）
- 不明な点は推測せず省略

出力形式:
{"summary":"全体要約","keyPoints":["要点1"],"nextActions":["次のアクション1"],"topics":["トピック1"],"threadSummaries":["スレッド1要約"]}"""


class ThreadInput(BaseModel):
    label: str
    utterances: list[str] = Field(default_factory=list)
    advices: list[dict[str, Any]] = Field(default_factory=list)


class MinutesRequest(BaseModel):
    customerName: str = ""
    meetingTitle: str = ""
    durationSeconds: int = 0
    startedAt: str | None = None
    endedAt: str | None = None
    threads: list[ThreadInput] = Field(..., min_length=1)


class MinutesResponse(BaseModel):
    id: str
    generatedAt: str
    title: str
    summary: str
    keyPoints: list[str]
    nextActions: list[str]
    topics: list[str]
    threadSummaries: list[str]
    processingNote: str | None = None


def build_minutes_messages(body: MinutesRequest) -> list[dict[str, str]]:
    thread_blocks = []
    for index, thread in enumerate(body.threads, start=1):
        conversation = "\n".join(f"- {text}" for text in thread.utterances if text.strip())
        advice_lines = []
        for advice in thread.advices:
            title = advice.get("title", "")
            body_text = advice.get("body", "")
            category = advice.get("category", "")
            if title or body_text:
                advice_lines.append(f"- [{category}] {title}: {body_text}")
        advice_block = "\n".join(advice_lines) or "（アドバイスなし）"
        thread_blocks.append(
            f"### {thread.label or f'スレッド {index}'}\n"
            f"#### 会話\n{conversation or '（会話なし）'}\n"
            f"#### AIアドバイス\n{advice_block}"
        )

    meta_lines = []
    if body.meetingTitle:
        meta_lines.append(f"商談タイトル: {body.meetingTitle}")
    if body.customerName:
        meta_lines.append(f"お客様: {body.customerName}")
    if body.durationSeconds > 0:
        minutes = body.durationSeconds // 60
        seconds = body.durationSeconds % 60
        meta_lines.append(f"商談時間: {minutes}分{seconds}秒")

    user_content = (
        "## 商談情報\n"
        f"{chr(10).join(meta_lines) or '（メタ情報なし）'}\n\n"
        "## 会話スレッド\n"
        f"{chr(10).join(thread_blocks)}\n\n"
        "上記に基づき、商談議事録を JSON で生成してください。"
    )
    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_content},
    ]


def parse_minutes_response(raw: str, thread_count: int) -> dict[str, Any]:
    data = _extract_json(raw)
    return {
        "summary": str(data.get("summary", "")).strip(),
        "keyPoints": _normalize_string_list(data.get("keyPoints"), 8, 120),
        "nextActions": _normalize_string_list(data.get("nextActions"), 6, 120),
        "topics": _normalize_string_list(data.get("topics"), 5, 40),
        "threadSummaries": _normalize_string_list(data.get("threadSummaries"), thread_count, 200),
    }


def generate_minutes(body: MinutesRequest, llm: LLMProvider | None = None) -> MinutesResponse:
    provider = llm or get_llm_provider()
    messages = build_minutes_messages(body)

    try:
        raw = provider.complete(messages)
    except LLMUnavailableError:
        raise

    parsed = parse_minutes_response(raw, len(body.threads))
    title = body.meetingTitle.strip() or "商談議事録"
    if body.customerName.strip():
        title = f"{body.customerName.strip()} 様 — {title}"

    generated_at = datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")
    return MinutesResponse(
        id=f"min-{uuid.uuid4().hex[:8]}",
        generatedAt=generated_at,
        title=title,
        summary=parsed["summary"] or _fallback_summary(body),
        keyPoints=parsed["keyPoints"] or _fallback_key_points(body),
        nextActions=parsed["nextActions"],
        topics=parsed["topics"],
        threadSummaries=_pad_thread_summaries(parsed["threadSummaries"], body),
        processingNote=None,
    )


def build_fallback_minutes(body: MinutesRequest) -> MinutesResponse:
    generated_at = datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")
    title = body.meetingTitle.strip() or "商談議事録"
    if body.customerName.strip():
        title = f"{body.customerName.strip()} 様 — {title}"

    return MinutesResponse(
        id=f"min-{uuid.uuid4().hex[:8]}",
        generatedAt=generated_at,
        title=title,
        summary=_fallback_summary(body),
        keyPoints=_fallback_key_points(body),
        nextActions=["お客様へのフォロー連絡を検討してください。"],
        topics=_fallback_topics(body),
        threadSummaries=_pad_thread_summaries([], body),
        processingNote="AI による要約生成に失敗したため、簡易議事録を表示しています。",
    )


def _normalize_string_list(raw: Any, max_items: int, max_len: int) -> list[str]:
    if not isinstance(raw, list):
        return []
    result = []
    for item in raw[:max_items]:
        text = str(item).strip()
        if text:
            result.append(text[:max_len])
    return result


def _fallback_summary(body: MinutesRequest) -> str:
    utterance_count = sum(len(thread.utterances) for thread in body.threads)
    advice_count = sum(len(thread.advices) for thread in body.threads)
    parts = [f"全{len(body.threads)}スレッド、発話{utterance_count}件のアドバイス{advice_count}件を含む商談。"]
    if body.customerName.strip():
        parts.insert(0, f"{body.customerName.strip()} 様との商談。")
    return "".join(parts)


def _fallback_key_points(body: MinutesRequest) -> list[str]:
    points = []
    for thread in body.threads:
        if thread.utterances:
            preview = thread.utterances[0][:60]
            points.append(f"{thread.label}: {preview}")
        if len(points) >= 5:
            break
    return points or ["会話内容の詳細は下記スレッドをご確認ください。"]


def _fallback_topics(body: MinutesRequest) -> list[str]:
    keywords = ["手数料", "リスク", "投資", "金利", "競合", "商品", "NISA", "iDeCo", "ローン"]
    combined = "\n".join(
        utterance for thread in body.threads for utterance in thread.utterances
    )
    return [keyword for keyword in keywords if keyword in combined][:5]


def _pad_thread_summaries(summaries: list[str], body: MinutesRequest) -> list[str]:
    result = list(summaries)
    while len(result) < len(body.threads):
        index = len(result)
        thread = body.threads[index]
        if thread.utterances:
            result.append(f"{thread.label}: {thread.utterances[0][:80]}")
        else:
            result.append(f"{thread.label}: （会話なし）")
    return result[: len(body.threads)]
