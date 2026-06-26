---
name: speckit-agent-context-update
description: コーディングエージェントのコンテキストファイル内の Spec Kit 管理セクションを更新する
compatibility: Requires spec-kit project structure with .specify/ directory
metadata:
  author: github-spec-kit
  source: agent-context:commands/speckit.agent-context.update.md
---

## 言語ルール

**すべてのユーザー向け出力および生成ドキュメント（spec.md、plan.md、tasks.md、チェックリスト、分析レポートなど）は日本語で記述すること。** 技術識別子（コマンド名、ファイルパス、フックキー、プレースホルダー）のみ英語を維持する。

# コーディングエージェントコンテキストの更新

アクティブなコーディングエージェントのコンテキスト／指示ファイル（例: `CLAUDE.md`、`.github/copilot-instructions.md`、`AGENTS.md`）内の Spec Kit 管理セクションを更新する。

## 動作

スクリプトは `.specify/extensions/agent-context/agent-context-config.yml` のエージェントコンテキスト拡張設定を読み取り、以下を取得する:

- `context_file` — 管理対象のコーディングエージェントコンテキストファイルのパス。
- `context_markers.start` / `.end` — 管理セクションを囲む区切り文字。フィールドが欠落している場合は `<!-- SPECKIT START -->` と `<!-- SPECKIT END -->` をデフォルトとする。

次に、管理ブロックを作成・置換・追記し、検出可能な場合は最新の plan パス（`specs/<feature>/plan.md`）を指すようにセクションを更新する。

`context_file` が空、またはファイルが見つからない場合、コマンドは処理対象なしと報告し、正常終了する。

## 実行

- **Bash**: `.specify/extensions/agent-context/scripts/bash/update-agent-context.sh [plan_path]`
- **PowerShell**: `.specify/extensions/agent-context/scripts/powershell/update-agent-context.ps1 [plan_path]`

`plan_path` を省略した場合、スクリプトは最終更新日時が最も新しい `specs/*/plan.md` を自動検出する。
