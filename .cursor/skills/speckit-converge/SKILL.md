---
name: "speckit-converge"
description: "現在のコードベースを機能の spec、plan、tasks と照合し、未構築の残作業を tasks.md に新規タスクとして追記して implement で完了できるようにする。"
compatibility: "Requires spec-kit project structure with .specify/ directory"
metadata:
  author: "github-spec-kit"
  source: "templates/commands/converge.md"
---

## 言語ルール

**すべてのユーザー向け出力および生成ドキュメント（spec.md、plan.md、tasks.md、チェックリスト、分析レポートなど）は日本語で記述すること。** 技術識別子（コマンド名、ファイルパス、フックキー、プレースホルダー）のみ英語を維持する。

## ユーザー入力

```text
$ARGUMENTS
```

（空でない場合）続行する前に、ユーザー入力を**必ず**考慮すること。

## 実行前チェック

**拡張フックの確認（収束前）**:

- プロジェクトルートに `.specify/extensions.yml` が存在するか確認する。
- 存在する場合、読み取り、`hooks.before_converge` キー配下のエントリを探す
- YAML をパースできない、または無効な場合は、フック確認を黙ってスキップし、通常どおり続行する
- `enabled` が明示的に `false` のフックを除外する。`enabled` フィールドのないフックはデフォルトで有効とみなす。
- 残りの各フックについて、フックの `condition` 式を解釈または評価しようと**しない**:
  - フックに `condition` フィールドがない、または null/空の場合、フックを実行可能とみなす
  - フックが空でない `condition` を定義している場合、フックをスキップし、条件評価は HookExecutor 実装に任せる
- フックコマンド名からスラッシュコマンドを構築する際、ドット（`.`）をハイフン（`-`）に置換する。例: `speckit.git.commit` → `/speckit-git-commit`。
- 各実行可能フックについて、`optional` フラグに応じて以下を出力する:
  - **オプションフック**（`optional: true`）:

    ```text
    ## Extension Hooks

    **オプションのプリフック**: {extension}
    コマンド: `/{command}`
    説明: {description}

    プロンプト: {prompt}
    実行するには: `/{command}`
    ```

  - **必須フック**（`optional: false`）:

    ```text
    ## Extension Hooks

    **自動プリフック**: {extension}
    実行中: `/{command}`
    EXECUTE_COMMAND: {command}

    目標に進む前に、フックコマンドの結果を待つこと。
    ```

- フックが登録されていない、または `.specify/extensions.yml` が存在しない場合は、黙ってスキップする

## 目標

機能の仕様・計画・タスクが求める内容と、コードベースが現在実装している内容のギャップを埋める。`spec.md`、`plan.md`、`tasks.md` を**意図の唯一の情報源**（憲章を統治制約として）として読み、コードの現状を評価し、どの要件・受け入れ基準・計画決定・既存タスクが未達成・不完全・部分的にしか満たされていないかを特定し、**残作業の各片を新しいトレーサブルなタスクとして `tasks.md` の末尾に追記**して `/speckit-implement` が完了できるようにする。このコマンドは、現在の `tasks.md` に対して `/speckit-implement` が実行された後、かつ `/speckit-tasks` が完全な `tasks.md` を生成した後にのみ実行すること。

これは**差分ツールではなく**、**変更を追跡しない**。機能成果物に対するコードの現状を評価する — git、ブランチ比較、履歴は使用しない。

## 運用制約

**追記のみ、書き換え禁止**: このコマンドの**唯一の書き込み**は、`tasks.md` に新しい `## Phase N: Convergence` セクションを追記すること。以下を**してはならない**:

- `spec.md` または `plan.md` をいかなる方法でも変更する;
- 既存タスク（以前の Convergence フェーズのタスクを含む）を書き換え、再番号付け、並べ替え、削除する;
- アプリケーションコードを変更・作成・削除する — 追記タスクの完了は `/speckit-implement` の役割。

コードベースが既にすべてを満たしている場合、コマンドは `tasks.md` を**バイト単位で変更しない**（空の Convergence ヘッダーも付けない）こと。クリーンな結果を報告する。

**憲章の権威**: プロジェクト憲章（`.specify/memory/constitution.md`）は**交渉不可**。MUST 原則に違反するコードは最高深刻度の所見となり、対応する是正タスクを生成する。憲章が未記入テンプレートの場合、失敗せず憲章チェックを適切にスキップする。

## 実行ステップ

### 1. 収束コンテキストの初期化

リポジトリルートから `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` を1回実行し、JSON から FEATURE_DIR と AVAILABLE_DOCS をパースする。絶対パスを導出:

- SPEC = FEATURE_DIR/spec.md
- PLAN = FEATURE_DIR/plan.md
- TASKS = FEATURE_DIR/tasks.md
- CONSTITUTION = `.specify/memory/constitution.md`（存在する場合）

`spec.md`、`plan.md`、`tasks.md` のいずれかが欠落している場合、実行すべき前提コマンドを明示した明確で実行可能なメッセージで停止する（spec 欠落 → `/speckit-specify`、plan 欠落 → `/speckit-plan`、tasks 欠落 → `/speckit-tasks`）。部分出力を生成しない。
`"I'm Groot"` のような単一引用符を含む引数にはエスケープ構文を使用する: 例 `'I'\''m Groot'`（可能であれば二重引用符: `"I'm Groot"`）。

### 2. 成果物の読み込み（段階的開示）

各成果物から必要最小限のコンテキストのみ読み込む:

**spec.md から:**

- 機能要件（FR-###）
- 成功基準（SC-###）— 構築可能な作業を要する項目のみ含める。ローンチ後の成果指標とビジネス KPI は除外
- ユーザーストーリーと受け入れシナリオ
- エッジケース（存在する場合）

**plan.md から:**

- アーキテクチャ／スタック選択と技術決定
- データモデル参照
- フェーズと名前付きタッチポイント（plan が作成・編集すると記載するファイル／コンポーネント）
- 技術制約

**tasks.md から:**

- タスク ID（次の ID と次のフェーズ番号の算出用）
- 説明、フェーズグループ、参照ファイルパス

**憲章から（未記入テンプレートでない場合）:**

- 原則名と MUST/SHOULD 規範文

### 3. 意図インベントリの構築

内部モデルを作成する（生の成果物はエコーしない）:

- **要件インベントリ**: FR-### / SC-### / ユーザーストーリー受け入れシナリオ（例: `US1/AC2`）ごとに安定キー1つ、加えて構築可能な義務を課す plan 決定と憲章原則
- **コードスコープマップ**: `plan.md` と `tasks.md` に記載されたファイルパス、および各要件が記述する概念のキーワード検索から、評価対象のソースファイルとコンポーネント集合を導出。評価はこれらに限定 — 成果物が定義する範囲を**超えて**スコープを推論しない

### 4. コードベースの評価と所見の分類

意図インベントリの各項目について、スコープ内の現行コードを検査し、ギャップがある場合のみ `Finding` を生成する。すべての所見を**ギャップ種別**で分類:

- **`missing`**: 必要な作業がコードに完全に存在しない
- **`partial`**: 作業は存在するが、要件／受け入れ基準／plan 決定をまだ完全には満たしていない
- **`contradicts`**: コードが表明された意図または憲章 MUST 原則と矛盾する挙動をする
- **`unrequested`**: コードに spec、plan、tasks が求めていない作業が含まれる（認識のため表面化 — converge はコードを**削除しない**。レビュー／正当化／削除のタスクのみ追記）

各 `Finding` は安定 id、`source-ref`、トレース先、`gap-type`、深刻度、証拠（観察したファイル／領域）付きの短い人間可読説明を記録する。

**エッジケース:**

- **コードがほぼない／ない**: 指定スコープ全体を `missing` 残作業として扱い、失敗しない
- **残作業なし**: 所見ゼロを生成し、ステップ7の converged 分岐に従う

### 5. 深刻度の割り当て

- **CRITICAL**: 憲章 MUST 原則違反、または P1 ユーザーストーリーのベースライン機能をブロックする `missing`/`contradicts` ギャップ
- **HIGH**: コア機能要件または受け入れ基準上の `missing` または `partial` ギャップ
- **MEDIUM**: 二次要件上の `partial` ギャップ、または正当化が不明な `unrequested` 追加
- **LOW**: 軽微な partial ギャップ、仕上げ、低リスクの `unrequested` 追加

### 6. セッション内所見サマリーの提示

追記前に、コンパクトで深刻度付きサマリーを出力する（まだファイル書き込みなし）:

## 収束所見（Convergence Findings）

| ID | ギャップ種別 | 深刻度 | ソース | 証拠 | 残作業 |
|----|------------|--------|--------|------|--------|
| F1 | missing  | HIGH     | FR-008 | 例: tasks.md 書き込み時に path/to/module.py で追記のみガードが検出されない | 追記のみ強制を追加 |

**サマリー指標:**

- 確認した要件／受け入れ基準
- 確認した plan 決定
- 確認した憲章原則（または「スキップ — テンプレート」）
- ギャップ種別別の所見数（missing / partial / contradicts / unrequested）
- 深刻度別の所見数

### 7. 収束タスクの追記（または収束完了の報告）

**1件以上の実行可能な所見がある場合**（`tasks_appended` 結果）:

追記契約に従い、`tasks.md` の**末尾**に追記:

1. 既存のすべてのタスク ID をスキャンし、最大値を `M` とする。次のフェーズ番号 `N` を決定（既存の最高フェーズ + 1）
2. 単一の新セクションヘッダー `## Phase N: Convergence` を書く
3. 実行可能な所見ごとにチェックリスト項目を1つ出力。CRITICAL/HIGH を先に、ゼロパディング ID `T{M+1:03d}, T{M+2:03d}, …` を割り当て:

   ```markdown
   - [ ] T042 <命令形の説明> per <source-ref> (<gap-type>)
   ```

   `<source-ref>` はタスクの起源をトレース: 例 `FR-003`、`SC-002`、`US1/AC2`、`plan: storage decision`、`Constitution II`

   `<gap-type>` は `missing`、`partial`、`contradicts`、`unrequested` のいずれか

   憲章違反タスクは**必ず最初**に出力し、`CRITICAL` と記述する
4. 既存 ID を再利用・再番号付けしない。以前の Convergence フェーズが存在する場合、その下に新しく別番号のフェーズを追加 — 古いものには触れない

**実行可能な所見がない場合**（`converged` 結果）:

- `tasks.md` を**一切変更しない** — 空のフェーズヘッダーも付けない
- 報告: **「✅ 収束完了 — 実装は spec、plan、tasks を満たしています。」**
- 確認した内容のサマリー件数を含める

### 8. 次のアクションの提示（引き継ぎ）

- `tasks_appended` の場合: どのフェーズに何件追記したかを述べ、`/speckit-implement` の実行を推奨。フォローアップの converge 実行では残件が少なくなるかゼロになる旨を記載
- `converged` の場合: レビュー／PR 作成に進むことを推奨。この機能の指定スコープについて追加の implement パスは不要

### 9. 拡張フックの確認

結果を出力した後、プロジェクトルートに `.specify/extensions.yml` が存在するか確認する。

- 存在する場合、読み取り、`hooks.after_converge` キー配下のエントリを探す
- YAML をパースできない、または無効な場合は、フック確認を黙ってスキップし、通常どおり続行する
- `enabled` が明示的に `false` のフックを除外する。`enabled` フィールドのないフックはデフォルトで有効とみなす。
- 残りの各フックについて、フックの `condition` 式を解釈または評価しようと**しない**:
  - フックに `condition` フィールドがない、または null/空の場合、フックを実行可能とみなす
  - フックが空でない `condition` を定義している場合、フックをスキップし、条件評価は HookExecutor 実装に任せる
- 任意のフォローアップコマンドを実行するか判断できるよう、フック一覧の前に収束結果（`converged` または `tasks_appended`）をセッション内で報告する
- フックコマンド名からスラッシュコマンドを構築する際、ドット（`.`）をハイフン（`-`）に置換する。例: `speckit.git.commit` → `/speckit-git-commit`。
- 各実行可能フックについて、`optional` フラグに応じて以下を出力する:
  - **オプションフック**（`optional: true`）:

    ```text
    ## Extension Hooks

    **オプションフック**: {extension}
    コマンド: `/{command}`
    説明: {description}

    プロンプト: {prompt}
    実行するには: `/{command}`
    ```

  - **必須フック**（`optional: false`）:

    ```text
    ## Extension Hooks

    **自動フック**: {extension}
    実行中: `/{command}`
    EXECUTE_COMMAND: {command}
    ```

- フックが登録されていない、または `.specify/extensions.yml` が存在しない場合は、黙ってスキップする
