---
name: "speckit-analyze"
description: "タスク生成後に spec.md、plan.md、tasks.md の横断的一貫性と品質の非破壊的分析を実行する。"
compatibility: "Requires spec-kit project structure with .specify/ directory"
metadata:
  author: "github-spec-kit"
  source: "templates/commands/analyze.md"
---

## 言語ルール

**すべてのユーザー向け出力および生成ドキュメント（spec.md、plan.md、tasks.md、チェックリスト、分析レポートなど）は日本語で記述すること。** 技術識別子（コマンド名、ファイルパス、フックキー、プレースホルダー）のみ英語を維持する。

## ユーザー入力

```text
$ARGUMENTS
```

（空でない場合）続行する前に、ユーザー入力を**必ず**考慮すること。

## 実行前チェック

**拡張フックの確認（分析前）**:
- プロジェクトルートに `.specify/extensions.yml` が存在するか確認する。
- 存在する場合、読み取り、`hooks.before_analyze` キー配下のエントリを探す
- YAML をパースできない、または無効な場合は、フック確認を黙ってスキップし、通常どおり続行する
- `enabled` が明示的に `false` のフックを除外する。`enabled` フィールドのないフックはデフォルトで有効とみなす。
- 残りの各フックについて、フックの `condition` 式を解釈または評価しようと**しない**:
  - フックに `condition` フィールドがない、または null/空の場合、フックを実行可能とみなす
  - フックが空でない `condition` を定義している場合、フックをスキップし、条件評価は HookExecutor 実装に任せる
- フックコマンド名からスラッシュコマンドを構築する際、ドット（`.`）をハイフン（`-`）に置換する。例: `speckit.git.commit` → `/speckit-git-commit`。
- 各実行可能フックについて、`optional` フラグに応じて以下を出力する:
  - **オプションフック**（`optional: true`）:
    ```
    ## Extension Hooks

    **オプションのプリフック**: {extension}
    コマンド: `/{command}`
    説明: {description}

    プロンプト: {prompt}
    実行するには: `/{command}`
    ```
  - **必須フック**（`optional: false`）:
    ```
    ## Extension Hooks

    **自動プリフック**: {extension}
    実行中: `/{command}`
    EXECUTE_COMMAND: {command}

    Goal に進む前に、フックコマンドの結果を待つこと。
    ```
- フックが登録されていない、または `.specify/extensions.yml` が存在しない場合は、黙ってスキップする

## 目標

実装前に、3 つのコア成果物（`spec.md`、`plan.md`、`tasks.md`）間の不整合、重複、曖昧さ、仕様不足の項目を特定する。このコマンドは `/speckit-tasks` が完全な `tasks.md` を正常に生成した後にのみ実行しなければならない。

## 動作制約

**厳密に読み取り専用**: ファイルを**変更しない**。構造化された分析レポートを出力する。任意の是正計画を提示する（フォローアップの編集コマンドを手動で呼び出す前に、ユーザーが明示的に承認する必要がある）。

**憲章の権威**: プロジェクト憲章（`.specify/memory/constitution.md`）はこの分析スコープ内で**交渉不可能**である。憲章の衝突は自動的に CRITICAL であり、原則の希釈、再解釈、黙って無視ではなく、spec、plan、または tasks の調整が必要である。原則自体を変更する必要がある場合、それは `/speckit-analyze` 外の別の明示的な憲章更新で行わなければならない。

## 実行ステップ

### 1. 分析コンテキストの初期化

リポジトリルートから `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` を 1 回実行し、JSON から FEATURE_DIR と AVAILABLE_DOCS をパースする。絶対パスを導出する:

- SPEC = FEATURE_DIR/spec.md
- PLAN = FEATURE_DIR/plan.md
- TASKS = FEATURE_DIR/tasks.md

必須ファイルのいずれかが欠落している場合、エラーメッセージで中止する（ユーザーに不足している前提条件コマンドの実行を指示する）。
`"I'm Groot"` のような単一引用符を含む引数にはエスケープ構文を使用する: 例 `'I'\''m Groot'`（可能であれば二重引用符: `"I'm Groot"`）。

### 2. 成果物の読み込み（段階的開示）

各成果物から必要最小限のコンテキストのみを読み込む:

**spec.md から:**

- Overview/Context
- Functional Requirements
- Success Criteria（測定可能な成果—例: パフォーマンス、セキュリティ、可用性、ユーザー成功、ビジネス影響）
- User Stories
- Edge Cases（存在する場合）

**plan.md から:**

- Architecture/stack choices
- Data Model references
- Phases
- Technical constraints

**tasks.md から:**

- Task IDs
- Descriptions
- Phase grouping
- Parallel markers [P]
- Referenced file paths

**constitution から:**

- 原則検証のために `.specify/memory/constitution.md` を読み込む

### 3. セマンティックモデルの構築

内部表現を作成する（出力に生の成果物を含めない）:

- **要件インベントリ**: 各 Functional Requirement（FR-###）と Success Criterion（SC-###）について、安定したキーを記録する。存在する場合は明示的な FR-/SC- 識別子を主キーとして使用し、任意で可読性のため命令形フレーズスラッグも導出する（例: "User can upload file" → `user-can-upload-file`）。ビルド可能な作業を必要とする Success Criteria のみを含め、ローンチ後の成果指標とビジネス KPI（例: "Reduce support tickets by 50%"）は除外する。
- **ユーザーストーリー／アクションインベントリ**: 受け入れ基準付きの離散的なユーザーアクション
- **タスクカバレッジマッピング**: 各タスクを 1 つ以上の要件またはストーリーにマッピングする（キーワード／ID やキーフレーズなどの明示的参照パターンによる推論）
- **憲章ルールセット**: 原則名と MUST/SHOULD 規範的記述を抽出する

### 4. 検出パス（トークン効率の高い分析）

高シグナルの所見に焦点を当てる。合計 50 件の所見に制限し、残りはオーバーフローサマリーに集約する。

#### A. 重複検出

- ほぼ重複する要件を特定する
- 統合のため品質の低い表現をマークする

#### B. 曖昧さ検出

- 測定可能な基準のない曖昧な形容詞（fast、scalable、secure、intuitive、robust）をフラグする
- 未解決のプレースホルダー（TODO、TKTK、???、`<placeholder>` など）をフラグする

#### C. 仕様不足

- 動詞はあるが対象または測定可能な成果が欠落している要件
- 受け入れ基準の整合が欠落しているユーザーストーリー
- spec/plan で定義されていないファイルやコンポーネントを参照するタスク

#### D. 憲章整合性

- MUST 原則と矛盾する要件または plan 要素
- 憲章からの必須セクションや品質ゲートの欠落

#### E. カバレッジギャップ

- 関連タスクがゼロの要件
- 要件／ストーリーにマッピングされないタスク
- ビルド可能な作業（パフォーマンス、セキュリティ、可用性）を必要とするが tasks に反映されていない Success Criteria

#### F. 不整合

- 用語のドリフト（同じ概念がファイル間で異なる名前）
- plan で参照されるが spec にないデータエンティティ（またはその逆）
- タスク順序の矛盾（例: 依存関係の注記なしに基盤セットアップの前の統合タスク）
- 矛盾する要件（例: 一方が Next.js を要求し他方が Vue を指定）

### 5. 重大度の割り当て

所見の優先順位付けにこのヒューリスティックを使用する:

- **CRITICAL**: 憲章 MUST に違反、コア spec 成果物の欠落、またはベースライン機能をブロックするカバレッジゼロの要件
- **HIGH**: 重複または矛盾する要件、曖昧なセキュリティ／パフォーマンス属性、テスト不可能な受け入れ基準
- **MEDIUM**: 用語のドリフト、非機能タスクカバレッジの欠落、仕様不足のエッジケース
- **LOW**: スタイル／文言の改善、実行順序に影響しない軽微な冗長

### 6. コンパクトな分析レポートの作成

以下の構造で Markdown レポートを出力する（ファイル書き込みなし）:

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| A1 | Duplication | HIGH | spec.md:L120-134 | Two similar requirements ... | Merge phrasing; keep clearer version |

（所見ごとに 1 行を追加。カテゴリ頭文字をプレフィックスとした安定 ID を生成する。）

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|

**Constitution Alignment Issues:** (if any)

**Unmapped Tasks:** (if any)

**Metrics:**

- Total Requirements
- Total Tasks
- Coverage % (requirements with >=1 task)
- Ambiguity Count
- Duplication Count
- Critical Issues Count

### 7. 次のアクションの提示

レポートの末尾に簡潔な Next Actions ブロックを出力する:

- CRITICAL な問題がある場合: `/speckit-implement` の前に解決を推奨
- LOW/MEDIUM のみの場合: ユーザーは続行可能だが、改善提案を提供する
- 明示的なコマンド提案を提供する: 例: "Run /speckit-specify with refinement"、"Run /speckit-plan to adjust architecture"、"Manually edit tasks.md to add coverage for 'performance-metrics'"

### 8. 是正の提案

ユーザーに尋ねる: "Would you like me to suggest concrete remediation edits for the top N issues?"（自動的に適用しない。）

### 9. 拡張フックの確認

報告後、プロジェクトルートに `.specify/extensions.yml` が存在するか確認する。
- 存在する場合、読み取り、`hooks.after_analyze` キー配下のエントリを探す
- YAML をパースできない、または無効な場合は、フック確認を黙ってスキップし、通常どおり続行する
- `enabled` が明示的に `false` のフックを除外する。`enabled` フィールドのないフックはデフォルトで有効とみなす。
- 残りの各フックについて、フックの `condition` 式を解釈または評価しようと**しない**:
  - フックに `condition` フィールドがない、または null/空の場合、フックを実行可能とみなす
  - フックが空でない `condition` を定義している場合、フックをスキップし、条件評価は HookExecutor 実装に任せる
- フックコマンド名からスラッシュコマンドを構築する際、ドット（`.`）をハイフン（`-`）に置換する。例: `speckit.git.commit` → `/speckit-git-commit`。
- 各実行可能フックについて、`optional` フラグに応じて以下を出力する:
  - **オプションフック**（`optional: true`）:
    ```
    ## Extension Hooks

    **オプションフック**: {extension}
    コマンド: `/{command}`
    説明: {description}

    プロンプト: {prompt}
    実行するには: `/{command}`
    ```
  - **必須フック**（`optional: false`）:
    ```
    ## Extension Hooks

    **自動フック**: {extension}
    実行中: `/{command}`
    EXECUTE_COMMAND: {command}
    ```
- フックが登録されていない、または `.specify/extensions.yml` が存在しない場合は、黙ってスキップする

## 動作原則

### コンテキスト効率

- **最小限の高シグナルトークン**: 網羅的なドキュメントではなく、実行可能な所見に焦点を当てる
- **段階的開示**: 成果物を段階的に読み込む。すべてのコンテンツを分析にダンプしない
- **トークン効率の高い出力**: 所見テーブルを 50 行に制限。オーバーフローを要約する
- **決定論的な結果**: 変更なしで再実行すると一貫した ID とカウントが得られるべき

### 分析ガイドライン

- **ファイルを変更しない**（これは読み取り専用分析である）
- **欠落セクションを幻覚しない**（欠落している場合は正確に報告する）
- **憲章違反を優先する**（これらは常に CRITICAL）
- **網羅的なルールより具体例を使用する**（汎用パターンではなく具体的な事例を引用）
- **問題ゼロを適切に報告する**（カバレッジ統計付きの成功レポートを出力する）

## コンテキスト

$ARGUMENTS
