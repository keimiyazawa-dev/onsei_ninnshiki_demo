(function () {
  "use strict";

  async function fetchAdvice(conversationText, sessionId, options = {}) {
    const response = await fetch("/api/advice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversationText,
        sessionId: sessionId || undefined,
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
        "アドバイスを取得できませんでした。";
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
    fetchMinutes,
  };
})();
