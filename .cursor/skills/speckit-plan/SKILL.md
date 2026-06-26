---
name: "speckit-plan"
description: "plan テンプレートを使用して実装計画ワークフローを実行し、設計成果物を生成する。"
compatibility: "Requires spec-kit project structure with .specify/ directory"
metadata:
  author: "github-spec-kit"
  source: "templates/commands/plan.md"
---

## 言語ルール

**すべてのユーザー向け出力および生成ドキュメント（spec.md、plan.md、tasks.md、チェックリスト、分析レポートなど）は日本語で記述すること。** 技術識別子（コマンド名、ファイルパス、フックキー、プレースホルダー）のみ英語を維持する。

## ユーザー入力

```text
$ARGUMENTS
```

（空でない場合）続行する前に、ユーザー入力を**必ず**考慮すること。

## 実行前チェック

**拡張フックの確認（計画前）**:
- プロジェクトルートに `.specify/extensions.yml` が存在するか確認する。
- 存在する場合、読み取り、`hooks.before_plan` キー配下のエントリを探す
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

1. **セットアップ**: リポジトリルートから `.specify/scripts/powershell/setup-plan.ps1 -Json` を実行し、JSON から FEATURE_SPEC、IMPL_PLAN、SPECS_DIR、BRANCH をパースする。`"I'm Groot"` のような単一引用符を含む引数にはエスケープ構文を使用する: 例 `'I'\''m Groot'`（可能であれば二重引用符: `"I'm Groot"`）。

2. **コンテキストの読み込み**: FEATURE_SPEC と `.specify/memory/constitution.md` を読み込む。IMPL_PLAN テンプレートを読み込む（既にコピー済み）。

3. **計画ワークフローの実行**: IMPL_PLAN テンプレートの構造に従い、以下を実行する:
   - Technical Context を記入する（不明点は「NEEDS CLARIFICATION」とマーク）
   - 憲章から Constitution Check セクションを記入する
   - ゲートを評価する（違反に正当な理由がない場合は ERROR）
   - Phase 0: research.md を生成する（すべての NEEDS CLARIFICATION を解決）
   - Phase 1: data-model.md、contracts/、quickstart.md を生成する
   - Phase 1: エージェントスクリプトを実行してエージェントコンテキストを更新する
   - 設計後に Constitution Check を再評価する

## 必須の実行後フック

**ユーザーに完了を報告する前に、このセクションを必ず完了すること。**

プロジェクトルートに `.specify/extensions.yml` が存在するか確認する。
- 存在しない、または `hooks.after_plan` にフックが登録されていない場合は、完了レポートに進む。
- 存在する場合、読み取り、`hooks.after_plan` キー配下のエントリを探す。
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

コマンドは Phase 2 計画後に終了する。ブランチ、IMPL_PLAN パス、生成された成果物を報告する。

## フェーズ

### Phase 0: アウトラインと調査

1. **上記の Technical Context から不明点を抽出する**:
   - 各 NEEDS CLARIFICATION → 調査タスク
   - 各依存関係 → ベストプラクティスタスク
   - 各統合 → パターンタスク

2. **調査エージェントを生成してディスパッチする**:

   ```text
   For each unknown in Technical Context:
     Task: "Research {unknown} for {feature context}"
   For each technology choice:
     Task: "Find best practices for {tech} in {domain}"
   ```

3. **調査結果を `research.md` に統合する**（形式）:
   - Decision: [選択した内容]
   - Rationale: [選択理由]
   - Alternatives considered: [検討した他の選択肢]

**出力**: すべての NEEDS CLARIFICATION が解決された research.md

### Phase 1: 設計とコントラクト

**前提条件:** `research.md` が完了していること

1. **機能仕様からエンティティを抽出する** → `data-model.md`:
   - エンティティ名、フィールド、リレーションシップ
   - 要件からの検証ルール
   - 該当する場合の状態遷移

2. **インターフェースコントラクトを定義する**（プロジェクトに外部インターフェースがある場合）→ `/contracts/`:
   - プロジェクトがユーザーまたは他システムに公開するインターフェースを特定する
   - プロジェクト種別に適したコントラクト形式を文書化する
   - 例: ライブラリの公開 API、CLI ツールのコマンドスキーマ、Web サービスのエンドポイント、パーサーの文法、アプリケーションの UI コントラクト
   - プロジェクトが純粋に内部向けの場合（ビルドスクリプト、使い捨てツールなど）はスキップする

3. **クイックスタート検証ガイドを作成する** → `quickstart.md`:
   - 機能がエンドツーエンドで動作することを証明する実行可能な検証シナリオを文書化する
   - 前提条件、セットアップコマンド、テスト／実行コマンド、期待される結果を含める
   - コントラクトとデータモデルの詳細は重複せず、リンクまたは参照を使用する
   - 完全な実装コード、モデル／サービス／コントローラ本体、マイグレーション、完全なテストスイートは含めない
   - この成果物は検証／実行ガイドとして保持し、実装の詳細は `tasks.md` と実装フェーズに属する

4. **エージェントコンテキストの更新**:
   - `.cursor/rules/specify-rules.mdc` の `<!-- SPECKIT START -->` と `<!-- SPECKIT END -->` マーカー間の plan 参照を、ステップ 1 で作成された plan ファイル（IMPL_PLAN パス）を指すように更新する

**出力**: data-model.md、/contracts/*、quickstart.md、更新されたエージェントコンテキストファイル

## 主要ルール

- ファイルシステム操作には絶対パスを使用する。ドキュメントとエージェントコンテキストファイル内の参照にはプロジェクト相対パスを使用する
- ゲート失敗または未解決の明確化がある場合は ERROR とする

## 完了条件

- [ ] 計画ワークフローが実行され、設計成果物が生成された
- [ ] 上記の必須の実行後フックのルールに従い、拡張フックがディスパッチまたはスキップされた
- [ ] ブランチ、plan パス、生成された成果物をユーザーに報告した
