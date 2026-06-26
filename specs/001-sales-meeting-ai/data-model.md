# データモデル: リアルタイム商談支援デモ

**日付**: 2026-06-20 | **機能**: [spec.md](./spec.md)

本デモは永続ストレージを使用しない。以下はアプリケーション内の論理エンティティ（ランタイムオブジェクト）である。

## エンティティ一覧

### 商談セッション（MeetingSession）

1 回の対面商談を表す。ブラウザメモリ上のみ存在する。

| フィールド | 型 | 説明 | 検証ルール |
|-----------|-----|------|-----------|
| id | string (UUID) | セッション識別子 | 商談開始時に生成 |
| status | enum | `idle` / `active` / `ended` | FR-001, FR-013 |
| startedAt | datetime \| null | 開始日時 | `active` 時は非 null |
| endedAt | datetime \| null | 終了日時 | `ended` 時は非 null |
| utterances | Utterance[] | 発話リスト | 終了時にクリア |

**状態遷移**:

```text
idle ──[商談開始]──► active ──[商談終了]──► ended ──[商談開始]──► active（新セッション）
                         │
                         └── ended 時: utterances を空にし、表示をクリア
```

---

### 発話テキスト（Utterance）

文字起こしの1断片。

| フィールド | 型 | 説明 | 検証ルール |
|-----------|-----|------|-----------|
| id | string | 発話 ID | セッション内で一意 |
| text | string | 認識テキスト | 空文字は保存しない |
| isFinal | boolean | 確定結果か interim か | Web Speech API の `isFinal` に対応 |
| timestamp | datetime | 受信時刻 | 表示順のソートに使用 |

**関係**: `MeetingSession` 1 — N `Utterance`

---

### AIアドバイス（Advice）

バックエンドが生成しフロントに返す助言。

| フィールド | 型 | 説明 | 検証ルール |
|-----------|-----|------|-----------|
| id | string | アドバイス ID | API レスポンスごとに生成 |
| category | enum | `concern_response` / `product_feature` / `competitor_comparison` | FR-006 |
| title | string | 短い見出し | 日本語、100 文字以内 |
| body | string | 助言本文 | 日本語、根拠に基づく |
| sources | string[] | 参照ナレッジ名 | 空の場合は根拠不足を示す |
| confidence | enum | `high` / `medium` / `low` | `low` 時は断定的表現を避ける（FR-008） |
| generatedAt | datetime | 生成時刻 | |

**関係**: 1 回の API レスポンスで `Advice[]`（0〜3 件程度）を返す

---

### ナレッジチャンク（KnowledgeChunk）

バックエンド起動時にファイルから読み込む読み取り専用データ。

| フィールド | 型 | 説明 | 検証ルール |
|-----------|-----|------|-----------|
| id | string | チャンク ID | ファイルパス + インデックス |
| sourceFile | string | 元ファイル相対パス | `knowledge/` 配下 |
| sourceType | enum | `product` / `faq` / `talk_script` | ディレクトリで決定 |
| title | string | セクション見出し | |
| content | string | 本文テキスト | チャンク上限 500 文字程度 |
| keywords | string[] | 検索用キーワード | 簡易 RAG で使用 |

**関係**: RAG 検索で会話テキストに関連する `KnowledgeChunk` を N 件選び、LLM プロンプトに渡す

---

## API リクエスト／レスポンス（概要）

詳細は [contracts/api-advice.md](./contracts/api-advice.md) を参照。

### AdviceRequest（フロント → バックエンド）

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| conversationText | string | はい | 直近の会話全文（最大 4000 文字） |
| sessionId | string | いいえ | ログ用（永続化しない） |

### AdviceResponse（バックエンド → フロント）

| フィールド | 型 | 説明 |
|-----------|-----|------|
| advices | Advice[] | 生成されたアドバイス一覧 |
| processingNote | string \| null | 根拠不足・エラー時の補足 |

---

## 永続化ポリシー

| エンティティ | 永続化 | 備考 |
|-------------|--------|------|
| MeetingSession | なし | ブラウザメモリのみ |
| Utterance | なし | セッション終了で破棄 |
| Advice | なし | 新 API 呼び出しで上書き表示 |
| KnowledgeChunk | ファイル | リポジトリ同梱の静的ファイル |
