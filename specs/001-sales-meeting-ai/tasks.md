---

description: "リアルタイム商談支援デモの実装タスクリスト"
---

# タスク: リアルタイム商談支援デモ

**入力**: `/specs/001-sales-meeting-ai/` の設計ドキュメント

**前提条件**: plan.md（必須）、spec.md（必須）、research.md、data-model.md、contracts/

**テスト**: 憲法に従い最小限。バックエンドの RAG・プロンプト組み立てロジックのみ自動テスト。

**構成**: ユーザーストーリーごとにグループ化し、独立実装・独立テストを可能にする。

## 形式: `[ID] [P?] [Story] 説明`

- **[P]**: 並列実行可能（異なるファイル、依存関係なし）
- **[Story]**: ユーザーストーリー（US1, US2, US3, US4）
- 説明には正確なファイルパスを含める

## パス規約

- フロント: `src/frontend/`
- バックエンド: `src/backend/`
- テスト: `tests/backend/`
- ナレッジ: `src/backend/knowledge/`

---

## Phase 1: セットアップ（共通インフラ）

**目的**: プロジェクト初期化とディレクトリ構成の確立

- [x] T001 plan.md の構成に従い `src/frontend/`・`src/backend/`・`tests/backend/` ディレクトリを作成
- [x] T002 [P] `src/backend/requirements.txt` を作成（fastapi, uvicorn, httpx, openai, pydantic, python-dotenv, pytest）
- [x] T003 [P] リポジトリルートに `.env.example` を作成（`LLM_PROVIDER`, `OLLAMA_*`, `OPENAI_*`）
- [x] T004 [P] `src/frontend/index.html` の HTML 骨格を作成（ヘッダー・2カラム領域・フッターのプレースホルダー）

---

## Phase 2: 基盤（ブロッキング前提条件）

**目的**: すべてのユーザーストーリーの前に完了必須のコアインフラ

**⚠️ 重要**: このフェーズ完了までユーザーストーリー作業を開始しない

- [x] T005 `src/backend/config.py` に環境変数読み込み（`LLM_PROVIDER`, `OLLAMA_*`, `OPENAI_*`）を実装
- [x] T006 `src/backend/main.py` に FastAPI アプリ・CORS・StaticFiles 配信を実装
- [x] T007 [P] `src/backend/routes/advice.py` のルーター骨格と `GET /api/health` を実装
- [x] T008 [P] `src/frontend/css/styles.css` に 2 カラムレイアウト（会話 60% / アドバイス 40%）を実装
- [x] T009 [P] デモ用ナレッジ Markdown を作成: `src/backend/knowledge/products/investment-trust.md`（投資信託）
- [x] T010 [P] デモ用ナレッジ Markdown を作成: `src/backend/knowledge/products/time-deposit.md`（定期預金）
- [x] T011 [P] デモ用ナレッジ Markdown を作成: `src/backend/knowledge/faq/fees.md`（手数料 FAQ）
- [x] T012 [P] デモ用ナレッジ Markdown を作成: `src/backend/knowledge/talk-scripts/competitor-comparison.md`（競合比較トーク）
- [x] T013 `src/backend/services/rag.py` にナレッジ読み込み・チャンク分割・キーワード検索を実装
- [x] T014 `src/frontend/js/app.js` に商談セッション状態管理（idle/active/ended）の骨格を実装

**チェックポイント**: バックエンド起動・health 確認・静的 UI 表示が可能

---

## Phase 3: ユーザーストーリー 1 - リアルタイム文字起こし (優先度: P1) 🎯 MVP

**目標**: 商談中に会話がリアルタイムで文字起こしされ、会話パネルに表示される

**独立テスト**: 商談開始＋マイク許可後、日本語発話で会話パネルにテキストが 30 秒以内に表示される（SC-001）

### 実装（ユーザーストーリー 1）

- [x] T015 [US1] `src/frontend/js/speech.js` に Web Speech API ラッパー（`ja-JP`、interim/final 対応）を実装
- [x] T016 [US1] `src/frontend/js/app.js` に商談開始時の音声認識開始・停止制御を実装
- [x] T017 [US1] `src/frontend/js/app.js` に発話テキストの会話パネル（`#conversation-panel`）への逐次表示を実装
- [x] T018 [US1] `src/frontend/js/app.js` に会話パネルの自動スクロールを実装
- [x] T019 [US1] `src/frontend/js/app.js` にマイク拒否時の日本語エラーメッセージ表示を実装
- [x] T020 [US1] `src/frontend/js/speech.js` に Web Speech API 非対応ブラウザの検出と日本語案内を実装

**チェックポイント**: 文字起こしのみでデモ可能（アドバイスなしでも US1 完了）

---

## Phase 4: ユーザーストーリー 2 - AIアドバイス自動表示 (優先度: P1) 🎯 MVP

**目標**: 会話に応じてアドバイスパネルに 3 種類のアドバイスが自動表示される

**独立テスト**: 懸念・商品特徴・競合比較の 3 シナリオで適切カテゴリのアドバイスが 1 件以上表示（SC-002）

### テスト（バックエンド・最小限）

- [x] T021 [P] [US2] `tests/backend/test_rag.py` にキーワード検索の単体テストを作成
- [x] T022 [P] [US2] `tests/backend/test_advice_service.py` にプロンプト組み立て・JSON パースの単体テストを作成（LLM はモック）

### 実装（ユーザーストーリー 2）

- [x] T023 [US2] `src/backend/services/llm/base.py` に LLM プロバイダー抽象インターフェースを実装
- [x] T024 [P] [US2] `src/backend/services/llm/ollama.py` に Ollama API 呼び出しを実装（ローカル既定）
- [x] T025 [P] [US2] `src/backend/services/llm/openai.py` に OpenAI API 呼び出しを実装（デモ用）
- [x] T026 [US2] `src/backend/services/advice.py` に RAG 結果＋会話テキストから LLM プロンプトを組み立てる処理を実装
- [x] T027 [US2] `src/backend/services/advice.py` に LLM レスポンスの JSON パースを実装
- [x] T028 [US2] `src/backend/services/advice.py` に根拠不足時の confidence=low・断定的表現抑制ロジックを実装
- [x] T029 [US2] `src/backend/routes/advice.py` に `POST /api/advice` エンドポイントを実装（contracts/api-advice.md 準拠）
- [x] T030 [US2] `src/frontend/js/api-client.js` にアドバイス API 呼び出しクライアントを実装
- [x] T031 [US2] `src/frontend/js/app.js` にデバウンス付きアドバイス更新トリガー（50 文字増 or 3 秒）を実装
- [x] T032 [US2] `src/frontend/js/app.js` にアドバイスパネル（`#advice-panel`）へのカード表示を実装
- [x] T033 [US2] `src/frontend/css/styles.css` にアドバイスカード・カテゴリバッジ・処理中インジケータのスタイルを実装
- [x] T034 [US2] `src/frontend/js/app.js` に API 処理中の `#advice-loading` 表示を実装

**チェックポイント**: 文字起こし＋アドバイスで MVP デモ可能（憲法の MVP 定義を満たす）

---

## Phase 5: ユーザーストーリー 3 - 商談セッション開始・終了 (優先度: P2)

**目標**: 商談の開始・終了操作と、終了後の会話データ非保持

**独立テスト**: 商談終了後に会話パネルがクリアされ、再表示できない（SC-003）

### 実装（ユーザーストーリー 3）

- [ ] T035 [US3] `src/frontend/index.html` に商談開始・終了ボタンと状態バッジ（`#session-status`）を配置
- [ ] T036 [US3] `src/frontend/js/app.js` に商談開始・終了ボタンの有効/無効制御を実装（contracts/ui-layout.md の状態表）
- [ ] T037 [US3] `src/frontend/js/app.js` に商談終了時の会話テキスト・アドバイス・発話配列のクリアを実装
- [ ] T038 [US3] `src/frontend/js/app.js` に商談終了時の音声認識停止を実装

**チェックポイント**: プライバシー方針（非保存）が UI 操作で確認可能

---

## Phase 6: ユーザーストーリー 4 - 免責とナレッジ根拠表示 (優先度: P3)

**目標**: 参考情報の免責とアドバイスの根拠ソース表示

**独立テスト**: 免責文が常時表示され、アドバイスカードに参照ソースまたは根拠不足が表示される

### 実装（ユーザーストーリー 4）

- [ ] T039 [US4] `src/frontend/index.html` に免責文（`#disclaimer`）を固定表示
- [ ] T040 [US4] `src/frontend/js/app.js` にアドバイスカードへの参照ソース（`sources`）表示を実装
- [ ] T041 [US4] `src/frontend/js/app.js` に sources 空配列時の「根拠情報が不足しています」表示を実装
- [ ] T042 [US4] `src/frontend/css/styles.css` に confidence=low 時の控えめスタイルを実装

**チェックポイント**: 金融デモとしての説明責任が UI で満たされる

---

## Phase 7: 仕上げと横断的関心事

**目的**: デモ完成度の向上と検証

- [ ] T043 [P] `src/frontend/index.html` の全 UI 文言を日本語で統一
- [ ] T044 quickstart.md の検証シナリオ 1〜7 を手動実行し、結果を記録
- [ ] T045 [P] `src/backend/knowledge/products/housing-loan.md` を追加（住宅ローン・デモシナリオ補強）
- [ ] T046 エラーハンドリング統一: API 502/500 時の日本語メッセージを `src/frontend/js/api-client.js` に実装

---

## Phase 8: ユーザーストーリー 5・6 - 文字起こし表示切替と顧客・案件コンテキスト (優先度: P1/P2)

**目標**: アドバイスパネルを主画面とし、文字起こしは任意表示。顧客・案件情報を設定・表示し、アドバイスに反映する。

**独立テスト**: 既定で会話パネル非表示、アドバイスが更新される。表示切替で会話パネルが現れる。案件種別設定がアドバイスパネルと API に反映される。

### 実装（ユーザーストーリー 5・6）

- [x] T047 [US5] `src/frontend/index.html` に文字起こし表示切替ボタン（`#btn-toggle-transcript`）を追加
- [x] T048 [US5] `src/frontend/js/app.js` に表示切替ロジック・localStorage 永続化・既定非表示を実装
- [x] T049 [US5] `src/frontend/css/styles.css` に非表示時のアドバイス全幅レイアウト（`body.transcript-hidden`）を実装
- [x] T050 [US6] `src/frontend/index.html` に案件種別セレクト（`#select-case-type`）と案件情報カード（`#meeting-context-card`）を追加
- [x] T051 [US6] `src/frontend/js/app.js` に案件情報カードの更新表示を実装
- [x] T052 [US6] `src/backend/routes/advice.py` に `meetingContext` リクエストフィールドを追加
- [x] T053 [US6] `src/backend/services/advice.py` に顧客・案件コンテキストをプロンプトへ組み込み・会話適切性の観点を追加
- [x] T054 [US6] `src/frontend/js/api-client.js` に `meetingContext` の API 送信を実装
- [x] T055 [P] [US6] `tests/backend/test_advice_service.py` にコンテキスト付きプロンプトのテストを追加
- [x] T056 [P] `specs/001-sales-meeting-ai/contracts/api-advice.md` と `contracts/ui-layout.md` を更新

**チェックポイント**: アドバイス中心の UI でデモ可能。文字起こしは必要時のみ表示。

---

## 依存関係と実行順序

### フェーズ依存関係

- **Phase 1（セットアップ）**: 依存なし
- **Phase 2（基盤）**: Phase 1 完了後。全ユーザーストーリーをブロック
- **Phase 3（US1）**: Phase 2 完了後
- **Phase 4（US2）**: Phase 2 完了後。US1 の会話テキストがあれば結合テスト可能（T015〜T020 と並行可能だが結合は US1 後）
- **Phase 5（US3）**: Phase 3 と統合しやすいが、Phase 2 後に着手可能
- **Phase 6（US4）**: Phase 4 完了後（アドバイスカード表示が前提）
- **Phase 7（仕上げ）**: Phase 3 + 4 完了後

### ユーザーストーリー依存関係

- **US1（P1）**: Phase 2 後に開始。他ストーリーへの依存なし
- **US2（P1）**: Phase 2 後に開始。結合時は US1 の会話テキストを利用
- **US3（P2）**: US1 のセッション制御と統合。独立テストはボタン操作のみで可能
- **US4（P3）**: US2 のアドバイスカード表示が前提

### 推奨 MVP スコープ

**Phase 1 + 2 + 3 + 4**（T001〜T034）で MVP デモ完成。Phase 5〜7 はデモ品質向上。

---

## 並列実行例

### Phase 2 並列

```text
T007: routes/advice.py 骨格
T008: styles.css レイアウト
T009〜T012: ナレッジ Markdown 4 ファイル（各担当で並列可能）
```

### Phase 4 並列

```text
T021: test_rag.py
T022: test_advice_service.py
T024: ollama.py（Ollama プロバイダー）
T025: openai.py（OpenAI プロバイダー）
（T023〜T028 バックエンド実装完了後）
T030: api-client.js
T031〜T034: フロント統合
```

---

## 実装戦略

### MVP ファースト

1. Phase 1〜2 で基盤構築
2. Phase 3 で文字起こし単体デモ
3. Phase 4 でアドバイス追加 → **ここでステークホルダーデモ可能**
4. Phase 5〜6 で運用・コンプライアンス表示を強化
5. Phase 7 で quickstart 検証

### デモ当日のリスク緩和

- Chrome ブラウザを事前確認
- 静かな環境・外部マイク推奨
- quickstart.md の 3 分サンプル発話スクリプトを使用
- **ローカル実行**: Ollama 起動とモデル取得（`ollama pull qwen2.5:7b`）を事前確認
- **対外デモ**: `LLM_PROVIDER=openai` と OpenAI API キー・ネットワーク接続を事前確認

---

## 備考

- [P] タスク = 異なるファイル、依存なし
- 憲法に従いフロント E2E テストは作成しない
- 各タスク完了後に tasks.md のチェックボックスを `[x]` に更新すること（`/speckit-implement` 時）
