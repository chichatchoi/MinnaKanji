window.AuthManager = (function () {
  const ACCOUNTS_KEY = "minna2_accounts_v1";
  const CURRENT_USER_KEY = "minna2_current_user_v1";
  const LEGACY_KANJI_KEY = "kanji_minna2_mastered_v1";
  const LEGACY_VOCAB_KEY = "vocab_minna2_mastered_v1";

  let onAuthChangeCb = null;

  function hashPin(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  }

  function getAccounts() {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}");
  }

  function saveAccounts(accounts) {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  }

  function getCurrentUser() {
    return localStorage.getItem(CURRENT_USER_KEY) || null;
  }

  function getUserDataKey(username) {
    return username ? `minna2_userdata_${username}` : "minna2_userdata_guest";
  }

  function loadUserData(username) {
    const key = getUserDataKey(username);
    const raw = localStorage.getItem(key);
    if (raw) {
      return JSON.parse(raw);
    }
    // Migrate legacy guest progress if logging in for the first time
    const legacyK = JSON.parse(localStorage.getItem(LEGACY_KANJI_KEY) || "[]");
    const legacyV = JSON.parse(localStorage.getItem(LEGACY_VOCAB_KEY) || "[]");
    return {
      masteredKanji: legacyK,
      masteredVocab: legacyV,
      lastUnit: 26,
      gistId: "",
      updatedAt: new Date().toISOString()
    };
  }

  function saveUserData(username, data) {
    const payload = {
      ...data,
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(getUserDataKey(username), JSON.stringify(payload));
  }

  function register(username, password) {
    const u = (username || "").trim().toLowerCase();
    if (!u || u.length < 2) return { ok: false, msg: "Tên đăng nhập phải có ít nhất 2 ký tự." };
    if (!password || password.length < 3) return { ok: false, msg: "Mật khẩu/PIN phải có ít nhất 3 ký tự." };

    const accounts = getAccounts();
    if (accounts[u]) return { ok: false, msg: "Tài khoản này đã tồn tại. Hãy chọn Đăng nhập." };

    accounts[u] = {
      displayName: username.trim(),
      pinHash: hashPin(password),
      createdAt: new Date().toISOString()
    };
    saveAccounts(accounts);

    // Copy current guest progress into the new account so user doesn't lose progress
    const guestData = loadUserData(null);
    saveUserData(u, guestData);
    localStorage.setItem(CURRENT_USER_KEY, u);
    if (onAuthChangeCb) onAuthChangeCb(u);
    return { ok: true, user: u };
  }

  function login(username, password) {
    const u = (username || "").trim().toLowerCase();
    const accounts = getAccounts();
    if (!accounts[u]) return { ok: false, msg: "Không tìm thấy tài khoản này." };
    if (accounts[u].pinHash !== hashPin(password || "")) {
      return { ok: false, msg: "Mật khẩu/PIN chưa đúng." };
    }
    localStorage.setItem(CURRENT_USER_KEY, u);
    if (onAuthChangeCb) onAuthChangeCb(u);
    return { ok: true, user: u };
  }

  function logout() {
    localStorage.removeItem(CURRENT_USER_KEY);
    if (onAuthChangeCb) onAuthChangeCb(null);
  }

  function exportSyncCode(username) {
    const data = loadUserData(username);
    const json = JSON.stringify({
      k: data.masteredKanji || [],
      v: data.masteredVocab || [],
      u: data.lastUnit || 26
    });
    return btoa(unescape(encodeURIComponent(json)));
  }

  function importSyncCode(username, code) {
    try {
      const json = decodeURIComponent(escape(atob(code.trim())));
      const parsed = JSON.parse(json);
      if (!Array.isArray(parsed.k) || !Array.isArray(parsed.v)) {
        return { ok: false, msg: "Mã đồng bộ không hợp lệ." };
      }
      const cur = loadUserData(username);
      const mergedK = Array.from(new Set([...(cur.masteredKanji || []), ...parsed.k]));
      const mergedV = Array.from(new Set([...(cur.masteredVocab || []), ...parsed.v]));
      saveUserData(username, {
        ...cur,
        masteredKanji: mergedK,
        masteredVocab: mergedV,
        lastUnit: parsed.u || cur.lastUnit
      });
      if (onAuthChangeCb) onAuthChangeCb(username);
      return { ok: true, kanjiCount: mergedK.length, vocabCount: mergedV.length };
    } catch (_) {
      return { ok: false, msg: "Mã đồng bộ bị lỗi hoặc sai định dạng." };
    }
  }

  async function syncToGist(username, token) {
    const cleanToken = (token || "").trim();
    if (!cleanToken) return { ok: false, msg: "Vui lòng nhập GitHub Token (quyền gist)." };
    const data = loadUserData(username);
    const filename = `minna2-progress-${username || "guest"}.json`;
    const body = {
      description: "Minna no Nihongo II Learning Progress",
      public: false,
      files: {
        [filename]: { content: JSON.stringify(data, null, 2) }
      }
    };
    try {
      const url = data.gistId
        ? `https://api.github.com/gists/${data.gistId}`
        : "https://api.github.com/gists";
      const method = data.gistId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${cleanToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
      });
      if (!res.ok) return { ok: false, msg: `Lỗi GitHub (${res.status}). Kiểm tra lại Token.` };
      const resData = await res.json();
      saveUserData(username, { ...data, gistId: resData.id });
      return { ok: true, gistId: resData.id };
    } catch (e) {
      return { ok: false, msg: "Không thể kết nối GitHub." };
    }
  }

  async function pullFromGist(username, gistId, token) {
    const id = (gistId || "").trim();
    if (!id) return { ok: false, msg: "Vui lòng nhập Gist ID." };
    try {
      const headers = {};
      if (token && token.trim()) headers.Authorization = `Bearer ${token.trim()}`;
      const res = await fetch(`https://api.github.com/gists/${id}`, { headers });
      if (!res.ok) return { ok: false, msg: `Không tải được Gist (${res.status}).` };
      const gist = await res.json();
      const firstFile = Object.values(gist.files || {})[0];
      if (!firstFile || !firstFile.content) return { ok: false, msg: "Gist trống." };
      const parsed = JSON.parse(firstFile.content);
      const cur = loadUserData(username);
      saveUserData(username, {
        ...cur,
        masteredKanji: Array.from(new Set([...(cur.masteredKanji || []), ...(parsed.masteredKanji || [])])),
        masteredVocab: Array.from(new Set([...(cur.masteredVocab || []), ...(parsed.masteredVocab || [])])),
        gistId: id
      });
      if (onAuthChangeCb) onAuthChangeCb(username);
      return { ok: true };
    } catch (_) {
      return { ok: false, msg: "Lỗi đọc dữ liệu từ Gist." };
    }
  }

  function renderAuthModal(modalEl, bodyEl) {
    const user = getCurrentUser();
    const accounts = getAccounts();
    const displayName = user && accounts[user] ? accounts[user].displayName : "Khách (Chưa đăng nhập)";
    const userData = loadUserData(user);

    bodyEl.innerHTML = `
      <div style="max-width:480px;margin:0 auto">
        <div style="text-align:center;margin-bottom:16px">
          <div style="width:52px;height:52px;border-radius:50%;background:var(--primary);color:#fff;display:inline-grid;place-items:center;font-size:22px;font-weight:700">
            ${user ? displayName.charAt(0).toUpperCase() : "👤"}
          </div>
          <h2 style="margin:8px 0 4px">${user ? `Xin chào, ${displayName}` : "Đăng nhập / Lưu tiến độ"}</h2>
          <p class="hint-text">
            Đã thuộc: <strong>${(userData.masteredVocab || []).length} từ vựng</strong> • <strong>${(userData.masteredKanji || []).length} Kanji</strong>
          </p>
        </div>

        ${
          !user
            ? `
          <div class="auth-tabs">
            <button class="session-tab active" id="auth-tab-login">Đăng nhập</button>
            <button class="session-tab" id="auth-tab-reg">Tạo tài khoản mới</button>
          </div>
          <div class="auth-form">
            <input type="text" id="auth-username" class="auth-input" placeholder="Tên đăng nhập (vd: minh)" autocomplete="username" />
            <input type="password" id="auth-password" class="auth-input" placeholder="Mật khẩu hoặc PIN (từ 3 ký tự)" autocomplete="current-password" />
            <div id="auth-msg" class="auth-msg"></div>
            <button class="btn-primary" id="auth-submit-btn" style="width:100%">Đăng nhập</button>
          </div>
          `
            : `
          <div style="display:flex;justify-content:center;margin-bottom:16px">
            <button class="btn-danger-outline" id="auth-logout-btn">Đăng xuất (${displayName})</button>
          </div>
          `
        }

        <div class="sync-box">
          <h4 style="margin:0 0 6px;color:var(--primary)">📱 Đồng bộ giữa Điện thoại &amp; Máy tính</h4>
          <p class="hint-text" style="margin:0 0 10px">Copy <strong>Mã đồng bộ</strong> từ thiết bị cũ dán sang thiết bị mới để giữ nguyên toàn bộ từ vựng &amp; Kanji đã học:</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
            <button class="btn-small primary" id="sync-copy-btn">📋 Copy Mã đồng bộ</button>
            <button class="btn-small" id="sync-export-json">⬇️ Tải file sao lưu (.json)</button>
          </div>
          <div style="display:flex;gap:8px;margin-top:8px">
            <input type="text" id="sync-import-input" class="auth-input" style="margin:0;flex:1" placeholder="Dán mã đồng bộ vào đây..." />
            <button class="btn-secondary" id="sync-import-btn">Nhập</button>
          </div>
          <div id="sync-msg" class="auth-msg" style="margin-top:6px"></div>

          <details style="margin-top:12px">
            <summary style="font-size:12px;font-weight:600;cursor:pointer;color:var(--text-muted)">☁️ Đồng bộ đám mây qua GitHub Gist (Tùy chọn)</summary>
            <div style="margin-top:8px;display:flex;flex-direction:column;gap:8px">
              <input type="password" id="gist-token" class="auth-input" style="margin:0" placeholder="GitHub Token (quyền gist)" />
              <input type="text" id="gist-id" class="auth-input" style="margin:0" value="${userData.gistId || ""}" placeholder="Gist ID (để trống nếu tạo mới)" />
              <div style="display:flex;gap:8px">
                <button class="btn-small primary" id="gist-push-btn">☁️ Lưu lên Gist</button>
                <button class="btn-small" id="gist-pull-btn">⬇️ Tải từ Gist</button>
              </div>
            </div>
          </details>
        </div>
      </div>
    `;

    modalEl.classList.add("open");
    modalEl.setAttribute("aria-hidden", "false");

    if (!user) {
      let isRegister = false;
      const loginTab = document.getElementById("auth-tab-login");
      const regTab = document.getElementById("auth-tab-reg");
      const submitBtn = document.getElementById("auth-submit-btn");
      const msgEl = document.getElementById("auth-msg");

      loginTab.addEventListener("click", () => {
        isRegister = false;
        loginTab.classList.add("active");
        regTab.classList.remove("active");
        submitBtn.textContent = "Đăng nhập";
        msgEl.textContent = "";
      });
      regTab.addEventListener("click", () => {
        isRegister = true;
        regTab.classList.add("active");
        loginTab.classList.remove("active");
        submitBtn.textContent = "Tạo tài khoản & Lưu tiến độ hiện tại";
        msgEl.textContent = "";
      });

      submitBtn.addEventListener("click", () => {
        const u = document.getElementById("auth-username").value;
        const p = document.getElementById("auth-password").value;
        const res = isRegister ? register(u, p) : login(u, p);
        if (res.ok) {
          renderAuthModal(modalEl, bodyEl);
        } else {
          msgEl.textContent = res.msg;
          msgEl.style.color = "var(--accent)";
        }
      });
    } else {
      document.getElementById("auth-logout-btn").addEventListener("click", () => {
        logout();
        renderAuthModal(modalEl, bodyEl);
      });
    }

    const syncMsg = document.getElementById("sync-msg");
    document.getElementById("sync-copy-btn").addEventListener("click", () => {
      const code = exportSyncCode(user);
      navigator.clipboard?.writeText(code).then(() => {
        syncMsg.textContent = "✅ Đã copy Mã đồng bộ! Hãy dán vào thiết bị khác.";
        syncMsg.style.color = "var(--success)";
      }).catch(() => {
        prompt("Copy mã đồng bộ dưới đây:", code);
      });
    });

    document.getElementById("sync-export-json").addEventListener("click", () => {
      const data = loadUserData(user);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `minna2-backup-${user || "guest"}.json`;
      a.click();
    });

    document.getElementById("sync-import-btn").addEventListener("click", () => {
      const code = document.getElementById("sync-import-input").value;
      const res = importSyncCode(user, code);
      if (res.ok) {
        syncMsg.textContent = `✅ Đã khôi phục ${res.vocabCount} từ vựng & ${res.kanjiCount} Kanji!`;
        syncMsg.style.color = "var(--success)";
      } else {
        syncMsg.textContent = res.msg;
        syncMsg.style.color = "var(--accent)";
      }
    });

    document.getElementById("gist-push-btn").addEventListener("click", async () => {
      const tok = document.getElementById("gist-token").value;
      syncMsg.textContent = "Đang đồng bộ lên GitHub Gist...";
      const res = await syncToGist(user, tok);
      if (res.ok) {
        document.getElementById("gist-id").value = res.gistId;
        syncMsg.textContent = `✅ Đã lưu lên Gist! ID: ${res.gistId}`;
        syncMsg.style.color = "var(--success)";
      } else {
        syncMsg.textContent = res.msg;
        syncMsg.style.color = "var(--accent)";
      }
    });

    document.getElementById("gist-pull-btn").addEventListener("click", async () => {
      const tok = document.getElementById("gist-token").value;
      const id = document.getElementById("gist-id").value;
      syncMsg.textContent = "Đang tải từ GitHub Gist...";
      const res = await pullFromGist(user, id, tok);
      if (res.ok) {
        syncMsg.textContent = "✅ Đã tải & gộp tiến độ từ Gist!";
        syncMsg.style.color = "var(--success)";
        renderAuthModal(modalEl, bodyEl);
      } else {
        syncMsg.textContent = res.msg;
        syncMsg.style.color = "var(--accent)";
      }
    });
  }

  function onAuthChange(cb) {
    onAuthChangeCb = cb;
  }

  function getDisplayName() {
    const u = getCurrentUser();
    if (!u) return null;
    const acc = getAccounts();
    return acc[u] ? acc[u].displayName : u;
  }

  return {
    getCurrentUser,
    getDisplayName,
    loadUserData,
    saveUserData,
    renderAuthModal,
    onAuthChange
  };
})();
