# 実装計画: [機能名]

**ブランチ**: `[###-feature-name]` | **日付**: [DATE] | **仕様**: [link]

**入力**: `/specs/[###-feature-name]/spec.md` の機能仕様

**注記**: このテンプレートは `/speckit-plan` コマンドにより記入されます。実行ワークフローは `.specify/templates/plan-template.md` を参照。

## 概要

[機能仕様から抽出: 主要要件 + 調査からの技術アプローチ]

## 技術コンテキスト

<!--
  対応必須: このセクションの内容をプロジェクトの技術詳細に置き換えること。
  ここに示す構造は、反復プロセスを導くための助言として提示されている。
-->

**言語/バージョン**: [例: Python 3.11, Swift 5.9, Rust 1.75 または 要明確化]

**主要依存関係**: [例: FastAPI, UIKit, LLVM または 要明確化]

**ストレージ**: [該当する場合、例: PostgreSQL, CoreData, ファイル または N/A]

**テスト**: [例: pytest, XCTest, cargo test または 要明確化]

**ターゲットプラットフォーム**: [例: Linux サーバー, iOS 15+, WASM または 要明確化]

**プロジェクト種別**: [例: library/cli/web-service/mobile-app/compiler/desktop-app または 要明確化]

**パフォーマンス目標**: [ドメイン固有、例: 1000 req/s, 10k lines/sec, 60 fps または 要明確化]

**制約**: [ドメイン固有、例: p95 <200ms, メモリ <100MB, オフライン対応 または 要明確化]

**規模/スコープ**: [ドメイン固有、例: 1万ユーザー, 100万 LOC, 50画面 または 要明確化]

## 憲法チェック

*ゲート: Phase 0 調査の前に合格必須。Phase 1 設計後に再チェック。*

[憲法ファイルに基づいて決定されるゲート]

## プロジェクト構成

### ドキュメント（本機能）

```text
specs/[###-feature]/
├── plan.md              # 本ファイル（/speckit-plan コマンドの出力）
├── research.md          # Phase 0 の出力（/speckit-plan コマンド）
├── data-model.md        # Phase 1 の出力（/speckit-plan コマンド）
├── quickstart.md        # Phase 1 の出力（/speckit-plan コマンド）
├── contracts/           # Phase 1 の出力（/speckit-plan コマンド）
└── tasks.md             # Phase 2 の出力（/speckit-tasks コマンド — /speckit-plan では作成しない）
```

### ソースコード（リポジトリルート）
<!--
  対応必須: 以下のプレースホルダーツリーを本機能の具体的な構成に置き換えること。
  未使用のオプションは削除し、選択した構成を実際のパスで展開する
  （例: apps/admin, packages/something）。成果物の plan には Option ラベルを含めない。
-->

```text
# [未使用なら削除] オプション 1: 単一プロジェクト（デフォルト）
src/
├── models/
├── services/
├── cli/
└── lib/

tests/
├── contract/
├── integration/
└── unit/

# [未使用なら削除] オプション 2: Web アプリケーション（「frontend」+「backend」検出時）
backend/
├── src/
│   ├── models/
│   ├── services/
│   └── api/
└── tests/

frontend/
├── src/
│   ├── components/
│   ├── pages/
│   └── services/
└── tests/

# [未使用なら削除] オプション 3: モバイル + API（「iOS/Android」検出時）
api/
└── [上記 backend と同様]

ios/ または android/
└── [プラットフォーム固有の構成: 機能モジュール、UI フロー、プラットフォームテスト]
```

**構成の決定**: [選択した構成を文書化し、上記の実際のディレクトリを参照]

## 複雑性の追跡

> **憲法チェックに正当化が必要な違反がある場合のみ記入**

| 違反 | 必要な理由 | より単純な代替を却下した理由 |
|------|-----------|---------------------------|
| [例: 4つ目のプロジェクト] | [現在の必要性] | [3プロジェクトでは不十分な理由] |
| [例: Repository パターン] | [具体的な問題] | [直接 DB アクセスでは不十分な理由] |
