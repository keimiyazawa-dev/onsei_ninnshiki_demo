# 技術調査: リアルタイム商談支援デモ

**日付**: 2026-06-20 | **機能**: [spec.md](./spec.md)

## 1. リアルタイム音声認識（日本語）

**Decision**: ブラウザの **Web Speech API**（`SpeechRecognition`、`lang: ja-JP`）を使用する。

**Rationale**:
- 憲法で「シンプルな方式」を要求。追加インフラ・API コスト不要
- デモは Chrome 推奨で十分。対面商談のノート PC 想定と整合
- リアルタイム逐次結果（`onresult` interim/final）で会話表示に適合

**Alternatives considered**:
- **Whisper API / ローカル Whisper**: 精度は高いがバックエンド音声ストリーミングが必要で複雑度増
- **Azure Speech**: 品質良いがデモにアカウント・課金設定が増える
- **Google Cloud STT**: 同上

**既知の制限**: 話者分離不可、Chrome/Edge 中心、オフライン不可、雑音に弱い → spec のエッジケースに記載済み

---

## 2. AI アドバイス生成（LLM）

**Decision**: **二段構成の LLM プロバイダー**

| 用途 | プロバイダー | モデル例 |
|------|-------------|---------|
| **ローカル PC 実行（既定）** | **Ollama API** | `qwen2.5:7b`（日本語向け） |
| **対外デモ・プレゼン** | **OpenAI API** | `gpt-4o-mini` |

**Rationale**:
- ローカル PC では会話テキストを社外に送信せず、プライバシーとオフライン性を確保
- Ollama は OpenAI 互換の `/v1/chat/completions` を提供し、実装の抽象化が容易
- 対外デモでは OpenAI の日本語品質・安定性を活用できる
- 環境変数 `LLM_PROVIDER` で切り替え、コード変更なしで運用を分離

**Alternatives considered**:
- **OpenAI のみ**: シンプルだがローカル実行時も外部送信が必要で憲法のプライバシー方針と矛盾
- **Ollama のみ**: デモ品質が環境依存。対外デモ用に OpenAI を残す
- **Azure OpenAI**: 企業デモには有効だが初期セットアップが重い → 将来拡張候補
- **ローカル LLM（llama.cpp 直叩き）**: Ollama の方が運用・モデル管理が容易

**プロンプト設計**（プロバイダー共通）:
- システム: 銀行営業支援、参考情報のみ、根拠なき断言禁止、3 カテゴリ出力
- ユーザー: 直近の会話テキスト + RAG で取得したナレッジ断片
- 出力: JSON 形式（カテゴリ、本文、根拠ソース名、信頼度）

**Ollama セットアップ（ローカル）**:
```bash
ollama pull qwen2.5:7b
ollama serve   # 既定で localhost:11434
```

---

## 3. ナレッジ検索（RAG）

**Decision**: **キーワードベースの簡易 RAG**（Markdown ファイルをチャンク分割し、会話テキストとのキーワード一致スコアで上位 N 件を取得）。

**Rationale**:
- デモ用ナレッジは少量（数ファイル）。ベクトル DB は過剰
- 実装・テストが容易（pytest で検証可能）
- 憲法の「シンプルさ最優先」に合致

**Alternatives considered**:
- **Chroma / embedding**: 検索精度は上がるが依存とセットアップが増える → Phase 2 以降の拡張候補
- **ファインチューニング**: 憲法で明示的に除外

**ナレッジ構成**:
- `products/*.md` — 定期預金、投資信託、住宅ローン等のサンプル
- `faq/*.md` — 手数料・リスク・解約に関する FAQ
- `talk-scripts/*.md` — 懸念対応・競合比較のトーク例

---

## 4. フロントエンド構成

**Decision**: **Vanilla HTML/CSS/JavaScript**（ビルドステップなし）。静的ファイルは FastAPI の `StaticFiles` で配信。

**Rationale**:
- デモを最速で動かす。フレームワーク学習コスト不要
- 2 カラム UI と Web Speech API 連携は素の JS で十分

**Alternatives considered**:
- **Vite + React**: コンポーネント分割には良いが、デモ規模ではオーバーエンジニアリング
- **Next.js**: 同上

---

## 5. バックエンド構成

**Decision**: **FastAPI + uvicorn**。エンドポイントは `POST /api/advice` のみ（MVP）。`GET /api/health` で起動確認。

**Rationale**:
- Python はテスト・テキスト処理と相性が良い
- LLM プロバイダーを `services/llm/` で抽象化し、Ollama / OpenAI を差し替え可能に
- 単一エンドポイントで憲法の最小バックエンドを満たす

**Alternatives considered**:
- **Serverless Functions**: デモのローカル実行が煩雑
- **Node.js Express**: 可能だが RAG テストを Python で書く方が簡潔

---

## 6. アドバイス更新トリガー

**Decision**: 会話テキストが **一定文字数増加**（例: 50 文字）または **最終発話から 3 秒のデバウンス** のいずれかでアドバイス API を呼び出す。

**Rationale**:
- 毎 interim 結果で API を叩くとコスト・レート制限に抵触（OpenAI デモ時）
- Ollama ローカルでも LLM 推論負荷を抑える
- デバウンスで商談の自然な区切りに近いタイミングで更新
- 処理中はスピナー表示（SC-005）

**Alternatives considered**:
- **固定間隔ポーリング（5 秒）**: 会話とずれる可能性
- **手動「アドバイス更新」ボタン**: 自動更新要件（FR-005）に反する

---

## 7. セッション・データ保持

**Decision**: フロントの JavaScript 変数のみで会話テキストを保持。商談終了時に配列をクリア。`localStorage` / `sessionStorage` は使用しない。

**Rationale**: FR-009、憲法 II に直接対応。実装が単純で検証しやすい。
