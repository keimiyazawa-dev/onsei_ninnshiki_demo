# クイックスタート: リアルタイム商談支援デモ

**日付**: 2026-06-20 | **機能**: [spec.md](./spec.md)

本ドキュメントはデモの起動と手動検証手順を記載する。実装の詳細は [plan.md](./plan.md) と今後の `tasks.md` を参照。

## 前提条件

- Python 3.12+
- Google Chrome（Web Speech API 対応）
- ローカル PC 実行時は **Ollama** が起動していること（`http://localhost:11434`）
- 対外デモ時は **OpenAI API キー**を `.env` に設定すること（`LLM_PROVIDER=openai`）
- マイク付き PC、静かな室内環境

## セットアップ

```bash
# リポジトリルートで
cd src/backend
python -m venv .venv
.venv\Scripts\activate        # Windows
pip install -r requirements.txt

# 環境変数（リポジトリルートの .env.example を参照）
# ローカル実行（既定）
LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5:7b

# 対外デモ時のみ
# LLM_PROVIDER=openai
# OPENAI_API_KEY=sk-...
# OPENAI_MODEL=gpt-4o-mini
```

## 起動

```bash
# 事前: Ollama を起動しモデルを取得（初回のみ）
ollama pull qwen2.5:7b
ollama serve

# ターミナル 1: バックエンド（フロント静的ファイルも配信）
cd src/backend
uvicorn main:app --reload --port 8000
```

ブラウザで `http://localhost:8000` を開く。

## 検証シナリオ

### シナリオ 1: ヘルスチェック

1. `http://localhost:8000/api/health` にアクセス
2. **期待**: `{"status":"ok","knowledgeLoaded":true}`

### シナリオ 2: リアルタイム文字起こし（US1 / SC-001）

1. ブラウザでマイク許可を与える
2. 「商談開始」をクリック
3. 日本語で「こんにちは、本日は投資信託についてご説明します」と発話
4. **期待**: 30 秒以内に会話パネルにテキストが表示される

### シナリオ 3: 懸念への返答案（US2 / SC-002）

1. 商談進行中に「手数料が高いのではないか」と発話（または類似の懸念）
2. **期待**: 10 秒以内または処理中表示の後、アドバイスパネルに「懸念への返答」カテゴリのカードが表示される

### シナリオ 4: 商品特徴の提示（US2 / SC-002）

1. 「どんなメリットがありますか」と発話
2. **期待**: 「商品の特徴」カテゴリのアドバイスが表示される

### シナリオ 5: 競合比較（US2 / SC-002）

1. 「他の銀行と比べてどうですか」と発話
2. **期待**: 「競合比較」カテゴリのアドバイスが表示される

### シナリオ 6: 商談終了と非保存（US3 / SC-003）

1. 「商談終了」をクリック
2. **期待**: 会話パネルがクリアされ、状態が「終了」になる
3. ページをリロードしない限り、終了前のテキストが復元されない

### シナリオ 7: 免責表示（US4）

1. アプリ起動時またはアドバイス表示時
2. **期待**: 参考情報である旨の免責文が常時表示されている

## デモ用サンプル発話（3 分スクリプト）

| 順番 | 発話例 | 期待アドバイス |
|------|--------|---------------|
| 1 | 顧客の方: 手数料が心配なんですが | 懸念への返答 |
| 2 | 顧客の方: どんな商品なんですか | 商品の特徴 |
| 3 | 顧客の方: 他行と比べてどうですか | 競合比較 |

## トラブルシューティング

| 症状 | 確認事項 |
|------|---------|
| 文字起こしが動かない | Chrome 使用、マイク許可、HTTPS/localhost |
| アドバイスが出ない | Ollama 起動確認（`ollama list`）、`.env` の `LLM_PROVIDER`、バックエンドログ |
| OpenAI デモ時の失敗 | `LLM_PROVIDER=openai` と `OPENAI_API_KEY` を確認 |
| ナレッジ根拠が空 | `src/backend/knowledge/` にファイルがあるか |

## 関連ドキュメント

- [data-model.md](./data-model.md) — エンティティ定義
- [contracts/api-advice.md](./contracts/api-advice.md) — API 仕様
- [contracts/ui-layout.md](./contracts/ui-layout.md) — UI 仕様
