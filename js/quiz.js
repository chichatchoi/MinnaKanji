window.KanjiQuiz = (function () {
  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function getFilteredPool(units, unitVal, sessionVal) {
    let selectedUnits = unitVal === "ALL" ? units : units.filter((u) => String(u.unit) === String(unitVal));
    let kanjiPool = [];
    selectedUnits.forEach((u) => {
      u.kanji.forEach((k) => {
        if (sessionVal === "ALL" || k.session === sessionVal) {
          kanjiPool.push({ ...k, unit: u.unit });
        }
      });
    });
    return { selectedUnits, kanjiPool };
  }

  function renderPDFWorksheet(container, selectedUnits) {
    let html = "";
    selectedUnits.forEach((u) => {
      if (!u.worksheet) return;
      const ws = u.worksheet;
      html += `
        <div class="quiz-card worksheet-block" data-unit="${u.unit}">
          <div class="section-head">
            <h3>📄 Bài tập PDF Worksheet — ${u.title}</h3>
            <button class="btn-primary check-ws-btn" data-unit="${u.unit}">Chấm điểm bài ${u.unit}</button>
          </div>

          <h4 style="color:var(--primary);margin-bottom:10px">I：＿＿＿の 読み方を 書いてください (Viết cách đọc Hiragana)</h4>
          <div class="ws-part1">
            ${ws.part1
              .map(
                (q, idx) => `
              <div class="worksheet-row">
                <div style="flex:1;min-width:240px">
                  <span style="font-weight:700;margin-right:6px">${idx + 1}.</span>
                  <span class="jp" style="font-size:16px">${window.QuickDict.wrapJapaneseHTML(
                    q.sentence.replace(q.target, `<u style="color:var(--accent);font-weight:700">${q.target}</u>`)
                  )}</span>
                  <button class="audio-icon-btn" style="margin-left:8px" data-speak="${q.sentence}" title="Nghe câu">🔊</button>
                </div>
                <div style="display:flex;align-items:center;gap:8px">
                  <input type="text" class="worksheet-input" data-answer="${q.answer}" placeholder="Nhập hiragana..." />
                  <span class="ws-feedback" style="font-size:13px;font-weight:600"></span>
                </div>
              </div>`
              )
              .join("")}
          </div>

          <h4 style="color:var(--primary);margin:18px 0 10px">II：（ ）の 漢字を えらんでください (Chọn chữ Kanji đúng)</h4>
          <div class="ws-part2">
            ${ws.part2
              .map(
                (q, idx) => `
              <div class="worksheet-row" style="flex-direction:column;align-items:flex-start">
                <div class="jp" style="font-size:16px">
                  <span style="font-weight:700;margin-right:6px">${idx + 1}.</span>
                  ${q.prompt.replace("＿＿＿", `<u style="color:var(--primary);font-weight:700">${q.underline}</u>`)}
                </div>
                <div style="display:flex;gap:10px;margin-top:6px;flex-wrap:wrap" class="ws-mc-group" data-answer="${q.answer}">
                  ${q.options
                    .map(
                      (opt) => `
                    <button class="quiz-option ws-mc-btn" style="padding:8px 20px;min-width:90px" data-val="${opt}">${opt}</button>
                  `
                    )
                    .join("")}
                  <span class="ws-mc-feedback" style="align-self:center;font-size:13px;font-weight:600"></span>
                </div>
              </div>`
              )
              .join("")}
          </div>
          <div class="ws-score-banner" style="margin-top:12px;font-weight:700;font-size:15px"></div>
        </div>
      `;
    });

    container.innerHTML = html || `<div class="quiz-card">Không có dữ liệu bài tập cho lựa chọn này.</div>`;

    // Bind Part II instant click
    container.querySelectorAll(".ws-mc-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const group = btn.closest(".ws-mc-group");
        const answer = group.getAttribute("data-answer");
        const chosen = btn.getAttribute("data-val");
        group.querySelectorAll(".ws-mc-btn").forEach((b) => {
          b.classList.remove("correct", "wrong");
          if (b.getAttribute("data-val") === answer) b.classList.add("correct");
        });
        const fb = group.querySelector(".ws-mc-feedback");
        if (chosen === answer) {
          fb.textContent = "✅ Chính xác!";
          fb.style.color = "var(--success)";
        } else {
          btn.classList.add("wrong");
          fb.textContent = `❌ Đáp án đúng: ${answer}`;
          fb.style.color = "var(--accent)";
        }
      });
    });

    // Bind Part I check button
    container.querySelectorAll(".check-ws-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const card = btn.closest(".worksheet-block");
        let correct = 0;
        const inputs = card.querySelectorAll(".worksheet-input");
        inputs.forEach((inp) => {
          const expected = inp.getAttribute("data-answer").trim();
          const val = inp.value.trim();
          const fb = inp.parentElement.querySelector(".ws-feedback");
          inp.classList.remove("ok", "err");
          if (val === expected) {
            inp.classList.add("ok");
            fb.textContent = "✅ Đúng";
            fb.style.color = "var(--success)";
            correct++;
          } else {
            inp.classList.add("err");
            fb.textContent = `→ ${expected}`;
            fb.style.color = "var(--accent)";
          }
        });
        const banner = card.querySelector(".ws-score-banner");
        banner.textContent = `Kết quả Phần I: ${correct} / ${inputs.length} câu đúng.`;
      });
    });

    container.querySelectorAll("[data-speak]").forEach((b) => {
      b.addEventListener("click", () => window.KanjiSpeech.speak(b.getAttribute("data-speak")));
    });
  }

  function runMultipleChoiceQuiz(container, questions, title) {
    if (questions.length === 0) {
      container.innerHTML = `<div class="quiz-card">Không đủ dữ liệu để tạo bài test cho lựa chọn này.</div>`;
      return;
    }

    let current = 0;
    let score = 0;
    let answered = false;

    function renderQuestion() {
      if (current >= questions.length) {
        const pct = Math.round((score / questions.length) * 100);
        container.innerHTML = `
          <div class="quiz-card" style="text-align:center">
            <h2>🎉 Hoàn thành ${title}!</h2>
            <p style="font-size:28px;font-weight:700;color:var(--primary);margin:12px 0">${score} / ${questions.length} (${pct}%)</p>
            <p class="hint-text">${pct >= 80 ? "Xuất sắc! Bạn đã nắm rất vững phần này." : "Hãy ôn lại những chữ còn nhầm lẫn nhé!"}</p>
            <button class="btn-primary" id="retry-quiz-btn" style="margin-top:12px">Làm lại bài mới</button>
          </div>
        `;
        document.getElementById("retry-quiz-btn").addEventListener("click", () => {
          current = 0;
          score = 0;
          questions = shuffle(questions);
          renderQuestion();
        });
        return;
      }

      answered = false;
      const q = questions[current];
      container.innerHTML = `
        <div class="quiz-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <span class="unit-badge">${title}</span>
            <span style="font-weight:700;font-size:13px">Câu ${current + 1} / ${questions.length} • Điểm: ${score}</span>
          </div>
          <div class="quiz-question-box">
            <div style="font-size:14px;color:var(--text-muted);margin-bottom:6px">${q.subtitle || ""}</div>
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
              <div class="${q.isKanjiPrompt ? "kanji-font" : "jp"}" style="font-size:${q.isKanjiPrompt ? "44px" : "24px"};font-weight:700">${q.prompt}</div>
              ${q.speak ? `<button class="audio-icon-btn" id="quiz-speak-btn">🔊 Nghe</button>` : ""}
            </div>
          </div>
          <div class="quiz-options">
            ${q.options
              .map(
                (opt) => `
              <button class="quiz-option" data-opt="${opt}">${opt}</button>
            `
              )
              .join("")}
          </div>
          <div id="quiz-feedback" style="margin-top:16px;font-weight:600"></div>
          <div style="margin-top:14px;display:flex;justify-content:flex-end">
            <button class="btn-primary" id="next-q-btn" style="display:none">Câu tiếp theo →</button>
          </div>
        </div>
      `;

      const speakBtn = document.getElementById("quiz-speak-btn");
      if (speakBtn) speakBtn.addEventListener("click", () => window.KanjiSpeech.speak(q.speak));

      container.querySelectorAll(".quiz-option").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (answered) return;
          answered = true;
          const chosen = btn.getAttribute("data-opt");
          const fb = document.getElementById("quiz-feedback");
          container.querySelectorAll(".quiz-option").forEach((b) => {
            if (b.getAttribute("data-opt") === q.answer) b.classList.add("correct");
          });
          if (chosen === q.answer) {
            score++;
            fb.textContent = `✅ Chính xác! ${q.explain || ""}`;
            fb.style.color = "var(--success)";
          } else {
            btn.classList.add("wrong");
            fb.textContent = `❌ Chưa đúng. Đáp án: ${q.answer}. ${q.explain || ""}`;
            fb.style.color = "var(--accent)";
          }
          if (q.speakAfter) window.KanjiSpeech.speak(q.speakAfter);
          document.getElementById("next-q-btn").style.display = "inline-block";
        });
      });

      document.getElementById("next-q-btn").addEventListener("click", () => {
        current++;
        renderQuestion();
      });
    }

    renderQuestion();
  }

  function start(container, units, unitVal, sessionVal, mode) {
    const { selectedUnits, kanjiPool } = getFilteredPool(units, unitVal, sessionVal);
    const allKanji = units.flatMap((u) => u.kanji);

    if (mode === "pdf") {
      renderPDFWorksheet(container, selectedUnits);
      return;
    }

    if (mode === "kanji") {
      const pool = shuffle(kanjiPool).slice(0, 12);
      const questions = pool.map((k) => {
        const distractors = shuffle(allKanji.filter((x) => x.char !== k.char))
          .slice(0, 3)
          .map((x) => x.char);
        return {
          prompt: `${k.hanViet} — ${k.meaning}`,
          subtitle: `Bài ${k.unit} • Buổi ${k.session} • Chọn chữ Kanji tương ứng:`,
          options: shuffle([k.char, ...distractors]),
          answer: k.char,
          explain: `ON: ${k.on.join(", ") || "—"} | KUN: ${k.kun.join(", ") || "—"}`,
          speakAfter: k.char
        };
      });
      runMultipleChoiceQuiz(container, questions, "Kiểm tra Mặt chữ");
      return;
    }

    if (mode === "reading") {
      const vocabItems = [];
      kanjiPool.forEach((k) => {
        k.vocab.forEach((v) => vocabItems.push({ ...v, unit: k.unit }));
      });
      const allVocab = allKanji.flatMap((k) => k.vocab);
      const pool = shuffle(vocabItems).slice(0, 12);
      const questions = pool.map((v) => {
        const distractors = shuffle(allVocab.filter((x) => x.reading !== v.reading))
          .slice(0, 3)
          .map((x) => x.reading);
        return {
          prompt: v.word,
          isKanjiPrompt: true,
          subtitle: `Bài ${v.unit} • Chọn cách đọc Hiragana đúng:`,
          options: shuffle([v.reading, ...distractors]),
          answer: v.reading,
          explain: `Nghĩa: ${v.meaning}`,
          speak: v.word,
          speakAfter: v.word
        };
      });
      runMultipleChoiceQuiz(container, questions, "Kiểm tra Cách đọc");
      return;
    }

    if (mode === "vocab") {
      const vocabItems = [];
      kanjiPool.forEach((k) => {
        k.vocab.forEach((v) => vocabItems.push({ ...v, unit: k.unit }));
      });
      const allVocab = allKanji.flatMap((k) => k.vocab);
      const pool = shuffle(vocabItems).slice(0, 12);
      const questions = pool.map((v) => {
        const distractors = shuffle(allVocab.filter((x) => x.word !== v.word))
          .slice(0, 3)
          .map((x) => x.word);
        return {
          prompt: `${v.reading} (${v.meaning})`,
          subtitle: `Bài ${v.unit} • Chọn từ Kanji tương ứng:`,
          options: shuffle([v.word, ...distractors]),
          answer: v.word,
          explain: `Cách đọc: ${v.reading}`,
          speak: v.word
        };
      });
      runMultipleChoiceQuiz(container, questions, "Kiểm tra Từ vựng");
    }
  }

  return { start };
})();
