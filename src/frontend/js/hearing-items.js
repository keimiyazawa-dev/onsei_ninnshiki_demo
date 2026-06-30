(function () {
  "use strict";

  const CUSTOMER_BASE_ITEMS = {
    新規顧客: [
      { id: "new-id-verify", label: "本人確認（身分証・住所等）" },
      { id: "new-visit-purpose", label: "来店目的・相談のきっかけ" },
    ],
    既存顧客: [
      { id: "existing-purpose", label: "ご来店目的・相談内容" },
      { id: "existing-needs", label: "直近の資産状況・ニーズ" },
    ],
  };

  const CASE_ITEMS = {
    "普通預金・当座預金": [
      { id: "deposit-purpose", label: "口座開設・利用目的" },
      { id: "deposit-transaction", label: "想定入出金・取引頻度" },
    ],
    定期預金: [
      { id: "td-amount", label: "預入予定額" },
      { id: "td-period", label: "預入期間・満期後の予定" },
      { id: "td-purpose", label: "資金の使途・目的" },
    ],
    外貨預金: [
      { id: "fx-currency", label: "対象通貨・保有目的" },
      { id: "fx-period", label: "運用・保有期間" },
      { id: "fx-risk", label: "為替リスクの理解確認" },
    ],
    "投資信託・ファンド": [
      { id: "inv-purpose", label: "投資目的・運用方針" },
      { id: "inv-period", label: "投資可能期間" },
      { id: "inv-risk", label: "リスク許容度・元本割れの理解" },
      { id: "inv-experience", label: "投資経験の有無" },
    ],
    "NISA・つみたてNISA": [
      { id: "nisa-purpose", label: "NISA利用目的・枠の使い方" },
      { id: "nisa-period", label: "積立・運用期間" },
      { id: "nisa-amount", label: "積立予定額" },
    ],
    "国債・個人向け国債": [
      { id: "bond-purpose", label: "購入目的・資金の性格" },
      { id: "bond-period", label: "保有期間・満期の予定" },
      { id: "bond-amount", label: "購入予定額" },
    ],
    住宅ローン: [
      { id: "loan-property", label: "物件の有無・購入時期" },
      { id: "loan-income", label: "年収・勤続年数・雇用形態" },
      { id: "loan-down", label: "自己資金・頭金の準備状況" },
      { id: "loan-repayment", label: "返済計画・月々返済の希望" },
    ],
    "カードローン・フリーローン": [
      { id: "card-purpose", label: "借入目的・資金使途" },
      { id: "card-amount", label: "借入希望額・期間" },
      { id: "card-repayment", label: "返済能力・収入状況" },
    ],
    事業性融資: [
      { id: "biz-purpose", label: "融資目的・資金使途" },
      { id: "biz-performance", label: "事業内容・業績状況" },
      { id: "biz-repayment", label: "返済原資・計画" },
    ],
    生命保険: [
      { id: "life-purpose", label: "加入目的（死亡保障・老後等）" },
      { id: "life-family", label: "家族構成・扶養状況" },
      { id: "life-budget", label: "保険料の予算・負担感" },
    ],
    損害保険: [
      { id: "nonlife-target", label: "補償対象（自動車・火災等）" },
      { id: "nonlife-coverage", label: "希望補償内容・金額" },
      { id: "nonlife-current", label: "現在の加入状況" },
    ],
    "相続・贈与": [
      { id: "inherit-assets", label: "相続財産・資産の概要" },
      { id: "inherit-family", label: "相続人・家族関係" },
      { id: "inherit-intent", label: "相続人の意向・課題" },
    ],
    "事業承継・M&A": [
      { id: "succession-stage", label: "承継時期・現状の課題" },
      { id: "succession-structure", label: "事業・株主構成" },
      { id: "succession-plan", label: "承継方針・希望" },
    ],
    "法人口座・決済": [
      { id: "corp-profile", label: "法人概要・事業内容" },
      { id: "corp-account", label: "口座開設目的・取引予定" },
      { id: "corp-representative", label: "代表者・実質的支配者の確認" },
    ],
    "事業者向け融資・支援": [
      { id: "biz-support-needs", label: "支援・融資のニーズ" },
      { id: "biz-support-status", label: "事業計画・資金繰り状況" },
    ],
    "各種手続き・照会": [
      { id: "procedure-type", label: "手続き・照会の内容" },
      { id: "procedure-docs", label: "必要書類・印鑑の確認" },
    ],
    その他: [
      { id: "other-topic", label: "相談内容・お客様の課題" },
      { id: "other-next", label: "次のステップ・フォロー予定" },
    ],
  };

  function getTemplate(customerType, caseType) {
    const base = CUSTOMER_BASE_ITEMS[customerType] || [];
    const caseItems = CASE_ITEMS[caseType] || CASE_ITEMS["その他"];
    const seen = new Set();
    const items = [];

    for (const item of [...base, ...caseItems]) {
      if (seen.has(item.id)) {
        continue;
      }
      seen.add(item.id);
      items.push({ id: item.id, label: item.label });
    }

    return items;
  }

  window.HearingItems = {
    getTemplate,
  };
})();
