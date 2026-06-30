(function () {
  "use strict";

  async function fetchAdvice(conversationText, sessionId, options = {}) {
    const body = {
      conversationText,
      sessionId: sessionId || undefined,
    };

    if (options.meetingContext) {
      const context = {};
      if (options.meetingContext.customerType) {
        context.customerType = options.meetingContext.customerType;
      }
      if (options.meetingContext.customerName) {
        context.customerName = options.meetingContext.customerName;
      }
      if (options.meetingContext.meetingTitle) {
        context.meetingTitle = options.meetingContext.meetingTitle;
      }
      if (options.meetingContext.caseType) {
        context.caseType = options.meetingContext.caseType;
      }
      if (Object.keys(context).length > 0) {
        body.meetingContext = context;
      }
    }

    const response = await fetch("/api/advice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: options.signal,
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch (_error) {
      payload = null;
    }

    if (!response.ok) {
      const message =
        payload?.message ||
        payload?.detail?.message ||
        "アドバイスを取得できませんでした。";
      throw new Error(message);
    }

    return payload;
  }

  async function fetchHearingTemplate(customerType, caseType) {
    const params = new URLSearchParams({
      customerType,
      caseType,
    });
    const response = await fetch(`/api/hearing/template?${params.toString()}`);

    let payload = null;
    try {
      payload = await response.json();
    } catch (_error) {
      payload = null;
    }

    if (!response.ok) {
      const message =
        payload?.message ||
        payload?.detail?.message ||
        "確認項目を取得できませんでした。";
      throw new Error(message);
    }

    return payload;
  }

  async function fetchHearingCheck(conversationText, options = {}) {
    const response = await fetch("/api/hearing/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversationText,
        customerType: options.customerType,
        caseType: options.caseType,
      }),
      signal: options.signal,
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch (_error) {
      payload = null;
    }

    if (!response.ok) {
      const message =
        payload?.message ||
        payload?.detail?.message ||
        "ヒアリング確認を実行できませんでした。";
      throw new Error(message);
    }

    return payload;
  }

  async function fetchMinutes(body) {
    const response = await fetch("/api/minutes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch (_error) {
      payload = null;
    }

    if (!response.ok) {
      const message =
        payload?.message ||
        payload?.detail?.message ||
        "議事録を取得できませんでした。";
      throw new Error(message);
    }

    return payload;
  }

  window.ApiClient = {
    fetchAdvice,
    fetchHearingTemplate,
    fetchHearingCheck,
    fetchMinutes,
  };
})();
