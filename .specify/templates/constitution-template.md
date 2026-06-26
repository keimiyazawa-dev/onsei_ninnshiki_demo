# [PROJECT_NAME] 憲法
<!-- 例: Spec 憲法、TaskFlow 憲法 など -->

## 基本原則

### [PRINCIPLE_1_NAME]
<!-- 例: I. ライブラリ優先 -->
[PRINCIPLE_1_DESCRIPTION]
<!-- 例: すべての機能は独立したライブラリから始める。ライブラリは自己完結し、単体テスト可能で、文書化されていること。明確な目的が必要 — 組織目的のみのライブラリは不可 -->

### [PRINCIPLE_2_NAME]
<!-- 例: II. CLI インターフェース -->
[PRINCIPLE_2_DESCRIPTION]
<!-- 例: すべてのライブラリは CLI 経由で機能を公開する。テキスト入出力プロトコル: stdin/args → stdout、エラー → stderr。JSON と人間可読形式の両方をサポート -->

### [PRINCIPLE_3_NAME]
<!-- 例: III. テストファースト（非交渉） -->
[PRINCIPLE_3_DESCRIPTION]
<!-- 例: TDD 必須: テスト作成 → ユーザー承認 → テスト失敗 → 実装。Red-Green-Refactor サイクルを厳守 -->

### [PRINCIPLE_4_NAME]
<!-- 例: IV. 統合テスト -->
[PRINCIPLE_4_DESCRIPTION]
<!-- 例: 統合テストが必要な領域: 新規ライブラリの契約テスト、契約変更、サービス間通信、共有スキーマ -->

### [PRINCIPLE_5_NAME]
<!-- 例: V. 可観測性、VI. バージョニングと破壊的変更、VII. シンプルさ -->
[PRINCIPLE_5_DESCRIPTION]
<!-- 例: テキスト I/O でデバッグ容易性を確保。構造化ログ必須。または: MAJOR.MINOR.BUILD 形式。または: シンプルに始め、YAGNI 原則 -->

## [SECTION_2_NAME]
<!-- 例: 追加制約、セキュリティ要件、パフォーマンス基準 など -->

[SECTION_2_CONTENT]
<!-- 例: 技術スタック要件、コンプライアンス基準、デプロイポリシー など -->

## [SECTION_3_NAME]
<!-- 例: 開発ワークフロー、レビュープロセス、品質ゲート など -->

[SECTION_3_CONTENT]
<!-- 例: コードレビュー要件、テストゲート、デプロイ承認プロセス など -->

## ガバナンス
<!-- 例: 憲法は他のすべての慣行に優先する。改正には文書化、承認、移行計画が必要 -->

[GOVERNANCE_RULES]
<!-- 例: すべての PR/レビューでコンプライアンスを検証すること。複雑性は正当化が必要。[GUIDANCE_FILE] をランタイム開発ガイダンスに使用 -->

**バージョン**: [CONSTITUTION_VERSION] | **制定日**: [RATIFICATION_DATE] | **最終改正日**: [LAST_AMENDED_DATE]
<!-- 例: Version: 2.1.1 | Ratified: 2025-06-13 | Last Amended: 2025-07-16 -->
