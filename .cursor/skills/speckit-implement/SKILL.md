---
name: "speckit-implement"
description: "tasks.md で定義されたすべてのタスクを処理・実行して実装計画を実行する。"
compatibility: "Requires spec-kit project structure with .specify/ directory"
metadata:
  author: "github-spec-kit"
  source: "templates/commands/implement.md"
---

## 言語ルール

**すべてのユーザー向け出力および生成ドキュメント（spec.md、plan.md、tasks.md、チェックリスト、分析レポートなど）は日本語で記述すること。** 技術識別子（コマンド名、ファイルパス、フックキー、プレースホルダー）のみ英語を維持する。

## ユーザー入力

```text
$ARGUMENTS
```

（空でない場合）続行する前に、ユーザー入力を**必ず**考慮すること。

## 実行前チェック

**拡張フックの確認（実装前）**:
- プロジェクトルートに `.specify/extensions.yml` が存在するか確認する。
- 存在する場合、読み取り、`hooks.before_implement` キー配下のエントリを探す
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
    
    Outline に進む前に、フックコマンドの結果を待つこと。
    ```
- フックが登録されていない、または `.specify/extensions.yml` が存在しない場合は、黙ってスキップする

## アウトライン

1. リポジトリルートから `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` を実行し、FEATURE_DIR と AVAILABLE_DOCS リストをパースする。すべてのパスは絶対パスでなければならない。`"I'm Groot"` のような単一引用符を含む引数にはエスケープ構文を使用する: 例 `'I'\''m Groot'`（可能であれば二重引用符: `"I'm Groot"`）。

2. **チェックリストの状態確認**（FEATURE_DIR/checklists/ が存在する場合）:
   - checklists/ ディレクトリ内のすべてのチェックリストファイルをスキャンする
   - 各チェックリストについて、以下をカウントする:
     - 総項目数: `- [ ]`、`- [X]`、`- [x]` に一致するすべての行
     - 完了項目数: `- [X]` または `- [x]` に一致する行
     - 未完了項目数: `- [ ]` に一致する行
   - 状態テーブルを作成する:

     ```text
     | Checklist | Total | Completed | Incomplete | Status |
     |-----------|-------|-----------|------------|--------|
     | ux.md     | 12    | 12        | 0          | ✓ PASS |
     | test.md   | 8     | 5         | 3          | ✗ FAIL |
     | security.md | 6   | 6         | 0          | ✓ PASS |
     ```

   - 全体の状態を計算する:
     - **PASS**: すべてのチェックリストの未完了項目が 0
     - **FAIL**: 1 つ以上のチェックリストに未完了項目がある

   - **いずれかのチェックリストが未完了の場合**:
     - 未完了項目数を含むテーブルを表示する
     - **停止**し、確認する: 「一部のチェックリストが未完了です。それでも実装を続行しますか？（yes/no）」
     - 続行する前にユーザーの応答を待つ
     - ユーザーが「no」「wait」「stop」と答えた場合、実行を停止する
     - ユーザーが「yes」「proceed」「continue」と答えた場合、ステップ 3 に進む

   - **すべてのチェックリストが完了している場合**:
     - すべてのチェックリストが合格したことを示すテーブルを表示する
     - 自動的にステップ 3 に進む

3. 実装コンテキストを読み込み、分析する:
   - **必須**: 完全なタスクリストと実行計画のために tasks.md を読む
   - **必須**: 技術スタック、アーキテクチャ、ファイル構造のために plan.md を読む
   - **存在する場合**: エンティティとリレーションシップのために data-model.md を読む
   - **存在する場合**: API 仕様とテスト要件のために contracts/ を読む
   - **存在する場合**: 技術的決定と制約のために research.md を読む
   - **存在する場合**: ガバナンス制約のために .specify/memory/constitution.md を読む
   - **存在する場合**: 統合シナリオのために quickstart.md を読む

4. **プロジェクトセットアップの検証**:
   - **必須**: 実際のプロジェクトセットアップに基づいて ignore ファイルを作成／検証する:

   **検出と作成ロジック**:
   - 以下のコマンドが成功するか確認して、リポジトリが git リポジトリかどうかを判定する（該当する場合は .gitignore を作成／検証）:

     ```sh
     git rev-parse --git-dir 2>/dev/null
     ```

   - Dockerfile* が存在する、または plan.md に Docker がある → .dockerignore を作成／検証
   - .eslintrc* が存在する → .eslintignore を作成／検証
   - eslint.config.* が存在する → 設定の `ignores` エントリが必要なパターンをカバーしていることを確認
   - .prettierrc* が存在する → .prettierignore を作成／検証
   - .npmrc または package.json が存在する → .npmignore を作成／検証（公開する場合）
   - terraform ファイル（*.tf）が存在する → .terraformignore を作成／検証
   - .helmignore が必要（helm チャートが存在）→ .helmignore を作成／検証

   **ignore ファイルが既に存在する場合**: 必須パターンが含まれていることを確認し、欠落している重要なパターンのみ追加する
   **ignore ファイルが欠落している場合**: 検出された技術向けの完全なパターンセットで作成する

   **技術別の一般的なパターン**（plan.md の技術スタックから）:
   - **Node.js/JavaScript/TypeScript**: `node_modules/`, `dist/`, `build/`, `*.log`, `.env*`
   - **Python**: `__pycache__/`, `*.pyc`, `.venv/`, `venv/`, `dist/`, `*.egg-info/`
   - **Java**: `target/`, `*.class`, `*.jar`, `.gradle/`, `build/`
   - **C#/.NET**: `bin/`, `obj/`, `*.user`, `*.suo`, `packages/`
   - **Go**: `*.exe`, `*.test`, `vendor/`, `*.out`
   - **Ruby**: `.bundle/`, `log/`, `tmp/`, `*.gem`, `vendor/bundle/`
   - **PHP**: `vendor/`, `*.log`, `*.cache`, `*.env`
   - **Rust**: `target/`, `debug/`, `release/`, `*.rs.bk`, `*.rlib`, `*.prof*`, `.idea/`, `*.log`, `.env*`
   - **Kotlin**: `build/`, `out/`, `.gradle/`, `.idea/`, `*.class`, `*.jar`, `*.iml`, `*.log`, `.env*`
   - **C++**: `build/`, `bin/`, `obj/`, `out/`, `*.o`, `*.so`, `*.a`, `*.exe`, `*.dll`, `.idea/`, `*.log`, `.env*`
   - **C**: `build/`, `bin/`, `obj/`, `out/`, `*.o`, `*.a`, `*.so`, `*.exe`, `*.dll`, `autom4te.cache/`, `config.status`, `config.log`, `.idea/`, `*.log`, `.env*`
   - **Swift**: `.build/`, `DerivedData/`, `*.swiftpm/`, `Packages/`
   - **R**: `.Rproj.user/`, `.Rhistory`, `.RData`, `.Ruserdata`, `*.Rproj`, `packrat/`, `renv/`
   - **Universal**: `.DS_Store`, `Thumbs.db`, `*.tmp`, `*.swp`, `.vscode/`, `.idea/`

   **ツール固有のパターン**:
   - **Docker**: `node_modules/`, `.git/`, `Dockerfile*`, `.dockerignore`, `*.log*`, `.env*`, `coverage/`
   - **ESLint**: `node_modules/`, `dist/`, `build/`, `coverage/`, `*.min.js`
   - **Prettier**: `node_modules/`, `dist/`, `build/`, `coverage/`, `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`
   - **Terraform**: `.terraform/`, `*.tfstate*`, `*.tfvars`, `.terraform.lock.hcl`
   - **Kubernetes/k8s**: `*.secret.yaml`, `secrets/`, `.kube/`, `kubeconfig*`, `*.key`, `*.crt`

5. tasks.md の構造をパースし、以下を抽出する:
   - **タスクフェーズ**: Setup、Tests、Core、Integration、Polish
   - **タスク依存関係**: 逐次 vs 並列実行ルール
   - **タスク詳細**: ID、説明、ファイルパス、並列マーカー [P]
   - **実行フロー**: 順序と依存関係の要件

6. タスク計画に従って実装を実行する:
   - **フェーズごとの実行**: 次のフェーズに進む前に各フェーズを完了する
   - **依存関係を尊重する**: 逐次タスクは順番に実行し、並列タスク [P] は同時に実行可能
   - **TDD アプローチに従う**: 対応する実装タスクの前にテストタスクを実行する
   - **ファイルベースの調整**: 同じファイルに影響するタスクは逐次実行しなければならない
   - **検証チェックポイント**: 続行する前に各フェーズの完了を検証する

7. 実装実行ルール:
   - **セットアップ優先**: プロジェクト構造、依存関係、設定を初期化する
   - **コードの前にテスト**: コントラクト、エンティティ、統合シナリオのテストを書く必要がある場合
   - **コア開発**: モデル、サービス、CLI コマンド、エンドポイントを実装する
   - **統合作業**: データベース接続、ミドルウェア、ロギング、外部サービス
   - **仕上げと検証**: ユニットテスト、パフォーマンス最適化、ドキュメント

8. 進捗追跡とエラーハンドリング:
   - 各タスク完了後に進捗を報告する
   - 非並列タスクが失敗した場合は実行を停止する
   - 並列タスク [P] については、成功したタスクを続行し、失敗したものを報告する
   - デバッグ用に明確なエラーメッセージとコンテキストを提供する
   - 実装を続行できない場合は次のステップを提案する
   - **重要** 完了したタスクについては、タスクファイルで [X] にマークすること。

9. 完了検証:
   - すべての必須タスクが完了していることを確認する
   - 実装された機能が元の仕様と一致することを確認する
   - テストが合格し、カバレッジが要件を満たすことを検証する
   - 実装が技術計画に従っていることを確認する

注記: このコマンドは tasks.md に完全なタスク分解が存在することを前提とする。タスクが不完全または欠落している場合は、先に `/speckit-tasks` を実行してタスクリストを再生成することを提案する。

## 必須の実行後フック

**ユーザーに完了を報告する前に、このセクションを必ず完了すること。**

プロジェクトルートに `.specify/extensions.yml` が存在するか確認する。
- 存在しない、または `hooks.after_implement` にフックが登録されていない場合は、完了レポートに進む。
- 存在する場合、読み取り、`hooks.after_implement` キー配下のエントリを探す。
- YAML をパースできない、または無効な場合は、フック確認を黙ってスキップし、完了レポートに進む。
- `enabled` が明示的に `false` のフックを除外する。`enabled` フィールドのないフックはデフォルトで有効とみなす。
- 残りの各フックについて、フックの `condition` 式を解釈または評価しようと**しない**:
  - フックに `condition` フィールドがない、または null/空の場合、フックを実行可能とみなす
  - フックが空でない `condition` を定義している場合、フックをスキップし、条件評価は HookExecutor 実装に任せる
- フックコマンド名からスラッシュコマンドを構築する際、ドット（`.`）をハイフン（`-`）に置換する。例: `speckit.git.commit` → `/speckit-git-commit`。
- 各実行可能フックについて、`optional` フラグに応じて以下を出力する:
  - **必須フック**（`optional: false`）— **各必須フックについて `EXECUTE_COMMAND:` を必ず出力すること**:
    ```
    ## Extension Hooks

    **自動フック**: {extension}
    実行中: `/{command}`
    EXECUTE_COMMAND: {command}
    ```
  - **オプションフック**（`optional: true`）:
    ```
    ## Extension Hooks

    **オプションフック**: {extension}
    コマンド: `/{command}`
    説明: {description}

    プロンプト: {prompt}
    実行するには: `/{command}`
    ```

## 完了レポート

完了した作業のサマリーとともに最終状態を報告する。

## 完了条件

- [ ] tasks.md のすべてのタスクが完了し `[X]` でマークされた
- [ ] 仕様、計画、テストカバレッジに対して実装が検証された
- [ ] 上記の必須の実行後フックのルールに従い、拡張フックがディスパッチまたはスキップされた
- [ ] 完了した作業のサマリーをユーザーに報告した
