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

  const CASE_TYPE_CATEGORIES = [
    {
      label: "預金・貯蓄",
      types: ["普通預金・当座預金", "定期預金", "外貨預金"],
    },
    {
      label: "資産運用・投資",
      types: ["投資信託・ファンド", "NISA・つみたてNISA", "国債・個人向け国債"],
    },
    {
      label: "ローン・融資",
      types: ["住宅ローン", "カードローン・フリーローン", "事業性融資"],
    },
    {
      label: "保険",
      types: ["生命保険", "損害保険"],
    },
    {
      label: "相続・事業承継",
      types: ["相続・贈与", "事業承継・M&A"],
    },
    {
      label: "法人・事業者向け",
      types: ["法人口座・決済", "事業者向け融資・支援"],
    },
    {
      label: "その他",
      types: ["各種手続き・照会", "その他"],
    },
  ];

  const ADVICE_CHAR_THRESHOLD = 15;
  const ADVICE_TIME_THRESHOLD_MS = 500;
  const ADVICE_CONTEXT_MAX_CHARS = 600;
  const CURRENT_VIEW = "current";
  const CONVERSATION_PANEL_STORAGE_KEY = "conversationPanelVisible";
  const PANEL_RATIO_STORAGE_KEY = "conversationPanelRatio";
  const DEFAULT_CONVERSATION_RATIO = 60;
  const MIN_CONVERSATION_RATIO = 25;
  const MAX_CONVERSATION_RATIO = 75;
  const PANEL_ANIMATION_MS = 360;

  const elements = {
    btnStart: document.getElementById("btn-start"),
    btnReset: document.getElementById("btn-reset"),
    btnEnd: document.getElementById("btn-end"),
    btnToggleConversation: document.getElementById("btn-toggle-conversation"),
    panelBoundary: document.getElementById("panel-boundary"),
    conversationDrawer: document.getElementById("conversation-drawer"),
    conversationPanel: document.getElementById("conversation-panel"),
    mainLayout: document.getElementById("main-layout"),
    panelResizer: document.getElementById("panel-resizer"),
    hearingPanel: document.getElementById("hearing-panel"),
    hearingContent: document.getElementById("hearing-content"),
    hearingLoading: document.getElementById("hearing-loading"),
    hearingProgress: document.getElementById("hearing-progress"),
    btnPresentation: document.getElementById("btn-presentation"),
    btnMinutesList: document.getElementById("btn-minutes-list"),
    minutesBadge: document.getElementById("minutes-badge"),
    inputMeetingTitle: document.getElementById("input-meeting-title"),
    inputCustomerName: document.getElementById("input-customer-name"),
    displayCustomerType: document.getElementById("display-customer-type"),
    displayCaseType: document.getElementById("display-case-type"),
    btnSetup: document.getElementById("btn-setup"),
    contextCustomerType: document.getElementById("context-customer-type"),
    contextMeetingTitle: document.getElementById("context-meeting-title"),
    contextCustomerName: document.getElementById("context-customer-name"),
    contextCaseType: document.getElementById("context-case-type"),
    setupWizard: document.getElementById("setup-wizard"),
    setupStepCustomer: document.getElementById("setup-step-customer"),
    setupStepCase: document.getElementById("setup-step-case"),
    setupCaseOptions: document.getElementById("setup-case-options"),
    setupSelectedCustomer: document.getElementById("setup-selected-customer"),
    setupStepIndicator1: document.getElementById("setup-step-indicator-1"),
    setupStepIndicator2: document.getElementById("setup-step-indicator-2"),
    setupBtnBack: document.getElementById("setup-btn-back"),
    setupBtnNext: document.getElementById("setup-btn-next"),
    setupBtnStart: document.getElementById("setup-btn-start"),
    transcriptStatus: document.getElementById("transcript-status"),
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
  let isConversationPanelVisible = false;
  let conversationPanelRatio = DEFAULT_CONVERSATION_RATIO;
  let isResizingPanels = false;
  let isConversationPanelAnimating = false;
  let panelAnimationTimer = null;
  let meetingSetup = {
    customerType: "",
    caseType: "",
  };
  let setupWizardStep = 1;
  let pendingStartAfterSetup = false;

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
    window.HearingModule.init({ elements });

    isConversationPanelVisible = loadConversationPanelPreference();
    conversationPanelRatio = loadPanelRatioPreference();
    applyPanelRatio();
    applyConversationPanelVisibility({ instant: true });
    initPanelResizer();
    elements.conversationDrawer.addEventListener("transitionend", handleConversationDrawerTransitionEnd);

    elements.btnStart.addEventListener("click", handleStart);
    elements.btnReset.addEventListener("click", handleReset);
    elements.btnEnd.addEventListener("click", handleEnd);
    elements.btnSetup.addEventListener("click", () => openSetupWizard(false));
    elements.btnToggleConversation.addEventListener("click", toggleConversationPanel);
    elements.btnPresentation.addEventListener("click", togglePresentationMode);
    elements.inputMeetingTitle.addEventListener("input", updateMeetingContextCard);
    elements.inputCustomerName.addEventListener("input", updateMeetingContextCard);
    elements.setupBtnBack.addEventListener("click", handleSetupBack);
    elements.setupBtnNext.addEventListener("click", handleSetupNext);
    elements.setupBtnStart.addEventListener("click", handleSetupStart);
    initSetupWizard();
    elements.btnMinutesListSummary.addEventListener("click", () => {
      window.MinutesModule.openListModal();
    });
    elements.threadTabs.addEventListener("click", handleThreadTabClick);
    updateMeetingContextCard();
    updateUi();
    updateStats();
  }

  function loadConversationPanelPreference() {
    try {
      const stored = localStorage.getItem(CONVERSATION_PANEL_STORAGE_KEY);
      if (stored === "true") {
        return true;
      }
      if (stored === "false") {
        return false;
      }
      if (localStorage.getItem("mainViewTab") === "transcript") {
        return true;
      }
      if (localStorage.getItem("transcriptVisible") === "true") {
        return true;
      }
      return false;
    } catch (_error) {
      return false;
    }
  }

  function saveConversationPanelPreference() {
    try {
      localStorage.setItem(
        CONVERSATION_PANEL_STORAGE_KEY,
        String(isConversationPanelVisible)
      );
    } catch (_error) {
      // localStorage が使えない環境では無視
    }
  }

  function loadPanelRatioPreference() {
    try {
      const stored = Number(localStorage.getItem(PANEL_RATIO_STORAGE_KEY));
      if (Number.isFinite(stored)) {
        return clampPanelRatio(stored);
      }
    } catch (_error) {
      // localStorage が使えない環境では無視
    }
    return DEFAULT_CONVERSATION_RATIO;
  }

  function savePanelRatioPreference() {
    try {
      localStorage.setItem(PANEL_RATIO_STORAGE_KEY, String(conversationPanelRatio));
    } catch (_error) {
      // localStorage が使えない環境では無視
    }
  }

  function clampPanelRatio(ratio) {
    return Math.min(MAX_CONVERSATION_RATIO, Math.max(MIN_CONVERSATION_RATIO, ratio));
  }

  function applyPanelRatio() {
    elements.mainLayout.style.setProperty(
      "--conversation-panel-ratio",
      String(conversationPanelRatio)
    );
  }

  function setConversationPanelRatio(ratio) {
    conversationPanelRatio = clampPanelRatio(ratio);
    applyPanelRatio();
  }

  function initPanelResizer() {
    const resizer = elements.panelResizer;
    const mainLayout = elements.mainLayout;

    resizer.addEventListener("pointerdown", (event) => {
      if (
        !isConversationPanelVisible ||
        isConversationPanelAnimating ||
        event.target.closest(".panel-boundary-toggle")
      ) {
        return;
      }
      isResizingPanels = true;
      resizer.setPointerCapture(event.pointerId);
      document.body.classList.add("is-resizing-panels");
      event.preventDefault();
    });

    resizer.addEventListener("pointermove", (event) => {
      if (!isResizingPanels) {
        return;
      }
      updatePanelRatioFromPointer(event.clientX);
    });

    function endResize(event) {
      if (!isResizingPanels) {
        return;
      }
      isResizingPanels = false;
      document.body.classList.remove("is-resizing-panels");
      if (resizer.hasPointerCapture(event.pointerId)) {
        resizer.releasePointerCapture(event.pointerId);
      }
      savePanelRatioPreference();
    }

    resizer.addEventListener("pointerup", endResize);
    resizer.addEventListener("pointercancel", endResize);

    resizer.addEventListener("keydown", (event) => {
      if (!isConversationPanelVisible) {
        return;
      }
      if (event.key === "ArrowLeft") {
        setConversationPanelRatio(conversationPanelRatio + 2);
        savePanelRatioPreference();
        event.preventDefault();
      } else if (event.key === "ArrowRight") {
        setConversationPanelRatio(conversationPanelRatio - 2);
        savePanelRatioPreference();
        event.preventDefault();
      }
    });

    window.addEventListener("resize", () => {
      if (!isConversationPanelVisible) {
        return;
      }
      applyPanelRatio();
    });

    mainLayout.addEventListener("pointermove", (event) => {
      if (!isResizingPanels) {
        return;
      }
      updatePanelRatioFromPointer(event.clientX);
    });
  }

  function updatePanelRatioFromPointer(clientX) {
    const rect = elements.mainLayout.getBoundingClientRect();
    const boundaryWidth = elements.panelBoundary.offsetWidth;
    if (rect.width <= boundaryWidth) {
      return;
    }
    const ratio =
      ((clientX - rect.left) / (rect.width - boundaryWidth)) * 100;
    setConversationPanelRatio(ratio);
  }

  function updatePanelBoundaryUi() {
    const isOpen = isConversationPanelVisible;
    elements.panelBoundary.classList.toggle("is-open", isOpen);
    elements.btnToggleConversation.setAttribute("aria-expanded", String(isOpen));
    elements.btnToggleConversation.setAttribute(
      "aria-label",
      isOpen ? "会話パネルを隠す" : "会話パネルを表示"
    );
    elements.btnToggleConversation.title = isOpen
      ? "会話パネルを隠す"
      : "会話パネルを表示";
    elements.panelResizer.hidden = !isOpen;
    elements.panelResizer.tabIndex = isOpen ? 0 : -1;
  }

  function applyConversationPanelVisibility(options = {}) {
    const instant = options.instant === true;

    if (instant) {
      elements.conversationDrawer.classList.add("conversation-drawer--instant");
    }

    document.body.classList.toggle(
      "conversation-hidden",
      !isConversationPanelVisible
    );
    elements.conversationDrawer.classList.toggle(
      "is-open",
      isConversationPanelVisible
    );
    elements.conversationDrawer.setAttribute(
      "aria-hidden",
      String(!isConversationPanelVisible)
    );
    elements.conversationPanel.setAttribute(
      "aria-hidden",
      String(!isConversationPanelVisible)
    );
    updatePanelBoundaryUi();

    updateTranscriptStatus();
    renderThreadTabs();

    if (isConversationPanelVisible && activeView === CURRENT_VIEW) {
      renderLiveConversation();
    }

    if (instant) {
      requestAnimationFrame(() => {
        elements.conversationDrawer.classList.remove("conversation-drawer--instant");
      });
      return;
    }

    beginConversationPanelAnimation();
  }

  function beginConversationPanelAnimation() {
    isConversationPanelAnimating = true;
    elements.btnToggleConversation.disabled = true;
    elements.panelResizer.classList.add("panel-resizer--disabled");

    if (panelAnimationTimer) {
      clearTimeout(panelAnimationTimer);
    }
    panelAnimationTimer = window.setTimeout(() => {
      endConversationPanelAnimation();
    }, PANEL_ANIMATION_MS + 50);
  }

  function endConversationPanelAnimation() {
    if (!isConversationPanelAnimating) {
      return;
    }
    isConversationPanelAnimating = false;
    elements.btnToggleConversation.disabled = false;
    elements.panelResizer.classList.remove("panel-resizer--disabled");
    if (panelAnimationTimer) {
      clearTimeout(panelAnimationTimer);
      panelAnimationTimer = null;
    }
  }

  function handleConversationDrawerTransitionEnd(event) {
    if (event.target !== elements.conversationDrawer) {
      return;
    }
    if (event.propertyName !== "flex-basis" && event.propertyName !== "max-width") {
      return;
    }
    endConversationPanelAnimation();
  }

  function toggleConversationPanel() {
    if (isConversationPanelAnimating) {
      return;
    }
    isConversationPanelVisible = !isConversationPanelVisible;
    saveConversationPanelPreference();
    applyConversationPanelVisibility();
  }

  function showConversationPanel() {
    if (isConversationPanelVisible || isConversationPanelAnimating) {
      return;
    }
    isConversationPanelVisible = true;
    saveConversationPanelPreference();
    applyConversationPanelVisibility();
  }

  function hideConversationPanel() {
    if (!isConversationPanelVisible || isConversationPanelAnimating) {
      return;
    }
    isConversationPanelVisible = false;
    saveConversationPanelPreference();
    applyConversationPanelVisibility();
  }

  function updateTranscriptStatus() {
    if (!elements.transcriptStatus) {
      return;
    }

    if (session.status === SessionStatus.ACTIVE) {
      elements.transcriptStatus.textContent = isConversationPanelVisible
        ? "文字起こし: 表示中"
        : "文字起こし: 非表示（バックグラウンド動作）";
      return;
    }

    elements.transcriptStatus.textContent = isConversationPanelVisible
      ? "文字起こし: 表示オフ（待機中）"
      : "文字起こし: 非表示";
  }

  function initSetupWizard() {
    renderCaseTypeOptions();

    elements.setupStepCustomer
      .querySelectorAll("[data-customer-type]")
      .forEach((button) => {
        button.addEventListener("click", () => {
          selectCustomerType(button.dataset.customerType);
        });
      });
  }

  function renderCaseTypeOptions() {
    elements.setupCaseOptions.replaceChildren();

    CASE_TYPE_CATEGORIES.forEach((category) => {
      const group = document.createElement("div");
      group.className = "setup-case-group";

      const label = document.createElement("p");
      label.className = "setup-case-group-label";
      label.textContent = category.label;
      group.appendChild(label);

      const options = document.createElement("div");
      options.className = "setup-case-group-options";

      category.types.forEach((caseType) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "setup-case-option";
        button.dataset.caseType = caseType;
        button.textContent = caseType;
        button.addEventListener("click", () => {
          selectCaseType(caseType);
        });
        options.appendChild(button);
      });

      group.appendChild(options);
      elements.setupCaseOptions.appendChild(group);
    });
  }

  function isMeetingSetupComplete() {
    return Boolean(meetingSetup.customerType && meetingSetup.caseType);
  }

  function openSetupWizard(startAfterComplete) {
    if (session.status === SessionStatus.ACTIVE) {
      return;
    }

    pendingStartAfterSetup = Boolean(startAfterComplete);
    setupWizardStep = meetingSetup.customerType && !meetingSetup.caseType ? 2 : 1;
    syncSetupWizardUi();
    elements.setupWizard.hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeSetupWizard() {
    elements.setupWizard.hidden = true;
    document.body.classList.remove("modal-open");
    pendingStartAfterSetup = false;
  }

  function selectCustomerType(customerType) {
    meetingSetup.customerType = customerType;
    elements.setupStepCustomer
      .querySelectorAll("[data-customer-type]")
      .forEach((button) => {
        button.classList.toggle(
          "setup-option-selected",
          button.dataset.customerType === customerType
        );
      });
    syncSetupWizardUi();
  }

  function selectCaseType(caseType) {
    meetingSetup.caseType = caseType;
    elements.setupCaseOptions
      .querySelectorAll("[data-case-type]")
      .forEach((button) => {
        button.classList.toggle(
          "setup-option-selected",
          button.dataset.caseType === caseType
        );
      });
    updateMeetingSetupDisplays();
    syncSetupWizardUi();

    if (isMeetingSetupComplete()) {
      refreshHearingTemplate();
    }

    if (session.status === SessionStatus.ACTIVE && activeView === CURRENT_VIEW) {
      scheduleAdviceUpdate(true);
      scheduleHearingUpdate(getConversationText(), true);
    }
  }

  function handleSetupBack() {
    if (setupWizardStep <= 1) {
      return;
    }
    setupWizardStep = 1;
    syncSetupWizardUi();
  }

  function handleSetupNext() {
    if (setupWizardStep === 1) {
      if (!meetingSetup.customerType) {
        return;
      }
      setupWizardStep = 2;
      syncSetupWizardUi();
      return;
    }
  }

  function handleSetupStart() {
    if (!isMeetingSetupComplete()) {
      return;
    }

    updateMeetingSetupDisplays();
    updateMeetingContextCard();
    closeSetupWizard();
    refreshHearingTemplate();

    if (pendingStartAfterSetup) {
      startMeetingSession();
    }
  }

  function syncSetupWizardUi() {
    const isStep1 = setupWizardStep === 1;
    elements.setupStepCustomer.hidden = !isStep1;
    elements.setupStepCase.hidden = isStep1;

    elements.setupStepIndicator1.classList.toggle("setup-step-active", isStep1);
    elements.setupStepIndicator1.classList.toggle(
      "setup-step-done",
      !isStep1 && Boolean(meetingSetup.customerType)
    );
    elements.setupStepIndicator2.classList.toggle("setup-step-active", !isStep1);
    elements.setupStepIndicator2.classList.toggle(
      "setup-step-done",
      !isStep1 && Boolean(meetingSetup.caseType)
    );

    elements.setupSelectedCustomer.textContent = meetingSetup.customerType
      ? `（${meetingSetup.customerType}）`
      : "";

    elements.setupBtnBack.hidden = isStep1;
    elements.setupBtnNext.hidden = !isStep1;
    elements.setupBtnStart.hidden = isStep1;

    elements.setupBtnNext.disabled = !meetingSetup.customerType;
    elements.setupBtnStart.disabled = !meetingSetup.caseType;

    if (!isStep1) {
      elements.setupCaseOptions
        .querySelectorAll("[data-case-type]")
        .forEach((button) => {
          button.classList.toggle(
            "setup-option-selected",
            button.dataset.caseType === meetingSetup.caseType
          );
        });
    }

    elements.setupStepCustomer
      .querySelectorAll("[data-customer-type]")
      .forEach((button) => {
        button.classList.toggle(
          "setup-option-selected",
          button.dataset.customerType === meetingSetup.customerType
        );
      });
  }

  function updateMeetingSetupDisplays() {
    const customerUnset = !meetingSetup.customerType;
    const caseUnset = !meetingSetup.caseType;

    elements.displayCustomerType.textContent = meetingSetup.customerType || "未設定";
    elements.displayCustomerType.classList.toggle("is-unset", customerUnset);

    elements.displayCaseType.textContent = meetingSetup.caseType || "未設定";
    elements.displayCaseType.classList.toggle("is-unset", caseUnset);
  }

  function refreshHearingTemplate() {
    if (!isMeetingSetupComplete()) {
      window.HearingModule.reset();
      return;
    }
    window.HearingModule.loadTemplate(
      meetingSetup.customerType,
      meetingSetup.caseType
    );
  }

  function getMeetingContext() {
    return {
      customerType: meetingSetup.customerType,
      customerName: elements.inputCustomerName.value.trim(),
      meetingTitle: elements.inputMeetingTitle.value.trim(),
      caseType: meetingSetup.caseType,
    };
  }

  function updateMeetingContextCard() {
    const context = getMeetingContext();
    elements.contextMeetingTitle.textContent = context.meetingTitle || "—";
    elements.contextCustomerType.textContent = context.customerType || "—";
    elements.contextCustomerName.textContent = context.customerName || "—";
    elements.contextCaseType.textContent = context.caseType || "—";
    updateMeetingSetupDisplays();
  }
  function handleStart() {
    clearError();

    if (session.status === SessionStatus.ACTIVE) {
      return;
    }

    if (!isMeetingSetupComplete()) {
      openSetupWizard(true);
      return;
    }

    startMeetingSession();
  }

  function startMeetingSession() {
    clearError();
    session = createSession(SessionStatus.ACTIVE);
    threads = [];
    activeView = CURRENT_VIEW;
    lastFetchedTextLength = 0;
    lastAdviceResponse = { advices: [], processingNote: null };
    sessionStartedAt = new Date();
    sessionEndedAt = null;
    elapsedSeconds = 0;
    window.MinutesModule.hideEndSummary();
    if (isMeetingSetupComplete()) {
      window.HearingModule.loadTemplate(meetingSetup.customerType, meetingSetup.caseType);
    }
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
    window.HearingModule.loadTemplate(meetingSetup.customerType, meetingSetup.caseType);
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
    const showThreadTabs =
      isConversationPanelVisible &&
      (threads.length > 0 || session.status === SessionStatus.ENDED);

    if (!showThreadTabs) {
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
    scheduleHearingUpdate(getConversationText(), true);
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

  function scheduleHearingUpdate(conversationText, immediate) {
    if (session.status !== SessionStatus.ACTIVE || activeView !== CURRENT_VIEW) {
      return;
    }
    window.HearingModule.scheduleUpdate(conversationText, immediate);
  }

  function scheduleAdviceUpdate(immediate) {
    if (session.status !== SessionStatus.ACTIVE || activeView !== CURRENT_VIEW) {
      return;
    }

    if (immediate) {
      clearAdviceTimer();
      tryTriggerAdviceUpdate(true);
      scheduleHearingUpdate(getConversationText(), true);
      return;
    }

    const text = getConversationText();
    const charDelta = text.length - lastFetchedTextLength;
    if (charDelta >= ADVICE_CHAR_THRESHOLD) {
      tryTriggerAdviceUpdate(false);
      scheduleHearingUpdate(text, false);
      return;
    }

    clearAdviceTimer();
    adviceDebounceTimer = setTimeout(() => {
      tryTriggerAdviceUpdate(true);
      scheduleHearingUpdate(getConversationText(), true);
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
        meetingContext: getMeetingContext(),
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
    elements.btnSetup.disabled = isActive;

    updateTranscriptStatus();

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
        customerType: meetingSetup.customerType,
        caseType: meetingSetup.caseType,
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
        customerType: meetingSetup.customerType,
        caseType: meetingSetup.caseType,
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
