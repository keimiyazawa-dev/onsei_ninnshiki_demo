---
description: "コーディングエージェントのコンテキストファイル内の Spec Kit 管理セクションを更新する"
---

# コーディングエージェントコンテキストの更新

アクティブなコーディングエージェントのコンテキスト/指示ファイル（例: `CLAUDE.md`、`.github/copilot-instructions.md`、`AGENTS.md`）内の Spec Kit 管理セクションを更新します。

## 動作

スクリプトは `.specify/extensions/agent-context/agent-context-config.yml` の拡張設定を読み取り、以下を取得します:

- `context_file` — 管理対象のコーディングエージェントコンテキストファイルのパス
- `context_markers.start` / `.end` — 管理セクションを囲む区切り文字。フィールドがない場合は `<!-- SPECKIT START -->` と `<!-- SPECKIT END -->` がデフォルト

次に、管理ブロックを作成・置換・追記し、検出可能な場合は最新の plan パス（`specs/<feature>/plan.md`）を指すようにします。

`context_file` が空、またはファイルが見つからない場合、何もせず正常終了します。

## 実行

- **Bash**: `.specify/extensions/agent-context/scripts/bash/update-agent-context.sh [plan_path]`
- **PowerShell**: `.specify/extensions/agent-context/scripts/powershell/update-agent-context.ps1 [plan_path]`

`plan_path` を省略した場合、スクリプトは最終更新の `specs/*/plan.md` を自動検出します。
