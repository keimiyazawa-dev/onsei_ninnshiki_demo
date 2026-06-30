from services.hearing import (
    check_hearing,
    get_hearing_template,
)
from services.llm.base import LLMUnavailableError


def test_get_hearing_template_combines_customer_and_case_items():
    items = get_hearing_template("新規顧客", "投資信託・ファンド")
    labels = [item.label for item in items]
    assert "本人確認（身分証・住所等）" in labels
    assert "投資目的・運用方針" in labels
    assert len(items) >= 4


def test_get_hearing_template_existing_customer():
    items = get_hearing_template("既存顧客", "住宅ローン")
    labels = [item.label for item in items]
    assert "ご来店目的・相談内容" in labels
    assert "物件の有無・購入時期" in labels


def test_check_hearing_keyword_fallback():
    conversation = (
        "本人確認のため運転免許証を拝見しました。"
        "投資目的は老後資金の運用です。投資期間は10年以上を想定しています。"
        "リスクについては元本割れの可能性があると理解しました。投資経験はほとんどありません。"
    )
    response = check_hearing(conversation, "新規顧客", "投資信託・ファンド", llm=_FailingLLM())

    completed_labels = [item.label for item in response.items if item.completed]
    assert response.completedCount >= 2
    assert "本人確認（身分証・住所等）" in completed_labels


def test_check_hearing_empty_conversation():
    response = check_hearing("", "新規顧客", "定期預金")
    assert response.completedCount == 0
    assert response.totalCount > 0
    assert all(not item.completed for item in response.items)


class _FailingLLM:
    def complete(self, _messages):
        raise LLMUnavailableError("test")


def test_check_hearing_captures_snippet():
    conversation = "預入予定額は300万円で、期間は3年を考えています。資金は教育資金として使う予定です。"
    response = check_hearing(conversation, "既存顧客", "定期預金", llm=_FailingLLM())

    amount_item = next(item for item in response.items if item.id == "td-amount")
    assert amount_item.completed
    assert amount_item.capturedValue
