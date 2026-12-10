(function () {
  const UNITS = (window.KANJI_UNITS || []).sort((a, b) => a.unit - b.unit);
  const STORAGE_KEY = "kanji_minna2_mastered_v1";

  let currentUnit = UNITS[0] ? UNITS[0].unit : 24;
  let currentSession = "ALL";
  let masteredSet = new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"));

  // Build QuickDict index
  window.QuickDict.buildIndex(UNITS);

  // DOM refs
  const unitListEl = document.getElementById("unit-list");
  const kanjiGridEl = document.getElementById("kanji-grid");
  const unitBadgeEl = document.getElementById("unit-badge");
  const unitTitleEl = document.getElementById("unit-title");
  const unitMetaEl = document.getElementById("unit-meta");
  const unitVocabBody = document.querySelector("#unit-vocab-table tbody");
  const overallProgressLabel = document.getElementById("overall-progress-label");
  const overallProgressFill = document.getElementById("overall-progress-fill");

  const modalEl = document.getElementById("kanji-modal");
  const modalBodyEl = document.getElementById("modal-body");
  const modalCloseBtn = document.getElementById("modal-close");

  const searchInput = document.getElementById("search-input");
  const searchUnitFilter = document.getElementById("search-unit-filter");
  const searchResultsEl = document.getElementById("search-results");
  const searchCountEl = document.getElementById("search-count");

  const quizUnitSelect = document.getElementById("quiz-unit-select");
  const quizSessionSelect = document.getElementById("quiz-session-select");
  const quizModeSelect = document.getElementById("quiz-mode-select");
  const quizContainer = document.getElementById("quiz-container");

  function saveMastered() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(masteredSet)));
    updateOverallProgress();
    renderSidebar();
  }

  function toggleMastered(id) {
    if (masteredSet.has(id)) masteredSet.delete(id);
    else masteredSet.add(id);
    saveMastered();
  }

  function updateOverallProgress() {
    const total = UNITS.reduce((sum, u) => sum + u.kanji.length, 0);
    const done = masteredSet.size;
    overallProgressLabel.textContent = `${done} / ${total}`;
    overallProgressFill.style.width = total ? `${Math.round((done / total) * 100)}%` : "0%";
  }

  function renderSidebar() {
    unitListEl.innerHTML = UNITS.map((u) => {
      const done = u.kanji.filter((k) => masteredSet.has(k.id)).length;
      const active = u.unit === currentUnit ? "active" : "";
      return `
        <button class="unit-item ${active}" data-unit="${u.unit}">
          <div>
            <span class="unit-item-title">${u.title}</span>
            <span class="unit-item-sub">${u.subtitle}</span>
          </div>
          <span class="unit-count-pill">${done}/${u.kanji.length}</span>
        </button>
      `;
    }).join("");

    unitListEl.querySelectorAll(".unit-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentUnit = Number(btn.getAttribute("data-unit"));
        currentSession = "ALL";
        document.querySelectorAll(".session-tab").forEach((t) => {
          t.classList.toggle("active", t.getAttribute("data-session") === "ALL");
        });
        switchView("study");
        renderSidebar();
        renderUnitView();
      });
    });
  }

  function renderUnitView() {
    const unitObj = UNITS.find((u) => u.unit === currentUnit);
    if (!unitObj) return;

    const sessionA = unitObj.kanji.filter((k) => k.session === "A").length;
    const sessionB = unitObj.kanji.filter((k) => k.session === "B").length;

    unitBadgeEl.textContent = `UNIT ${unitObj.unit}`;
    unitTitleEl.textContent = `${unitObj.title}: ${unitObj.subtitle}`;
    unitMetaEl.textContent = `Tổng ${unitObj.kanji.length} chữ Kanji • Buổi ${unitObj.unit}A (${sessionA} chữ) • Buổi ${unitObj.unit}B (${sessionB} chữ)`;

    const filtered = unitObj.kanji.filter(
      (k) => currentSession === "ALL" || k.session === currentSession
    );

    kanjiGridEl.innerHTML = filtered
      .map((k) => {
        const isMastered = masteredSet.has(k.id);
        const onText = k.on.length ? k.on.join("・") : "—";
        const kunText = k.kun.length ? k.kun.join("・") : "—";
        return `
          <article class="kanji-card ${isMastered ? "mastered" : ""}">
            <div class="card-top">
              <div style="display:flex;gap:6px;align-items:center">
                <span class="card-index">#${k.num}</span>
                <span class="session-pill">Buổi ${unitObj.unit}${k.session}</span>
              </div>
              <button class="mastered-btn ${isMastered ? "active" : ""}" data-master="${k.id}">
                ${isMastered ? "✓ Đã thuộc" : "Đánh dấu"}
              </button>
            </div>
            <div class="card-main" data-open="${k.id}">
              <div class="kanji-box">${k.char}</div>
              <div class="card-info">
                <div class="han-viet">${k.hanViet}</div>
                <div class="meaning">${k.meaning}</div>
                <div class="readings-mini">ON: ${onText}</div>
                <div class="readings-mini">KUN: ${kunText}</div>
              </div>
            </div>
            <div class="card-vocab-preview">
              ${k.vocab
                .slice(0, 3)
                .map(
                  (v) => `
                <span class="vocab-chip" data-speak="${v.word}" title="${v.meaning}">
                  ${window.QuickDict.rubyWord(v.word, v.reading)}
                </span>
              `
                )
                .join("")}
            </div>
            <div class="card-actions">
              <button class="btn-small" data-speak="${k.char}">🔊 Nghe</button>
              <button class="btn-small primary" data-open="${k.id}">✍️ Nét viết &amp; Ví dụ</button>
            </div>
          </article>
        `;
      })
      .join("");

    // Render sorted vocabulary table
    let stt = 1;
    const rows = [];
    filtered.forEach((k) => {
      k.vocab.forEach((v) => {
        rows.push(`
          <tr>
            <td><strong>${k.num}.${stt++}</strong></td>
            <td><span class="kanji-font" style="font-size:20px;cursor:pointer;color:var(--primary)" data-open="${k.id}">${k.char}</span> <small class="hint-text">(${k.hanViet})</small></td>
            <td class="jp" style="font-size:17px;font-weight:600;line-height:2"><span class="jp-hoverable" data-lookup="${v.word}">${window.QuickDict.rubyWord(v.word, v.reading)}</span></td>
            <td>${v.meaning}</td>
            <td><button class="audio-icon-btn" data-speak="${v.word}">🔊</button></td>
          </tr>
        `);
      });
    });
    unitVocabBody.innerHTML = rows.join("");

    // Bind events
    kanjiGridEl.querySelectorAll("[data-master]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleMastered(btn.getAttribute("data-master"));
        renderUnitView();
      });
    });

    document.querySelectorAll("#view-study [data-open]").forEach((el) => {
      el.addEventListener("click", () => openKanjiModalById(el.getAttribute("data-open")));
    });

    document.querySelectorAll("#view-study [data-speak]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        window.KanjiSpeech.speak(el.getAttribute("data-speak"));
      });
    });
  }

  function openKanjiModalById(id) {
    const allKanji = UNITS.flatMap((u) => u.kanji.map((k) => ({ ...k, unit: u.unit })));
    const idx = allKanji.findIndex((k) => k.id === id);
    if (idx === -1) return;
    const k = allKanji[idx];
    const prev = idx > 0 ? allKanji[idx - 1] : null;
    const next = idx < allKanji.length - 1 ? allKanji[idx + 1] : null;

    const onText = k.on.length ? k.on.join("・") : "—";
    const kunText = k.kun.length ? k.kun.join("・") : "—";

    modalBodyEl.innerHTML = `
      <div class="modal-grid">
        <div class="stroke-panel">
          <div style="display:flex;justify-content:space-between;width:100%;align-items:center">
            <span class="unit-badge">Bài ${k.unit} • #${k.num} (Buổi ${k.unit}${k.session})</span>
            <span class="hint-text" id="stroke-status">${k.strokes} nét</span>
          </div>
          <div class="stroke-stage" id="stroke-stage"></div>
          <div class="stroke-controls">
            <button class="btn-small" id="replay-stroke-btn">▶ Phát lại nét</button>
            <button class="btn-small" id="show-all-stroke-btn">👁 Hiện tất cả</button>
          </div>
          <div style="width:100%;border-top:1px solid var(--border);padding-top:10px;text-align:center">
            <div style="font-size:12px;font-weight:700;margin-bottom:6px;color:var(--primary)">✍️ Bảng tập viết</div>
            <div class="draw-canvas-wrap" style="margin:0 auto">
              <canvas id="draw-canvas"></canvas>
            </div>
            <button class="btn-small" id="clear-canvas-btn" style="margin-top:8px">🧹 Xóa nét vẽ</button>
          </div>
        </div>

        <div>
          <div class="detail-header">
            <span class="kanji-font" style="font-size:48px;font-weight:700;line-height:1">${k.char}</span>
            <div>
              <div class="han-viet" style="font-size:16px">${k.hanViet}</div>
              <div style="font-size:18px;font-weight:700">${k.meaning}</div>
            </div>
            <button class="btn-primary" style="margin-left:auto" id="modal-speak-kanji">🔊 Đọc âm</button>
          </div>

          <div class="detail-readings">
            <div class="reading-box">
              <div class="reading-label">Âm ON (Âm Hán)</div>
              <div class="reading-val">${onText}</div>
            </div>
            <div class="reading-box">
              <div class="reading-label">Âm KUN (Âm Nhật)</div>
              <div class="reading-val">${kunText}</div>
            </div>
          </div>

          <div class="detail-section">
            <h4>📖 Từ vựng đi kèm trong sách</h4>
            <table class="vocab-table">
              <tbody>
                ${k.vocab
                  .map(
                    (v) => `
                  <tr>
                    <td class="jp" style="font-size:17px;font-weight:600;line-height:2"><span class="jp-hoverable" data-lookup="${v.word}">${window.QuickDict.rubyWord(v.word, v.reading)}</span></td>
                    <td>${v.meaning}</td>
                    <td style="text-align:right"><button class="audio-icon-btn" data-speak="${v.word}">🔊</button></td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          </div>

          <div class="detail-section">
            <h4>💬 Câu ví dụ trong sách (Di chuột hoặc bôi đen để tra từ)</h4>
            ${k.examples
              .map(
                (ex) => `
              <div class="example-item">
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">
                  <div class="example-jp">${window.QuickDict.rubySentence(ex.jp, ex.reading)}</div>
                  <button class="audio-icon-btn" data-speak="${ex.jp}">🔊</button>
                </div>
                <div class="example-vi">${ex.vi}</div>
              </div>
            `
              )
              .join("")}
          </div>

          <div style="display:flex;justify-content:space-between;margin-top:20px;gap:10px">
            <button class="btn-secondary" id="modal-prev" ${prev ? "" : "disabled"}>← ${prev ? prev.char + " (" + prev.hanViet + ")" : "Đầu"}</button>
            <button class="btn-secondary" id="modal-next" ${next ? "" : "disabled"}>${next ? next.char + " (" + next.hanViet + ")" : "Cuối"} →</button>
          </div>
        </div>
      </div>
    `;

    modalEl.classList.add("open");
    modalEl.setAttribute("aria-hidden", "false");

    const stageEl = document.getElementById("stroke-stage");
    const statusEl = document.getElementById("stroke-status");
    let strokeCtrl = null;
    window.KanjiStroke.renderStrokeOrder(k.char, stageEl, statusEl).then((ctrl) => {
      strokeCtrl = ctrl;
    });

    document.getElementById("replay-stroke-btn").addEventListener("click", () => {
      if (strokeCtrl) strokeCtrl.play();
    });
    document.getElementById("show-all-stroke-btn").addEventListener("click", () => {
      if (strokeCtrl) strokeCtrl.showAll();
    });

    const padCtrl = window.KanjiStroke.initDrawPad(document.getElementById("draw-canvas"), k.char);
    document.getElementById("clear-canvas-btn").addEventListener("click", () => padCtrl.clear());

    document.getElementById("modal-speak-kanji").addEventListener("click", () => {
      const speakText = k.kun[0] ? k.kun[0].replace(/[()]/g, "") : k.char;
      window.KanjiSpeech.speak(speakText);
    });

    modalBodyEl.querySelectorAll("[data-speak]").forEach((btn) => {
      btn.addEventListener("click", () => window.KanjiSpeech.speak(btn.getAttribute("data-speak")));
    });

    if (prev) {
      document.getElementById("modal-prev").addEventListener("click", () => openKanjiModalById(prev.id));
    }
    if (next) {
      document.getElementById("modal-next").addEventListener("click", () => openKanjiModalById(next.id));
    }
  }

  window.openKanjiModalById = openKanjiModalById;

  function closeModal() {
    window.KanjiStroke.clearAnimation();
    modalEl.classList.remove("open");
    modalEl.setAttribute("aria-hidden", "true");
  }

  modalCloseBtn.addEventListener("click", closeModal);
  modalEl.addEventListener("click", (e) => {
    if (e.target === modalEl) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeModal();
      window.QuickDict.hidePopup();
    }
  });

  // Search View
  function populateSelects() {
    const unitOpts = UNITS.map((u) => `<option value="${u.unit}">${u.title}: ${u.subtitle}</option>`).join("");
    searchUnitFilter.innerHTML = `<option value="ALL">Tất cả các bài (24–34)</option>` + unitOpts;
    quizUnitSelect.innerHTML = unitOpts + `<option value="ALL">Tổng hợp tất cả (Bài 24–34)</option>`;
  }

  function runSearch() {
    const q = searchInput.value.trim().toLowerCase();
    const unitFilter = searchUnitFilter.value;
    const results = [];

    UNITS.forEach((u) => {
      if (unitFilter !== "ALL" && String(u.unit) !== unitFilter) return;
      u.kanji.forEach((k) => {
        const hay = [
          k.char,
          k.hanViet,
          k.meaning,
          ...k.on,
          ...k.kun,
          `bài ${u.unit}`,
          `${u.unit}${k.session}`,
          ...k.vocab.flatMap((v) => [v.word, v.reading, v.meaning])
        ]
          .join(" ")
          .toLowerCase();

        if (!q || hay.includes(q)) {
          results.push({ ...k, unit: u.unit });
        }
      });
    });

    searchCountEl.textContent = `Tìm thấy ${results.length} chữ Kanji trong sách (Bài 24–34)`;
    const rawQuery = searchInput.value.trim();
    const isJpQuery = /[\u3040-\u30ff\u4e00-\u9faf]/.test(rawQuery);
    const remotePlaceholder = isJpQuery
      ? `<div id="remote-search-box" class="search-result-card" style="background:var(--primary-light);border-color:var(--primary);cursor:default">
           <div>
             <div style="font-size:12px;font-weight:700;color:var(--primary)">🌐 Từ điển mở rộng (Tất cả từ &amp; Kanji tiếng Nhật)</div>
             <div class="hint-text" style="margin-top:4px">Đang tra cứu "${rawQuery}"...</div>
           </div>
           <button class="audio-icon-btn" data-speak="${rawQuery}">🔊</button>
         </div>`
      : "";

    searchResultsEl.innerHTML =
      remotePlaceholder +
      results
        .map(
          (k) => `
      <div class="search-result-card" data-open="${k.id}">
        <div style="display:flex;align-items:center;gap:14px">
          <div class="kanji-box" style="width:58px;height:58px;font-size:34px">${k.char}</div>
          <div>
            <div>
              <span class="unit-badge">Bài ${k.unit} • #${k.num} (${k.unit}${k.session})</span>
              <strong style="margin-left:6px;color:var(--accent)">${k.hanViet}</strong> — <strong>${k.meaning}</strong>
            </div>
            <div class="readings-mini" style="margin-top:4px">
              ON: ${k.on.join("・") || "—"} | KUN: ${k.kun.join("・") || "—"}
            </div>
            <div style="font-size:14px;margin-top:4px;line-height:2" class="jp">
              ${k.vocab.map((v) => `${window.QuickDict.rubyWord(v.word, v.reading)} (${v.meaning})`).join(" • ")}
            </div>
          </div>
        </div>
        <button class="audio-icon-btn" data-speak="${k.char}" onclick="event.stopPropagation()">🔊</button>
      </div>
    `
        )
        .join("");

    if (isJpQuery) {
      const kanjiChars = Array.from(new Set(rawQuery.split("").filter((c) => /[\u4e00-\u9faf]/.test(c))));
      Promise.all([
        window.QuickDict.fetchRemoteWord(rawQuery),
        Promise.all(kanjiChars.slice(0, 4).map((c) => window.QuickDict.fetchRemoteKanji(c)))
      ]).then(([rw, rkList]) => {
        const box = document.getElementById("remote-search-box");
        if (!box || searchInput.value.trim() !== rawQuery) return;
        const kanjiHtml = rkList
          .filter(Boolean)
          .map(
            (rk) => `
            <div style="margin-top:6px;font-size:13px">
              <strong class="kanji-font" style="font-size:18px;color:var(--primary)">${rk.char}</strong>
              (${rk.strokes || "?"} nét) — ${rk.meanings.slice(0, 4).join(", ")}
              <span class="readings-mini" style="margin-left:6px">ON: ${rk.on.join("・") || "—"} | KUN: ${rk.kun.join("・") || "—"}</span>
            </div>`
          )
          .join("");
        box.innerHTML = `
          <div>
            <div style="font-size:12px;font-weight:700;color:var(--primary)">🌐 Từ điển mở rộng (Tất cả từ &amp; Kanji tiếng Nhật)</div>
            <div style="margin-top:4px;font-size:16px;font-weight:700" class="jp">
              ${rawQuery} ${rw && rw.romaji ? `<span style="font-weight:500;color:var(--primary);font-size:13px">【${rw.romaji}】</span>` : ""}
              ${rw && rw.vi ? `→ <span style="color:var(--text)">${rw.vi}</span>` : ""}
            </div>
            ${kanjiHtml}
          </div>
          <button class="audio-icon-btn" data-speak="${rawQuery}">🔊</button>
        `;
        box.querySelector("[data-speak]").addEventListener("click", () => window.KanjiSpeech.speak(rawQuery));
      });
    }

    searchResultsEl.querySelectorAll("[data-open]").forEach((el) => {
      el.addEventListener("click", () => openKanjiModalById(el.getAttribute("data-open")));
    });
    searchResultsEl.querySelectorAll("[data-speak]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        window.KanjiSpeech.speak(el.getAttribute("data-speak"));
      });
    });
  }

  searchInput.addEventListener("input", runSearch);
  searchUnitFilter.addEventListener("change", runSearch);
  document.getElementById("clear-search-btn").addEventListener("click", () => {
    searchInput.value = "";
    runSearch();
    searchInput.focus();
  });

  // Navigation
  function switchView(viewName) {
    document.querySelectorAll(".nav-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-view") === viewName);
    });
    document.querySelectorAll(".view").forEach((v) => {
      v.classList.toggle("active", v.id === `view-${viewName}`);
    });
    if (viewName === "search") runSearch();
  }

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.getAttribute("data-view")));
  });

  // Session tabs
  document.querySelectorAll(".session-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      currentSession = tab.getAttribute("data-session");
      document.querySelectorAll(".session-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      renderUnitView();
    });
  });

  // Header controls
  document.getElementById("toggle-furigana").addEventListener("change", (e) => {
    document.body.classList.toggle("hide-furigana", !e.target.checked);
  });

  document.getElementById("toggle-quickdict").addEventListener("change", (e) => {
    window.QuickDict.setEnabled(e.target.checked);
  });

  const speedBtn = document.getElementById("speed-btn");
  speedBtn.addEventListener("click", () => {
    const r = window.KanjiSpeech.toggleRate();
    speedBtn.textContent = `🔊 ${r}x`;
  });

  const voiceSelect = document.getElementById("voice-select");
  if (voiceSelect) {
    voiceSelect.addEventListener("change", (e) => {
      window.KanjiSpeech.setVoiceURI(e.target.value);
    });
  }

  // Quiz start
  document.getElementById("start-quiz-btn").addEventListener("click", () => {
    window.KanjiQuiz.start(
      quizContainer,
      UNITS,
      quizUnitSelect.value,
      quizSessionSelect.value,
      quizModeSelect.value
    );
  });

  // Init
  populateSelects();
  updateOverallProgress();
  renderSidebar();
  renderUnitView();
  runSearch();
  window.KanjiQuiz.start(quizContainer, UNITS, quizUnitSelect.value, "ALL", "pdf");
})();
