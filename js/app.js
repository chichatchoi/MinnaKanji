(function () {
  const KANJI_UNITS = (window.KANJI_UNITS || []).sort((a, b) => a.unit - b.unit);
  const MINNA_LESSONS = (window.MINNA_LESSONS || []).sort((a, b) => a.unit - b.unit);

  let currentUser = window.AuthManager.getCurrentUser();
  let userData = window.AuthManager.loadUserData(currentUser);
  let currentUnit = userData.lastUnit || 26;
  let currentTab = "vocab"; // "vocab" | "grammar" | "kanji"
  let currentSession = "ALL";
  let masteredKanji = new Set(userData.masteredKanji || []);
  let masteredVocab = new Set(userData.masteredVocab || []);
  // Build unified list of lessons 24..50
  const ALL_UNIT_NUMS = Array.from(
    new Set([...KANJI_UNITS.map((u) => u.unit), ...MINNA_LESSONS.map((l) => l.unit)])
  ).sort((a, b) => a - b);

  const LESSONS = ALL_UNIT_NUMS.map((num) => {
    const k = KANJI_UNITS.find((u) => u.unit === num) || null;
    const m = MINNA_LESSONS.find((l) => l.unit === num) || null;
    return {
      unit: num,
      title: `Bài ${num}`,
      subtitle: (m && m.subtitle) || (k && k.subtitle) || "",
      kanjiObj: k,
      minnaObj: m
    };
  });

  // Build QuickDict index with both Kanji 24-34 and Minna 26-50 vocab
  window.QuickDict.buildIndex(KANJI_UNITS, MINNA_LESSONS);

  // DOM refs
  const unitListEl = document.getElementById("unit-list");
  const unitBadgeEl = document.getElementById("unit-badge");
  const unitTitleEl = document.getElementById("unit-title");
  const unitMetaEl = document.getElementById("unit-meta");

  const tabVocabEl = document.getElementById("tab-vocab");
  const tabGrammarEl = document.getElementById("tab-grammar");
  const tabKanjiEl = document.getElementById("tab-kanji");
  const kanjiGridEl = document.getElementById("kanji-grid");
  const kanjiSubbarEl = document.getElementById("kanji-subbar");
  const kanjiSubbarInfoEl = document.getElementById("kanji-subbar-info");
  const kanjiVocabSectionEl = document.getElementById("kanji-vocab-section");
  const unitVocabBody = document.querySelector("#unit-vocab-table tbody");

  const overallProgressLabel = document.getElementById("overall-progress-label");
  const overallProgressFill = document.getElementById("overall-progress-fill");
  const vocabProgressLabel = document.getElementById("vocab-progress-label");
  const vocabProgressFill = document.getElementById("vocab-progress-fill");

  const modalEl = document.getElementById("kanji-modal");
  const modalBodyEl = document.getElementById("modal-body");
  const modalCloseBtn = document.getElementById("modal-close");

  const searchInput = document.getElementById("search-input");
  const searchUnitFilter = document.getElementById("search-unit-filter");
  const searchResultsEl = document.getElementById("search-results");
  const searchCountEl = document.getElementById("search-count");

  // Practice Hub refs
  const practiceTargetSel = document.getElementById("practice-target");
  const practiceModeSel = document.getElementById("practice-mode");
  const practiceSessionGroup = document.getElementById("practice-session-group");
  const practiceSessionSel = document.getElementById("practice-session");
  const practiceChipsEl = document.getElementById("practice-lesson-chips");
  const practicePoolInfoEl = document.getElementById("practice-pool-info");
  const practiceContainerEl = document.getElementById("practice-container");
  let selectedPracticeUnits = new Set([26]);

  const accountBtn = document.getElementById("account-btn");
  const sidebarEl = document.getElementById("sidebar");
  const drawerBackdropEl = document.getElementById("drawer-backdrop");

  function updateAccountBtn() {
    const name = window.AuthManager.getDisplayName();
    if (name) {
      accountBtn.textContent = `👤 ${name}`;
      accountBtn.classList.add("logged-in");
    } else {
      accountBtn.textContent = "👤 Đăng nhập";
      accountBtn.classList.remove("logged-in");
    }
  }

  function saveProgress() {
    const cur = window.AuthManager.loadUserData(currentUser);
    window.AuthManager.saveUserData(currentUser, {
      ...cur,
      masteredKanji: Array.from(masteredKanji),
      masteredVocab: Array.from(masteredVocab),
      lastUnit: currentUnit
    });
    updateOverallProgress();
    renderSidebar();
  }

  window.AuthManager.onAuthChange((newUser) => {
    currentUser = newUser;
    const data = window.AuthManager.loadUserData(currentUser);
    masteredKanji = new Set(data.masteredKanji || []);
    masteredVocab = new Set(data.masteredVocab || []);
    if (data.lastUnit) currentUnit = data.lastUnit;
    updateAccountBtn();
    updateOverallProgress();
    renderSidebar();
    renderLessonView();
  });

  function openDrawer() {
    sidebarEl.classList.add("open");
    drawerBackdropEl.classList.add("open");
  }

  function closeDrawer() {
    sidebarEl.classList.remove("open");
    drawerBackdropEl.classList.remove("open");
  }

  function updateOverallProgress() {
    const totalK = KANJI_UNITS.reduce((s, u) => s + u.kanji.length, 0);
    const doneK = masteredKanji.size;
    overallProgressLabel.textContent = `${doneK} / ${totalK}`;
    overallProgressFill.style.width = totalK ? `${Math.round((doneK / totalK) * 100)}%` : "0%";

    const totalV = MINNA_LESSONS.reduce((s, l) => s + l.vocab.length, 0);
    const doneV = masteredVocab.size;
    vocabProgressLabel.textContent = `${doneV} / ${totalV}`;
    vocabProgressFill.style.width = totalV ? `${Math.round((doneV / totalV) * 100)}%` : "0%";
  }

  function renderSidebar() {
    unitListEl.innerHTML = LESSONS.map((l) => {
      const active = l.unit === currentUnit ? "active" : "";
      const tags = [];
      if (l.minnaObj) tags.push(`${l.minnaObj.vocab.length} từ`);
      if (l.kanjiObj) tags.push(`${l.kanjiObj.kanji.length} Kanji`);
      return `
        <button class="unit-item ${active}" data-unit="${l.unit}">
          <div style="min-width:0">
            <span class="unit-item-title">${l.title}</span>
            <span class="unit-item-sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${l.subtitle}</span>
          </div>
          <span class="unit-count-pill">${tags.join(" • ")}</span>
        </button>
      `;
    }).join("");

    unitListEl.querySelectorAll(".unit-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentUnit = Number(btn.getAttribute("data-unit"));
        currentSession = "ALL";
        const lesson = LESSONS.find((x) => x.unit === currentUnit);
        if (lesson && !lesson.minnaObj && currentTab !== "kanji") {
          currentTab = "kanji";
        } else if (lesson && lesson.minnaObj && currentTab === "kanji" && !lesson.kanjiObj) {
          currentTab = "vocab";
        }
        switchView("study");
        closeDrawer();
        renderSidebar();
        renderLessonView();
      });
    });
  }

  function switchLessonTab(tab) {
    currentTab = tab;
    document.querySelectorAll(".lesson-tab").forEach((t) => {
      t.classList.toggle("active", t.getAttribute("data-tab") === tab);
    });
    tabVocabEl.classList.toggle("active", tab === "vocab");
    tabGrammarEl.classList.toggle("active", tab === "grammar");
    tabKanjiEl.classList.toggle("active", tab === "kanji");
  }

  function jumpToPractice(target, mode, unitNum) {
    practiceTargetSel.value = target;
    practiceModeSel.value = mode;
    selectedPracticeUnits = new Set([unitNum]);
    syncPracticeControls();
    switchView("practice");
    window.PracticeHub.start(practiceContainerEl, {
      target,
      mode,
      selectedUnits: [unitNum],
      sessionVal: "ALL",
      kanjiUnits: KANJI_UNITS,
      minnaLessons: MINNA_LESSONS
    });
  }

  function renderVocabTab(lesson) {
    if (!lesson.minnaObj) {
      tabVocabEl.innerHTML = `
        <div class="quiz-card">
          <h3>📚 Từ vựng ${lesson.title}</h3>
          <p class="hint-text">Bài ${lesson.unit} thuộc phần mở đầu của Sách Kanji (file Minna II bắt đầu từ Bài 26). Bạn hãy chuyển sang tab <strong>🈷️ Kanji</strong> để học các chữ Kanji và từ vựng của bài này nhé!</p>
        </div>
      `;
      return;
    }

    const vocabList = lesson.minnaObj.vocab;
    const doneCount = vocabList.filter((_, i) => masteredVocab.has(`v-${lesson.unit}-${i}`)).length;

    tabVocabEl.innerHTML = `
      <div class="vocab-toolbar">
        <div>
          <strong>Tổng ${vocabList.length} từ vựng</strong> • <span style="color:var(--success);font-weight:600">Đã thuộc ${doneCount}/${vocabList.length}</span>
        </div>
        <div class="vocab-quick-actions">
          <button class="btn-small primary" id="quick-fc-btn">🃏 Flashcard bài ${lesson.unit}</button>
          <button class="btn-small" id="quick-mc-btn">☑️ Trắc nghiệm</button>
          <button class="btn-small" id="quick-fill-btn">⌨️ Điền chữ</button>
        </div>
      </div>

      <div class="unit-vocab-section" style="margin-top:0">
        <div class="vocab-table-wrap">
          <table class="vocab-table">
            <thead>
              <tr>
                <th>STT</th>
                <th>Từ vựng (Furigana)</th>
                <th>Loại</th>
                <th>Nghĩa tiếng Việt</th>
                <th>Nghe</th>
                <th>Thuộc</th>
              </tr>
            </thead>
            <tbody>
              ${vocabList
                .map((v, idx) => {
                  const vid = `v-${lesson.unit}-${idx}`;
                  const isDone = masteredVocab.has(vid);
                  const ruby = window.QuickDict.rubyWord(v.word, v.reading);
                  return `
                    <tr class="${isDone ? "vocab-row-mastered" : ""}">
                      <td><strong>${idx + 1}</strong></td>
                      <td class="jp" style="font-size:17px;font-weight:600;line-height:2">
                        <span class="jp-hoverable" data-lookup="${v.word}">${ruby}</span>
                      </td>
                      <td>${v.group ? `<span class="verb-group-badge">Nhóm ${v.group}</span>` : `<span class="hint-text">—</span>`}</td>
                      <td>${v.meaning}</td>
                      <td><button class="audio-icon-btn" data-speak="${v.word}">🔊</button></td>
                      <td>
                        <button class="mastered-btn ${isDone ? "active" : ""}" data-vmaster="${vid}">
                          ${isDone ? "✓" : "Đánh dấu"}
                        </button>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById("quick-fc-btn").addEventListener("click", () => jumpToPractice("vocab", "flashcard", lesson.unit));
    document.getElementById("quick-mc-btn").addEventListener("click", () => jumpToPractice("vocab", "mc-jp-vi", lesson.unit));
    document.getElementById("quick-fill-btn").addEventListener("click", () => jumpToPractice("vocab", "fill", lesson.unit));

    tabVocabEl.querySelectorAll("[data-speak]").forEach((b) => {
      b.addEventListener("click", () => window.KanjiSpeech.speak(b.getAttribute("data-speak")));
    });
    tabVocabEl.querySelectorAll("[data-vmaster]").forEach((b) => {
      b.addEventListener("click", () => {
        const id = b.getAttribute("data-vmaster");
        if (masteredVocab.has(id)) masteredVocab.delete(id);
        else masteredVocab.add(id);
        saveProgress();
        renderVocabTab(lesson);
      });
    });
  }

  function renderGrammarTab(lesson) {
    if (!lesson.minnaObj || !lesson.minnaObj.grammar.length) {
      tabGrammarEl.innerHTML = `
        <div class="quiz-card">
          <h3>📐 Ngữ pháp ${lesson.title}</h3>
          <p class="hint-text">Chưa có dữ liệu ngữ pháp cho Bài ${lesson.unit} (sách Minna II bắt đầu từ Bài 26).</p>
        </div>
      `;
      return;
    }

    tabGrammarEl.innerHTML = `
      <div class="grammar-list">
        ${lesson.minnaObj.grammar
          .map(
            (g, idx) => `
          <article class="grammar-card">
            <div class="grammar-head">
              <h3 class="grammar-pattern">${idx + 1}. ${g.pattern}</h3>
            </div>
            <div class="grammar-meaning">${g.meaning}</div>
            <div class="grammar-explain">${g.explanation}</div>
            <div>
              ${g.examples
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
          </article>
        `
          )
          .join("")}
      </div>
    `;

    tabGrammarEl.querySelectorAll("[data-speak]").forEach((b) => {
      b.addEventListener("click", () => window.KanjiSpeech.speak(b.getAttribute("data-speak")));
    });
  }

  function renderKanjiTab(lesson) {
    const unitObj = lesson.kanjiObj;
    if (!unitObj) {
      kanjiSubbarEl.style.display = "none";
      kanjiVocabSectionEl.style.display = "none";
      // Extract unique Kanji from lesson vocab so user can still inspect strokes/QuickDict
      const chars = new Set();
      if (lesson.minnaObj) {
        lesson.minnaObj.vocab.forEach((v) => {
          for (const ch of v.word) {
            if (/[\u4e00-\u9faf]/.test(ch)) chars.add(ch);
          }
        });
      }
      const charArr = Array.from(chars);
      kanjiGridEl.innerHTML = `
        <div class="quiz-card" style="grid-column:1/-1">
          <h3>🈷️ Kanji xuất hiện trong ${lesson.title}</h3>
          <p class="hint-text" style="margin-bottom:14px">Sách Kanji Tập 2 hiện có chi tiết từ Bài 24–34. Dưới đây là các chữ Kanji xuất hiện trong từ vựng ${lesson.title} — bạn có thể di chuột hoặc bấm vào từng chữ để xem nét viết (KanjiVG) và tra từ điển!</p>
          <div style="display:flex;flex-wrap:wrap;gap:10px">
            ${charArr
              .map(
                (ch) => `
              <button class="kanji-box jp-hoverable" data-lookup="${ch}" data-char-stroke="${ch}" style="width:60px;height:60px;font-size:32px;cursor:pointer" title="Bấm để xem nét viết">
                ${ch}
              </button>
            `
              )
              .join("")}
          </div>
        </div>
      `;
      kanjiGridEl.querySelectorAll("[data-char-stroke]").forEach((btn) => {
        btn.addEventListener("click", () => openGenericCharModal(btn.getAttribute("data-char-stroke")));
      });
      return;
    }

    kanjiSubbarEl.style.display = "flex";
    kanjiVocabSectionEl.style.display = "block";
    document.querySelectorAll(".session-tab").forEach((t) => {
      t.classList.toggle("active", t.getAttribute("data-session") === currentSession);
    });

    const sessionA = unitObj.kanji.filter((k) => k.session === "A").length;
    const sessionB = unitObj.kanji.filter((k) => k.session === "B").length;
    kanjiSubbarInfoEl.textContent = `Tổng ${unitObj.kanji.length} chữ Kanji • Buổi ${unitObj.unit}A (${sessionA} chữ) • Buổi ${unitObj.unit}B (${sessionB} chữ)`;

    const filtered = unitObj.kanji.filter(
      (k) => currentSession === "ALL" || k.session === currentSession
    );

    kanjiGridEl.innerHTML = filtered
      .map((k) => {
        const isMastered = masteredKanji.has(k.id);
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

    kanjiGridEl.querySelectorAll("[data-master]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-master");
        if (masteredKanji.has(id)) masteredKanji.delete(id);
        else masteredKanji.add(id);
        saveProgress();
        renderKanjiTab(lesson);
      });
    });
    tabKanjiEl.querySelectorAll("[data-open]").forEach((el) => {
      el.addEventListener("click", () => openKanjiModalById(el.getAttribute("data-open")));
    });
    tabKanjiEl.querySelectorAll("[data-speak]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        window.KanjiSpeech.speak(el.getAttribute("data-speak"));
      });
    });
  }

  function renderLessonView() {
    const lesson = LESSONS.find((l) => l.unit === currentUnit);
    if (!lesson) return;

    unitBadgeEl.textContent = `BÀI ${lesson.unit}`;
    unitTitleEl.textContent = `${lesson.title}: ${lesson.subtitle}`;
    const metaParts = [];
    if (lesson.minnaObj) metaParts.push(`${lesson.minnaObj.vocab.length} từ vựng`, `${lesson.minnaObj.grammar.length} mẫu ngữ pháp`);
    if (lesson.kanjiObj) metaParts.push(`${lesson.kanjiObj.kanji.length} chữ Kanji`);
    unitMetaEl.textContent = metaParts.join(" • ");

    switchLessonTab(currentTab);
    renderVocabTab(lesson);
    renderGrammarTab(lesson);
    renderKanjiTab(lesson);
  }

  function openGenericCharModal(ch) {
    modalBodyEl.innerHTML = `
      <div style="text-align:center;max-width:420px;margin:0 auto">
        <h3 class="kanji-font" style="font-size:42px;margin:0 0 8px">${ch}</h3>
        <div class="stroke-panel" style="margin:0 auto">
          <div style="display:flex;justify-content:space-between;width:100%">
            <span class="unit-badge">Thứ tự nét KanjiVG</span>
            <span class="hint-text" id="stroke-status">...</span>
          </div>
          <div class="stroke-stage" id="stroke-stage"></div>
          <div class="stroke-controls">
            <button class="btn-small" id="replay-stroke-btn">▶ Phát lại nét</button>
            <button class="btn-small" id="show-all-stroke-btn">👁 Hiện tất cả</button>
          </div>
          <div class="draw-canvas-wrap" style="margin-top:8px">
            <canvas id="draw-canvas"></canvas>
          </div>
          <button class="btn-small" id="clear-canvas-btn">🧹 Xóa nét vẽ</button>
        </div>
      </div>
    `;
    modalEl.classList.add("open");
    modalEl.setAttribute("aria-hidden", "false");
    let strokeCtrl = null;
    window.KanjiStroke.renderStrokeOrder(ch, document.getElementById("stroke-stage"), document.getElementById("stroke-status")).then((c) => { strokeCtrl = c; });
    document.getElementById("replay-stroke-btn").addEventListener("click", () => { if (strokeCtrl) strokeCtrl.play(); });
    document.getElementById("show-all-stroke-btn").addEventListener("click", () => { if (strokeCtrl) strokeCtrl.showAll(); });
    const padCtrl = window.KanjiStroke.initDrawPad(document.getElementById("draw-canvas"), ch);
    document.getElementById("clear-canvas-btn").addEventListener("click", () => padCtrl.clear());
  }

  function openKanjiModalById(id) {
    const allKanji = KANJI_UNITS.flatMap((u) => u.kanji.map((k) => ({ ...k, unit: u.unit })));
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

    let strokeCtrl = null;
    window.KanjiStroke.renderStrokeOrder(k.char, document.getElementById("stroke-stage"), document.getElementById("stroke-status")).then((ctrl) => { strokeCtrl = ctrl; });
    document.getElementById("replay-stroke-btn").addEventListener("click", () => { if (strokeCtrl) strokeCtrl.play(); });
    document.getElementById("show-all-stroke-btn").addEventListener("click", () => { if (strokeCtrl) strokeCtrl.showAll(); });

    const padCtrl = window.KanjiStroke.initDrawPad(document.getElementById("draw-canvas"), k.char);
    document.getElementById("clear-canvas-btn").addEventListener("click", () => padCtrl.clear());

    document.getElementById("modal-speak-kanji").addEventListener("click", () => {
      const speakText = k.kun[0] ? k.kun[0].replace(/[()]/g, "") : k.char;
      window.KanjiSpeech.speak(speakText);
    });
    modalBodyEl.querySelectorAll("[data-speak]").forEach((btn) => {
      btn.addEventListener("click", () => window.KanjiSpeech.speak(btn.getAttribute("data-speak")));
    });
    if (prev) document.getElementById("modal-prev").addEventListener("click", () => openKanjiModalById(prev.id));
    if (next) document.getElementById("modal-next").addEventListener("click", () => openKanjiModalById(next.id));
  }

  window.openKanjiModalById = openKanjiModalById;

  function closeModal() {
    window.KanjiStroke.clearAnimation();
    modalEl.classList.remove("open");
    modalEl.setAttribute("aria-hidden", "true");
  }
  modalCloseBtn.addEventListener("click", closeModal);
  modalEl.addEventListener("click", (e) => { if (e.target === modalEl) closeModal(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeModal(); window.QuickDict.hidePopup(); }
  });

  // Practice Hub Controls
  function syncPracticeControls() {
    const target = practiceTargetSel.value;
    const validUnits = target === "vocab" ? MINNA_LESSONS.map((l) => l.unit) : KANJI_UNITS.map((u) => u.unit);
    practiceSessionGroup.style.display = target === "kanji" ? "flex" : "none";

    // Keep only valid selected units; if empty, select the first valid unit
    selectedPracticeUnits = new Set(Array.from(selectedPracticeUnits).filter((u) => validUnits.includes(u)));
    if (selectedPracticeUnits.size === 0 && validUnits.length) {
      selectedPracticeUnits.add(validUnits[0]);
    }

    practiceChipsEl.innerHTML = LESSONS.map((l) => {
      const enabled = validUnits.includes(l.unit);
      const selected = enabled && selectedPracticeUnits.has(l.unit);
      return `
        <button type="button" class="lesson-chip ${selected ? "selected" : ""} ${enabled ? "" : "disabled"}" data-punit="${l.unit}" ${enabled ? "" : "disabled"}>
          Bài ${l.unit}
        </button>
      `;
    }).join("");

    practiceChipsEl.querySelectorAll(".lesson-chip:not(.disabled)").forEach((chip) => {
      chip.addEventListener("click", () => {
        const u = Number(chip.getAttribute("data-punit"));
        if (selectedPracticeUnits.has(u)) selectedPracticeUnits.delete(u);
        else selectedPracticeUnits.add(u);
        syncPracticeControls();
      });
    });

    const pool = window.PracticeHub.buildPool(
      target,
      Array.from(selectedPracticeUnits),
      KANJI_UNITS,
      MINNA_LESSONS,
      practiceSessionSel.value
    );
    practicePoolInfoEl.textContent = `Đã chọn ${selectedPracticeUnits.size} bài • Tổng ${pool.length} ${target === "vocab" ? "từ vựng" : "chữ Kanji"}`;
  }

  practiceTargetSel.addEventListener("change", syncPracticeControls);
  practiceSessionSel.addEventListener("change", syncPracticeControls);

  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = btn.getAttribute("data-preset");
      const target = practiceTargetSel.value;
      const validUnits = target === "vocab" ? MINNA_LESSONS.map((l) => l.unit) : KANJI_UNITS.map((u) => u.unit);
      if (preset === "all") selectedPracticeUnits = new Set(validUnits);
      else if (preset === "none") selectedPracticeUnits = new Set();
      else {
        const [a, b] = preset.split("-").map(Number);
        selectedPracticeUnits = new Set(validUnits.filter((u) => u >= a && u <= b));
      }
      syncPracticeControls();
    });
  });

  document.getElementById("start-practice-btn").addEventListener("click", () => {
    window.PracticeHub.start(practiceContainerEl, {
      target: practiceTargetSel.value,
      mode: practiceModeSel.value,
      selectedUnits: Array.from(selectedPracticeUnits).sort((a, b) => a - b),
      sessionVal: practiceSessionSel.value,
      kanjiUnits: KANJI_UNITS,
      minnaLessons: MINNA_LESSONS
    });
  });

  // Search View
  function populateSelects() {
    searchUnitFilter.innerHTML =
      `<option value="ALL">Tất cả các bài (24–50)</option>` +
      LESSONS.map((l) => `<option value="${l.unit}">${l.title}: ${l.subtitle}</option>`).join("");
  }

  function runSearch() {
    const rawQuery = searchInput.value.trim();
    const q = rawQuery.toLowerCase();
    const unitFilter = searchUnitFilter.value;

    const kanjiMatches = [];
    const vocabMatches = [];
    const grammarMatches = [];

    KANJI_UNITS.forEach((u) => {
      if (unitFilter !== "ALL" && String(u.unit) !== unitFilter) return;
      u.kanji.forEach((k) => {
        const hay = [k.char, k.hanViet, k.meaning, ...k.on, ...k.kun, `bài ${u.unit}`, ...k.vocab.flatMap((v) => [v.word, v.reading, v.meaning])].join(" ").toLowerCase();
        if (!q || hay.includes(q)) kanjiMatches.push({ ...k, unit: u.unit });
      });
    });

    if (q) {
      MINNA_LESSONS.forEach((l) => {
        if (unitFilter !== "ALL" && String(l.unit) !== unitFilter) return;
        l.vocab.forEach((v) => {
          const hay = `${v.word} ${v.reading} ${v.meaning} bài ${l.unit}`.toLowerCase();
          if (hay.includes(q)) vocabMatches.push({ ...v, unit: l.unit });
        });
        l.grammar.forEach((g) => {
          const hay = `${g.pattern} ${g.meaning} ${g.explanation}`.toLowerCase();
          if (hay.includes(q)) grammarMatches.push({ ...g, unit: l.unit });
        });
      });
    }

    searchCountEl.textContent = `Tìm thấy ${vocabMatches.length} từ vựng • ${grammarMatches.length} ngữ pháp • ${kanjiMatches.length} Kanji`;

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

    const vocabHtml = vocabMatches.slice(0, 30).map((v) => `
      <div class="search-result-card" style="cursor:default">
        <div>
          <span class="unit-badge">Từ vựng • Bài ${v.unit}</span>
          <span class="jp" style="font-size:19px;font-weight:700;margin-left:8px">${window.QuickDict.rubyWord(v.word, v.reading)}</span>
          <span style="margin-left:10px;font-weight:600">${v.meaning}</span>
        </div>
        <button class="audio-icon-btn" data-speak="${v.word}">🔊</button>
      </div>
    `).join("");

    const grammarHtml = grammarMatches.slice(0, 15).map((g) => `
      <div class="search-result-card" style="cursor:default;flex-direction:column;align-items:flex-start">
        <div>
          <span class="unit-badge">Ngữ pháp • Bài ${g.unit}</span>
          <strong class="jp" style="margin-left:8px;color:var(--primary)">${g.pattern}</strong>
        </div>
        <div style="color:var(--accent);font-weight:600;margin-top:4px">${g.meaning}</div>
        <div class="hint-text" style="margin-top:2px">${g.explanation}</div>
      </div>
    `).join("");

    const kanjiHtml = kanjiMatches.slice(0, 30).map((k) => `
      <div class="search-result-card" data-open="${k.id}">
        <div style="display:flex;align-items:center;gap:14px">
          <div class="kanji-box" style="width:58px;height:58px;font-size:34px">${k.char}</div>
          <div>
            <div>
              <span class="unit-badge">Kanji • Bài ${k.unit} (#${k.num})</span>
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
    `).join("");

    searchResultsEl.innerHTML = remotePlaceholder + vocabHtml + grammarHtml + kanjiHtml;

    if (isJpQuery) {
      const kanjiChars = Array.from(new Set(rawQuery.split("").filter((c) => /[\u4e00-\u9faf]/.test(c))));
      Promise.all([
        window.QuickDict.fetchRemoteWord(rawQuery),
        Promise.all(kanjiChars.slice(0, 4).map((c) => window.QuickDict.fetchRemoteKanji(c)))
      ]).then(([rw, rkList]) => {
        const box = document.getElementById("remote-search-box");
        if (!box || searchInput.value.trim() !== rawQuery) return;
        const kanjiHtmlRemote = rkList.filter(Boolean).map((rk) => `
          <div style="margin-top:6px;font-size:13px">
            <strong class="kanji-font" style="font-size:18px;color:var(--primary)">${rk.char}</strong>
            (${rk.strokes || "?"} nét) — ${rk.meanings.slice(0, 4).join(", ")}
            <span class="readings-mini" style="margin-left:6px">ON: ${rk.on.join("・") || "—"} | KUN: ${rk.kun.join("・") || "—"}</span>
          </div>
        `).join("");
        if (!rw?.vi && !kanjiHtmlRemote) {
          box.remove();
          return;
        }
        box.innerHTML = `
          <div>
            <div style="font-size:12px;font-weight:700;color:var(--primary)">🌐 Từ điển mở rộng (Tất cả từ &amp; Kanji tiếng Nhật)</div>
            <div style="margin-top:4px;font-size:16px;font-weight:700" class="jp">
              ${rawQuery} ${rw && rw.romaji ? `<span style="font-weight:500;color:var(--primary);font-size:13px">【${rw.romaji}】</span>` : ""}
              ${rw && rw.vi ? `→ <span style="color:var(--text)">${rw.vi}</span>` : ""}
            </div>
            ${kanjiHtmlRemote}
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
    document.querySelectorAll(".mb-nav-btn[data-view]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-view") === viewName);
    });
    document.querySelectorAll(".view").forEach((v) => {
      v.classList.toggle("active", v.id === `view-${viewName}`);
    });
    if (viewName === "search") runSearch();
    if (viewName === "practice") syncPracticeControls();
  }

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.getAttribute("data-view")));
  });
  document.querySelectorAll(".mb-nav-btn[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      closeDrawer();
      switchView(btn.getAttribute("data-view"));
    });
  });

  document.getElementById("mobile-drawer-btn").addEventListener("click", openDrawer);
  document.getElementById("mb-drawer-btn").addEventListener("click", openDrawer);
  drawerBackdropEl.addEventListener("click", closeDrawer);

  accountBtn.addEventListener("click", () => {
    window.AuthManager.renderAuthModal(modalEl, modalBodyEl);
  });

  document.querySelectorAll(".lesson-tab").forEach((tab) => {
    tab.addEventListener("click", () => switchLessonTab(tab.getAttribute("data-tab")));
  });

  document.querySelectorAll(".session-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      currentSession = tab.getAttribute("data-session");
      const lesson = LESSONS.find((l) => l.unit === currentUnit);
      if (lesson) renderKanjiTab(lesson);
    });
  });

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
    voiceSelect.addEventListener("change", (e) => window.KanjiSpeech.setVoiceURI(e.target.value));
  }

  // Init
  updateAccountBtn();
  populateSelects();
  updateOverallProgress();
  renderSidebar();
  renderLessonView();
  syncPracticeControls();
  window.PracticeHub.start(practiceContainerEl, {
    target: "vocab",
    mode: "flashcard",
    selectedUnits: [26],
    sessionVal: "ALL",
    kanjiUnits: KANJI_UNITS,
    minnaLessons: MINNA_LESSONS
  });
})();
