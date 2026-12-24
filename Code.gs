/**
 * =========================================================
 * 旅途手帳｜Google Sheets + Apps Script 共編後端腳本 (Code.gs)
 * 支援：每人專屬帳號（成員名單）＋角色權限（owner / editor / viewer）＋修改紀錄
 * =========================================================
 * 使用方式：
 * 1. 建立一份新的 Google 試算表
 * 2. 點選上方選單：擴充功能 (Extensions) → Apps Script
 * 3. 清空預設內容，完整貼上本檔案程式碼並儲存
 * 4. 上方函數下拉選單選擇 setupTemplate，按「執行」一次（完成授權並自動建立所有工作表）
 * 5. 右上角「部署」→「新增部署作業」→ 類型選「網頁應用程式」
 *    - 執行身分：我
 *    - 誰可以存取：所有人
 * 6. 複製產生的 Web App 網址貼回旅遊手帳網站「設定 → Google 試算表共編同步」即可！
 *
 * ※ 成員權限說明（Members 工作表）：
 *   - 若 Members 工作表「完全空白」：維持開放共編模式（相容舊版 PASSCODE）。
 *   - 一旦 Members 有新增至少一位成員（建議先新增自己為 owner），立即啟用嚴格權限驗證：
 *     • owner（管理員）：可查看、編輯所有資料、管理成員權限、清空/覆寫整份資料、查看修改紀錄
 *     • editor（可編輯）：可查看、新增／修改／刪除所有旅遊內容（航班交通、住宿、行程、記帳、行李、打卡）
 *     • viewer（僅查看）：僅能唯讀瀏覽，後端會拒絕所有寫入請求
 */

const PASSCODE = ""; // 舊版相容用：僅在 Members 工作表空白時生效

const SHEET_SCHEMAS = {
  Flights: [
    "id", "mode", "direction", "date", "airline", "flightNo",
    "fromCode", "fromAirport", "depTime",
    "toCode", "toAirport", "arrTime",
    "duration", "baggage", "bookingRef", "docUrl", "note",
    "updatedBy", "updatedAt"
  ],
  Hotels: [
    "id", "name", "cityArea", "checkIn", "checkInTime",
    "checkOut", "checkOutTime", "nights", "address", "phone",
    "bookingRef", "mapUrl", "docUrl", "imageUrl", "note",
    "updatedBy", "updatedAt"
  ],
  Itinerary: [
    "id", "date", "time", "transport", "spot",
    "duration", "hotel", "note", "mapUrl", "docUrl", "imageUrl", "order",
    "updatedBy", "updatedAt"
  ],
  Expenses: [
    "id", "date", "item", "category", "amount", "currency", "payer", "note",
    "updatedBy", "updatedAt"
  ],
  Packing: [
    "id", "category", "name", "scope", "owner", "qty", "checked", "note",
    "updatedBy", "updatedAt"
  ],
  Spots: [
    "id", "name", "category", "area", "status", "mapUrl", "docUrl", "imageUrl", "note",
    "updatedBy", "updatedAt"
  ]
};

const MEMBERS_HEADERS = ["id", "name", "role", "pin", "note"];
const LOG_HEADERS = ["timestamp", "member", "role", "action", "target", "summary"];

const COLLECTION_TO_SHEET = {
  flights: "Flights",
  hotels: "Hotels",
  itinerary: "Itinerary",
  expenses: "Expenses",
  packing: "Packing",
  spots: "Spots"
};

const COLLECTION_LABELS = {
  flights: "去回程交通",
  hotels: "住宿資訊",
  itinerary: "每日行程",
  expenses: "記帳",
  packing: "行李清單",
  spots: "打卡美食"
};

const VALID_ROLES = ["owner", "editor", "viewer"];

/**
 * 首次執行：自動建立與美化所有工作表
 */
function setupTemplate() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 建立 Config 表
  let cfgSheet = ss.getSheetByName("Config");
  if (!cfgSheet) cfgSheet = ss.insertSheet("Config");
  if (cfgSheet.getLastRow() === 0) {
    cfgSheet.getRange(1, 1, 1, 2).setValues([["key", "value"]]);
    styleHeader_(cfgSheet, 2);
    cfgSheet.setColumnWidth(1, 180);
    cfgSheet.setColumnWidth(2, 460);
    const defaultCfg = {
      isSample: true,
      tripMode: "intl",
      tripTitle: "我的旅遊手帳",
      destination: "",
      startDate: "",
      endDate: "",
      headcount: "",
      theme: "sky",
      notes: "",
      publicView: false,
      companions: ["旅伴 A", "旅伴 B"],
      rates: { TWD: 1, JPY: 0.21, KRW: 0.023, USD: 32, EUR: 34.5, THB: 0.92, GBP: 40.5, SGD: 24 },
      dayHotels: {}
    };
    cfgSheet.getRange(2, 1, 1, 2).setValues([["configJson", JSON.stringify(defaultCfg)]]);
  }

  // 建立資料工作表
  Object.keys(SHEET_SCHEMAS).forEach(function (sheetName) {
    let sh = ss.getSheetByName(sheetName);
    if (!sh) sh = ss.insertSheet(sheetName);
    const headers = SHEET_SCHEMAS[sheetName];
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
      styleHeader_(sh, headers.length);
    }
  });

  // 建立成員權限表 Members
  let memSheet = ss.getSheetByName("Members");
  if (!memSheet) memSheet = ss.insertSheet("Members");
  if (memSheet.getLastRow() === 0) {
    memSheet.getRange(1, 1, 1, MEMBERS_HEADERS.length).setValues([MEMBERS_HEADERS]);
    styleHeader_(memSheet, MEMBERS_HEADERS.length, "#5f8d58");
    memSheet.setColumnWidth(1, 140);
    memSheet.setColumnWidth(2, 140);
    memSheet.setColumnWidth(3, 100);
    memSheet.setColumnWidth(4, 120);
    memSheet.setColumnWidth(5, 220);
  }

  // 建立修改紀錄表 ActivityLog
  let logSheet = ss.getSheetByName("ActivityLog");
  if (!logSheet) logSheet = ss.insertSheet("ActivityLog");
  if (logSheet.getLastRow() === 0) {
    logSheet.getRange(1, 1, 1, LOG_HEADERS.length).setValues([LOG_HEADERS]);
    styleHeader_(logSheet, LOG_HEADERS.length, "#b07d56");
    logSheet.setColumnWidth(1, 150);
    logSheet.setColumnWidth(2, 110);
    logSheet.setColumnWidth(3, 90);
    logSheet.setColumnWidth(4, 90);
    logSheet.setColumnWidth(5, 110);
    logSheet.setColumnWidth(6, 320);
  }

  // 刪除預設空白 Sheet1 / 工作表1
  ["Sheet1", "工作表1"].forEach(function (defaultName) {
    const sh = ss.getSheetByName(defaultName);
    if (sh && ss.getSheets().length > 1 && sh.getLastRow() === 0) {
      ss.deleteSheet(sh);
    }
  });
}

function styleHeader_(sheet, cols, color) {
  sheet.getRange(1, 1, 1, cols)
    .setBackground(color || "#4b91c4")
    .setFontColor("#ffffff")
    .setFontWeight("bold");
  sheet.setFrozenRows(1);
}

function nowText_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm");
}

function getExpectedPasscode_() {
  const prop = PropertiesService.getScriptProperties().getProperty("PASSCODE");
  return String(prop || PASSCODE || "").trim();
}

function jsonOutput_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function ensureSheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    setupTemplate();
    sh = ss.getSheetByName(name);
  }
  return sh;
}

/* ---------------- 讀取／寫入 Config ---------------- */
function readConfig_() {
  const sh = ensureSheet_("Config");
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return {};
  const rows = sh.getRange(2, 1, lastRow - 1, 2).getValues();
  for (let i = 0; i < rows.length; i++) {
    if (rows[i][0] === "configJson" && rows[i][1]) {
      try {
        return JSON.parse(String(rows[i][1]));
      } catch (e) {
        return {};
      }
    }
  }
  return {};
}

function writeConfig_(cfgObj) {
  const sh = ensureSheet_("Config");
  const lastRow = sh.getLastRow();
  const str = JSON.stringify(cfgObj || {});
  if (lastRow >= 2) {
    const keys = sh.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < keys.length; i++) {
      if (keys[i][0] === "configJson") {
        sh.getRange(i + 2, 2).setValue(str);
        return;
      }
    }
  }
  sh.appendRow(["configJson", str]);
}

/* ---------------- 成員權限表 Members ---------------- */
function readMembersRaw_() {
  const sh = ensureSheet_("Members");
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return [];
  const rows = sh.getRange(2, 1, lastRow - 1, MEMBERS_HEADERS.length).getValues();
  const list = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const name = String(r[1] || "").trim();
    if (!name) continue;
    const rawRole = String(r[2] || "viewer").trim().toLowerCase();
    const role = VALID_ROLES.indexOf(rawRole) >= 0 ? rawRole : "viewer";
    list.push({
      id: String(r[0] || ("mem_" + (i + 1))).trim(),
      name: name,
      role: role,
      pin: String(r[3] == null ? "" : r[3]).trim(),
      note: String(r[4] || "").trim()
    });
  }
  return list;
}

function writeMembersRaw_(members) {
  const sh = ensureSheet_("Members");
  const lastRow = sh.getLastRow();
  if (lastRow >= 2) {
    sh.getRange(2, 1, lastRow - 1, MEMBERS_HEADERS.length).clearContent();
  }
  if (!members || !members.length) return;
  const rows = members.map(function (m, idx) {
    const rawRole = String(m.role || "viewer").trim().toLowerCase();
    const role = VALID_ROLES.indexOf(rawRole) >= 0 ? rawRole : "viewer";
    return [
      String(m.id || ("mem_" + Date.now() + "_" + idx)),
      String(m.name || "").trim(),
      role,
      String(m.pin == null ? "" : m.pin).trim(),
      String(m.note || "").trim()
    ];
  });
  sh.getRange(2, 1, rows.length, MEMBERS_HEADERS.length).setValues(rows);
}

/**
 * 身分與角色驗證
 * 回傳：{ ok, error, authMode: "members"|"open", user: { name, role, isGuest }, memberNames }
 */
function resolveAuth_(input) {
  const authName = String((input && input.authName) || "").trim();
  const authPin = String((input && input.authPin) || "").trim();
  const legacyPasscode = String((input && input.passcode) || "").trim();

  const members = readMembersRaw_();
  const memberNames = members.map(function (m) { return m.name; });
  const cfg = readConfig_();

  // 模式 1：Members 表尚未建立任何成員 → 開放共編模式（相容舊版 PASSCODE）
  if (members.length === 0) {
    const expected = getExpectedPasscode_();
    if (expected && legacyPasscode !== expected && authPin !== expected) {
      return {
        ok: false,
        needsAuth: true,
        authMode: "passcode",
        memberNames: [],
        error: "請輸入通行碼"
      };
    }
    return {
      ok: true,
      authMode: "open",
      memberNames: [],
      user: {
        id: "open_user",
        name: authName || "旅伴",
        role: "owner",
        isGuest: false
      }
    };
  }

  // 模式 2：已啟用成員權限模式（Members 表有資料）
  if (authName || authPin) {
    for (let i = 0; i < members.length; i++) {
      const m = members[i];
      const nameMatch = !authName || m.name === authName;
      if (nameMatch && m.pin && m.pin === authPin) {
        return {
          ok: true,
          authMode: "members",
          memberNames: memberNames,
          user: { id: m.id, name: m.name, role: m.role, isGuest: false }
        };
      }
      // 若該成員是 viewer 且刻意不設 PIN，允許選擇該名字直接唯讀進入
      if (authName && m.name === authName && m.role === "viewer" && !m.pin && !authPin) {
        return {
          ok: true,
          authMode: "members",
          memberNames: memberNames,
          user: { id: m.id, name: m.name, role: "viewer", isGuest: false }
        };
      }
    }
    // 有輸入但比對失敗
    return {
      ok: false,
      needsAuth: true,
      authMode: "members",
      memberNames: memberNames,
      publicView: Boolean(cfg.publicView),
      error: "名字或個人 PIN 碼不正確"
    };
  }

  // 未帶憑證：若開啟「允許未登入親友唯讀瀏覽」→ 給訪客 viewer 身分
  if (cfg.publicView === true) {
    return {
      ok: true,
      authMode: "members",
      memberNames: memberNames,
      publicView: true,
      user: { id: "guest", name: "訪客（唯讀）", role: "viewer", isGuest: true }
    };
  }

  return {
    ok: false,
    needsAuth: true,
    authMode: "members",
    memberNames: memberNames,
    publicView: false,
    error: "請選擇你的名字並輸入個人 PIN 碼"
  };
}

function canEdit_(role) {
  return role === "owner" || role === "editor";
}

function isOwner_(role) {
  return role === "owner";
}

/* ---------------- 修改紀錄 ActivityLog ---------------- */
function appendLog_(user, action, target, summary) {
  try {
    const sh = ensureSheet_("ActivityLog");
    sh.appendRow([
      nowText_(),
      user ? user.name : "未知",
      user ? user.role : "",
      action || "",
      target || "",
      String(summary || "").slice(0, 120)
    ]);
    // 控制最多保留 300 筆紀錄
    const lastRow = sh.getLastRow();
    if (lastRow > 301) {
      sh.deleteRows(2, lastRow - 301);
    }
  } catch (e) {
    // log 失敗不影響主要寫入
  }
}

function readLogs_(limit) {
  const sh = ensureSheet_("ActivityLog");
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return [];
  const count = Math.min(limit || 50, lastRow - 1);
  const startRow = lastRow - count + 1;
  const rows = sh.getRange(startRow, 1, count, LOG_HEADERS.length).getValues();
  const out = [];
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    out.push({
      timestamp: r[0] instanceof Date ? Utilities.formatDate(r[0], Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm") : String(r[0] || ""),
      member: String(r[1] || ""),
      role: String(r[2] || ""),
      action: String(r[3] || ""),
      target: String(r[4] || ""),
      summary: String(r[5] || "")
    });
  }
  return out;
}

/* ---------------- 資料工作表讀寫 ---------------- */
function readCollection_(sheetName) {
  const sh = ensureSheet_(sheetName);
  const headers = SHEET_SCHEMAS[sheetName];
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return [];
  const maxCols = Math.min(sh.getLastColumn(), headers.length);
  const values = sh.getRange(2, 1, lastRow - 1, maxCols).getValues();
  const out = [];
  for (let r = 0; r < values.length; r++) {
    const row = values[r];
    if (!row[0] && row.every(function (cell) { return cell === ""; })) continue;
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      let val = c < row.length ? row[c] : "";
      if (val instanceof Date) {
        if (key === "date" || key === "checkIn" || key === "checkOut") {
          val = Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd");
        } else if (key.indexOf("Time") !== -1 || key === "time") {
          val = Utilities.formatDate(val, Session.getScriptTimeZone(), "HH:mm");
        } else if (key === "updatedAt") {
          val = Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm");
        }
      }
      if (key === "checked") {
        val = val === true || String(val).toLowerCase() === "true";
      } else if (key === "amount" || key === "order") {
        val = val === "" ? 0 : Number(val);
      } else if (val == null) {
        val = "";
      } else {
        val = String(val);
      }
      obj[key] = val;
    }
    out.push(obj);
  }
  return out;
}

function upsertRow_(sheetName, item, actorName) {
  const sh = ensureSheet_(sheetName);
  const headers = SHEET_SCHEMAS[sheetName];
  const stamp = nowText_();
  const merged = Object.assign({}, item, {
    updatedBy: actorName || item.updatedBy || "",
    updatedAt: stamp
  });
  const rowValues = headers.map(function (h) {
    const v = merged[h];
    if (v == null) return "";
    if (h === "checked") return Boolean(v);
    if (h === "amount" || h === "order") return Number(v) || 0;
    return v;
  });

  const lastRow = sh.getLastRow();
  if (lastRow >= 2 && item.id) {
    const ids = sh.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(item.id)) {
        sh.getRange(i + 2, 1, 1, headers.length).setValues([rowValues]);
        return "編輯";
      }
    }
  }
  sh.appendRow(rowValues);
  return "新增";
}

function deleteRow_(sheetName, id) {
  const sh = ensureSheet_(sheetName);
  const lastRow = sh.getLastRow();
  if (lastRow < 2 || !id) return "";
  const ids = sh.getRange(2, 1, lastRow - 1, 1).getValues();
  let deletedLabel = "";
  for (let i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]) === String(id)) {
      deletedLabel = String(sh.getRange(i + 2, 2).getValue() || sh.getRange(i + 2, 3).getValue() || id);
      sh.deleteRow(i + 2);
    }
  }
  return deletedLabel;
}

function replaceCollection_(sheetName, list, actorName) {
  const sh = ensureSheet_(sheetName);
  const headers = SHEET_SCHEMAS[sheetName];
  const lastRow = sh.getLastRow();
  if (lastRow >= 2) {
    sh.getRange(2, 1, lastRow - 1, sh.getLastColumn()).clearContent();
  }
  const arr = Array.isArray(list) ? list : [];
  if (!arr.length) return;
  const stamp = nowText_();
  const rows = arr.map(function (item) {
    const merged = Object.assign({}, item, {
      updatedBy: item.updatedBy || actorName || "",
      updatedAt: item.updatedAt || stamp
    });
    return headers.map(function (h) {
      const v = merged[h];
      if (v == null) return "";
      if (h === "checked") return Boolean(v);
      if (h === "amount" || h === "order") return Number(v) || 0;
      return v;
    });
  });
  sh.getRange(2, 1, rows.length, headers.length).setValues(rows);
}

function saveImageToDrive_(filename, mimeType, dataUrl) {
  const match = String(dataUrl || "").match(/^data:([^;]+);base64,(.+)$/);
  if (!match) throw new Error("圖片格式無效");
  const realMime = mimeType || match[1] || "image/jpeg";
  const bytes = Utilities.base64Decode(match[2]);
  const blob = Utilities.newBlob(bytes, realMime, filename || ("travel_" + Date.now() + ".jpg"));

  const folderName = "TravelHandbook_Uploads";
  const folders = DriveApp.getFoldersByName(folderName);
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return "https://drive.google.com/uc?export=view&id=" + file.getId();
}

function summarizeItem_(collection, item) {
  if (!item) return "";
  if (collection === "flights") return [item.fromCode, item.toCode, item.flightNo || item.airline].filter(Boolean).join(" ");
  if (collection === "hotels") return item.name || "";
  if (collection === "itinerary") return [item.date, item.time, item.spot].filter(Boolean).join(" ");
  if (collection === "expenses") return [item.item, item.currency, item.amount].filter(Boolean).join(" ");
  if (collection === "packing") return (item.checked ? "[已勾選] " : "") + (item.name || "");
  if (collection === "spots") return item.name || "";
  return "";
}

/**
 * GET 請求：讀取資料、登入驗證、管理員讀取成員表與紀錄
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = params.action || "getAll";

    if (action === "ping") {
      return jsonOutput_({ ok: true, message: "pong" });
    }

    const auth = resolveAuth_(params);
    if (!auth.ok) {
      return jsonOutput_({
        ok: false,
        needsAuth: Boolean(auth.needsAuth),
        authMode: auth.authMode,
        memberNames: auth.memberNames || [],
        publicView: Boolean(auth.publicView),
        error: auth.error
      });
    }

    if (action === "getAll") {
      const cfg = readConfig_();
      const data = {
        config: cfg,
        flights: readCollection_("Flights"),
        hotels: readCollection_("Hotels"),
        itinerary: readCollection_("Itinerary"),
        expenses: readCollection_("Expenses"),
        packing: readCollection_("Packing"),
        spots: readCollection_("Spots")
      };
      return jsonOutput_({
        ok: true,
        authMode: auth.authMode,
        user: auth.user,
        memberNames: auth.memberNames,
        publicView: Boolean(cfg.publicView),
        data: data
      });
    }

    if (action === "getMembers") {
      if (!isOwner_(auth.user.role)) {
        return jsonOutput_({ ok: false, error: "只有管理員（owner）可以查看成員權限與 PIN 碼" });
      }
      return jsonOutput_({
        ok: true,
        authMode: auth.authMode,
        members: readMembersRaw_(),
        logs: readLogs_(50)
      });
    }

    if (action === "getLogs") {
      if (!isOwner_(auth.user.role) && auth.user.role !== "editor") {
        return jsonOutput_({ ok: false, error: "權限不足" });
      }
      return jsonOutput_({ ok: true, logs: readLogs_(50) });
    }

    return jsonOutput_({ ok: false, error: "未知的 action：" + action });
  } catch (err) {
    return jsonOutput_({ ok: false, error: String(err.message || err) });
  }
}

/**
 * POST 請求：嚴格檢查角色權限＋記錄修改紀錄
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    const body = JSON.parse(raw);
    const auth = resolveAuth_(body);

    if (!auth.ok) {
      return jsonOutput_({
        ok: false,
        needsAuth: Boolean(auth.needsAuth),
        authMode: auth.authMode,
        memberNames: auth.memberNames || [],
        error: auth.error
      });
    }

    const action = body.action;
    const role = auth.user.role;

    // 唯讀角色擋掉所有寫入
    if (!canEdit_(role)) {
      return jsonOutput_({ ok: false, error: "你的身分是「僅查看（viewer）」，無法修改資料" });
    }

    if (action === "upsert") {
      const sheetName = COLLECTION_TO_SHEET[body.collection];
      if (!sheetName) throw new Error("不支援的資料表：" + body.collection);
      const verb = upsertRow_(sheetName, body.item || {}, auth.user.name);
      appendLog_(auth.user, verb, COLLECTION_LABELS[body.collection] || body.collection, summarizeItem_(body.collection, body.item));
      return jsonOutput_({ ok: true, updatedBy: auth.user.name, updatedAt: nowText_() });
    }

    if (action === "delete") {
      const sheetName = COLLECTION_TO_SHEET[body.collection];
      if (!sheetName) throw new Error("不支援的資料表：" + body.collection);
      const label = deleteRow_(sheetName, body.id);
      appendLog_(auth.user, "刪除", COLLECTION_LABELS[body.collection] || body.collection, label || body.id);
      return jsonOutput_({ ok: true });
    }

    if (action === "saveConfig") {
      // 只有管理員能改全域設定（避免一般編輯者不小心關掉 publicView 或改壞標題）
      if (!isOwner_(role)) {
        return jsonOutput_({ ok: false, error: "只有管理員（owner）可以修改旅遊設定" });
      }
      writeConfig_(body.config || {});
      appendLog_(auth.user, "更新", "旅遊設定", (body.config && body.config.tripTitle) || "");
      return jsonOutput_({ ok: true });
    }

    if (action === "replaceAll") {
      if (!isOwner_(role)) {
        return jsonOutput_({ ok: false, error: "只有管理員（owner）可以覆寫或清空整份資料" });
      }
      const data = body.data || {};
      if (data.config) writeConfig_(data.config);
      Object.keys(COLLECTION_TO_SHEET).forEach(function (col) {
        if (Array.isArray(data[col])) {
          replaceCollection_(COLLECTION_TO_SHEET[col], data[col], auth.user.name);
        }
      });
      appendLog_(auth.user, "覆寫", "全部資料", "同步覆寫整份旅遊手冊");
      return jsonOutput_({ ok: true });
    }

    if (action === "saveMembers") {
      if (!isOwner_(role)) {
        return jsonOutput_({ ok: false, error: "只有管理員（owner）可以管理成員與權限" });
      }
      const incoming = Array.isArray(body.members) ? body.members : [];
      // 防呆：不可移除所有 owner（否則沒有人能再管理）
      const hasOwner = incoming.some(function (m) {
        return String(m.role || "").toLowerCase() === "owner" && String(m.name || "").trim();
      });
      if (incoming.length > 0 && !hasOwner) {
        return jsonOutput_({ ok: false, error: "至少需要保留一位管理員（owner）！" });
      }
      writeMembersRaw_(incoming);
      appendLog_(auth.user, "更新", "成員權限", "共 " + incoming.length + " 位成員");
      return jsonOutput_({ ok: true });
    }

    if (action === "uploadImage") {
      const url = saveImageToDrive_(body.filename, body.mimeType, body.dataUrl);
      appendLog_(auth.user, "上傳", "圖片", body.filename || "");
      return jsonOutput_({ ok: true, url: url });
    }

    return jsonOutput_({ ok: false, error: "未知的 action：" + action });
  } catch (err) {
    return jsonOutput_({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}
