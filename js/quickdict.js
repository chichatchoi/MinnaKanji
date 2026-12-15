window.QuickDict = (function () {
  const popup = document.getElementById("quick-dict-popup");
  let enabled = true;
  let hoverTimer = null;
  let hideTimer = null;
  let currentLookupToken = 0;

  const kanjiMap = new Map();
  const vocabMap = new Map();
  const remoteWordCache = new Map();
  const remoteKanjiCache = new Map();

  // Built-in common Japanese words (Minna I/II & N5-N4) for instant offline lookup
  const CORE_VOCAB = [
    ["先生", "せんせい", "Giáo viên, thầy/cô"],
    ["学生", "がくせい", "Học sinh, sinh viên"],
    ["大学", "だいがく", "Trường đại học"],
    ["学校", "がっこう", "Trường học"],
    ["会社", "かいしゃ", "Công ty"],
    ["病院", "びょういん", "Bệnh viện"],
    ["銀行", "ぎんこう", "Ngân hàng"],
    ["郵便局", "ゆうびんきょく", "Bưu điện"],
    ["日本", "にほん", "Nhật Bản"],
    ["日本語", "にほんご", "Tiếng Nhật"],
    ["東京", "とうきょう", "Tokyo"],
    ["富士山", "ふじさん", "Núi Phú Sĩ"],
    ["電車", "でんしゃ", "Tàu điện"],
    ["新幹線", "しんかんせん", "Tàu cao tốc Shinkansen"],
    ["自転車", "じてんしゃ", "Xe đạp"],
    ["車", "くるま", "Xe ô tô"],
    ["時間", "じかん", "Thời gian"],
    ["勉強", "べんきょう", "Học tập"],
    ["授業", "じゅぎょう", "Tiết học, giờ học"],
    ["教室", "きょうしつ", "Phòng học"],
    ["部屋", "へや", "Căn phòng"],
    ["窓", "まど", "Cửa sổ"],
    ["本", "ほん", "Sách"],
    ["辞書", "じしょ", "Từ điển"],
    ["手紙", "てがみ", "Thư"],
    ["資料", "しりょう", "Tài liệu"],
    ["天気", "てんき", "Thời tiết"],
    ["雨", "あめ", "Mưa"],
    ["海", "うみ", "Biển"],
    ["山", "やま", "Núi"],
    ["木", "き", "Cây"],
    ["水", "みず", "Nước"],
    ["お茶", "おちゃ", "Trà"],
    ["お酒", "おさけ", "Rượu"],
    ["料理", "りょうり", "Món ăn, nấu ăn"],
    ["野菜", "やさい", "Rau củ"],
    ["魚", "さかな", "Cá"],
    ["食べ物", "たべもの", "Đồ ăn"],
    ["家族", "かぞく", "Gia đình"],
    ["父", "ちち", "Bố (của mình)"],
    ["母", "はは", "Mẹ (của mình)"],
    ["子ども", "こども", "Trẻ em, con cái"],
    ["友だち", "ともだち", "Bạn bè"],
    ["彼", "かれ", "Anh ấy"],
    ["彼女", "かのじょ", "Cô ấy"],
    ["今日", "きょう", "Hôm nay"],
    ["昨日", "きのう", "Hôm qua"],
    ["明日", "あした", "Ngày mai"],
    ["毎日", "まいにち", "Mỗi ngày"],
    ["今晩", "こんばん", "Tối nay"],
    ["今夜", "こんや", "Đêm nay"],
    ["先週", "せんしゅう", "Tuần trước"],
    ["来週", "らいしゅう", "Tuần sau"],
    ["来月", "らいげつ", "Tháng sau"],
    ["来年", "らいねん", "Năm sau"],
    ["今年", "ことし", "Năm nay"],
    ["食べる", "たべる", "Ăn"],
    ["飲む", "のむ", "Uống"],
    ["行く", "いく", "Đi"],
    ["来る", "くる", "Đến"],
    ["帰る", "かえる", "Về"],
    ["見る", "みる", "Xem, nhìn"],
    ["聞く", "きく", "Nghe, hỏi"],
    ["話す", "はなす", "Nói chuyện"],
    ["書く", "かく", "Viết"],
    ["読む", "よむ", "Đọc"],
    ["買う", "かう", "Mua"],
    ["作る", "つくる", "Làm, chế tạo"],
    ["働く", "はたらく", "Làm việc"],
    ["寝る", "ねる", "Ngủ"],
    ["起きる", "おきる", "Thức dậy"],
    ["待つ", "まつ", "Đợi"],
    ["持つ", "もつ", "Cầm, mang"],
    ["使う", "つかう", "Sử dụng"],
    ["借りる", "かりる", "Mượn"],
    ["好き", "すき", "Thích"],
    ["上手", "じょうず", "Giỏi"],
    ["有名", "ゆうめい", "Nổi tiếng"],
    ["親切", "しんせつ", "Thân thiện, tốt bụng"],
    ["大切", "たいせつ", "Quan trọng"],
    ["便利", "べんり", "Tiện lợi"],
    ["静か", "しずか", "Yên tĩnh"],
    ["新しい", "あたらしい", "Mới"],
    ["古い", "ふるい", "Cũ"],
    ["大きい", "おおきい", "To, lớn"],
    ["小さい", "ちいさい", "Nhỏ"],
    ["長い", "ながい", "Dài"],
    ["高い", "たかい", "Cao, đắt"],
    ["安い", "やすい", "Rẻ"],
    ["難しい", "むずかしい", "Khó"],
    ["楽しい", "たのしい", "Vui vẻ"],
    ["悪い", "わるい", "Xấu, kém"],
    ["白い", "しろい", "Trắng"],
    ["赤い", "あかい", "Đỏ"],
    ["青い", "あおい", "Xanh dương"],
    ["暗い", "くらい", "Tối"],
    ["強い", "つよい", "Mạnh"],
    ["意味", "いみ", "Ý nghĩa"],
    ["名前", "なまえ", "Tên"],
    ["番号", "ばんごう", "Số"],
    ["交通", "こうつう", "Giao thông"],
    ["旅行", "りょこう", "Du lịch"],
    ["海外", "かいがい", "Nước ngoài"],
    ["医者", "いしゃ", "Bác sĩ"],
    ["電話", "でんわ", "Điện thoại"],
    ["財布", "さいふ", "Ví tiền"],
    ["冷蔵庫", "れいぞうこ", "Tủ lạnh"],
    ["切符", "きっぷ", "Vé"],
    ["駅", "えき", "Nhà ga"],
    ["道", "みち", "Con đường"],
    ["公園", "こうえん", "Công viên"],
    ["お寺", "おてら", "Chùa"],
    ["夏", "なつ", "Mùa hè"],
    ["春", "はる", "Mùa xuân"],
    ["秋", "あき", "Mùa thu"],
    ["冬", "ふゆ", "Mùa đông"]
  ];

  function buildIndex(units, minnaLessons) {
    kanjiMap.clear();
    vocabMap.clear();
    CORE_VOCAB.forEach(([word, reading, meaning]) => {
      vocabMap.set(word, { word, reading, meaning, source: "core" });
    });
    (minnaLessons || []).forEach((lesson) => {
      (lesson.vocab || []).forEach((v) => {
        const cleanWord = v.word.replace(/\[.*?\]/g, "");
        if (!vocabMap.has(cleanWord)) {
          vocabMap.set(cleanWord, {
            word: cleanWord,
            reading: v.reading,
            meaning: v.meaning,
            unit: lesson.unit,
            source: "minna"
          });
        }
      });
    });
    units.forEach((u) => {
      u.kanji.forEach((k) => {
        kanjiMap.set(k.char, { ...k, unit: u.unit });
        k.vocab.forEach((v) => {
          vocabMap.set(v.word, { ...v, unit: u.unit, kanjiId: k.id, source: "book" });
        });
      });
      if (u.worksheet && u.worksheet.vocabPairs) {
        u.worksheet.vocabPairs.forEach((vp) => {
          if (!vocabMap.has(vp.kanji) || vocabMap.get(vp.kanji).source !== "book") {
            vocabMap.set(vp.kanji, {
              word: vp.kanji,
              reading: vp.reading,
              meaning: vp.meaning,
              unit: u.unit,
              source: "book"
            });
          }
        });
      }
    });
  }

  function isKanji(ch) {
    if (!ch) return false;
    const code = ch.codePointAt(0);
    return (code >= 0x4e00 && code <= 0x9faf) || (code >= 0x3400 && code <= 0x4dbf) || ch === "々";
  }

  function isKana(ch) {
    if (!ch) return false;
    const code = ch.codePointAt(0);
    return (code >= 0x3040 && code <= 0x309f) || (code >= 0x30a0 && code <= 0x30ff);
  }

  function hasJapanese(str) {
    return /[\u3040-\u30ff\u4e00-\u9faf]/.test(str);
  }

  // Convert a single word + reading into inline <ruby> HTML (e.g. 始めます + はじめます => <ruby>始<rt>はじ</rt></ruby>めます)
  function rubyWord(word, reading) {
    if (!word || !reading) return word || "";
    if (!/[\u4e00-\u9faf]/.test(word)) return word;

    let p = 0;
    while (p < word.length && p < reading.length && word[p] === reading[p] && !isKanji(word[p])) {
      p++;
    }
    let sWord = word.length;
    let sRead = reading.length;
    while (
      sWord > p &&
      sRead > p &&
      word[sWord - 1] === reading[sRead - 1] &&
      !isKanji(word[sWord - 1])
    ) {
      sWord--;
      sRead--;
    }

    const prefix = word.slice(0, p);
    const coreWord = word.slice(p, sWord);
    const coreReading = reading.slice(p, sRead);
    const suffix = word.slice(sWord);

    return `${prefix}<ruby>${coreWord}<rt>${coreReading}</rt></ruby>${suffix}`;
  }

  // Align full Japanese sentence + full Hiragana reading into inline <ruby> + hoverable spans
  function rubySentence(jp, reading) {
    if (!jp) return "";
    if (!reading) return wrapJapaneseHTML(jp);

    // Split jp into alternating non-kanji and kanji runs
    const tokens = [];
    let buf = "";
    let bufIsKanji = isKanji(jp[0]);
    for (let i = 0; i < jp.length; i++) {
      const k = isKanji(jp[i]);
      if (k === bufIsKanji) {
        buf += jp[i];
      } else {
        tokens.push({ text: buf, isKanji: bufIsKanji });
        buf = jp[i];
        bufIsKanji = k;
      }
    }
    if (buf) tokens.push({ text: buf, isKanji: bufIsKanji });

    let rIdx = 0;
    let html = "";
    for (let t = 0; t < tokens.length; t++) {
      const tok = tokens[t];
      if (!tok.isKanji) {
        html += tok.text;
        // Advance rIdx past matching characters
        const cleanTok = tok.text.trim();
        if (cleanTok && reading.startsWith(cleanTok, rIdx)) {
          rIdx += cleanTok.length;
        } else {
          const found = cleanTok ? reading.indexOf(cleanTok, rIdx) : -1;
          if (found !== -1 && found - rIdx <= 12) {
            rIdx = found + cleanTok.length;
          }
        }
      } else {
        // Find next non-kanji anchor (keep punctuation like 、 。 as anchors)
        let nextAnchor = "";
        for (let k = t + 1; k < tokens.length; k++) {
          if (!tokens[k].isKanji) {
            const cleanNext = tokens[k].text.trim();
            if (cleanNext) {
              nextAnchor = cleanNext.slice(0, 3);
              break;
            }
          }
        }
        let rt = "";
        if (!nextAnchor) {
          rt = reading.slice(rIdx);
          rIdx = reading.length;
        } else {
          const anchorPos = reading.indexOf(nextAnchor, rIdx + 1);
          if (anchorPos !== -1 && anchorPos - rIdx <= 18) {
            rt = reading.slice(rIdx, anchorPos);
            rIdx = anchorPos;
          } else {
            // Fallback to known vocab reading if alignment misses
            const known = vocabMap.get(tok.text);
            rt = known ? known.reading : "";
          }
        }
        if (rt) {
          html += `<span class="jp-hoverable" data-lookup="${tok.text}"><ruby>${tok.text}<rt>${rt}</rt></ruby></span>`;
        } else {
          html += `<span class="jp-hoverable" data-lookup="${tok.text}">${tok.text}</span>`;
        }
      }
    }
    return html;
  }

  function wrapJapaneseHTML(text) {
    if (!text) return "";
    const words = Array.from(vocabMap.keys()).sort((a, b) => b.length - a.length);
    let out = "";
    let i = 0;
    while (i < text.length) {
      let matched = null;
      for (const w of words) {
        if (w.length >= 2 && text.startsWith(w, i)) {
          matched = w;
          break;
        }
      }
      if (matched) {
        out += `<span class="jp-hoverable" data-lookup="${matched}">${matched}</span>`;
        i += matched.length;
      } else if (isKanji(text[i])) {
        // Group consecutive kanji so unknown compounds can be looked up as a whole word
        let j = i + 1;
        while (j < text.length && isKanji(text[j])) j++;
        const chunk = text.slice(i, j);
        out += `<span class="jp-hoverable" data-lookup="${chunk}">${chunk}</span>`;
        i = j;
      } else {
        out += text[i];
        i += 1;
      }
    }
    return out;
  }

  async function fetchRemoteKanji(char) {
    if (remoteKanjiCache.has(char)) return remoteKanjiCache.get(char);
    try {
      const res = await fetch(`https://kanjiapi.dev/v1/kanji/${encodeURIComponent(char)}`);
      if (!res.ok) return null;
      const data = await res.json();
      const info = {
        char,
        on: data.on_readings || [],
        kun: data.kun_readings || [],
        meanings: data.meanings || [],
        strokes: data.stroke_count || null,
        jlpt: data.jlpt || null
      };
      remoteKanjiCache.set(char, info);
      return info;
    } catch (_) {
      return null;
    }
  }

  async function fetchRemoteWord(text) {
    if (remoteWordCache.has(text)) return remoteWordCache.get(text);
    try {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=ja|vi`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      const vi = (data && data.responseData && data.responseData.translatedText) ? data.responseData.translatedText.trim() : "";
      const result = { word: text, vi, romaji: "" };
      remoteWordCache.set(text, result);
      return result;
    } catch (_) {
      return null;
    }
  }

  function lookupLocal(rawText) {
    const text = rawText.trim();
    if (!text || !hasJapanese(text)) return null;

    const clean = text.replace(/[。、「」『』（）\s]/g, "");
    const exactVocab = vocabMap.get(clean) || vocabMap.get(text) || null;

    const matchedVocab = [];
    if (exactVocab) {
      matchedVocab.push(exactVocab);
    } else if (clean.length <= 16) {
      for (const [word, info] of vocabMap.entries()) {
        if (clean.includes(word) && word.length >= 2) {
          matchedVocab.push(info);
          if (matchedVocab.length >= 2) break;
        }
      }
    }

    const kanjiChars = [];
    const seen = new Set();
    for (const ch of clean) {
      if (isKanji(ch) && ch !== "々" && !seen.has(ch)) {
        seen.add(ch);
        kanjiChars.push(ch);
      }
    }

    const localKanji = kanjiChars.filter((c) => kanjiMap.has(c)).map((c) => kanjiMap.get(c));
    const unknownKanji = kanjiChars.filter((c) => !kanjiMap.has(c));

    return { raw: clean, matchedVocab, localKanji, unknownKanji };
  }

  function positionPopup(x, y) {
    const pad = 14;
    const rect = popup.getBoundingClientRect();
    let left = Math.min(window.innerWidth - rect.width - pad, Math.max(pad, x + 12));
    let top = y + 18;
    if (top + rect.height > window.innerHeight - pad) {
      top = Math.max(pad, y - rect.height - 14);
    }
    popup.style.left = `${left}px`;
    popup.style.top = `${top}px`;
  }

  function renderPopupContent(localRes, remoteWord, remoteKanjiList, loading) {
    let html = "";
    if (localRes.matchedVocab.length > 0) {
      const v = localRes.matchedVocab[0];
      const tag = v.unit ? `(Bài ${v.unit})` : `(Từ điển chung)`;
      html += `
        <div class="qd-header">
          <div>
            <span class="qd-word">${v.word}</span>
            <span class="qd-reading">【${v.reading}】</span>
          </div>
          <button class="qd-btn" data-speak="${v.word}">🔊 Đọc</button>
        </div>
        <div class="qd-meaning">${v.meaning} <span style="opacity:.65;font-size:11px">${tag}</span></div>
      `;
    } else {
      const rmText = remoteWord && remoteWord.romaji ? `【${remoteWord.romaji}】` : "";
      html += `
        <div class="qd-header">
          <div>
            <span class="qd-word">${localRes.raw}</span>
            <span class="qd-reading">${rmText}</span>
          </div>
          <button class="qd-btn" data-speak="${localRes.raw}">🔊 Đọc</button>
        </div>
      `;
      if (remoteWord && remoteWord.vi) {
        html += `<div class="qd-meaning">${remoteWord.vi} <span style="opacity:.65;font-size:11px">(Từ điển mở rộng)</span></div>`;
      } else if (loading) {
        html += `<div class="qd-meaning" style="opacity:.7">Đang tra từ điển mở rộng...</div>`;
      }
    }

    localRes.localKanji.slice(0, 4).forEach((k) => {
      html += `
        <div class="qd-kanji-row">
          <div>
            <span class="qd-kanji-char">${k.char}</span>
            <strong style="margin-left:6px;color:#fca5a5">${k.hanViet}</strong>
            <span style="margin-left:4px">(${k.meaning})</span>
            <div style="font-size:11px;color:#cbd5e1;margin-top:2px">
              Bài ${k.unit} • #${k.num} (${k.session}) | ON: ${k.on.join("・") || "—"} | KUN: ${k.kun.join("・") || "—"}
            </div>
          </div>
          <button class="qd-btn" data-open-kanji="${k.id}">Chi tiết</button>
        </div>
      `;
    });

    (remoteKanjiList || []).slice(0, 3).forEach((rk) => {
      if (!rk) return;
      html += `
        <div class="qd-kanji-row">
          <div>
            <span class="qd-kanji-char">${rk.char}</span>
            <span style="margin-left:6px;color:#e5e7eb">${rk.meanings.slice(0, 3).join(", ")}</span>
            <div style="font-size:11px;color:#cbd5e1;margin-top:2px">
              ${rk.strokes ? rk.strokes + " nét | " : ""}ON: ${rk.on.slice(0, 3).join("・") || "—"} | KUN: ${rk.kun.slice(0, 3).join("・") || "—"}
            </div>
          </div>
        </div>
      `;
    });

    popup.innerHTML = html;
  }

  async function showPopup(rawText, x, y) {
    if (!enabled) return;
    const localRes = lookupLocal(rawText);
    if (!localRes) return;

    const token = ++currentLookupToken;
    const needsRemoteWord = localRes.matchedVocab.length === 0;
    const needsRemoteKanji = localRes.unknownKanji.length > 0;

    renderPopupContent(localRes, null, [], needsRemoteWord || needsRemoteKanji);
    popup.classList.add("visible");
    popup.setAttribute("aria-hidden", "false");
    positionPopup(x, y);

    if (!needsRemoteWord && !needsRemoteKanji) return;

    const [remoteWord, remoteKanjiList] = await Promise.all([
      needsRemoteWord ? fetchRemoteWord(localRes.raw) : Promise.resolve(null),
      needsRemoteKanji
        ? Promise.all(localRes.unknownKanji.slice(0, 3).map(fetchRemoteKanji))
        : Promise.resolve([])
    ]);

    if (token !== currentLookupToken || !popup.classList.contains("visible")) return;
    renderPopupContent(localRes, remoteWord, remoteKanjiList, false);
    positionPopup(x, y);
  }

  function hidePopup() {
    popup.classList.remove("visible");
    popup.setAttribute("aria-hidden", "true");
  }

  document.addEventListener("mouseup", (e) => {
    if (!enabled) return;
    if (popup.contains(e.target)) return;
    const sel = window.getSelection();
    const selectedText = sel ? sel.toString().trim() : "";
    if (selectedText && selectedText.length <= 30 && hasJapanese(selectedText)) {
      showPopup(selectedText, e.clientX, e.clientY);
      return;
    }
    if (!e.target.closest(".jp-hoverable")) {
      hidePopup();
    }
  });

  document.addEventListener("mouseover", (e) => {
    if (!enabled) return;
    if (popup.contains(e.target)) {
      clearTimeout(hideTimer);
      return;
    }
    const target = e.target.closest(".jp-hoverable");
    if (!target) return;
    clearTimeout(hideTimer);
    clearTimeout(hoverTimer);
    const word = target.getAttribute("data-lookup") || target.textContent;
    const clientX = e.clientX;
    const clientY = e.clientY;
    hoverTimer = setTimeout(() => {
      const sel = window.getSelection();
      if (sel && sel.toString().trim().length > 0) return;
      showPopup(word, clientX, clientY);
    }, 180);
  });

  document.addEventListener("mouseout", (e) => {
    const target = e.target.closest(".jp-hoverable");
    if (!target && !popup.contains(e.target)) return;
    clearTimeout(hoverTimer);
    hideTimer = setTimeout(() => {
      const sel = window.getSelection();
      if (!sel || !sel.toString().trim()) {
        hidePopup();
      }
    }, 320);
  });

  popup.addEventListener("mouseenter", () => clearTimeout(hideTimer));
  popup.addEventListener("mouseleave", () => {
    hideTimer = setTimeout(hidePopup, 260);
  });

  popup.addEventListener("click", (e) => {
    const speakBtn = e.target.closest("[data-speak]");
    if (speakBtn) {
      window.KanjiSpeech.speak(speakBtn.getAttribute("data-speak"));
      return;
    }
    const openBtn = e.target.closest("[data-open-kanji]");
    if (openBtn && window.openKanjiModalById) {
      hidePopup();
      window.openKanjiModalById(openBtn.getAttribute("data-open-kanji"));
    }
  });

  function setEnabled(val) {
    enabled = val;
    if (!val) hidePopup();
  }

  return {
    buildIndex,
    wrapJapaneseHTML,
    rubyWord,
    rubySentence,
    fetchRemoteWord,
    fetchRemoteKanji,
    setEnabled,
    hidePopup
  };
})();
