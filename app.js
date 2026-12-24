/* =========================================================
   主應用程式控制器
   ========================================================= */
(function () {
  const { THEMES, escapeHtml, formatDateShort } = window.TravelData;
  const I = window.TravelIcons;

  const state = window.TravelStorage.loadLocalData();
  const session = {
    authMode: "local", // "local" | "open" | "members"
    user: { name: "本機管理員", role: "owner", isGuest: false },
    memberNames: [],
    publicView: false
  };
  let activeTab = "flights";

  function roleLabel(role) {
    if (role === "owner") return "管理員";
    if (role === "editor") return "可編輯";
    return "僅查看";
  }

  function isReadOnly() {
    if (!window.TravelStorage.isCloudEnabled()) return false;
    return (session.user?.role || "viewer") === "viewer";
  }

  function setLocalTheme(themeId) {
    state.config.theme = themeId;
    window.TravelStorage.saveLocalData(state);
    applyTheme(themeId);
  }

  function applySyncResult(res) {
    session.authMode = res.authMode || "open";
    session.user = res.user || { name: "旅伴", role: "owner", isGuest: false };
    session.memberNames = Array.isArray(res.memberNames) ? res.memberNames : [];
    session.publicView = Boolean(res.publicView);
    replaceState(res.data);
  }

  function toast(message, type) {
    const container = document.getElementById("toastContainer");
    const el = document.createElement("div");
    el.className = "toast " + (type || "");
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s ease";
      setTimeout(() => el.remove(), 260);
    }, 2600);
  }

  function applyTheme(themeId) {
    const found = THEMES.find((t) => t.id === themeId) || THEMES[0];
    document.documentElement.setAttribute("data-theme", found.id);
    const meta = document.getElementById("metaThemeColor");
    if (meta) meta.setAttribute("content", found.meta);
  }

  function renderHeader() {
    const cfg = state.config || {};
    document.getElementById("tripTitle").textContent = cfg.tripTitle || "我的旅遊手帳";
    document.title = `${cfg.tripTitle || "旅途手帳"}｜通用旅遊行程模板`;

    const meta = [];
    if (cfg.destination) meta.push(`<span class="meta-chip">${I.get("pin")} ${escapeHtml(cfg.destination)}</span>`);
    if (cfg.startDate || cfg.endDate) {
      const range = [formatDateShort(cfg.startDate), formatDateShort(cfg.endDate)].filter(Boolean).join(" ～ ");
      meta.push(`<span class="meta-chip">${I.get("calendar")} ${escapeHtml(range)}</span>`);
    }
    if (cfg.headcount) meta.push(`<span class="meta-chip">${I.get("users")} ${escapeHtml(cfg.headcount)}</span>`);
    document.getElementById("tripMeta").innerHTML = meta.join("");

    const banner = document.getElementById("sampleBanner");
    banner.hidden = !cfg.isSample || isReadOnly();

    // 套用唯讀模式樣式與角色徽章
    const readonly = isReadOnly();
    document.body.classList.toggle("is-readonly", readonly);
    const readonlyBanner = document.getElementById("readonlyBanner");
    if (readonlyBanner) readonlyBanner.hidden = !readonly;

    const tripsBtn = document.getElementById("tripsBtn");
    if (tripsBtn) tripsBtn.onclick = () => window.TravelModals.openTripsModal();
    const roleBtn = document.getElementById("roleBtn");
    const roleLabelEl = document.getElementById("roleLabel");
    if (roleBtn && roleLabelEl) {
      const showRole = window.TravelStorage.isCloudEnabled();
      roleBtn.hidden = !showRole;
      if (showRole) {
        const r = session.user?.role || "viewer";
        roleBtn.className = "role-pill " + r;
        roleLabelEl.textContent = `${roleLabel(r)}・${session.user?.name || "訪客"}`;
      }
    }

    // 依出國／國內模式切換第一分頁標籤
    const firstTabLabel = cfg.tripMode === "domestic" ? "交通住宿" : "航班住宿";
    document.querySelectorAll('.tab-btn[data-tab="flights"] > span:last-child, .tab-btn-m[data-tab="flights"] > span:last-child').forEach((el) => {
      el.textContent = firstTabLabel;
    });
  }

  function renderActiveTab() {
    const panel = document.getElementById(`panel-${activeTab}`);
    if (panel && typeof window.TravelViews[activeTab] === "function") {
      window.TravelViews[activeTab](panel, state);
    }
  }

  function renderAll() {
    applyTheme(state.config.theme || "sky");
    renderHeader();
    renderActiveTab();
  }

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll(".tab-btn, .tab-btn-m").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tab);
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("active", p.dataset.panel === tab);
    });
    renderActiveTab();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function replaceState(nextData) {
    const normalized = window.TravelStorage.normalizeData(nextData);
    Object.keys(state).forEach((k) => delete state[k]);
    Object.assign(state, normalized);
    renderAll();
  }

  async function upsertItem(collection, item, silent) {
    if (isReadOnly()) {
      toast("目前為唯讀檢視模式，無法修改資料", "warn");
      return;
    }
    if (!Array.isArray(state[collection])) state[collection] = [];
    const idx = state[collection].findIndex((x) => x.id === item.id);
    if (idx >= 0) {
      state[collection][idx] = item;
    } else {
      state[collection].push(item);
    }
    state.config.isSample = false;
    window.TravelStorage.saveLocalData(state);
    renderAll();

    if (window.TravelStorage.isCloudEnabled()) {
      try {
        await window.TravelStorage.syncMutation("upsert", { collection, item });
        if (!silent) toast("已儲存並同步至試算表", "success");
      } catch (err) {
        if (err.needsAuth) window.TravelModals.openAuthModal({ memberNames: err.memberNames, publicView: err.publicView, message: err.message });
        toast("本機已存，但雲端同步失敗：" + err.message, "warn");
      }
    } else if (!silent) {
      toast("已儲存於本機", "success");
    }
  }

  async function deleteItem(collection, id) {
    if (isReadOnly()) {
      toast("目前為唯讀檢視模式，無法刪除資料", "warn");
      return;
    }
    if (!Array.isArray(state[collection])) return;
    state[collection] = state[collection].filter((x) => x.id !== id);
    window.TravelStorage.saveLocalData(state);
    renderAll();

    if (window.TravelStorage.isCloudEnabled()) {
      try {
        await window.TravelStorage.syncMutation("delete", { collection, id });
        toast("已刪除並同步", "success");
      } catch (err) {
        toast("本機已刪除，但雲端同步失敗：" + err.message, "warn");
      }
    } else {
      toast("已刪除", "success");
    }
  }

  async function resetPackingChecks() {
    if (isReadOnly()) {
      toast("目前為唯讀檢視模式，無法重置", "warn");
      return;
    }
    state.packing = (state.packing || []).map((p) => Object.assign({}, p, { checked: false }));
    window.TravelStorage.saveLocalData(state);
    renderAll();

    if (window.TravelStorage.isCloudEnabled()) {
      try {
        await window.TravelStorage.syncMutation("replaceAll", { data: state });
        toast("已重置勾選並同步", "success");
      } catch (err) {
        toast("本機已重置，雲端同步失敗：" + err.message, "warn");
      }
    } else {
      toast("已重置所有勾選", "success");
    }
  }

  async function saveConfig(nextConfig) {
    if (isReadOnly()) {
      toast("目前為唯讀檢視模式，無法修改設定", "warn");
      return;
    }
    state.config = nextConfig;
    window.TravelStorage.saveLocalData(state);
    renderAll();

    if (window.TravelStorage.isCloudEnabled()) {
      try {
        await window.TravelStorage.syncMutation("saveConfig", { config: nextConfig });
        toast("設定已儲存並同步至試算表", "success");
      } catch (err) {
        toast("設定已存於本機，但雲端同步失敗：" + err.message, "warn");
      }
    } else {
      toast("設定已儲存", "success");
    }
  }

  function hydrateIcons() {
    document.getElementById("brandStamp").innerHTML = I.get("stamp");
    document.getElementById("settingsIcon").innerHTML = I.get("settings");
    const tripsIcon = document.getElementById("tripsIcon");
    if (tripsIcon) tripsIcon.innerHTML = I.get("map");
    const roleIcon = document.getElementById("roleIcon");
    if (roleIcon) roleIcon.innerHTML = I.get("users");
    document.querySelectorAll(".tab-icon[data-icon]").forEach((el) => {
      el.innerHTML = I.get(el.dataset.icon);
    });
  }

  async function switchTrip(trip) {
    const t = typeof trip === "string" ? { apiUrl: trip } : (trip || {});
    const cleanApi = String(t.apiUrl || "").trim();
    const cleanSheetId = String(t.sheetId || "").trim();
    const conn = window.TravelStorage.loadConnection();

    // 優先使用「單一共用後端（hubUrl + sheetId）」模式；無 sheetId 則相容舊版 standalone apiUrl
    const useUnified = Boolean(cleanSheetId && window.TravelStorage.isHubEnabled(conn));
    if (!useUnified && (!cleanApi || !/^https:\/\/script\.google\.com\//i.test(cleanApi))) {
      toast("這筆旅程尚未設定試算表 ID（sheetId）或 Web App 網址", "error");
      return false;
    }

    const changedTrip = useUnified
      ? conn.sheetId !== cleanSheetId
      : (conn.apiUrl !== cleanApi || Boolean(conn.sheetId));
    if (changedTrip) {
      conn.authName = "";
      conn.authPin = "";
      conn.passcode = "";
    }
    if (useUnified) {
      conn.sheetId = cleanSheetId;
      conn.apiUrl = cleanApi || conn.hubUrl;
    } else {
      conn.sheetId = "";
      conn.apiUrl = cleanApi;
    }
    window.TravelStorage.saveConnection(conn);
    await syncFromCloud(false);
    toast(`已切換至「${t.title || state.config.tripTitle || "旅程"}」`, "success");
    return true;
  }

  async function switchTripByApi(apiUrl, tripTitle) {
    return switchTrip({ apiUrl, title: tripTitle });
  }

  async function syncFromCloud(showToast) {
    const conn = window.TravelStorage.loadConnection();
    if (window.TravelStorage.isHubEnabled(conn)) {
      window.TravelStorage.fetchHubTrips(conn).catch(() => {});
    }
    if (!window.TravelStorage.isCloudEnabled()) {
      window.TravelModals.openSettingsModal();
      return;
    }
    try {
      const res = await window.TravelStorage.pullAll();
      if (res) {
        applySyncResult(res);
        if (showToast) toast("已同步最新資料！", "success");
      }
    } catch (err) {
      if (err.needsAuth) {
        session.memberNames = err.memberNames || [];
        session.publicView = Boolean(err.publicView);
        window.TravelModals.openAuthModal({
          memberNames: err.memberNames,
          publicView: err.publicView,
          message: err.message
        });
      } else {
        toast("同步失敗：" + err.message, "error");
      }
    }
  }

  function bindGlobalEvents() {
    document.querySelectorAll(".tab-btn, .tab-btn-m").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    const tripsBtn = document.getElementById("tripsBtn");
    if (tripsBtn) tripsBtn.onclick = () => window.TravelModals.openTripsModal();
    const roleBtn = document.getElementById("roleBtn");
    if (roleBtn) roleBtn.onclick = () => window.TravelModals.openAuthModal();
    const readonlyLoginBtn = document.getElementById("readonlyLoginBtn");
    if (readonlyLoginBtn) readonlyLoginBtn.onclick = () => window.TravelModals.openAuthModal({ clearPin: true });

    document.getElementById("openSettingsBtn").onclick = () => window.TravelModals.openSettingsModal();
    document.getElementById("bannerSettingsBtn").onclick = () => window.TravelModals.openSettingsModal();
    document.getElementById("bannerClearBtn").onclick = () => {
      window.TravelModals.confirmDialog({
        title: "清空範例開始新旅程",
        message: "確定要清空所有 [範例] 資料，建立空白旅程骨架嗎？",
        confirmText: "確定清空",
        danger: true,
        onConfirm: async () => {
          const empty = window.TravelData.createEmptyData(state.config);
          replaceState(empty);
          window.TravelStorage.saveLocalData(empty);
          if (window.TravelStorage.isCloudEnabled()) {
            try { await window.TravelStorage.syncMutation("replaceAll", { data: empty }); } catch (_) {}
          }
          toast("已清空範例，開始規劃你的旅程吧！", "success");
        }
      });
    };

    document.getElementById("syncBtn").onclick = () => syncFromCloud(true);

    document.getElementById("modalCloseBtn").onclick = () => window.TravelModals.closeModal();
    document.getElementById("modalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "modalBackdrop") window.TravelModals.closeModal();
    });

    document.getElementById("lightboxCloseBtn").onclick = () => window.TravelModals.closeLightbox();
    document.getElementById("lightboxBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "lightboxBackdrop") window.TravelModals.closeLightbox();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!document.getElementById("lightboxBackdrop").hidden) {
          window.TravelModals.closeLightbox();
        } else if (!document.getElementById("modalBackdrop").hidden) {
          window.TravelModals.closeModal();
        }
      }
    });
  }

  function initSyncStatus() {
    window.TravelStorage.onStatus((status, text) => {
      const dot = document.getElementById("syncDot");
      const label = document.getElementById("syncLabel");
      dot.className = "sync-dot " + status;
      label.textContent = text;
    });

    const conn = window.TravelStorage.loadConnection();
    if (window.TravelStorage.isHubEnabled(conn)) {
      window.TravelStorage.fetchHubTrips(conn)
        .then((trips) => {
          // 若是全新裝置只帶了 ?hub=... 還沒選定任何旅程，自動載入第一筆（優先進行中）
          const latest = window.TravelStorage.loadConnection();
          if (!window.TravelStorage.isCloudEnabled(latest) && trips.length > 0) {
            const first = trips.find((t) => t.status === "進行中" && (t.sheetId || t.apiUrl))
              || trips.find((t) => t.sheetId || t.apiUrl);
            if (first) switchTrip(first);
          }
        })
        .catch(() => {});
    }
    if (window.TravelStorage.isCloudEnabled(conn)) {
      window.TravelStorage.setStatus("syncing", "連線中…");
      window.TravelStorage.pullAll(conn)
        .then((res) => {
          if (res) applySyncResult(res);
        })
        .catch((err) => {
          if (err && err.needsAuth) {
            session.memberNames = err.memberNames || [];
            session.publicView = Boolean(err.publicView);
            window.TravelModals.openAuthModal({
              memberNames: err.memberNames,
              publicView: err.publicView,
              message: err.message
            });
          } else {
            toast("無法連線雲端試算表，已暫時顯示本機資料", "warn");
          }
        });
    } else {
      window.TravelStorage.setStatus("local", "本機模式");
    }
  }

  window.TravelApp = {
    state,
    session,
    roleLabel,
    isReadOnly,
    setLocalTheme,
    applySyncResult,
    syncFromCloud,
    switchTrip,
    switchTripByApi,
    toast,
    applyTheme,
    switchTab,
    replaceState,
    upsertItem,
    deleteItem,
    resetPackingChecks,
    saveConfig,
    renderAll
  };

  hydrateIcons();
  bindGlobalEvents();
  renderAll();
  initSyncStatus();
})();
