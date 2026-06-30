# API コントラクト: アドバイス生成

**バージョン**: 1.0.0 | **日付**: 2026-06-20

## 概要

フロントエンドが会話テキストを送信し、ナレッジに基づく AI アドバイスを取得する。

**ベース URL**: `http://localhost:8000`（開発時）

---

## `GET /api/health`

### レスポンス `200 OK`

```json
{
  "status": "ok",
  "knowledgeLoaded": true,
  "llmProvider": "ollama"
}
```

| フィールド | 型 | 説明 |
|-----------|-----|------|
| status | string | 常に `"ok"` |
| knowledgeLoaded | boolean | ナレッジファイルの読み込み成功 |
| llmProvider | string | 使用中の LLM プロバイダー（`ollama` \| `openai`） |

---

## `POST /api/advice`

会話文脈に基づきアドバイスを生成する。

### リクエスト

**Headers**: `Content-Type: application/json`

```json
{
  "conversationText": "顧客: 手数料が心配です。営業: 当行の投資信託は…",
  "sessionId": "550e8400-e29b-41d4-a716-446655440000",
  "meetingContext": {
    "customerName": "山田 太郎",
    "meetingTitle": "投資信託のご提案",
    "caseType": "投資信託"
  }
}
```

| フィールド | 型 | 必須 | 制約 |
|-----------|-----|------|------|
| conversationText | string | はい | 1〜4000 文字、空不可 |
| sessionId | string | いいえ | UUID 形式推奨。サーバーでは永続化しない |
| meetingContext | object | いいえ | 顧客・案件コンテキスト |
| meetingContext.customerName | string | いいえ | 最大 30 文字 |
| meetingContext.meetingTitle | string | いいえ | 最大 60 文字 |
| meetingContext.caseType | string | いいえ | `投資信託` \| `定期預金` \| `住宅ローン` \| `その他` |

### レスポンス `200 OK`

```json
{
  "advices": [
    {
      "id": "adv-001",
      "category": "concern_response",
      "title": "手数料に関する懸念への対応",
      "body": "当行の投資信託は信託報酬が年率0.5%程度で、口座管理手数料は無料です。長期保有を前提としたコスト設計であることを説明してください。",
      "sources": ["faq/fees.md", "products/investment-trust.md"],
      "confidence": "high",
      "generatedAt": "2026-06-20T10:30:00+09:00"
    }
  ],
  "processingNote": null
}
```

#### Advice オブジェクト

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| id | string | はい | 一意 ID |
| category | string | はい | `concern_response` \| `product_feature` \| `competitor_comparison` |
| title | string | はい | 短い見出し（日本語） |
| body | string | はい | 助言本文（日本語） |
| sources | string[] | はい | 参照ナレッジファイル（空配列可） |
| confidence | string | はい | `high` \| `medium` \| `low` |
| generatedAt | string | はい | ISO 8601 日時 |

#### AdviceResponse

| フィールド | 型 | 説明 |
|-----------|-----|------|
| advices | Advice[] | 0 件以上。該当なし時は空配列 |
| processingNote | string \| null | 補足メッセージ（根拠不足・部分生成時） |

### エラーレスポンス

#### `400 Bad Request`

```json
{
  "error": "invalid_request",
  "message": "conversationText は必須です"
}
```

#### `502 Bad Gateway`

```json
{
  "error": "llm_unavailable",
  "message": "アドバイスを生成できませんでした。しばらくしてから再度お試しください。"
}
```

#### `500 Internal Server Error`

```json
{
  "error": "internal_error",
  "message": "サーバーでエラーが発生しました"
}
```

---

## CORS

開発時は `http://localhost:8000`（同一オリジン配信）または `http://127.0.0.1:5500` 等からのアクセスを許可する。

---

## 非機能要件

- タイムアウト: 30 秒
- レート制限: デモのため未実装（同一セッションでデバウンス制御はフロント側）
- リクエスト内の会話テキストはサーバー側でログ・保存しない
