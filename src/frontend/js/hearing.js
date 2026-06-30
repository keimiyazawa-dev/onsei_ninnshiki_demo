(function () {
  "use strict";

  const HEARING_CHAR_THRESHOLD = 20;
  const HEARING_TIME_THRESHOLD_MS = 800;
  const HEARING_CHECK_TIMEOUT_MS = 25000;

  let elements = {};
  let items = [];
  let lastCheckedTextLength = 0;
  let debounceTimer = null;
  let abortController = null;
  let requestSeq = 0;
  let activeChecks = 0;
  let customerType = "";
  let caseType = "";
  let templateReady = false;

  function init(config) {
    elements = config.elements;
  }

  function reset() {
    items = [];
    lastCheckedTextLength = 0;
    templateReady = false;
    activeChecks = 0;
    clearTimer();
    abortPending();
    setLoading(false);
    customerType = "";
    caseType = "";
    render();
  }

  function loadTemplate(nextCustomerType, nextCaseType) {
    abortPending();
    activeChecks = 0;
    setLoading(false);
    clearTimer();

    customerType = nextCustomerType;
    caseType = nextCaseType;
    lastCheckedTextLength = 0;
    templateReady = false;

    if (!customerType || !caseType) {
      items = [];
      render();
      return;
    }

    if (!window.HearingItems) {
      items = [];
      render();
      return;
    }

    items = window.HearingItems.getTemplate(customerType, caseType).map((item) => ({
      id: item.id,
      label: item.label,
      completed: false,
      capturedValue: null,
    }));
    templateReady = items.length > 0;
    render();
  }

  function scheduleUpdate(conversationText, immediate) {
    if (!templateReady || !customerType || !caseType || !conversationText.trim()) {
      return;
    }

    if (immediate) {
      clearTimer();
      tryTriggerUpdate(conversationText, true);
      return;
    }

    const charDelta = conversationText.length - lastCheckedTextLength;
    if (charDelta >= HEARING_CHAR_THRESHOLD) {
      tryTriggerUpdate(conversationText, false);
      return;
    }

    clearTimer();
    debounceTimer = setTimeout(() => {
      tryTriggerUpdate(conversationText, true);
    }, HEARING_TIME_THRESHOLD_MS);
  }

  function tryTriggerUpdate(conversationText, forceByTime) {
    const text = conversationText.trim();
    if (!text || !templateReady || items.length === 0) {
      return;
    }

    const charDelta = conversationText.length - lastCheckedTextLength;
    if (!forceByTime && charDelta < HEARING_CHAR_THRESHOLD) {
      return;
    }

    requestCheck(text);
  }

  async function requestCheck(conversationText) {
    if (!templateReady || items.length === 0) {
      return;
    }

    abortPending();
    abortController = new AbortController();
    const timeoutId = setTimeout(() => {
      abortController.abort();
    }, HEARING_CHECK_TIMEOUT_MS);

    const currentSeq = ++requestSeq;
    activeChecks += 1;
    setLoading(true);

    try {
      const data = await window.ApiClient.fetchHearingCheck(conversationText, {
        customerType,
        caseType,
        signal: abortController.signal,
      });

      if (currentSeq !== requestSeq) {
        return;
      }

      mergeResults(data.items || []);
      lastCheckedTextLength = conversationText.length;
      render();
    } catch (error) {
      if (error.name === "AbortError") {
        return;
      }
    } finally {
      clearTimeout(timeoutId);
      activeChecks = Math.max(0, activeChecks - 1);
      if (activeChecks === 0) {
        setLoading(false);
      }
    }
  }

  function mergeResults(results) {
    const resultMap = new Map(results.map((item) => [item.id, item]));
    items = items.map((item) => {
      const next = resultMap.get(item.id);
      if (!next) {
        return item;
      }
      if (next.completed) {
        return {
          ...item,
          completed: true,
          capturedValue: next.capturedValue || item.capturedValue,
        };
      }
      return item;
    });
  }

  function render() {
    if (!elements.hearingContent) {
      return;
    }

    const completedCount = items.filter((item) => item.completed).length;
    const totalCount = items.length;

    if (elements.hearingProgress) {
      elements.hearingProgress.textContent =
        totalCount > 0 ? `${completedCount} / ${totalCount} 確認済み` : "—";
    }

    elements.hearingContent.replaceChildren();

    if (!customerType || !caseType) {
      appendPlaceholder("商談設定で顧客区分と案件種別を選択してください。");
      return;
    }

    if (totalCount === 0) {
      appendPlaceholder("確認項目を取得できませんでした。設定を見直してください。");
      return;
    }

    const list = document.createElement("ul");
    list.className = "hearing-list";
    list.setAttribute("aria-label", "ヒアリング確認項目");

    items.forEach((item) => {
      list.appendChild(createItemElement(item));
    });

    elements.hearingContent.appendChild(list);
  }

  function createItemElement(item) {
    const li = document.createElement("li");
    li.className = "hearing-item";
    li.classList.toggle("hearing-item-completed", item.completed);
    li.dataset.itemId = item.id;

    const status = document.createElement("span");
    status.className = "hearing-item-status";
    status.setAttribute("aria-hidden", "true");
    status.textContent = item.completed ? "✓" : "○";

    const body = document.createElement("div");
    body.className = "hearing-item-body";

    const label = document.createElement("p");
    label.className = "hearing-item-label";
    label.textContent = item.label;

    const value = document.createElement("p");
    value.className = "hearing-item-value";
    if (item.completed && item.capturedValue) {
      value.textContent = item.capturedValue;
    } else if (item.completed) {
      value.textContent = "ヒアリング済み";
      value.classList.add("hearing-item-value-muted");
    } else {
      value.textContent = "未確認";
      value.classList.add("hearing-item-value-pending");
    }

    body.appendChild(label);
    body.appendChild(value);
    li.appendChild(status);
    li.appendChild(body);
    return li;
  }

  function appendPlaceholder(text) {
    const placeholder = document.createElement("p");
    placeholder.className = "placeholder-text";
    placeholder.textContent = text;
    elements.hearingContent.appendChild(placeholder);
  }

  function setLoading(loading) {
    if (elements.hearingLoading) {
      elements.hearingLoading.hidden = !loading;
    }
  }

  function clearTimer() {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  }

  function abortPending() {
    if (abortController) {
      abortController.abort();
      abortController = null;
    }
  }

  function getProgress() {
    const completedCount = items.filter((item) => item.completed).length;
    return {
      completed: completedCount,
      total: items.length,
    };
  }

  window.HearingModule = {
    init,
    reset,
    loadTemplate,
    scheduleUpdate,
    getProgress,
  };
})();
