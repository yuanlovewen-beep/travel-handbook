/* =========================================================
   本機儲存 + Google Sheets（Apps Script Web App）共編同步層
   - 支援 ?api=網址 參數自動連線
   - 支援「成員名單＋角色權限（owner / editor / viewer）」與個人 PIN 驗證
   - POST 使用 text/plain;charset=utf-8 避免 Apps Script CORS preflight 錯誤
   - 內建本地圖片壓縮工具（可上傳至 Google Drive 或存本機預覽）
   ========================================================= */
(function () {
  const LS_DATA_KEY = "travel_handbook_data_v1";
  const LS_CONN_KEY = "travel_handbook_conn_v1";
  const DEFAULT_API_URL = "";

  let statusCallback = null;

  function setStatus(state, text) {
    if (typeof statusCallback === "function") {
      statusCallback(state, text);
    }
  }

  function loadConnection() {
    let conn = {
      apiUrl: DEFAULT_API_URL,
      passcode: "",
      authName: "",
      authPin: "",
      lastSyncedAt: "",
      hubUrl: "",
      hubPasscode: "",
      sheetId: "",
      cachedTrips: []
    };
    try {
      const raw = localStorage.getItem(LS_CONN_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          conn = Object.assign(conn, parsed);
          if (!conn.apiUrl) conn.apiUrl = DEFAULT_API_URL;
          if (!Array.isArray(conn.cachedTrips)) conn.cachedTrips = [];
        }
      }
    } catch (_) {}

    // 支援網址參數 ?api=...&code=...&hub=...&hubCode=... 自動帶入共編試算表／總目錄
    try {
      const params = new URLSearchParams(window.location.search);
      const qApi = params.get("api");
      const qCode = params.get("code");
      const qName = params.get("user");
      const qHub = params.get("hub");
      const qHubCode = params.get("hubCode");
      const qSheetId = params.get("sheetId");
      let changed = false;

      if (qHub && /^https:\/\/script\.google\.com\//i.test(qHub)) {
        conn.hubUrl = qHub.trim();
        if (qHubCode != null) conn.hubPasscode = qHubCode;
        changed = true;
      }
      if (qSheetId && /^[A-Za-z0-9_-]{20,}$/.test(qSheetId.trim())) {
        if (conn.sheetId !== qSheetId.trim()) {
          conn.authName = "";
          conn.authPin = "";
        }
        conn.sheetId = qSheetId.trim();
        if (conn.hubUrl && !qApi) conn.apiUrl = conn.hubUrl;
        changed = true;
      }
      if (qApi && /^https:\/\/script\.google\.com\//i.test(qApi)) {
        // 若換成別趟試算表網址，清除舊的登入資訊
        if (conn.apiUrl && conn.apiUrl !== qApi.trim()) {
          conn.authName = "";
          conn.authPin = "";
        }
        conn.apiUrl = qApi.trim();
        if (!qSheetId) conn.sheetId = "";
        if (qCode != null) conn.passcode = qCode;
        if (qName != null) conn.authName = qName;
        changed = true;
      }
      if (changed) saveConnection(conn);
    } catch (_) {}

    return conn;
  }

  function saveConnection(conn) {
    try {
      localStorage.setItem(LS_CONN_KEY, JSON.stringify(conn || {}));
    } catch (_) {}
  }

  function loadLocalData() {
    try {
      const raw = localStorage.getItem(LS_DATA_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && parsed.config) {
          return normalizeData(parsed);
        }
      }
    } catch (_) {}
    const sample = window.TravelData.createSampleData();
    saveLocalData(sample);
    return sample;
  }

  function saveLocalData(data) {
    try {
      localStorage.setItem(LS_DATA_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      console.warn("localStorage 寫入失敗（可能超過容量）:", e);
      return false;
    }
  }

  function normalizeData(data) {
    const base = window.TravelData.createEmptyData();
    const cfg = Object.assign({}, base.config, data.config || {});
    cfg.companions = Array.isArray(cfg.companions) ? cfg.companions.filter(Boolean) : ["旅伴 A", "旅伴 B"];
    cfg.rates = Object.assign({}, window.TravelData.DEFAULT_RATES, cfg.rates || {});
    cfg.dayHotels = cfg.dayHotels && typeof cfg.dayHotels === "object" ? cfg.dayHotels : {};
    cfg.publicView = Boolean(cfg.publicView);
    return {
      config: cfg,
      flights: Array.isArray(data.flights) ? data.flights : [],
      hotels: Array.isArray(data.hotels) ? data.hotels : [],
      itinerary: Array.isArray(data.itinerary) ? data.itinerary : [],
      expenses: Array.isArray(data.expenses) ? data.expenses : [],
      packing: Array.isArray(data.packing) ? data.packing : [],
      spots: Array.isArray(data.spots) ? data.spots : []
    };
  }

  function isCloudEnabled(conn) {
    const c = conn || loadConnection();
    const hasApi = Boolean(c.apiUrl && /^https:\/\/script\.google\.com\//i.test(c.apiUrl));
    const hasHubTrip = Boolean(c.sheetId && c.hubUrl && /^https:\/\/script\.google\.com\//i.test(c.hubUrl));
    return hasApi || hasHubTrip;
  }

  function resolveEndpoint_(c) {
    if (c.sheetId && c.hubUrl && /^https:\/\/script\.google\.com\//i.test(c.hubUrl)) {
      return c.hubUrl;
    }
    return c.apiUrl || "";
  }

  function makeAuthError(json) {
    const err = new Error(json.error || "雲端驗證失敗");
    err.needsAuth = Boolean(json.needsAuth);
    err.authMode = json.authMode || "";
    err.memberNames = Array.isArray(json.memberNames) ? json.memberNames : [];
    err.publicView = Boolean(json.publicView);
    return err;
  }

  async function apiGet(action, conn) {
    const c = conn || loadConnection();
    const endpoint = resolveEndpoint_(c);
    const sep = endpoint.includes("?") ? "&" : "?";
    const paramsObj = {
      action,
      passcode: c.passcode || "",
      hubPasscode: c.hubPasscode || "",
      authName: c.authName || "",
      authPin: c.authPin || "",
      _t: String(Date.now())
    };
    if (c.sheetId && endpoint === c.hubUrl) paramsObj.sheetId = c.sheetId;
    const qs = new URLSearchParams(paramsObj);
    const url = `${endpoint}${sep}${qs.toString()}`;
    const res = await fetch(url, { method: "GET", redirect: "follow" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json.ok) throw makeAuthError(json);
    return json;
  }

  async function apiPost(payload, conn) {
    const c = conn || loadConnection();
    const endpoint = resolveEndpoint_(c);
    const extra = {
      passcode: c.passcode || "",
      hubPasscode: c.hubPasscode || "",
      authName: c.authName || "",
      authPin: c.authPin || ""
    };
    if (c.sheetId && endpoint === c.hubUrl) extra.sheetId = c.sheetId;
    const body = JSON.stringify(Object.assign({}, payload, extra));
    const res = await fetch(endpoint, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json.ok) throw makeAuthError(json);
    return json;
  }

  async function pullAll(conn) {
    const c = conn || loadConnection();
    if (!isCloudEnabled(c)) {
      setStatus("local", "本機模式");
      return null;
    }
    setStatus("syncing", "同步中…");
    try {
      const json = await apiGet("getAll", c);
      const normalized = normalizeData(json.data || {});
      saveLocalData(normalized);
      c.lastSyncedAt = new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" });
      saveConnection(c);
      setStatus("synced", `已同步 ${c.lastSyncedAt}`);
      return {
        data: normalized,
        authMode: json.authMode || "open",
        user: json.user || { name: "旅伴", role: "owner", isGuest: false },
        memberNames: Array.isArray(json.memberNames) ? json.memberNames : [],
        publicView: Boolean(json.publicView)
      };
    } catch (err) {
      if (err.needsAuth) {
        setStatus("warn", "請登入");
      } else {
        setStatus("error", "同步失敗");
      }
      throw err;
    }
  }

  async function syncMutation(action, payload) {
    const c = loadConnection();
    if (!isCloudEnabled(c)) {
      setStatus("local", "本機模式");
      return { localOnly: true };
    }
    setStatus("syncing", "儲存中…");
    try {
      const json = await apiPost(Object.assign({ action }, payload), c);
      c.lastSyncedAt = new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" });
      saveConnection(c);
      setStatus("synced", `已同步 ${c.lastSyncedAt}`);
      return json;
    } catch (err) {
      setStatus("error", err.needsAuth ? "需登入" : "同步失敗");
      throw err;
    }
  }

  async function fetchMembersAndLogs(conn) {
    return apiGet("getMembers", conn);
  }

  async function saveMembersList(members, conn) {
    return apiPost({ action: "saveMembers", members }, conn);
  }

  async function fetchActivityLogs(conn) {
    return apiGet("getLogs", conn);
  }

  /* 壓縮本地圖片為較輕量的 JPEG Data URL */
  function compressImageFile(file, maxWidth, quality) {
    const mw = maxWidth || 960;
    const q = quality || 0.72;
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("讀取圖片失敗"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("圖片格式不支援"));
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > mw) {
            h = Math.round((h * mw) / w);
            w = mw;
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", q));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadOrInlineImage(file) {
    const dataUrl = await compressImageFile(file, 960, 0.72);
    const c = loadConnection();
    if (isCloudEnabled(c)) {
      try {
        const res = await apiPost({
          action: "uploadImage",
          filename: file.name || `photo_${Date.now()}.jpg`,
          mimeType: "image/jpeg",
          dataUrl
        }, c);
        if (res.url) return { url: res.url, mode: "drive" };
      } catch (e) {
        console.warn("Drive 上傳失敗，改用本機壓縮預覽:", e);
      }
    }
    return { url: dataUrl, mode: "local" };
  }

  function exportJson(data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = (data.config?.tripTitle || "travel-handbook").replace(/[\\/:*?"<>|]/g, "_");
    a.href = url;
    a.download = `${safeName}_備份.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function isHubEnabled(conn) {
    const c = conn || loadConnection();
    return Boolean(c.hubUrl && /^https:\/\/script\.google\.com\//i.test(c.hubUrl));
  }

  async function hubGet(action, conn) {
    const c = conn || loadConnection();
    const sep = c.hubUrl.includes("?") ? "&" : "?";
    const qs = new URLSearchParams({
      action,
      passcode: c.hubPasscode || "",
      _t: String(Date.now())
    });
    const res = await fetch(`${c.hubUrl}${sep}${qs.toString()}`, { method: "GET", redirect: "follow" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json.ok) {
      const err = new Error(json.error || "總目錄連線失敗");
      err.needsHubAuth = Boolean(json.needsHubAuth);
      throw err;
    }
    return json;
  }

  async function hubPost(payload, conn) {
    const c = conn || loadConnection();
    const body = JSON.stringify(Object.assign({}, payload, {
      passcode: c.hubPasscode || ""
    }));
    const res = await fetch(c.hubUrl, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json.ok) {
      const err = new Error(json.error || "總目錄寫入失敗");
      err.needsHubAuth = Boolean(json.needsHubAuth);
      throw err;
    }
    return json;
  }

  async function fetchHubTrips(conn) {
    const c = conn || loadConnection();
    if (!isHubEnabled(c)) return [];
    const json = await hubGet("listTrips", c);
    const trips = Array.isArray(json.trips) ? json.trips : [];
    const latest = loadConnection();
    latest.hubUrl = c.hubUrl;
    latest.hubPasscode = c.hubPasscode || "";
    latest.cachedTrips = trips;
    saveConnection(latest);
    return trips;
  }

  async function upsertHubTrip(trip, conn) {
    const c = conn || loadConnection();
    const json = await hubPost({ action: "upsertTrip", trip }, c);
    const trips = Array.isArray(json.trips) ? json.trips : [];
    const latest = loadConnection();
    latest.cachedTrips = trips;
    saveConnection(latest);
    return trips;
  }

  async function deleteHubTrip(id, conn) {
    const c = conn || loadConnection();
    const json = await hubPost({ action: "deleteTrip", id }, c);
    const trips = Array.isArray(json.trips) ? json.trips : [];
    const latest = loadConnection();
    latest.cachedTrips = trips;
    saveConnection(latest);
    return trips;
  }

  function buildHubShareUrl(conn) {
    const c = conn || loadConnection();
    const base = window.location.href.split("?")[0].split("#")[0];
    if (!c.hubUrl) return base;
    const params = new URLSearchParams();
    params.set("hub", c.hubUrl);
    if (c.hubPasscode) params.set("hubCode", c.hubPasscode);
    return `${base}?${params.toString()}`;
  }

  function buildShareUrl(conn, options) {
    const opts = options || {};
    const c = conn || loadConnection();
    const base = window.location.href.split("?")[0].split("#")[0];
    if (!c.apiUrl) return base;
    const params = new URLSearchParams();
    params.set("api", c.apiUrl);
    if (opts.includePasscode && c.passcode) params.set("code", c.passcode);
    if (opts.user) params.set("user", opts.user);
    return `${base}?${params.toString()}`;
  }

  window.TravelStorage = {
    onStatus(cb) { statusCallback = cb; },
    setStatus,
    loadConnection,
    saveConnection,
    loadLocalData,
    saveLocalData,
    normalizeData,
    isCloudEnabled,
    isHubEnabled,
    fetchHubTrips,
    upsertHubTrip,
    deleteHubTrip,
    buildHubShareUrl,
    apiGet,
    apiPost,
    pullAll,
    syncMutation,
    fetchMembersAndLogs,
    saveMembersList,
    fetchActivityLogs,
    compressImageFile,
    uploadOrInlineImage,
    exportJson,
    buildShareUrl
  };
})();
