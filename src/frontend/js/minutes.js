(function () {
  "use strict";

  const CATEGORY_LABELS = {
    concern_response: "懸念への返答",
    product_feature: "商品の特徴",
    competitor_comparison: "競合比較",
  };

  let archive = [];
  let elements = {};
  let activeMinutesId = null;

  function init(config) {
    elements = config.elements;
    elements.btnMinutesList.addEventListener("click", openListModal);
    elements.minutesModalClose.addEventListener("click", closeModal);
    elements.minutesModalBackdrop.addEventListener("click", closeModal);
    elements.minutesListBack.addEventListener("click", showListView);
    elements.minutesDownload.addEventListener("click", downloadActiveMinutes);
    elements.minutesPrint.addEventListener("click", printActiveMinutes);
    elements.minutesModal.addEventListener("click", handleModalClick);
    updateBadge();
  }

  function handleModalClick(event) {
    const item = event.target.closest("[data-minutes-id]");
    if (!item) {
      return;
    }
    showDetailView(item.dataset.minutesId);
  }

  async function archiveMeeting(payload) {
    showGeneratingBanner(true);

    let generated;
    try {
      generated = await window.ApiClient.fetchMinutes(payload.requestBody);
    } catch (_error) {
      generated = buildLocalFallback(payload.requestBody);
      generated.processingNote =
        generated.processingNote || "サーバーとの通信に失敗したため、簡易議事録を表示しています。";
    }

    const record = {
      ...generated,
      metadata: payload.metadata,
      threads: payload.threadsSnapshot,
    };

    archive.unshift(record);
    updateBadge();
    showGeneratingBanner(false);
    showEndSummary(record);
    return record;
  }

  function buildLocalFallback(body) {
    const utteranceCount = body.threads.reduce(
      (sum, thread) => sum + thread.utterances.length,
      0
    );
    const title = body.meetingTitle || "商談議事録";
    return {
      id: `min-local-${Date.now()}`,
      generatedAt: new Date().toISOString(),
      title: body.customerName ? `${body.customerName} 様 — ${title}` : title,
      summary: `全${body.threads.length}スレッド、発話${utteranceCount}件の商談記録です。`,
      keyPoints: body.threads
        .filter((thread) => thread.utterances.length > 0)
        .slice(0, 5)
        .map((thread) => `${thread.label}: ${thread.utterances[0].slice(0, 60)}`),
      nextActions: ["お客様へのフォロー連絡をご検討ください。"],
      topics: [],
      threadSummaries: body.threads.map((thread) =>
        thread.utterances.length > 0
          ? `${thread.label}: ${thread.utterances[0].slice(0, 80)}`
          : `${thread.label}: （会話なし）`
      ),
      processingNote: "オフライン簡易議事録",
    };
  }

  function showGeneratingBanner(isVisible) {
    elements.minutesGenerating.hidden = !isVisible;
  }

  function showEndSummary(record) {
    elements.endSummary.hidden = false;
    elements.endSummaryTitle.textContent = record.title;
    elements.endSummarySummary.textContent = record.summary;
    elements.endSummaryMeta.textContent = formatMeta(record.metadata);

    elements.endSummaryTopics.innerHTML = "";
    record.topics.forEach((topic) => {
      const tag = document.createElement("span");
      tag.className = "topic-tag";
      tag.textContent = topic;
      elements.endSummaryTopics.appendChild(tag);
    });

    elements.btnViewLatestMinutes.onclick = () => showDetailView(record.id);
  }

  function hideEndSummary() {
    elements.endSummary.hidden = true;
  }

  function openListModal() {
    if (archive.length === 0) {
      showListView();
      openModal();
      return;
    }
    showListView();
    openModal();
  }

  function openModal() {
    elements.minutesModal.hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeModal() {
    elements.minutesModal.hidden = true;
    document.body.classList.remove("modal-open");
  }

  function showListView() {
    activeMinutesId = null;
    elements.minutesListView.hidden = false;
    elements.minutesDetailView.hidden = true;
    elements.minutesListBack.hidden = true;
    elements.minutesDownload.hidden = true;
    elements.minutesPrint.hidden = true;
    elements.minutesModalTitle.textContent = "議事録一覧";

    elements.minutesList.innerHTML = "";
    if (archive.length === 0) {
      elements.minutesList.innerHTML =
        '<p class="placeholder-text">まだ議事録はありません。商談終了後に自動生成されます。</p>';
      return;
    }

    archive.forEach((record) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "minutes-list-item";
      item.dataset.minutesId = record.id;

      const title = document.createElement("span");
      title.className = "minutes-list-item-title";
      title.textContent = record.title;

      const meta = document.createElement("span");
      meta.className = "minutes-list-item-meta";
      meta.textContent = `${formatMeta(record.metadata)} · ${record.topics.length}トピック`;

      item.appendChild(title);
      item.appendChild(meta);
      elements.minutesList.appendChild(item);
    });
  }

  function showDetailView(minutesId) {
    const record = archive.find((item) => item.id === minutesId);
    if (!record) {
      return;
    }

    activeMinutesId = minutesId;
    elements.minutesListView.hidden = true;
    elements.minutesDetailView.hidden = false;
    elements.minutesListBack.hidden = false;
    elements.minutesDownload.hidden = false;
    elements.minutesPrint.hidden = false;
    elements.minutesModalTitle.textContent = record.title;
    elements.minutesDetailView.innerHTML = renderDetailHtml(record);
    openModal();
  }

  function renderDetailHtml(record) {
    const sections = [];

    sections.push(`<p class="minutes-detail-meta">${escapeHtml(formatMeta(record.metadata))}</p>`);
    if (record.processingNote) {
      sections.push(`<p class="minutes-note">${escapeHtml(record.processingNote)}</p>`);
    }

    sections.push("<section class='minutes-section'>");
    sections.push("<h3>概要</h3>");
    sections.push(`<p>${escapeHtml(record.summary)}</p>`);
    sections.push("</section>");

    if (record.topics.length) {
      sections.push("<section class='minutes-section'>");
      sections.push("<h3>主要トピック</h3>");
      sections.push(
        `<div class="topic-tags">${record.topics
          .map((topic) => `<span class="topic-tag">${escapeHtml(topic)}</span>`)
          .join("")}</div>`
      );
      sections.push("</section>");
    }

    if (record.keyPoints.length) {
      sections.push("<section class='minutes-section'>");
      sections.push("<h3>要点</h3><ul>");
      record.keyPoints.forEach((point) => {
        sections.push(`<li>${escapeHtml(point)}</li>`);
      });
      sections.push("</ul></section>");
    }

    if (record.nextActions.length) {
      sections.push("<section class='minutes-section'>");
      sections.push("<h3>次のアクション</h3><ul class='minutes-actions'>");
      record.nextActions.forEach((action) => {
        sections.push(`<li>${escapeHtml(action)}</li>`);
      });
      sections.push("</ul></section>");
    }

    record.threads.forEach((thread, index) => {
      sections.push("<section class='minutes-section minutes-thread-section'>");
      sections.push(`<h3>${escapeHtml(thread.label)}</h3>`);
      if (record.threadSummaries[index]) {
        sections.push(`<p class="minutes-thread-summary">${escapeHtml(record.threadSummaries[index])}</p>`);
      }
      if (thread.utterances.length) {
        sections.push("<h4>会話内容</h4><ul class='minutes-transcript'>");
        thread.utterances.forEach((utterance) => {
          sections.push(`<li>${escapeHtml(utterance.text)}</li>`);
        });
        sections.push("</ul>");
      }
      if (thread.advices.length) {
        sections.push("<h4>AIアドバイス</h4><ul class='minutes-advices'>");
        thread.advices.forEach((advice) => {
          const label = CATEGORY_LABELS[advice.category] || advice.category;
          sections.push(
            `<li><strong>[${escapeHtml(label)}] ${escapeHtml(advice.title)}</strong><br>${escapeHtml(advice.body)}</li>`
          );
        });
        sections.push("</ul>");
      }
      sections.push("</section>");
    });

    sections.push(
      '<p class="minutes-disclaimer">※ 本議事録は AI による自動生成です。正式な記録として利用する際は内容をご確認ください。</p>'
    );

    return sections.join("");
  }

  function formatMeta(metadata) {
    if (!metadata) {
      return "";
    }
    const parts = [];
    if (metadata.endedAt) {
      parts.push(formatDateTime(metadata.endedAt));
    }
    if (metadata.durationSeconds > 0) {
      parts.push(formatDuration(metadata.durationSeconds));
    }
    if (metadata.threadCount) {
      parts.push(`${metadata.threadCount}スレッド`);
    }
    return parts.join(" · ");
  }

  function formatDateTime(value) {
    return new Date(value).toLocaleString("ja-JP", {
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function formatDuration(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}分${String(seconds).padStart(2, "0")}秒`;
  }

  function downloadActiveMinutes() {
    const record = archive.find((item) => item.id === activeMinutesId);
    if (!record) {
      return;
    }

    const blob = new Blob([buildPlainText(record)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${sanitizeFilename(record.title)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function printActiveMinutes() {
    const record = archive.find((item) => item.id === activeMinutesId);
    if (!record) {
      return;
    }

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="ja">
      <head>
        <meta charset="UTF-8">
        <title>${escapeHtml(record.title)}</title>
        <style>
          body { font-family: sans-serif; line-height: 1.6; padding: 2rem; color: #222; }
          h1 { font-size: 1.4rem; border-bottom: 2px solid #1e3a5f; padding-bottom: 0.5rem; }
          h2 { font-size: 1.1rem; margin-top: 1.5rem; color: #1e3a5f; }
          ul { padding-left: 1.2rem; }
          .meta { color: #666; font-size: 0.9rem; }
          .disclaimer { margin-top: 2rem; font-size: 0.8rem; color: #666; }
        </style>
      </head>
      <body>${renderDetailHtml(record)}</body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  }

  function buildPlainText(record) {
    const lines = [
      record.title,
      formatMeta(record.metadata),
      "",
      "【概要】",
      record.summary,
      "",
    ];

    if (record.topics.length) {
      lines.push("【主要トピック】", record.topics.join(" / "), "");
    }
    if (record.keyPoints.length) {
      lines.push("【要点】");
      record.keyPoints.forEach((point) => lines.push(`・${point}`));
      lines.push("");
    }
    if (record.nextActions.length) {
      lines.push("【次のアクション】");
      record.nextActions.forEach((action) => lines.push(`・${action}`));
      lines.push("");
    }

    record.threads.forEach((thread, index) => {
      lines.push(`--- ${thread.label} ---`);
      if (record.threadSummaries[index]) {
        lines.push(record.threadSummaries[index]);
      }
      if (thread.utterances.length) {
        lines.push("[会話]");
        thread.utterances.forEach((utterance) => lines.push(`  ${utterance.text}`));
      }
      if (thread.advices.length) {
        lines.push("[AIアドバイス]");
        thread.advices.forEach((advice) => {
          const label = CATEGORY_LABELS[advice.category] || advice.category;
          lines.push(`  [${label}] ${advice.title}: ${advice.body}`);
        });
      }
      lines.push("");
    });

    lines.push("※ 本議事録は AI による自動生成です。");
    return lines.join("\n");
  }

  function sanitizeFilename(name) {
    return name.replace(/[\\/:*?"<>|]/g, "_").slice(0, 80) || "議事録";
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function updateBadge() {
    const count = archive.length;
    elements.minutesBadge.textContent = String(count);
    elements.minutesBadge.hidden = count === 0;
  }

  function getArchiveCount() {
    return archive.length;
  }

  window.MinutesModule = {
    init,
    archiveMeeting,
    openListModal,
    showDetailView,
    hideEndSummary,
    getArchiveCount,
  };
})();
