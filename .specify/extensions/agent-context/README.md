# コーディングエージェントコンテキスト拡張

このバンドル拡張は、アクティブな統合向けの**コーディングエージェントコンテキスト/指示ファイル**（例: `CLAUDE.md`、`.github/copilot-instructions.md`、`AGENTS.md`、`GEMINI.md` など）を管理します。

設定可能な開始/終了マーカー（デフォルト: `<!-- SPECKIT START -->` / `<!-- SPECKIT END -->`）で区切られた管理セクションのライフサイクルを担当します。

## 拡張機能にした理由

すべての Spec Kit ユーザーがコーディングエージェントのコンテキストファイルへの書き込みを望むわけではありません。この動作を専用拡張に切り出すことで、ユーザーは以下が可能です:

- `specify extension disable agent-context` で**完全にオプトアウト** — Spec Kit はエージェントコンテキストファイルを作成・変更しません
- `.specify/extensions/agent-context/agent-context-config.yml` を編集して**マーカーをカスタマイズ** — Python レイヤーとバンドルスクリプトの両方が同じ `context_markers` 値を尊重します
- `/speckit.agent-context.update` で**オンデマンド更新**、または `extension.yml` のフック（`after_specify`、`after_plan`）で自動更新

## コマンド

| コマンド | 説明 |
|---------|------|
| `speckit.agent-context.update` | エージェントコンテキストファイルの管理セクションを現在の plan パスで更新 |

## 設定

すべての設定は拡張の設定ファイル
`.specify/extensions/agent-context/agent-context-config.yml` を通じて行います:

```yaml
# この拡張が管理するコーディングエージェントコンテキストファイルのパス
context_file: CLAUDE.md

# Spec Kit 管理セクションの区切り文字
context_markers:
  start: "<!-- SPECKIT START -->"
  end: "<!-- SPECKIT END -->"
```

- `context_file` — コーディングエージェントコンテキストファイルへのプロジェクト相対パス。`specify init` と `specify integration install` により書き込まれます
- `context_markers.start` / `.end` — 管理セクションを囲む区切り文字。カスタムマーカーに編集可能

## 要件

バンドル更新スクリプトには、YAML/upsert 処理用の **Python 3** と **PyYAML** が必要です（PowerShell では `ConvertFrom-Yaml` が利用可能な場合も使用可能）。

PyYAML は `specify` CLI に同梱され、通常は同じ `python3` インタープリタ経由で利用できます。フックが「PyYAML is required … not available in the current Python environment」と報告する場合、システムの `python3` が Spec Kit のインストールに使ったものと異なります。解決方法:

```bash
pip install pyyaml
# または Spec Kit が使用する特定のインタープリタを指定:
/path/to/speckit-python -m pip install pyyaml
```

## 無効化

```bash
specify extension disable agent-context
```

無効化すると、Spec Kit はコンテキストファイルの作成・更新・削除をスキップします（ゲートは `upsert_context_section()` と `remove_context_section()` 内にあります）。
