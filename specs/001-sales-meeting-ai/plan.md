# 実装計画: リアルタイム商談支援デモ

**ブランチ**: `001-sales-meeting-ai` | **日付**: 2026-06-20 | **仕様**: [spec.md](./spec.md)

**入力**: `/specs/001-sales-meeting-ai/spec.md` の機能仕様

## 概要

銀行の営業担当者が対面商談中に利用する Web アプリ。ブラウザの **Web Speech API** で会話をリアルタイム文字起こしし、**Python FastAPI** バックエンドがデモ用ナレッジ（金融商品資料）を RAG 検索したうえで LLM によりアドバイスを生成、フロントの右側パネルに表示する。

**LLM プロバイダー**:
- **ローカル PC 実行（既定）**: **Ollama API**（`http://localhost:11434`）
- **対外デモ時**: **OpenAI API**（環境変数 `LLM_PROVIDER=openai` で切り替え）

MVP はフロント（Vanilla JS）＋最小バックエンド（アドバイス API のみ）の 2 層構成。セッションデータはブラウザメモリのみ、永続化しない。

## 技術コンテキスト

**言語/バージョン**: Python 3.12、HTML5 / CSS3、JavaScript (ES2020+)

**主要依存関係**: FastAPI、uvicorn、httpx（Ollama 呼び出し）、openai（デモ時のみ）、pydantic；フロントはビルドツールなし（Vanilla JS）

**ストレージ**: なし（セッションはブラウザメモリのみ）。ナレッジは `src/backend/knowledge/` の静的 Markdown/JSON ファイル

**テスト**: pytest（バックエンドの RAG・プロンプト組み立てロジックのみ）

**ターゲットプラットフォーム**: デスクトップ Web ブラウザ（Chrome 推奨、Web Speech API 対応）

**プロジェクト種別**: web-service（フロント静的 + バックエンド API）

**パフォーマンス目標**: 商談開始から 30 秒以内に初回文字起こし（SC-001）、アドバイスは発話から 10 秒以内または処理中表示（SC-005）

**制約**: 音声・会話テキスト非保存、API キーはバックエンドのみ、日本語 UI、話者分離なし、ローカル実行時は Ollama のみ使用（外部送信なし）

**規模/スコープ**: 単一デモ機能、サンプルナレッジ 3〜5 商品分、同時ユーザー 1 名想定

## 憲法チェック

*ゲート: Phase 0 調査の前に合格必須。Phase 1 設計後に再チェック。*

| 憲法原則 | 計画での対応 | 判定 |
|---------|-------------|------|
| I. プロダクトデモ最優先 | MVP で文字起こし＋3 種アドバイスに集中。CRM・認証は除外 | ✅ |
| II. プライバシー | 音声・会話非永続化、フロントのみ保持、終了でクリア | ✅ |
| III. シンプルさ | Vanilla JS + 単一 FastAPI、DB なし | ✅ |
| IV. ナレッジ駆動 RAG | 静的ナレッジ + キーワード検索 + LLM（Ollama 既定） | ✅ |
| V. 日本語体験 | UI 日本語、認識 `ja-JP`、2 カラムレイアウト | ✅ |

**Phase 1 設計後の再チェック**: 上記すべて維持。バックエンド追加は API キー保護と RAG のための最小構成であり、Complexity Tracking の正当化不要。

## プロジェクト構成

### ドキュメント（本機能）

```text
specs/001-sales-meeting-ai/
├── plan.md              # 本ファイル
├── research.md          # 技術調査・意思決定
├── data-model.md        # データモデル
├── quickstart.md        # デモ検証手順
├── contracts/           # API・UI コントラクト
│   ├── api-advice.md
│   └── ui-layout.md
└── tasks.md             # /speckit-tasks で生成（未作成）
```

### ソースコード（リポジトリルート）

```text
src/
├── frontend/
│   ├── index.html           # 2カラム UI
│   ├── css/
│   │   └── styles.css
│   └── js/
│       ├── app.js           # セッション・UI 制御
│       ├── speech.js        # Web Speech API ラッパー
│       └── api-client.js    # バックエンド API 呼び出し
└── backend/
    ├── main.py              # FastAPI エントリ
    ├── config.py            # 環境変数（LLM_PROVIDER 等）
    ├── routes/
    │   └── advice.py        # POST /api/advice
    ├── services/
    │   ├── rag.py           # ナレッジ検索
    │   ├── advice.py        # プロンプト組み立て・LLM 呼び出し
    │   └── llm/
    │       ├── base.py      # LLM プロバイダー抽象
    │       ├── ollama.py    # Ollama API（ローカル既定）
    │       └── openai.py    # OpenAI API（デモ時）
    └── knowledge/           # デモ用金融商品ナレッジ
        ├── products/
        ├── faq/
        └── talk-scripts/

tests/
└── backend/
    ├── test_rag.py
    └── test_advice_service.py
```

**構成の決定**: 憲法の「フロント中心・バックエンド最小限」に従い、音声認識はブラウザ完結、LLM とナレッジ検索のみバックエンドに集約。Vite/React 等は導入せずデモ構築速度を優先。

### LLM プロバイダー設定

| 環境変数 | 既定値 | 説明 |
|---------|--------|------|
| `LLM_PROVIDER` | `ollama` | `ollama`（ローカル）または `openai`（デモ） |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama API のベース URL |
| `OLLAMA_MODEL` | `qwen2.5:7b` | 日本語向け推奨モデル（要 `ollama pull`） |
| `OPENAI_API_KEY` | — | `LLM_PROVIDER=openai` 時のみ必須 |
| `OPENAI_MODEL` | `gpt-4o-mini` | デモ時のモデル名 |

ローカル PC では Ollama のみ使用し、会話テキストが外部クラウドに送信されない構成とする。

## 複雑性の追跡

> 憲法チェック違反なし — 記入不要
