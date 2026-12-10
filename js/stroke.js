window.KanjiStroke = (function () {
  let animTimer = null;

  function toKanjiVGCode(char) {
    return char.codePointAt(0).toString(16).padStart(5, "0");
  }

  function clearAnimation() {
    if (animTimer) {
      clearTimeout(animTimer);
      animTimer = null;
    }
  }

  async function renderStrokeOrder(char, stageEl, statusEl) {
    clearAnimation();
    stageEl.innerHTML = `<span class="hint-text">Đang tải nét viết...</span>`;
    const hex = toKanjiVGCode(char);
    const urls = [
      `https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji/${hex}.svg`,
      `https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/${hex}.svg`
    ];

    let svgText = null;
    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          svgText = await res.text();
          break;
        }
      } catch (_) {
        // try next mirror
      }
    }

    if (!svgText) {
      stageEl.innerHTML = `
        <div style="text-align:center">
          <div class="kanji-font" style="font-size:110px;line-height:1;color:#274c77">${char}</div>
          <div class="hint-text" style="margin-top:6px">Không tải được SVG nét (cần mạng để xem hoạt ảnh KanjiVG)</div>
        </div>`;
      if (statusEl) statusEl.textContent = "Chế độ ngoại tuyến";
      return null;
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, "image/svg+xml");
    const svg = doc.querySelector("svg");
    if (!svg) return null;

    svg.setAttribute("viewBox", "0 0 109 109");
    svg.removeAttribute("width");
    svg.removeAttribute("height");

    // Style strokes and numbers
    const paths = Array.from(svg.querySelectorAll("path"));
    const numbers = Array.from(svg.querySelectorAll("text"));

    // Add faint background guide strokes
    const bgGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
    bgGroup.setAttribute("style", "fill:none;stroke:#e2ddd3;stroke-width:4;stroke-linecap:round;stroke-linejoin:round;");
    paths.forEach((p) => bgGroup.appendChild(p.cloneNode(true)));
    svg.insertBefore(bgGroup, svg.firstChild);

    paths.forEach((p) => {
      p.style.fill = "none";
      p.style.stroke = "#274c77";
      p.style.strokeWidth = "4.2";
      p.style.strokeLinecap = "round";
      p.style.strokeLinejoin = "round";
    });
    numbers.forEach((t) => {
      t.style.fill = "#c94c4c";
      t.style.fontSize = "7.5px";
      t.style.fontWeight = "700";
    });

    stageEl.innerHTML = "";
    stageEl.appendChild(svg);

    function play() {
      clearAnimation();
      let idx = 0;
      paths.forEach((p) => {
        const len = p.getTotalLength();
        p.style.transition = "none";
        p.style.strokeDasharray = len;
        p.style.strokeDashoffset = len;
        p.style.stroke = "#274c77";
      });
      numbers.forEach((n) => (n.style.opacity = "0.25"));

      function step() {
        if (idx >= paths.length) {
          if (statusEl) statusEl.textContent = `Hoàn tất ${paths.length} nét`;
          return;
        }
        const p = paths[idx];
        const len = p.getTotalLength();
        if (numbers[idx]) numbers[idx].style.opacity = "1";
        p.style.stroke = "#c94c4c";
        // Force reflow
        p.getBoundingClientRect();
        const duration = Math.max(260, Math.min(650, len * 6));
        p.style.transition = `stroke-dashoffset ${duration}ms ease-out`;
        p.style.strokeDashoffset = "0";
        if (statusEl) statusEl.textContent = `Nét ${idx + 1} / ${paths.length}`;

        const current = p;
        animTimer = setTimeout(() => {
          current.style.stroke = "#274c77";
          idx += 1;
          step();
        }, duration + 90);
      }
      step();
    }

    function showAll() {
      clearAnimation();
      paths.forEach((p) => {
        p.style.transition = "none";
        p.style.strokeDasharray = "none";
        p.style.strokeDashoffset = "0";
        p.style.stroke = "#274c77";
      });
      numbers.forEach((n) => (n.style.opacity = "1"));
      if (statusEl) statusEl.textContent = `Tổng ${paths.length} nét`;
    }

    play();
    return { play, showAll, strokeCount: paths.length };
  }

  function initDrawPad(canvas, char) {
    const ctx = canvas.getContext("2d");
    const size = 220;
    canvas.width = size;
    canvas.height = size;

    function drawGuide() {
      ctx.clearRect(0, 0, size, size);
      // Crosshair
      ctx.save();
      ctx.strokeStyle = "#e8e4dc";
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(size / 2, 0);
      ctx.lineTo(size / 2, size);
      ctx.moveTo(0, size / 2);
      ctx.lineTo(size, size / 2);
      ctx.stroke();
      ctx.restore();

      // Faint Kanji watermark
      ctx.save();
      ctx.fillStyle = "rgba(39, 76, 119, 0.12)";
      ctx.font = '150px "Noto Serif JP", "Yu Mincho", serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(char, size / 2, size / 2 + 6);
      ctx.restore();
    }

    drawGuide();

    let drawing = false;
    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {
        x: ((clientX - rect.left) / rect.width) * size,
        y: ((clientY - rect.top) / rect.height) * size
      };
    }

    function start(e) {
      e.preventDefault();
      drawing = true;
      const pos = getPos(e);
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    }

    function move(e) {
      if (!drawing) return;
      e.preventDefault();
      const pos = getPos(e);
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#1f242d";
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    }

    function end() {
      drawing = false;
    }

    canvas.addEventListener("mousedown", start);
    canvas.addEventListener("mousemove", move);
    window.addEventListener("mouseup", end);
    canvas.addEventListener("touchstart", start, { passive: false });
    canvas.addEventListener("touchmove", move, { passive: false });
    canvas.addEventListener("touchend", end);

    return { clear: drawGuide };
  }

  return { renderStrokeOrder, initDrawPad, clearAnimation };
})();
