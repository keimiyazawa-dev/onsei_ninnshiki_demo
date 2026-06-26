---
name: "speckit-specify"
description: "自然言語の機能説明から機能仕様を作成または更新する。"
compatibility: "Requires spec-kit project structure with .specify/ directory"
metadata:
  author: "github-spec-kit"
  source: "templates/commands/specify.md"
---

## 言語ルール

**すべてのユーザー向け出力および生成ドキュメント（spec.md、plan.md、tasks.md、チェックリスト、分析レポートなど）は日本語で記述すること。** 技術識別子（コマンド名、ファイルパス、フックキー、プレースホルダー）のみ英語を維持する。

## ユーザー入力

```text
$ARGUMENTS
```

（空でない場合）続行する前に、ユーザー入力を**必ず**考慮すること。

## 実行前チェック

**拡張フックの確認（仕様作成前）**:
- プロジェクトルートに `.specify/extensions.yml` が存在するか確認する。
- 存在する場合、読み取り、`hooks.before_specify` キー配下のエントリを探す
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

トリガーメッセージ内の `/speckit-specify` の後にユーザーが入力したテキストが**そのまま**機能説明である。下記に `$ARGUMENTS` がそのまま表示されていても、この会話では常に利用可能とみなす。空のコマンドを提供していない限り、ユーザーに繰り返しを求めないこと。

その機能説明をもとに、以下を実行する:

1. **簡潔な短い名前を生成する**（2〜4 語）:
   - 機能説明を分析し、最も意味のあるキーワードを抽出する
   - 機能の本質を捉える 2〜4 語の短い名前を作成する
   - 可能な場合は動詞-名詞形式を使用する（例: "add-user-auth"、"fix-payment-bug"）
   - 技術用語と略語を保持する（OAuth2、API、JWT など）
   - 一目で機能が理解できるよう簡潔かつ説明的にする
   - 例:
     - "I want to add user authentication" → "user-auth"
     - "Implement OAuth2 integration for the API" → "oauth2-api-integration"
     - "Create a dashboard for analytics" → "analytics-dashboard"
     - "Fix payment processing timeout bug" → "fix-payment-timeout"

2. **ブランチ作成**（任意、フック経由）:

   上記の実行前チェックで `before_specify` フックが正常に実行された場合、git ブランチの作成／切り替えが行われ、`BRANCH_NAME` と `FEATURE_NUM` を含む JSON が出力される。これらの値は参照用に記録するが、ブランチ名は spec ディレクトリ名を**決定しない**。

   ユーザーが明示的に `GIT_BRANCH_NAME` を提供した場合、ブランチスクリプトがその値をそのままブランチ名として使用するよう（プレフィックス／サフィックス生成をすべてバイパスして）フックに渡す。

3. **spec 機能ディレクトリを作成する**:

   Spec はデフォルトの `specs/` ディレクトリ配下に配置される（ユーザーが明示的に `SPECIFY_FEATURE_DIRECTORY` を提供しない限り）。

   **`SPECIFY_FEATURE_DIRECTORY` の解決順序**:
   1. ユーザーが明示的に `SPECIFY_FEATURE_DIRECTORY` を提供した場合（環境変数、引数、設定経由など）、そのまま使用する
   2. それ以外は `specs/` 配下に自動生成する:
      - `.specify/init-options.json` で `feature_numbering`（推奨）または `branch_numbering`（非推奨、移行のみ—将来のリリースで削除予定）を確認する
      - `"timestamp"` の場合: プレフィックスは `YYYYMMDD-HHMMSS`（現在のタイムスタンプ）
      - `"sequential"` または未指定の場合: プレフィックスは `NNN`（`specs/` 内の既存ディレクトリをスキャンした次の利用可能な 3 桁番号）
      - ディレクトリ名を構築: `<prefix>-<short-name>`（例: `003-user-auth` または `20260319-143022-user-auth`）
      - `SPECIFY_FEATURE_DIRECTORY` を `specs/<directory-name>` に設定する
      - `branch_numbering` が使用され（`feature_numbering` が欠落していた）場合、1 行の警告を出力: "⚠️ `branch_numbering` in init-options.json is deprecated. Rename to `feature_numbering`."

   **ディレクトリと spec ファイルを作成する**:
   - `mkdir -p SPECIFY_FEATURE_DIRECTORY`
   - Spec Kit のプリセット／テンプレート解決スタックを通じてアクティブな `spec-template` を解決する（`specify preset resolve spec-template` と同等）
   - 解決された `spec-template` ファイルを `SPECIFY_FEATURE_DIRECTORY/spec.md` にコピーして開始点とする
   - `SPEC_FILE` を `SPECIFY_FEATURE_DIRECTORY/spec.md` に設定する
   - 解決されたパスを `.specify/feature.json` に永続化する:
     ```json
     {
       "feature_directory": "<resolved feature dir>"
     }
     ```
     リテラル文字列 `SPECIFY_FEATURE_DIRECTORY` ではなく、実際の解決されたディレクトリパス値（例: `specs/003-user-auth`）を書き込む。
     これにより下流コマンド（`/speckit-plan`、`/speckit-tasks` など）が git ブランチ名の規約に依存せず機能ディレクトリを特定できる。

   **重要**:
   - `/speckit-specify` の 1 回の呼び出しにつき 1 機能のみ作成すること
   - spec ディレクトリ名と git ブランチ名は独立している—同じになることもあるが、それはユーザーの選択である
   - spec ディレクトリとファイルは常にこのコマンドによって作成され、フックによっては作成されない

4. 解決されたアクティブな `spec-template` ファイルを読み込み、必須セクションを把握する。

5. **存在する場合**: プロジェクトの原則とガバナンス制約のために `.specify/memory/constitution.md` を読み込む。

6. 以下の実行フローに従う:
    1. 引数からユーザー説明をパースする
       空の場合: ERROR "No feature description provided"
    2. 説明から主要概念を抽出する
       特定する: アクター、アクション、データ、制約
    3. 不明な点について:
       - コンテキストと業界標準に基づく情報に基づいた推測を行う
       - 以下の場合のみ [要明確化: 具体的な質問] でマークする:
         - 選択が機能スコープまたはユーザー体験に大きく影響する
         - 異なる含意を持つ複数の合理的な解釈が存在する
         - 合理的なデフォルトが存在しない
       - **制限: [要明確化] マーカーは最大 3 つまで**
       - 影響度で明確化を優先する: スコープ > セキュリティ／プライバシー > ユーザー体験 > 技術的詳細
    4. User Scenarios & Testing セクションを記入する
       明確なユーザーフローがない場合: ERROR "Cannot determine user scenarios"
    5. Functional Requirements を生成する
       各要件はテスト可能でなければならない
       未指定の詳細には合理的なデフォルトを使用する（Assumptions セクションに仮定を文書化する）
    6. Success Criteria を定義する
       測定可能で技術に依存しない成果を作成する
       定量的指標（時間、パフォーマンス、量）と定性的指標（ユーザー満足度、タスク完了）の両方を含める
       各基準は実装の詳細なしに検証可能でなければならない
    7. Key Entities を特定する（データが関与する場合）
    8. 返却: SUCCESS（計画の準備ができた spec）

6. テンプレート構造を使用して仕様を SPEC_FILE に書き込み、セクション順序と見出しを維持しながら機能説明（引数）から導出した具体的な詳細でプレースホルダーを置換する。

7. **仕様品質の検証**: 初期 spec を書いた後、品質基準に対して検証する:

   a. **Spec 品質チェックリストの作成**: チェックリストテンプレート構造を使用し、以下の検証項目で `SPECIFY_FEATURE_DIRECTORY/checklists/requirements.md` にチェックリストファイルを生成する:

      ```markdown
      # Specification Quality Checklist: [FEATURE NAME]
      
      **Purpose**: Validate specification completeness and quality before proceeding to planning
      **Created**: [DATE]
      **Feature**: [Link to spec.md]
      
      ## Content Quality
      
      - [ ] No implementation details (languages, frameworks, APIs)
      - [ ] Focused on user value and business needs
      - [ ] Written for non-technical stakeholders
      - [ ] All mandatory sections completed
      
      ## Requirement Completeness
      
      - [ ] No [要明確化] markers remain
      - [ ] Requirements are testable and unambiguous
      - [ ] Success criteria are measurable
      - [ ] Success criteria are technology-agnostic (no implementation details)
      - [ ] All acceptance scenarios are defined
      - [ ] Edge cases are identified
      - [ ] Scope is clearly bounded
      - [ ] Dependencies and assumptions identified
      
      ## Feature Readiness
      
      - [ ] All functional requirements have clear acceptance criteria
      - [ ] User scenarios cover primary flows
      - [ ] Feature meets measurable outcomes defined in Success Criteria
      - [ ] No implementation details leak into specification
      
      ## Notes
      
      - Items marked incomplete require spec updates before `/speckit-clarify` or `/speckit-plan`
      ```

   b. **検証チェックの実行**: 各チェックリスト項目に対して spec をレビューする:
      - 各項目について、合格か不合格かを判定する
      - 見つかった具体的な問題を文書化する（関連する spec セクションを引用）

   c. **検証結果の処理**:

      - **すべての項目が合格の場合**: チェックリストを完了としてマークし、必須の実行後フックセクションに進む

      - **項目が不合格の場合（[要明確化] を除く）**:
        1. 不合格項目と具体的な問題をリストする
        2. 各問題に対処するよう spec を更新する
        3. すべての項目が合格するまで検証を再実行する（最大 3 回）
        4. 3 回後も不合格の場合、チェックリストの Notes に残存問題を文書化し、ユーザーに警告する

      - **[要明確化] マーカーが残っている場合**:
        1. spec からすべての [要明確化: ...] マーカーを抽出する
        2. **制限チェック**: 3 つを超えるマーカーがある場合、最も重要な 3 つ（スコープ／セキュリティ／UX の影響度）のみ保持し、残りは情報に基づいた推測で埋める
        3. 必要な各明確化（最大 3 つ）について、以下の形式でユーザーに選択肢を提示する:

           ```markdown
           ## Question [N]: [Topic]
           
           **Context**: [Quote relevant spec section]
           
           **What we need to know**: [Specific question from 要明確化 marker]
           
           **Suggested Answers**:
           
           | Option | Answer | Implications |
           |--------|--------|--------------|
           | A      | [First suggested answer] | [What this means for the feature] |
           | B      | [Second suggested answer] | [What this means for the feature] |
           | C      | [Third suggested answer] | [What this means for the feature] |
           | Custom | Provide your own answer | [Explain how to provide custom input] |
           
           **Your choice**: _[Wait for user response]_
           ```

        4. **重要 - テーブル書式**: Markdown テーブルが正しく書式されていることを確認する:
           - パイプを揃えて一貫したスペーシングを使用する
           - 各セルはコンテンツの周りにスペースを持つ: `| Content |` であり `|Content|` ではない
           - ヘッダー区切りは少なくとも 3 つのダッシュを持つ: `|--------|`
           - テーブルが Markdown プレビューで正しくレンダリングされることを確認する
        5. 質問を順番に番号付けする（Q1、Q2、Q3—最大 3 つ）
        6. 応答を待つ前にすべての質問をまとめて提示する
        7. ユーザーがすべての質問に対する選択で応答するのを待つ（例: "Q1: A, Q2: Custom - [details], Q3: B"）
        8. 各 [要明確化] マーカーをユーザーが選択または提供した回答で置換して spec を更新する
        9. すべての明確化が解決された後、検証を再実行する

   d. **チェックリストの更新**: 各検証イテレーション後、現在の合格／不合格状態でチェックリストファイルを更新する

## 必須の実行後フック

**ユーザーに完了を報告する前に、このセクションを必ず完了すること。**

プロジェクトルートに `.specify/extensions.yml` が存在するか確認する。
- 存在しない、または `hooks.after_specify` にフックが登録されていない場合は、完了レポートに進む。
- 存在する場合、読み取り、`hooks.after_specify` キー配下のエントリを探す。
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

ユーザーに完了を報告する:
- `SPECIFY_FEATURE_DIRECTORY` — 機能ディレクトリパス
- `SPEC_FILE` — spec ファイルパス
- チェックリスト結果のサマリー
- 次フェーズの準備状況（`/speckit-clarify` または `/speckit-plan`）

**注記:** ブランチ作成は `before_specify` フック（git 拡張）が処理する。Spec ディレクトリとファイルの作成は常にこのコアコマンドが処理する。

## クイックガイドライン

- ユーザーが**何を**必要とし**なぜ**必要とするかに焦点を当てる。
- 実装方法（HOW）を避ける（技術スタック、API、コード構造なし）。
- 開発者ではなくビジネスステークホルダー向けに書く。
- spec に埋め込まれたチェックリストは作成しない。それは別コマンドの役割である。

### セクション要件

- **必須セクション**: すべての機能で完了必須
- **任意セクション**: 機能に関連する場合のみ含める
- セクションが該当しない場合は完全に削除する（「N/A」として残さない）

### AI 生成向け

ユーザープロンプトからこの spec を作成する場合:

1. **情報に基づいた推測を行う**: コンテキスト、業界標準、一般的なパターンを使用してギャップを埋める
2. **仮定を文書化する**: Assumptions セクションに合理的なデフォルトを記録する
3. **明確化を制限する**: [要明確化] マーカーは最大 3 つ—以下の重要な決定にのみ使用する:
   - 機能スコープまたはユーザー体験に大きく影響する
   - 異なる含意を持つ複数の合理的な解釈がある
   - 合理的なデフォルトがない
4. **明確化の優先順位**: スコープ > セキュリティ／プライバシー > ユーザー体験 > 技術的詳細
5. **テスターのように考える**: 曖昧な要件はすべて「テスト可能で明確」チェックリスト項目で不合格になるべき
6. **明確化が必要な一般的な領域**（合理的なデフォルトがない場合のみ）:
   - 機能スコープと境界（特定のユースケースの包含／除外）
   - ユーザータイプと権限（複数の矛盾する解釈が可能な場合）
   - セキュリティ／コンプライアンス要件（法的／財務的に重要な場合）

**合理的なデフォルトの例**（これらについては質問しない）:

- データ保持: ドメインの業界標準の慣行
- パフォーマンス目標: 指定がない限り標準的な Web／モバイルアプリの期待値
- エラーハンドリング: 適切なフォールバックを伴うユーザーフレンドリーなメッセージ
- 認証方法: Web アプリの標準的なセッションベースまたは OAuth2
- 統合パターン: プロジェクトに適したパターンを使用（Web サービスは REST/GraphQL、ライブラリは関数呼び出し、ツールは CLI 引数など）

### Success Criteria ガイドライン

Success criteria は以下でなければならない:

1. **測定可能**: 具体的な指標を含める（時間、パーセンテージ、件数、レート）
2. **技術に依存しない**: フレームワーク、言語、データベース、ツールに言及しない
3. **ユーザー中心**: システム内部ではなくユーザー／ビジネスの観点から成果を記述する
4. **検証可能**: 実装の詳細を知らなくてもテスト／検証できる

**良い例**:

- "Users can complete checkout in under 3 minutes"
- "System supports 10,000 concurrent users"
- "95% of searches return results in under 1 second"
- "Task completion rate improves by 40%"

**悪い例**（実装中心）:

- "API response time is under 200ms"（技術的すぎる—「Users see results instantly」を使用）
- "Database can handle 1000 TPS"（実装の詳細—ユーザー向け指標を使用）
- "React components render efficiently"（フレームワーク固有）
- "Redis cache hit rate above 80%"（技術固有）

## 完了条件

- [ ] 仕様が `SPEC_FILE` に書き込まれ、品質チェックリストに対して検証された
- [ ] 上記の必須の実行後フックのルールに従い、拡張フックがディスパッチまたはスキップされた
- [ ] 機能ディレクトリ、spec ファイルパス、チェックリスト結果をユーザーに報告した
