(function () {
  "use strict";

  const SessionStatus = {
    IDLE: "idle",
    ACTIVE: "active",
    ENDED: "ended",
  };

  const STATUS_LABELS = {
    [SessionStatus.IDLE]: "待機中",
    [SessionStatus.ACTIVE]: "進行中",
    [SessionStatus.ENDED]: "終了",
  };

  const CATEGORY_LABELS = {
    concern_response: "懸念への返答",
    product_feature: "商品の特徴",
    competitor_comparison: "競合比較",
  };

  const ADVICE_CHAR_THRESHOLD = 15;
  const ADVICE_TIME_THRESHOLD_MS = 500;
  const ADVICE_CONTEXT_MAX_CHARS = 600;
  const CURRENT_VIEW = "current";

  const elements = {
    btnStart: document.getElementById("btn-start"),
    btnReset: document.getElementById("btn-reset"),
    btnEnd: document.getElementById("btn-end"),
    btnPresentation: document.getElementById("btn-presentation"),
    btnMinutesList: document.getElementById("btn-minutes-list"),
    minutesBadge: document.getElementById("minutes-badge"),
    inputMeetingTitle: document.getElementById("input-meeting-title"),
    inputCustomerName: document.getElementById("input-customer-name"),
    statTimer: document.getElementById("stat-timer"),
    statUtterances: document.getElementById("stat-utterances"),
    statThreads: document.getElementById("stat-threads"),
    statAdvices: document.getElementById("stat-advices"),
    sessionStatus: document.getElementById("session-status"),
    conversationContent: document.getElementById("conversation-content"),
    adviceContent: document.getElementById("advice-content"),
    adviceLoading: document.getElementById("advice-loading"),
    micStatus: document.getElementById("mic-status"),
    errorBanner: document.getElementById("error-banner"),
    threadTabs: document.getElementById("thread-tabs"),
    threadViewBadge: document.getElementById("thread-view-badge"),
    minutesGenerating: document.getElementById("minutes-generating"),
    endSummary: document.getElementById("end-summary"),
    endSummaryTitle: document.getElementById("end-summary-title"),
    endSummaryMeta: document.getElementById("end-summary-meta"),
    endSummarySummary: document.getElementById("end-summary-summary"),
    endSummaryTopics: document.getElementById("end-summary-topics"),
    btnViewLatestMinutes: document.getElementById("btn-view-latest-minutes"),
    btnMinutesListSummary: document.getElementById("btn-minutes-list-summary"),
    minutesModal: document.getElementById("minutes-modal"),
    minutesModalBackdrop: document.getElementById("minutes-modal-backdrop"),
    minutesModalClose: document.getElementById("minutes-modal-close"),
    minutesModalTitle: document.getElementById("minutes-modal-title"),
    minutesListView: document.getElementById("minutes-list-view"),
    minutesDetailView: document.getElementById("minutes-detail-view"),
    minutesList: document.getElementById("minutes-list"),
    minutesListBack: document.getElementById("minutes-list-back"),
    minutesDownload: document.getElementById("minutes-download"),
    minutesPrint: document.getElementById("minutes-print"),
  };

  let session = createSession(SessionStatus.IDLE);
  let recognizer = null;
  let interimElement = null;
  let utteranceCounter = 0;
  let lastFetchedTextLength = 0;
  let adviceDebounceTimer = null;
  let adviceAbortController = null;
  let adviceRequestSeq = 0;
  let lastAdviceResponse = { advices: [], processingNote: null };
  let threads = [];
  let activeView = CURRENT_VIEW;
  let sessionStartedAt = null;
  let sessionEndedAt = null;
  let timerInterval = null;
  let elapsedSeconds = 0;
  let isPresentationMode = false;

  function createSession(status) {
    return {
      id: status === SessionStatus.IDLE ? null : crypto.randomUUID(),
      status,
      utterances: [],
    };
  }

  function init() {
    if (!window.SpeechModule.isSupported()) {
      showError(window.SpeechModule.getUnsupportedMessage());
      elements.btnStart.disabled = true;
    }

    window.MinutesModule.init({ elements });

    elements.btnStart.addEventListener("click", handleStart);
    elements.btnReset.addEventListener("click", handleReset);
    elements.btnEnd.addEventListener("click", handleEnd);
    elements.btnPresentation.addEventListener("click", togglePresentationMode);
    elements.btnMinutesListSummary.addEventListener("click", () => {
      window.MinutesModule.openListModal();
    });
    elements.threadTabs.addEventListener("click", handleThreadTabClick);
    updateUi();
    updateStats();
  }

  function handleStart() {
    clearError();

    if (session.status === SessionStatus.ACTIVE) {
      return;
    }

    session = createSession(SessionStatus.ACTIVE);
    threads = [];
    activeView = CURRENT_VIEW;
    lastFetchedTextLength = 0;
    lastAdviceResponse = { advices: [], processingNote: null };
    sessionStartedAt = new Date();
    sessionEndedAt = null;
    elapsedSeconds = 0;
    window.MinutesModule.hideEndSummary();
    clearConversationPanel();
    clearAdvicePanel();
    renderThreadTabs();
    startTimer();
    updateUi();
    updateStats();
    startRecognition();
  }

  function handleReset() {
    if (session.status !== SessionStatus.ACTIVE) {
      return;
    }

    if (session.utterances.length === 0 && !interimElement) {
      return;
    }

    clearError();
    saveCurrentAsThread();
    clearCurrentConversation();
    activeView = CURRENT_VIEW;
    renderThreadTabs();
    renderCurrentView();
    updateUi();
    updateStats();
  }

  async function handleEnd() {
    if (session.status !== SessionStatus.ACTIVE) {
      return;
    }

    stopRecognition();
    clearAdviceTimer();
    removeInterimElement();

    if (session.utterances.length > 0) {
      saveCurrentAsThread();
    }

    session.status = SessionStatus.ENDED;
    sessionEndedAt = new Date();
    stopTimer();

    const threadsSnapshot = threads.map((thread) => ({
      label: thread.label,
      utterances: thread.utterances.map((utterance) => ({ ...utterance })),
      advices: thread.advices.map((advice) => ({ ...advice })),
    }));

    session.utterances = [];
    lastFetchedTextLength = 0;
    lastAdviceResponse = { advices: [], processingNote: null };
    activeView = threads.length > 0 ? threads[threads.length - 1].id : CURRENT_VIEW;
    showAdviceLoading(false);
    renderThreadTabs();
    renderCurrentView();
    updateUi();
    updateStats();
    elements.micStatus.textContent = "マイク: 停止";

    if (threadsSnapshot.length > 0) {
      await window.MinutesModule.archiveMeeting(buildMinutesPayload(threadsSnapshot));
    }
  }

  function saveCurrentAsThread() {
    if (session.utterances.length === 0) {
      return;
    }

    const threadNumber = threads.length + 1;
    threads.push({
      id: `thread-${threadNumber}`,
      label: `スレッド ${threadNumber}`,
      utterances: session.utterances.map((utterance) => ({
        ...utterance,
        timestamp: new Date(utterance.timestamp),
      })),
      advices: lastAdviceResponse.advices.map((advice) => ({ ...advice })),
      processingNote: lastAdviceResponse.processingNote,
      savedAt: new Date(),
    });
  }

  function clearCurrentConversation() {
    session.utterances = [];
    lastFetchedTextLength = 0;
    lastAdviceResponse = { advices: [], processingNote: null };
    removeInterimElement();
    clearAdviceTimer();
    clearConversationPanel();
    clearAdvicePanel();
  }

  function clearConversationPanel() {
    elements.conversationContent.innerHTML =
      '<p class="placeholder-text">商談を開始すると、ここに文字起こしが表示されます。</p>';
  }

  function handleThreadTabClick(event) {
    const button = event.target.closest("[data-view-id]");
    if (!button) {
      return;
    }

    switchView(button.dataset.viewId);
  }

  function switchView(viewId) {
    if (activeView === viewId) {
      return;
    }

    const wasReviewingPast = activeView !== CURRENT_VIEW;
    if (wasReviewingPast && viewId === CURRENT_VIEW) {
      removeInterimElement();
    }

    activeView = viewId;
    renderThreadTabs();
    renderCurrentView();
    updateUi();

    if (
      wasReviewingPast &&
      viewId === CURRENT_VIEW &&
      session.status === SessionStatus.ACTIVE &&
      session.utterances.length > 0
    ) {
      scheduleAdviceUpdate();
    }
  }

  function renderThreadTabs() {
    if (threads.length === 0 && session.status !== SessionStatus.ENDED) {
      elements.threadTabs.hidden = true;
      elements.threadTabs.innerHTML = "";
      return;
    }

    elements.threadTabs.hidden = false;
    elements.threadTabs.innerHTML = "";

    if (session.status === SessionStatus.ACTIVE) {
      elements.threadTabs.appendChild(createThreadTab("現在の会話", CURRENT_VIEW));
    }

    threads.forEach((thread) => {
      elements.threadTabs.appendChild(createThreadTab(thread.label, thread.id));
    });
  }

  function createThreadTab(label, viewId) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "thread-tab";
    button.dataset.viewId = viewId;
    button.textContent = label;
    button.setAttribute("aria-pressed", String(activeView === viewId));
    if (activeView === viewId) {
      button.classList.add("thread-tab-active");
    }
    return button;
  }

  function renderCurrentView() {
    if (activeView === CURRENT_VIEW) {
      renderLiveConversation();
      renderAdviceCards(
        lastAdviceResponse.advices,
        lastAdviceResponse.processingNote
      );
      elements.threadViewBadge.hidden = true;
      return;
    }

    const thread = threads.find((item) => item.id === activeView);
    if (!thread) {
      activeView = CURRENT_VIEW;
      renderCurrentView();
      return;
    }

    renderThreadConversation(thread);
    renderAdviceCards(thread.advices, thread.processingNote);
    elements.threadViewBadge.hidden = false;
  }

  function renderLiveConversation() {
    elements.conversationContent.innerHTML = "";

    if (session.utterances.length === 0) {
      const placeholder = document.createElement("p");
      placeholder.className = "placeholder-text";
      placeholder.textContent =
        session.status === SessionStatus.ACTIVE
          ? "会話をリセットしました。新しい会話がここに表示されます。"
          : "商談を開始すると、ここに文字起こしが表示されます。";
      elements.conversationContent.appendChild(placeholder);
      return;
    }

    session.utterances.forEach((utterance) => {
      elements.conversationContent.appendChild(createUtteranceElement(utterance));
    });

    if (interimElement) {
      elements.conversationContent.appendChild(interimElement);
    }

    scrollConversationToBottom();
  }

  function renderThreadConversation(thread) {
    elements.conversationContent.innerHTML = "";

    const meta = document.createElement("p");
    meta.className = "thread-meta";
    meta.textContent = `保存日時: ${formatTimestamp(thread.savedAt)}`;
    elements.conversationContent.appendChild(meta);

    thread.utterances.forEach((utterance) => {
      elements.conversationContent.appendChild(createUtteranceElement(utterance));
    });

    scrollConversationToBottom();
  }

  function createUtteranceElement(utterance) {
    const item = document.createElement("p");
    item.className = "utterance utterance-final";
    item.dataset.utteranceId = utterance.id;
    item.textContent = utterance.text;
    return item;
  }

  function formatTimestamp(date) {
    return date.toLocaleString("ja-JP", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function startRecognition() {
    if (!window.SpeechModule.isSupported()) {
      showError(window.SpeechModule.getUnsupportedMessage());
      session.status = SessionStatus.IDLE;
      updateUi();
      return;
    }

    try {
      recognizer = window.SpeechModule.createRecognizer({
        onResult: handleSpeechResult,
        onError: handleSpeechError,
        onEnd: handleSpeechEnd,
      });
      recognizer.start();
      elements.micStatus.textContent = "マイク: 使用中";
    } catch (error) {
      showError(error.message);
      session.status = SessionStatus.IDLE;
      updateUi();
    }
  }

  function stopRecognition() {
    if (recognizer) {
      recognizer.stop();
      recognizer = null;
    }
  }

  function handleSpeechResult({ text, isFinal }) {
    if (session.status !== SessionStatus.ACTIVE) {
      return;
    }

    if (isFinal) {
      appendFinalUtterance(text);
      return;
    }

    if (activeView === CURRENT_VIEW) {
      showInterimUtterance(text);
    }
  }

  function handleSpeechError(errorCode) {
    if (session.status !== SessionStatus.ACTIVE) {
      return;
    }

    const message = window.SpeechModule.mapErrorMessage(errorCode);
    showError(message);

    if (errorCode === "not-allowed" || errorCode === "service-not-allowed") {
      stopRecognition();
      session.status = SessionStatus.IDLE;
      removeInterimElement();
      clearAdviceTimer();
      updateUi();
      elements.micStatus.textContent = "マイク: 未許可";
    }
  }

  function handleSpeechEnd() {
    if (session.status === SessionStatus.ACTIVE && recognizer) {
      elements.micStatus.textContent = "マイク: 使用中";
      return;
    }
    elements.micStatus.textContent = "マイク: 停止";
  }

  function appendFinalUtterance(text) {
    removeInterimElement();
    if (activeView === CURRENT_VIEW) {
      removeConversationPlaceholder();
    }

    utteranceCounter += 1;
    const utterance = {
      id: `utt-${utteranceCounter}`,
      text,
      isFinal: true,
      timestamp: new Date(),
    };
    session.utterances.push(utterance);

    if (activeView === CURRENT_VIEW) {
      const item = createUtteranceElement(utterance);
      elements.conversationContent.appendChild(item);
      scrollConversationToBottom();
    }

    scheduleAdviceUpdate(true);
    updateUi();
    updateStats();
  }

  function getConversationText() {
    return session.utterances.map((utterance) => utterance.text).join("\n");
  }

  function getAdviceContextText() {
    const full = getConversationText();
    if (full.length <= ADVICE_CONTEXT_MAX_CHARS) {
      return full;
    }
    return full.slice(-ADVICE_CONTEXT_MAX_CHARS);
  }

  function scheduleAdviceUpdate(immediate) {
    if (session.status !== SessionStatus.ACTIVE || activeView !== CURRENT_VIEW) {
      return;
    }

    if (immediate) {
      clearAdviceTimer();
      tryTriggerAdviceUpdate(true);
      return;
    }

    const text = getConversationText();
    const charDelta = text.length - lastFetchedTextLength;
    if (charDelta >= ADVICE_CHAR_THRESHOLD) {
      tryTriggerAdviceUpdate(false);
      return;
    }

    clearAdviceTimer();
    adviceDebounceTimer = setTimeout(() => {
      tryTriggerAdviceUpdate(true);
    }, ADVICE_TIME_THRESHOLD_MS);
  }

  function tryTriggerAdviceUpdate(forceByTime) {
    if (session.status !== SessionStatus.ACTIVE || activeView !== CURRENT_VIEW) {
      return;
    }

    const text = getAdviceContextText().trim();
    if (!text) {
      return;
    }

    const charDelta = getConversationText().length - lastFetchedTextLength;
    if (!forceByTime && charDelta < ADVICE_CHAR_THRESHOLD) {
      return;
    }

    requestAdvice(text);
  }

  async function requestAdvice(conversationText) {
    if (adviceAbortController) {
      adviceAbortController.abort();
    }

    adviceAbortController = new AbortController();
    const requestSeq = ++adviceRequestSeq;
    showAdviceLoading(true);

    try {
      const data = await window.ApiClient.fetchAdvice(conversationText, session.id, {
        signal: adviceAbortController.signal,
      });
      if (requestSeq !== adviceRequestSeq) {
        return;
      }
      lastAdviceResponse = {
        advices: data.advices || [],
        processingNote: data.processingNote || null,
      };
      if (activeView === CURRENT_VIEW) {
        renderAdviceCards(lastAdviceResponse.advices, lastAdviceResponse.processingNote);
      }
      lastFetchedTextLength = getConversationText().length;
      updateStats();
    } catch (error) {
      if (error.name === "AbortError") {
        return;
      }
      showError(error.message);
    } finally {
      if (requestSeq === adviceRequestSeq) {
        showAdviceLoading(false);
      }
    }
  }

  function renderAdviceCards(advices, processingNote) {
    removeAdvicePlaceholder();
    elements.adviceContent.innerHTML = "";

    if (processingNote) {
      const note = document.createElement("p");
      note.className = "advice-note";
      note.textContent = processingNote;
      elements.adviceContent.appendChild(note);
    }

    if (!advices.length) {
      if (!processingNote) {
        const empty = document.createElement("p");
        empty.className = "placeholder-text";
        empty.textContent = "該当するアドバイスはまだありません。";
        elements.adviceContent.appendChild(empty);
      }
      return;
    }

    advices.forEach((advice) => {
      elements.adviceContent.appendChild(createAdviceCard(advice));
    });
  }

  function createAdviceCard(advice) {
    const card = document.createElement("article");
    card.className = "advice-card";
    if (advice.confidence === "low") {
      card.classList.add("advice-card-low");
    }

    const badge = document.createElement("span");
    badge.className = `advice-badge advice-badge-${advice.category}`;
    badge.textContent = CATEGORY_LABELS[advice.category] || advice.category;

    const title = document.createElement("h3");
    title.className = "advice-card-title";
    title.textContent = advice.title;

    const body = document.createElement("p");
    body.className = "advice-card-body";
    body.textContent = advice.body;

    card.appendChild(badge);
    card.appendChild(title);
    card.appendChild(body);

    if (advice.sources && advice.sources.length) {
      const sources = document.createElement("p");
      sources.className = "advice-card-sources";
      sources.textContent = `参照: ${advice.sources.join(", ")}`;
      card.appendChild(sources);
    } else if (advice.confidence === "low") {
      const sources = document.createElement("p");
      sources.className = "advice-card-sources advice-card-sources-missing";
      sources.textContent = "根拠情報が不足しています";
      card.appendChild(sources);
    }

    return card;
  }

  function clearAdvicePanel() {
    elements.adviceContent.innerHTML =
      '<p class="placeholder-text">会話に応じてアドバイスが表示されます。</p>';
  }

  function showAdviceLoading(isLoading) {
    if (activeView !== CURRENT_VIEW) {
      elements.adviceLoading.hidden = true;
      return;
    }
    elements.adviceLoading.hidden = !isLoading;
  }

  function clearAdviceTimer() {
    if (adviceDebounceTimer) {
      clearTimeout(adviceDebounceTimer);
      adviceDebounceTimer = null;
    }
  }

  function showInterimUtterance(text) {
    if (activeView !== CURRENT_VIEW) {
      return;
    }

    removeConversationPlaceholder();

    if (!interimElement) {
      interimElement = document.createElement("p");
      interimElement.className = "utterance utterance-interim";
      elements.conversationContent.appendChild(interimElement);
    }

    interimElement.textContent = text;
    scrollConversationToBottom();
  }

  function removeInterimElement() {
    if (interimElement) {
      interimElement.remove();
      interimElement = null;
    }
  }

  function removeConversationPlaceholder() {
    const placeholder = elements.conversationContent.querySelector(".placeholder-text");
    if (placeholder) {
      placeholder.remove();
    }
  }

  function removeAdvicePlaceholder() {
    const placeholder = elements.adviceContent.querySelector(".placeholder-text");
    if (placeholder) {
      placeholder.remove();
    }
  }

  function scrollConversationToBottom() {
    elements.conversationContent.scrollTop = elements.conversationContent.scrollHeight;
  }

  function updateUi() {
    elements.sessionStatus.textContent = STATUS_LABELS[session.status];
    elements.sessionStatus.dataset.status = session.status;

    const isActive = session.status === SessionStatus.ACTIVE;
    const hasCurrentUtterances =
      session.utterances.length > 0 || Boolean(interimElement);

    elements.btnStart.disabled = isActive;
    elements.btnEnd.disabled = !isActive;
    elements.btnReset.disabled = !isActive || !hasCurrentUtterances;

    elements.threadTabs.querySelectorAll(".thread-tab").forEach((tab) => {
      const isActiveTab = tab.dataset.viewId === activeView;
      tab.classList.toggle("thread-tab-active", isActiveTab);
      tab.setAttribute("aria-pressed", String(isActiveTab));
    });
  }

  function buildMinutesPayload(threadsSnapshot) {
    return {
      requestBody: {
        customerName: elements.inputCustomerName.value.trim(),
        meetingTitle: elements.inputMeetingTitle.value.trim(),
        durationSeconds: elapsedSeconds,
        startedAt: sessionStartedAt ? sessionStartedAt.toISOString() : null,
        endedAt: sessionEndedAt ? sessionEndedAt.toISOString() : null,
        threads: threadsSnapshot.map((thread) => ({
          label: thread.label,
          utterances: thread.utterances.map((utterance) => utterance.text),
          advices: thread.advices.map((advice) => ({
            title: advice.title,
            body: advice.body,
            category: advice.category,
          })),
        })),
      },
      metadata: {
        customerName: elements.inputCustomerName.value.trim(),
        meetingTitle: elements.inputMeetingTitle.value.trim(),
        durationSeconds: elapsedSeconds,
        startedAt: sessionStartedAt ? sessionStartedAt.toISOString() : null,
        endedAt: sessionEndedAt ? sessionEndedAt.toISOString() : null,
        threadCount: threadsSnapshot.length,
        utteranceCount: countTotalUtterances(threadsSnapshot),
        adviceCount: countTotalAdvices(threadsSnapshot),
      },
      threadsSnapshot,
    };
  }

  function countTotalUtterances(threadList) {
    return threadList.reduce((sum, thread) => sum + thread.utterances.length, 0);
  }

  function countTotalAdvices(threadList) {
    return threadList.reduce((sum, thread) => sum + thread.advices.length, 0);
  }

  function startTimer() {
    stopTimer();
    timerInterval = setInterval(() => {
      if (session.status !== SessionStatus.ACTIVE || !sessionStartedAt) {
        return;
      }
      elapsedSeconds = Math.floor((Date.now() - sessionStartedAt.getTime()) / 1000);
      updateStats();
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function updateStats() {
    const utteranceCount =
      countTotalUtterances(threads) + session.utterances.length;
    const adviceCount =
      countTotalAdvices(threads) + lastAdviceResponse.advices.length;
    const threadCount = threads.length + (session.utterances.length > 0 ? 1 : 0);

    const minutes = Math.floor(elapsedSeconds / 60);
    const seconds = elapsedSeconds % 60;
    elements.statTimer.textContent = `⏱ ${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    elements.statUtterances.textContent = `💬 発話 ${utteranceCount}`;
    elements.statThreads.textContent = `📋 スレッド ${threadCount}`;
    elements.statAdvices.textContent = `💡 アドバイス ${adviceCount}`;
  }

  function togglePresentationMode() {
    isPresentationMode = !isPresentationMode;
    document.body.classList.toggle("presentation-mode", isPresentationMode);
    elements.btnPresentation.classList.toggle("btn-active", isPresentationMode);
    elements.btnPresentation.textContent = isPresentationMode ? "通常表示" : "プレゼン";
  }

  function showError(message) {
    elements.errorBanner.textContent = message;
    elements.errorBanner.hidden = false;
  }

  function clearError() {
    elements.errorBanner.textContent = "";
    elements.errorBanner.hidden = true;
  }

  document.addEventListener("DOMContentLoaded", init);
})();
