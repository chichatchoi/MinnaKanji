window.PracticeHub = (function () {
  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function buildPool(target, selectedUnits, kanjiUnits, minnaLessons, sessionVal) {
    if (target === "vocab") {
      const items = [];
      minnaLessons.forEach((l) => {
        if (!selectedUnits.includes(l.unit)) return;
        l.vocab.forEach((v, idx) => {
          items.push({
            id: `v-${l.unit}-${idx}`,
            unit: l.unit,
            word: v.word,
            reading: v.reading,
            meaning: v.meaning,
            group: v.group || ""
          });
        });
      });
      return items;
    }

    // Kanji pool
    const items = [];
    kanjiUnits.forEach((u) => {
      if (!selectedUnits.includes(u.unit)) return;
      u.kanji.forEach((k) => {
        if (sessionVal === "ALL" || k.session === sessionVal) {
          items.push({
            id: k.id,
            unit: u.unit,
            num: k.num,
            session: k.session,
            char: k.char,
            hanViet: k.hanViet,
            meaning: k.meaning,
            on: k.on,
            kun: k.kun,
            vocab: k.vocab
          });
        }
      });
    });
    return items;
  }

  function renderFlashcard(container, pool, target) {
    if (!pool.length) {
      container.innerHTML = `<div class="quiz-card">Vui lòng chọn ít nhất 1 bài có dữ liệu để ôn tập.</div>`;
      return;
    }

    let deck = shuffle(pool);
    let idx = 0;
    let remembered = 0;
    let reverse = false;
    let flipped = false;

    function render() {
      if (idx >= deck.length) {
        container.innerHTML = `
          <div class="quiz-card" style="text-align:center">
            <h2>🎉 Đã hoàn thành lượt Flashcard!</h2>
            <p style="font-size:22px;font-weight:700;color:var(--primary);margin:10px 0">
              Đã nhớ: ${remembered} / ${deck.length} thẻ
            </p>
            <div style="display:flex;gap:10px;justify-content:center;margin-top:16px;flex-wrap:wrap">
              <button class="btn-primary" id="fc-restart">🔄 Ôn lại toàn bộ</button>
            </div>
          </div>
        `;
        document.getElementById("fc-restart").addEventListener("click", () => {
          deck = shuffle(pool);
          idx = 0;
          remembered = 0;
          flipped = false;
          render();
        });
        return;
      }

      const item = deck[idx];
      let frontHtml = "";
      let backHtml = "";
      let speakText = "";

      if (target === "vocab") {
        speakText = item.word;
        const rubyHtml = window.QuickDict.rubyWord(item.word, item.reading);
        const jpSide = `
          <div class="unit-badge">Bài ${item.unit} ${item.group ? "• Nhóm " + item.group : ""}</div>
          <div class="fc-main-jp">${rubyHtml}</div>
          ${item.word !== item.reading ? `<div class="hint-text" style="margin-top:4px">${item.reading}</div>` : ""}
        `;
        const viSide = `
          <div class="unit-badge">Nghĩa tiếng Việt</div>
          <div class="fc-meaning">${item.meaning}</div>
          <div class="jp" style="font-size:18px;color:var(--text-muted);margin-top:6px">${item.word} (${item.reading})</div>
        `;
        frontHtml = reverse ? viSide : jpSide;
        backHtml = reverse ? jpSide : viSide;
      } else {
        speakText = item.char;
        const onStr = item.on.length ? item.on.join("・") : "—";
        const kunStr = item.kun.length ? item.kun.join("・") : "—";
        const jpSide = `
          <div class="unit-badge">Bài ${item.unit} • #${item.num} (Buổi ${item.unit}${item.session})</div>
          <div class="kanji-font" style="font-size:84px;font-weight:700;line-height:1.1;margin:8px 0">${item.char}</div>
        `;
        const viSide = `
          <div class="han-viet" style="font-size:18px">${item.hanViet}</div>
          <div class="fc-meaning">${item.meaning}</div>
          <div class="readings-mini" style="font-size:14px">ON: ${onStr} | KUN: ${kunStr}</div>
          <div class="jp" style="font-size:14px;margin-top:10px;color:var(--text-muted)">
            ${item.vocab.slice(0, 2).map((v) => `${v.word} (${v.reading}: ${v.meaning})`).join(" • ")}
          </div>
        `;
        frontHtml = reverse ? viSide : jpSide;
        backHtml = reverse ? jpSide : viSide;
      }

      container.innerHTML = `
        <div class="flashcard-wrap">
          <div class="flashcard-progress-bar">
            <span>Thẻ ${idx + 1} / ${deck.length} (Đã nhớ: ${remembered})</span>
            <div style="display:flex;gap:8px">
              <button class="btn-chip" id="fc-reverse">${reverse ? "🔁 Việt → Nhật" : "🔁 Nhật → Việt"}</button>
              <button class="btn-chip" id="fc-shuffle">🔀 Xáo trộn</button>
            </div>
          </div>

          <div class="flashcard-scene" id="fc-scene" title="Bấm vào thẻ để lật">
            <div class="flashcard ${flipped ? "flipped" : ""}" id="fc-card">
              <div class="flashcard-face">
                ${frontHtml}
                <span class="hint-text" style="margin-top:14px">Bấm để xem đáp án</span>
              </div>
              <div class="flashcard-face flashcard-back">
                ${backHtml}
              </div>
            </div>
          </div>

          <div class="flashcard-controls">
            <button class="btn-secondary" id="fc-prev" ${idx === 0 ? "disabled" : ""}>← Trước</button>
            <button class="btn-secondary" id="fc-speak">🔊 Nghe</button>
            <button class="btn-danger-outline" id="fc-again">🔁 Chưa nhớ (Ôn lại)</button>
            <button class="btn-success" id="fc-know">✓ Đã nhớ</button>
          </div>
        </div>
      `;

      document.getElementById("fc-scene").addEventListener("click", () => {
        flipped = !flipped;
        document.getElementById("fc-card").classList.toggle("flipped", flipped);
      });
      document.getElementById("fc-speak").addEventListener("click", () => window.KanjiSpeech.speak(speakText));
      document.getElementById("fc-prev").addEventListener("click", () => {
        if (idx > 0) { idx--; flipped = false; render(); }
      });
      document.getElementById("fc-know").addEventListener("click", () => {
        remembered++;
        idx++;
        flipped = false;
        render();
      });
      document.getElementById("fc-again").addEventListener("click", () => {
        // Push a copy later in the deck to review again
        deck.push(item);
        idx++;
        flipped = false;
        render();
      });
      document.getElementById("fc-reverse").addEventListener("click", () => {
        reverse = !reverse;
        flipped = false;
        render();
      });
      document.getElementById("fc-shuffle").addEventListener("click", () => {
        deck = shuffle(pool);
        idx = 0;
        remembered = 0;
        flipped = false;
        render();
      });
    }

    render();
  }

  function renderMultipleChoice(container, pool, allPool, target, mode) {
    if (pool.length < 2) {
      container.innerHTML = `<div class="quiz-card">Cần ít nhất 2 mục trong các bài đã chọn để tạo bài trắc nghiệm.</div>`;
      return;
    }

    let questions = shuffle(pool).slice(0, 15).map((item) => {
      if (target === "vocab") {
        if (mode === "mc-jp-vi") {
          const dist = shuffle(allPool.filter((x) => x.meaning !== item.meaning)).slice(0, 3).map((x) => x.meaning);
          return {
            prompt: window.QuickDict.rubyWord(item.word, item.reading),
            subtitle: `Bài ${item.unit} • Chọn nghĩa tiếng Việt đúng:`,
            options: shuffle([item.meaning, ...dist]),
            answer: item.meaning,
            explain: `${item.word} (${item.reading})`,
            speak: item.word
          };
        }
        if (mode === "mc-vi-jp") {
          const dist = shuffle(allPool.filter((x) => x.word !== item.word)).slice(0, 3).map((x) => x.word);
          return {
            prompt: item.meaning,
            subtitle: `Bài ${item.unit} • Chọn từ tiếng Nhật tương ứng:`,
            options: shuffle([item.word, ...dist]),
            answer: item.word,
            explain: `Cách đọc: ${item.reading}`,
            speakAfter: item.word
          };
        }
        // mc-reading
        const dist = shuffle(allPool.filter((x) => x.reading !== item.reading)).slice(0, 3).map((x) => x.reading);
        return {
          prompt: item.word,
          isKanjiPrompt: true,
          subtitle: `Bài ${item.unit} • Chọn cách đọc Hiragana đúng:`,
          options: shuffle([item.reading, ...dist]),
          answer: item.reading,
          explain: `Nghĩa: ${item.meaning}`,
          speak: item.word
        };
      }

      // Kanji target
      if (mode === "mc-jp-vi") {
        const dist = shuffle(allPool.filter((x) => x.char !== item.char)).slice(0, 3).map((x) => `${x.hanViet} — ${x.meaning}`);
        const ans = `${item.hanViet} — ${item.meaning}`;
        return {
          prompt: item.char,
          isKanjiPrompt: true,
          subtitle: `Bài ${item.unit} (#${item.num}) • Chọn Âm Hán Việt & nghĩa:`,
          options: shuffle([ans, ...dist]),
          answer: ans,
          explain: `ON: ${item.on.join(", ") || "—"} | KUN: ${item.kun.join(", ") || "—"}`,
          speak: item.char
        };
      }
      if (mode === "mc-vi-jp") {
        const dist = shuffle(allPool.filter((x) => x.char !== item.char)).slice(0, 3).map((x) => x.char);
        return {
          prompt: `${item.hanViet} — ${item.meaning}`,
          subtitle: `Bài ${item.unit} • Chọn chữ Kanji tương ứng:`,
          options: shuffle([item.char, ...dist]),
          answer: item.char,
          explain: `ON: ${item.on.join(", ") || "—"} | KUN: ${item.kun.join(", ") || "—"}`,
          speakAfter: item.char
        };
      }
      // mc-reading for Kanji
      const correctRead = item.kun[0] ? item.kun[0].replace(/[()]/g, "") : (item.on[0] || "—");
      const dist = shuffle(allPool.filter((x) => x.char !== item.char))
        .slice(0, 3)
        .map((x) => (x.kun[0] ? x.kun[0].replace(/[()]/g, "") : (x.on[0] || "—")));
      return {
        prompt: item.char,
        isKanjiPrompt: true,
        subtitle: `Bài ${item.unit} • Chọn âm đọc (KUN/ON) của chữ Kanji:`,
        options: shuffle([correctRead, ...dist]),
        answer: correctRead,
        explain: `${item.hanViet} — ${item.meaning}`,
        speak: item.char
      };
    });

    let current = 0;
    let score = 0;
    let wrongList = [];

    function renderQ() {
      if (current >= questions.length) {
        const pct = Math.round((score / questions.length) * 100);
        container.innerHTML = `
          <div class="quiz-card" style="text-align:center">
            <h2>🎉 Hoàn thành Trắc nghiệm!</h2>
            <p style="font-size:28px;font-weight:700;color:var(--primary);margin:12px 0">${score} / ${questions.length} (${pct}%)</p>
            ${wrongList.length ? `<div style="text-align:left;margin:16px auto;max-width:520px;background:var(--accent-light);padding:12px 16px;border-radius:10px">
              <strong style="color:var(--accent)">Các câu cần ôn lại (${wrongList.length}):</strong>
              <ul style="margin:8px 0 0;padding-left:18px;font-size:14px">
                ${wrongList.map((w) => `<li><strong>${w.prompt}</strong> → ${w.answer} (${w.explain})</li>`).join("")}
              </ul>
            </div>` : `<p class="hint-text">Tuyệt vời! Bạn trả lời đúng 100%.</p>`}
            <button class="btn-primary" id="mc-retry" style="margin-top:12px">Làm bộ câu mới</button>
          </div>
        `;
        document.getElementById("mc-retry").addEventListener("click", () => {
          renderMultipleChoice(container, pool, allPool, target, mode);
        });
        return;
      }

      const q = questions[current];
      let answered = false;
      container.innerHTML = `
        <div class="quiz-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <span class="unit-badge">Trắc nghiệm (${target === "vocab" ? "Từ vựng" : "Kanji"})</span>
            <span style="font-weight:700;font-size:13px">Câu ${current + 1} / ${questions.length} • Điểm: ${score}</span>
          </div>
          <div class="quiz-question-box">
            <div style="font-size:14px;color:var(--text-muted);margin-bottom:6px">${q.subtitle}</div>
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
              <div class="${q.isKanjiPrompt ? "kanji-font" : "jp"}" style="font-size:${q.isKanjiPrompt ? "46px" : "26px"};font-weight:700;line-height:1.8">${q.prompt}</div>
              ${q.speak ? `<button class="audio-icon-btn" id="mc-speak">🔊 Nghe</button>` : ""}
            </div>
          </div>
          <div class="quiz-options">
            ${q.options.map((opt) => `<button class="quiz-option" data-opt="${opt}">${opt}</button>`).join("")}
          </div>
          <div id="mc-feedback" style="margin-top:14px;font-weight:600"></div>
          <div style="margin-top:14px;display:flex;justify-content:flex-end">
            <button class="btn-primary" id="mc-next" style="display:none">Câu tiếp theo →</button>
          </div>
        </div>
      `;

      const spk = document.getElementById("mc-speak");
      if (spk) spk.addEventListener("click", () => window.KanjiSpeech.speak(q.speak));

      container.querySelectorAll(".quiz-option").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (answered) return;
          answered = true;
          const chosen = btn.getAttribute("data-opt");
          const fb = document.getElementById("mc-feedback");
          container.querySelectorAll(".quiz-option").forEach((b) => {
            if (b.getAttribute("data-opt") === q.answer) b.classList.add("correct");
          });
          if (chosen === q.answer) {
            score++;
            fb.textContent = `✅ Chính xác! ${q.explain}`;
            fb.style.color = "var(--success)";
          } else {
            btn.classList.add("wrong");
            fb.textContent = `❌ Chưa đúng. Đáp án: ${q.answer} (${q.explain})`;
            fb.style.color = "var(--accent)";
            wrongList.push(q);
          }
          if (q.speakAfter) window.KanjiSpeech.speak(q.speakAfter);
          document.getElementById("mc-next").style.display = "inline-block";
        });
      });

      document.getElementById("mc-next").addEventListener("click", () => {
        current++;
        renderQ();
      });
    }

    renderQ();
  }

  function renderFillBlank(container, pool, target) {
    if (!pool.length) {
      container.innerHTML = `<div class="quiz-card">Vui lòng chọn ít nhất 1 bài có dữ liệu để luyện điền chữ.</div>`;
      return;
    }

    const items = shuffle(pool).slice(0, 15);
    let idx = 0;
    let score = 0;
    let wrongItems = [];

    function normalize(s) {
      return (s || "").trim().toLowerCase().replace(/[～〜~\s]/g, "");
    }

    function renderStep() {
      if (idx >= items.length) {
        const pct = Math.round((score / items.length) * 100);
        container.innerHTML = `
          <div class="quiz-card" style="text-align:center">
            <h2>🎉 Hoàn thành Điền chữ!</h2>
            <p style="font-size:28px;font-weight:700;color:var(--primary);margin:12px 0">${score} / ${items.length} (${pct}%)</p>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
              ${wrongItems.length ? `<button class="btn-danger-outline" id="fill-retry-wrong">🔁 Ôn lại ${wrongItems.length} câu sai</button>` : ""}
              <button class="btn-primary" id="fill-retry-all">Làm lượt mới</button>
            </div>
          </div>
        `;
        if (wrongItems.length) {
          document.getElementById("fill-retry-wrong").addEventListener("click", () => renderFillBlank(container, wrongItems, target));
        }
        document.getElementById("fill-retry-all").addEventListener("click", () => renderFillBlank(container, pool, target));
        return;
      }

      const item = items[idx];
      let checked = false;
      const promptTitle = target === "vocab" ? item.meaning : `${item.hanViet} — ${item.meaning}`;
      const hintStr =
        target === "vocab"
          ? `Gợi ý: ${item.reading.length} chữ Kana ${item.group ? "• Động từ nhóm " + item.group : ""}`
          : `Gợi ý: Bài ${item.unit} • ${item.on.length ? "ON: " + item.on.join("/") : ""} ${item.kun.length ? "KUN: " + item.kun.join("/") : ""}`;

      container.innerHTML = `
        <div class="quiz-card" style="text-align:center">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
            <span class="unit-badge">Điền chữ (${target === "vocab" ? "Từ vựng" : "Kanji"})</span>
            <span style="font-weight:700;font-size:13px">Câu ${idx + 1} / ${items.length} • Điểm: ${score}</span>
          </div>

          <div style="font-size:13px;color:var(--text-muted);margin-bottom:6px">Bài ${item.unit} • Nhập từ tiếng Nhật (Hiragana hoặc Kanji)</div>
          <div style="font-size:26px;font-weight:700;color:var(--primary);margin-bottom:6px">${promptTitle}</div>
          <div class="hint-text" style="margin-bottom:16px">${hintStr}</div>

          <div style="display:flex;flex-direction:column;align-items:center;gap:12px">
            <input type="text" id="fill-input" class="fill-input" placeholder="Gõ tiếng Nhật..." autocomplete="off" />
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
              <button class="btn-secondary" id="fill-hint-btn">🔊 Nghe gợi ý</button>
              <button class="btn-primary" id="fill-check-btn">Kiểm tra (Enter)</button>
              <button class="btn-primary" id="fill-next-btn" style="display:none">Câu tiếp theo →</button>
            </div>
          </div>
          <div id="fill-feedback" style="margin-top:16px;font-weight:600;font-size:15px"></div>
        </div>
      `;

      const inp = document.getElementById("fill-input");
      const checkBtn = document.getElementById("fill-check-btn");
      const nextBtn = document.getElementById("fill-next-btn");
      const fb = document.getElementById("fill-feedback");
      inp.focus();

      document.getElementById("fill-hint-btn").addEventListener("click", () => {
        window.KanjiSpeech.speak(target === "vocab" ? item.word : item.char);
      });

      function doCheck() {
        if (checked) {
          idx++;
          renderStep();
          return;
        }
        checked = true;
        const val = normalize(inp.value);
        let isOk = false;
        let displayAns = "";

        if (target === "vocab") {
          const accepted = [normalize(item.word), normalize(item.reading)];
          isOk = val.length > 0 && accepted.includes(val);
          displayAns = `${item.word} (${item.reading})`;
        } else {
          const accepted = [
            normalize(item.char),
            normalize(item.hanViet),
            ...item.kun.map((k) => normalize(k.replace(/[()]/g, ""))),
            ...item.on.map((o) => normalize(o))
          ];
          isOk = val.length > 0 && accepted.includes(val);
          displayAns = `${item.char} (${item.hanViet})`;
        }

        if (isOk) {
          score++;
          inp.classList.add("ok");
          fb.innerHTML = `✅ Chính xác! <span class="jp">${displayAns}</span>`;
          fb.style.color = "var(--success)";
        } else {
          inp.classList.add("err");
          fb.innerHTML = `❌ Chưa đúng. Đáp án: <strong class="jp">${displayAns}</strong>`;
          fb.style.color = "var(--accent)";
          wrongItems.push(item);
        }
        window.KanjiSpeech.speak(target === "vocab" ? item.word : item.char);
        checkBtn.style.display = "none";
        nextBtn.style.display = "inline-block";
      }

      checkBtn.addEventListener("click", doCheck);
      nextBtn.addEventListener("click", () => { idx++; renderStep(); });
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") doCheck();
      });
    }

    renderStep();
  }

  function start(container, config) {
    const { target, mode, selectedUnits, sessionVal, kanjiUnits, minnaLessons } = config;
    if (mode === "pdf") {
      const firstKanjiUnit = selectedUnits.find((u) => kanjiUnits.some((k) => k.unit === u)) || "ALL";
      const unitArg = selectedUnits.length > 1 ? "ALL" : firstKanjiUnit;
      window.KanjiQuiz.start(container, kanjiUnits, unitArg, sessionVal, "pdf");
      return;
    }

    const pool = buildPool(target, selectedUnits, kanjiUnits, minnaLessons, sessionVal);
    const allUnits = target === "vocab" ? minnaLessons.map((l) => l.unit) : kanjiUnits.map((u) => u.unit);
    const allPool = buildPool(target, allUnits, kanjiUnits, minnaLessons, "ALL");

    if (mode === "flashcard") {
      renderFlashcard(container, pool, target);
    } else if (mode === "fill") {
      renderFillBlank(container, pool, target);
    } else {
      renderMultipleChoice(container, pool, allPool, target, mode);
    }
  }

  return { start, buildPool };
})();
