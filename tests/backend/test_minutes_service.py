import json

from services.minutes import MinutesRequest, ThreadInput, build_minutes_messages, parse_minutes_response


def test_build_minutes_messages_includes_threads():
    body = MinutesRequest(
        customerName="山田 太郎",
        meetingTitle="投資信託のご提案",
        durationSeconds=600,
        threads=[
            ThreadInput(
                label="スレッド 1",
                utterances=["手数料が心配です", "当行の投資信託は信託報酬が低めです"],
                advices=[
                    {
                        "title": "手数料への対応",
                        "body": "信託報酬について説明してください。",
                        "category": "concern_response",
                    }
                ],
            )
        ],
    )
    messages = build_minutes_messages(body)

    assert messages[0]["role"] == "system"
    assert "山田 太郎" in messages[1]["content"]
    assert "手数料が心配です" in messages[1]["content"]
    assert "手数料への対応" in messages[1]["content"]


def test_parse_minutes_response():
    raw = json.dumps(
        {
            "summary": "手数料に関する懸念があり、投資信託の特徴を説明した。",
            "keyPoints": ["手数料の説明", "長期保有のメリット"],
            "nextActions": ["資料送付"],
            "topics": ["手数料", "投資信託"],
            "threadSummaries": ["手数料の懸念と説明"],
        },
        ensure_ascii=False,
    )
    parsed = parse_minutes_response(raw, 1)

    assert parsed["summary"].startswith("手数料")
    assert len(parsed["keyPoints"]) == 2
    assert parsed["topics"] == ["手数料", "投資信託"]
