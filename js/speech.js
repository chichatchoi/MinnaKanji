window.KanjiSpeech = (function () {
  const VOICE_STORAGE_KEY = "kanji_minna2_voice_v1";
  let rate = 0.95;
  let selectedVoiceURI = localStorage.getItem(VOICE_STORAGE_KEY) || "";
  let speakQueueTimer = null;

  function scoreVoice(v) {
    const name = (v.name || "").toLowerCase();
    let score = 0;
    if (v.lang === "ja-JP") score += 10;
    if (name.includes("natural")) score += 50;
    if (name.includes("online")) score += 40;
    if (name.includes("google")) score += 35;
    if (name.includes("nanami") || name.includes("keita")) score += 25;
    if (name.includes("kyoko") || name.includes("otoya") || name.includes("o-ren")) score += 20;
    return score;
  }

  function getJapaneseVoices() {
    if (!("speechSynthesis" in window)) return [];
    return window.speechSynthesis
      .getVoices()
      .filter((v) => v.lang && v.lang.toLowerCase().startsWith("ja"))
      .sort((a, b) => scoreVoice(b) - scoreVoice(a));
  }

  function getActiveVoice() {
    const voices = getJapaneseVoices();
    if (!voices.length) return null;
    if (selectedVoiceURI) {
      const found = voices.find((v) => v.voiceURI === selectedVoiceURI);
      if (found) return found;
    }
    return voices[0];
  }

  function populateVoiceSelect() {
    const sel = document.getElementById("voice-select");
    if (!sel) return;
    const voices = getJapaneseVoices();
    if (!voices.length) {
      sel.innerHTML = `<option value="">Giọng mặc định (ja-JP)</option>`;
      return;
    }
    const active = getActiveVoice();
    sel.innerHTML = voices
      .map((v) => {
        const cleanName = v.name
          .replace("Microsoft ", "")
          .replace(" Online (Natural) - Japanese (Japan)", " (Tự nhiên)")
          .replace(" - Japanese (Japan)", "");
        const isSel = active && v.voiceURI === active.voiceURI ? "selected" : "";
        return `<option value="${v.voiceURI}" ${isSel}>🎙️ ${cleanName}</option>`;
      })
      .join("");
  }

  function speakChunk(text, voice, onDone) {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "ja-JP";
    utter.rate = rate;
    utter.pitch = 1.04;
    if (voice) utter.voice = voice;
    if (onDone) utter.onend = onDone;
    window.speechSynthesis.speak(utter);
  }

  function speak(text) {
    if (!text) return;
    if (!("speechSynthesis" in window)) {
      alert("Trình duyệt của bạn không hỗ trợ đọc âm thanh (Web Speech API).");
      return;
    }
    if (speakQueueTimer) {
      clearTimeout(speakQueueTimer);
      speakQueueTimer = null;
    }
    window.speechSynthesis.cancel();

    const voice = getActiveVoice();
    // Split by sentence-ending punctuation for natural pauses
    const chunks = text
      .split(/(?<=[。？！?!])\s*/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (chunks.length <= 1) {
      speakChunk(text, voice);
      return;
    }

    let idx = 0;
    function next() {
      if (idx >= chunks.length) return;
      const chunk = chunks[idx++];
      speakChunk(chunk, voice, () => {
        speakQueueTimer = setTimeout(next, 160);
      });
    }
    next();
  }

  function toggleRate() {
    if (rate === 0.95) rate = 0.75;
    else if (rate === 0.75) rate = 1.1;
    else rate = 0.95;
    return rate;
  }

  function setVoiceURI(uri) {
    selectedVoiceURI = uri;
    localStorage.setItem(VOICE_STORAGE_KEY, uri);
  }

  function getRate() {
    return rate;
  }

  if ("speechSynthesis" in window) {
    window.speechSynthesis.onvoiceschanged = populateVoiceSelect;
    setTimeout(populateVoiceSelect, 100);
  }

  return { speak, toggleRate, getRate, setVoiceURI, populateVoiceSelect };
})();
