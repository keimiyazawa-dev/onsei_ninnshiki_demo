import json
import re
from typing import Any

from pydantic import BaseModel

from config import settings
from services.llm.base import LLMProvider, LLMUnavailableError
from services.llm.factory import get_llm_provider

SYSTEM_PROMPT = """銀行営業のヒアリング確認AI。会話テキストと確認項目リストを照合し、各項目についてヒアリング済みか判定する。

ルール:
- completed は会話から該当情報が確認できた場合のみ true
- capturedValue は会話から抽出した回答・確認内容（30字以内、なければ null）
- 推測や曖昧な言及のみでは completed: false
- 全項目を必ず返す（入力 items の id をすべて含める）

出力形式:
{"items":[{"id":"item-id","completed":true,"capturedValue":"長期運用を希望"}]}"""

CUSTOMER_BASE_ITEMS: dict[str, list[dict[str, Any]]] = {
    "新規顧客": [
        {
            "id": "new-id-verify",
            "label": "本人確認（身分証・住所等）",
            "keywords": ["本人確認", "身分証", "運転免許", "マイナン", "印鑑", "住所"],
        },
        {
            "id": "new-visit-purpose",
            "label": "来店目的・相談のきっかけ",
            "keywords": ["来店", "相談", "きっかけ", "目的", "紹介"],
        },
    ],
    "既存顧客": [
        {
            "id": "existing-purpose",
            "label": "ご来店目的・相談内容",
            "keywords": ["ご来店", "目的", "相談", "今回", "相談内容"],
        },
        {
            "id": "existing-needs",
            "label": "直近の資産状況・ニーズ",
            "keywords": ["資産", "残高", "取引", "ニーズ", "状況", "ご利用"],
        },
    ],
}

CASE_ITEMS: dict[str, list[dict[str, Any]]] = {
    "普通預金・当座預金": [
        {"id": "deposit-purpose", "label": "口座開設・利用目的", "keywords": ["目的", "給与", "生活費", "事業"]},
        {"id": "deposit-transaction", "label": "想定入出金・取引頻度", "keywords": ["入金", "出金", "振込", "頻度", "金額"]},
    ],
    "定期預金": [
        {"id": "td-amount", "label": "預入予定額", "keywords": ["預入", "金額", "万円", "資金"]},
        {"id": "td-period", "label": "預入期間・満期後の予定", "keywords": ["期間", "満期", "年", "ヶ月", "継続"]},
        {"id": "td-purpose", "label": "資金の使途・目的", "keywords": ["目的", "使途", "老後", "教育", "予備"]},
    ],
    "外貨預金": [
        {"id": "fx-currency", "label": "対象通貨・保有目的", "keywords": ["ドル", "ユーロ", "通貨", "外貨", "目的"]},
        {"id": "fx-period", "label": "運用・保有期間", "keywords": ["期間", "長期", "短期", "為替"]},
        {"id": "fx-risk", "label": "為替リスクの理解確認", "keywords": ["為替", "リスク", "変動", "理解", "円高", "円安"]},
    ],
    "投資信託・ファンド": [
        {"id": "inv-purpose", "label": "投資目的・運用方針", "keywords": ["目的", "運用", "老後", "資産形成", "方針"]},
        {"id": "inv-period", "label": "投資可能期間", "keywords": ["期間", "長期", "年", "運用期間"]},
        {"id": "inv-risk", "label": "リスク許容度・元本割れの理解", "keywords": ["リスク", "元本", "許容", "下落", "理解"]},
        {"id": "inv-experience", "label": "投資経験の有無", "keywords": ["経験", "投資", "初心者", "これまで"]},
    ],
    "NISA・つみたてNISA": [
        {"id": "nisa-purpose", "label": "NISA利用目的・枠の使い方", "keywords": ["NISA", "つみたて", "枠", "目的", "非課税"]},
        {"id": "nisa-period", "label": "積立・運用期間", "keywords": ["積立", "期間", "年", "長期"]},
        {"id": "nisa-amount", "label": "積立予定額", "keywords": ["金額", "万円", "積立", "月々"]},
    ],
    "国債・個人向け国債": [
        {"id": "bond-purpose", "label": "購入目的・資金の性格", "keywords": ["目的", "安全", "確実", "資金"]},
        {"id": "bond-period", "label": "保有期間・満期の予定", "keywords": ["期間", "満期", "年", "保有"]},
        {"id": "bond-amount", "label": "購入予定額", "keywords": ["金額", "万円", "購入"]},
    ],
    "住宅ローン": [
        {"id": "loan-property", "label": "物件の有無・購入時期", "keywords": ["物件", "購入", "時期", "新築", "中古", "土地"]},
        {"id": "loan-income", "label": "年収・勤続年数・雇用形態", "keywords": ["年収", "収入", "勤続", "雇用", "会社員"]},
        {"id": "loan-down", "label": "自己資金・頭金の準備状況", "keywords": ["頭金", "自己資金", "準備", "贈与"]},
        {"id": "loan-repayment", "label": "返済計画・月々返済の希望", "keywords": ["返済", "月々", "ボーナス", "期間", "35年"]},
    ],
    "カードローン・フリーローン": [
        {"id": "card-purpose", "label": "借入目的・資金使途", "keywords": ["目的", "使途", "借入", "資金"]},
        {"id": "card-amount", "label": "借入希望額・期間", "keywords": ["金額", "万円", "期間", "借入"]},
        {"id": "card-repayment", "label": "返済能力・収入状況", "keywords": ["返済", "年収", "収入", "負担"]},
    ],
    "事業性融資": [
        {"id": "biz-purpose", "label": "融資目的・資金使途", "keywords": ["目的", "設備", "運転", "使途", "事業"]},
        {"id": "biz-performance", "label": "事業内容・業績状況", "keywords": ["売上", "業績", "事業", "決算", "利益"]},
        {"id": "biz-repayment", "label": "返済原資・計画", "keywords": ["返済", "原資", "キャッシュ", "計画"]},
    ],
    "生命保険": [
        {"id": "life-purpose", "label": "加入目的（死亡保障・老後等）", "keywords": ["目的", "死亡保障", "老後", "年金", "保障"]},
        {"id": "life-family", "label": "家族構成・扶養状況", "keywords": ["家族", "配偶者", "子供", "扶養", "構成"]},
        {"id": "life-budget", "label": "保険料の予算・負担感", "keywords": ["保険料", "予算", "月々", "負担"]},
    ],
    "損害保険": [
        {"id": "nonlife-target", "label": "補償対象（自動車・火災等）", "keywords": ["自動車", "火災", "地震", "補償", "対象"]},
        {"id": "nonlife-coverage", "label": "希望補償内容・金額", "keywords": ["補償", "金額", "免責", "特約"]},
        {"id": "nonlife-current", "label": "現在の加入状況", "keywords": ["現在", "加入", "他社", "切替", "更新"]},
    ],
    "相続・贈与": [
        {"id": "inherit-assets", "label": "相続財産・資産の概要", "keywords": ["相続", "財産", "資産", "不動産", "預金"]},
        {"id": "inherit-family", "label": "相続人・家族関係", "keywords": ["相続人", "配偶者", "子供", "家族", "遺言"]},
        {"id": "inherit-intent", "label": "相続人の意向・課題", "keywords": ["意向", "争い", "課題", "贈与", "対策"]},
    ],
    "事業承継・M&A": [
        {"id": "succession-stage", "label": "承継時期・現状の課題", "keywords": ["承継", "時期", "後継", "課題", "社長"]},
        {"id": "succession-structure", "label": "事業・株主構成", "keywords": ["株主", "株式", "事業", "構成", "会社"]},
        {"id": "succession-plan", "label": "承継方針・希望", "keywords": ["方針", "親族", "M&A", "後継者", "計画"]},
    ],
    "法人口座・決済": [
        {"id": "corp-profile", "label": "法人概要・事業内容", "keywords": ["法人", "事業", "会社", "設立", "業種"]},
        {"id": "corp-account", "label": "口座開設目的・取引予定", "keywords": ["口座", "取引", "入金", "決済", "振込"]},
        {"id": "corp-representative", "label": "代表者・実質的支配者の確認", "keywords": ["代表", "役員", "実質", "支配者", "株主"]},
    ],
    "事業者向け融資・支援": [
        {"id": "biz-support-needs", "label": "支援・融資のニーズ", "keywords": ["ニーズ", "支援", "融資", "補助金", "設備"]},
        {"id": "biz-support-status", "label": "事業計画・資金繰り状況", "keywords": ["計画", "資金繰り", "売上", "資金"]},
    ],
    "各種手続き・照会": [
        {"id": "procedure-type", "label": "手続き・照会の内容", "keywords": ["手続", "届出", "変更", "照会", "住所"]},
        {"id": "procedure-docs", "label": "必要書類・印鑑の確認", "keywords": ["書類", "印鑑", "届", "本人確認", "準備"]},
    ],
    "その他": [
        {"id": "other-topic", "label": "相談内容・お客様の課題", "keywords": ["相談", "課題", "困", "希望", "要望"]},
        {"id": "other-next", "label": "次のステップ・フォロー予定", "keywords": ["次", "フォロー", "再来", "検討", "連絡"]},
    ],
}


class HearingTemplateItem(BaseModel):
    id: str
    label: str


class HearingCheckItem(BaseModel):
    id: str
    label: str
    completed: bool = False
    capturedValue: str | None = None


class HearingCheckResponse(BaseModel):
    items: list[HearingCheckItem]
    completedCount: int
    totalCount: int


def get_hearing_template(customer_type: str, case_type: str) -> list[HearingTemplateItem]:
    base = CUSTOMER_BASE_ITEMS.get(customer_type, [])
    case = CASE_ITEMS.get(case_type, CASE_ITEMS["その他"])
    seen: set[str] = set()
    items: list[HearingTemplateItem] = []
    for raw in base + case:
        if raw["id"] in seen:
            continue
        seen.add(raw["id"])
        items.append(HearingTemplateItem(id=raw["id"], label=raw["label"]))
    return items


def _get_template_with_keywords(customer_type: str, case_type: str) -> list[dict[str, Any]]:
    base = CUSTOMER_BASE_ITEMS.get(customer_type, [])
    case = CASE_ITEMS.get(case_type, CASE_ITEMS["その他"])
    seen: set[str] = set()
    items: list[dict[str, Any]] = []
    for raw in base + case:
        if raw["id"] in seen:
            continue
        seen.add(raw["id"])
        items.append(raw)
    return items


def check_hearing(
    conversation_text: str,
    customer_type: str,
    case_type: str,
    llm: LLMProvider | None = None,
) -> HearingCheckResponse:
    template = _get_template_with_keywords(customer_type, case_type)
    if not template:
        return HearingCheckResponse(items=[], completedCount=0, totalCount=0)

    context = conversation_text.strip()
    if not context:
        items = [
            HearingCheckItem(id=item["id"], label=item["label"], completed=False, capturedValue=None)
            for item in template
        ]
        return HearingCheckResponse(
            items=items,
            completedCount=0,
            totalCount=len(items),
        )

    try:
        results = _check_with_llm(context, template, customer_type, case_type, llm)
    except Exception:
        results = _check_with_keywords(context, template)

    return _build_response(template, results)


def _build_response(
    template: list[dict[str, Any]],
    results: dict[str, dict[str, Any]],
) -> HearingCheckResponse:
    items: list[HearingCheckItem] = []
    completed_count = 0
    for item in template:
        result = results.get(item["id"], {})
        completed = bool(result.get("completed"))
        captured = result.get("capturedValue")
        if completed:
            completed_count += 1
        items.append(
            HearingCheckItem(
                id=item["id"],
                label=item["label"],
                completed=completed,
                capturedValue=str(captured).strip()[:80] if captured else None,
            )
        )
    return HearingCheckResponse(
        items=items,
        completedCount=completed_count,
        totalCount=len(items),
    )


def _check_with_llm(
    conversation_text: str,
    template: list[dict[str, Any]],
    customer_type: str,
    case_type: str,
    llm: LLMProvider | None,
) -> dict[str, dict[str, Any]]:
    item_lines = "\n".join(f"- id={item['id']}: {item['label']}" for item in template)
    truncated = conversation_text
    max_chars = settings.advice_context_max_chars
    if len(truncated) > max_chars:
        truncated = truncated[-max_chars:]

    user_content = (
        f"## 商談コンテキスト\n"
        f"- 顧客区分: {customer_type}\n"
        f"- 案件種別: {case_type}\n\n"
        f"## 確認項目\n{item_lines}\n\n"
        f"## 会話内容\n{truncated}\n\n"
        "上記会話から各確認項目のヒアリング状況を判定してください。"
    )
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_content},
    ]
    provider = llm or get_llm_provider()
    raw = provider.complete(messages)
    return _parse_llm_results(raw, template)


def _parse_llm_results(raw: str, template: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    data = _extract_json(raw)
    items = data.get("items", [])
    valid_ids = {item["id"] for item in template}
    results: dict[str, dict[str, Any]] = {}
    if isinstance(items, list):
        for entry in items:
            if not isinstance(entry, dict):
                continue
            item_id = str(entry.get("id", "")).strip()
            if item_id not in valid_ids:
                continue
            captured = entry.get("capturedValue")
            results[item_id] = {
                "completed": bool(entry.get("completed")),
                "capturedValue": str(captured).strip() if captured else None,
            }
    return results


def _check_with_keywords(
    conversation_text: str,
    template: list[dict[str, Any]],
) -> dict[str, dict[str, Any]]:
    results: dict[str, dict[str, Any]] = {}
    for item in template:
        keywords = item.get("keywords", [])
        matched = [kw for kw in keywords if kw in conversation_text]
        if matched:
            snippet = _extract_snippet(conversation_text, matched[0])
            results[item["id"]] = {
                "completed": True,
                "capturedValue": snippet,
            }
        else:
            results[item["id"]] = {"completed": False, "capturedValue": None}
    return results


def _extract_snippet(text: str, keyword: str, radius: int = 24) -> str:
    index = text.find(keyword)
    if index < 0:
        return keyword
    start = max(0, index - radius)
    end = min(len(text), index + len(keyword) + radius)
    snippet = text[start:end].replace("\n", " ").strip()
    if start > 0:
        snippet = "…" + snippet
    if end < len(text):
        snippet = snippet + "…"
    return snippet[:80]


def _extract_json(raw: str) -> dict[str, Any]:
    text = raw.strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    if fence:
        text = fence.group(1).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start >= 0 and end > start:
        text = text[start : end + 1]
    return json.loads(text)
