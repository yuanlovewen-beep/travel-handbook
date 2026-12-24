/**
 * =========================================================
 * 旅途手帳｜單一共用後端（HubCode.gs — 統一總目錄＋多試算表代理）
 * =========================================================
 * 升級亮點：
 * 1. 只需部署這「唯一一支」Web App！
 * 2. 之後每次新增旅行，只要建立獨立 Google 試算表並把它的 Spreadsheet ID
 *    填進本試算表 Trips 工作表的「sheetId」欄位即可 — 完全不必再部署 Apps Script！
 * 3. 安全性保護：僅允許讀寫「已登記在 Trips 工作表內」的 sheetId，
 *    外部無法藉由此 Web App 存取你的其他私人試算表。
 * 4. 完整相容每一趟的 Members 權限表（owner / editor / viewer）、ActivityLog、
 *    圖片上傳（Google Drive TravelHandbook_Uploads）與舊版 standalone apiUrl。
 *
 * 首次／升級部署步驟：
 * 1. 打開【總目錄】旅途手帳旅程清單 → 擴充功能 → Apps Script
 * 2. 清空舊內容，完整貼上本檔案並儲存（Ctrl+S）
 * 3. （選填）若想為總目錄本身加鎖，於「專案設定 → 指令碼屬性」新增 PASSCODE = 自訂密碼
 * 4. 若是第一次部署：部署 → 新增部署作業 → 網頁應用程式（執行身分：我、誰可以存取：所有人）
 *    若是升級舊版：部署 → 管理部署作業 → 點鉛筆「編輯」→ 版本選「新版本」→ 部署！
 *    （※ 用「管理部署作業 → 新版本」，原本的 exec 網址完全不會變！）
 * 5. 若有新增 Google 權限需求（例如首次讀寫其他試算表或上傳圖片），請在上方選取 setupHub 按「執行」一次完成授權。
 */

const HUB_SHEET_NAME = "Trips";
const HUB_HEADERS = [
  "id", "title", "destination", "startDate", "endDate",
  "status", "apiUrl", "note", "updatedAt", "sheetId"
];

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

/* ---------------- 初始化總目錄（同時觸發完整授權） ---------------- */
function setupHub() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(HUB_SHEET_NAME);
  if (!sh) {
    sh = ss.getSheets()[0];
    if (sh && sh.getLastRow() === 0) {
      sh.setName(HUB_SHEET_NAME);
    } else {
      sh = ss.insertSheet(HUB_SHEET_NAME);
    }
  }
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, HUB_HEADERS.length).setValues([HUB_HEADERS]);
    styleHeader_(sh, HUB_HEADERS.length, "#234e70");
  } else {
    // 若是舊版 9 欄，自動補齊第 10 欄 sheetId 標題
    if (sh.getLastColumn() < HUB_HEADERS.length) {
      sh.getRange(1, 10).setValue("sheetId").setFontWeight("bold").setBackground("#e8f2fa").setFontColor("#234e70");
    }
  }
  // 預觸發 DriveApp / openById 權限檢查
  DriveApp.getFoldersByName("TravelHandbook_Uploads");
}

function getHubSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(HUB_SHEET_NAME);
  if (!sh) {
    setupHub();
    sh = ss.getSheetByName(HUB_SHEET_NAME);
  }
  return sh;
}

function hubJson_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function checkHubPasscode_(params) {
  const required = PropertiesService.getScriptProperties().getProperty("PASSCODE") || "";
  if (!required) return true;
  const given = String((params && (params.hubPasscode || params.passcode)) || "").trim();
  return given === required;
}

function formatDateCell_(val) {
  if (!val) return "";
  if (Object.prototype.toString.call(val) === "[object Date]" && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, Session.getScriptTimeZone() || "Asia/Taipei", "yyyy-MM-dd");
  }
  return String(val).trim();
}

function nowText_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "Asia/Taipei", "yyyy-MM-dd HH:mm");
}

function styleHeader_(sheet, cols, color) {
  sheet.getRange(1, 1, 1, cols)
    .setBackground(color || "#4b91c4")
    .setFontColor("#ffffff")
    .setFontWeight("bold");
  sheet.setFrozenRows(1);
}

function extractSheetId_(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  const m = s.match(/\/d\/([A-Za-z0-9_-]{20,})/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{20,}$/.test(s) ? s : "";
}

/* ---------------- 讀取總目錄清單 ---------------- */
function readTrips_() {
  const sh = getHubSheet_();
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return [];
  const cols = Math.max(sh.getLastColumn(), HUB_HEADERS.length);
  const values = sh.getRange(2, 1, lastRow - 1, Math.min(cols, HUB_HEADERS.length)).getValues();
  const list = [];
  values.forEach(function (row) {
    const title = String(row[1] || "").trim();
    const apiUrl = String(row[6] || "").trim();
    const sheetId = extractSheetId_(row.length > 9 ? row[9] : "");
    if (!title && !apiUrl && !sheetId) return;
    list.push({
      id: String(row[0] || "").trim() || ("trip_" + Math.random().toString(36).slice(2, 8)),
      title: title || "未命名旅程",
      destination: String(row[2] || "").trim(),
      startDate: formatDateCell_(row[3]),
      endDate: formatDateCell_(row[4]),
      status: String(row[5] || "籌備中").trim(),
      apiUrl: apiUrl,
      note: String(row[7] || "").trim(),
      updatedAt: row[8] ? String(row[8]) : "",
      sheetId: sheetId
    });
  });

  const rank = { "進行中": 0, "籌備中": 1, "已結束": 2 };
  list.sort(function (a, b) {
    const ra = rank[a.status] !== undefined ? rank[a.status] : 1;
    const rb = rank[b.status] !== undefined ? rank[b.status] : 1;
    if (ra !== rb) return ra - rb;
    return String(b.startDate || "").localeCompare(String(a.startDate || ""));
  });
  return list;
}

/**
 * 安全性驗證：只允許開啟「已登記在 Trips 工作表內」的 sheetId
 */
function openRegisteredTripSpreadsheet_(sheetId) {
  const cleanId = extractSheetId_(sheetId);
  if (!cleanId) throw new Error("無效的試算表 ID（sheetId）");
  const trips = readTrips_();
  const allowed = trips.some(function (t) { return t.sheetId === cleanId; });
  if (!allowed) {
    throw new Error("此試算表尚未登記在【總目錄】Trips 工作表中，拒絕存取");
  }
  return SpreadsheetApp.openById(cleanId);
}

/* ---------------- 單趟試算表初始化／讀寫工具 ---------------- */
function ensureTripTemplate_(ss) {
  let cfgSheet = ss.getSheetByName("Config");
  if (!cfgSheet) cfgSheet = ss.insertSheet("Config");
  if (cfgSheet.getLastRow() === 0) {
    cfgSheet.getRange(1, 1, 1, 2).setValues([["key", "value"]]);
    styleHeader_(cfgSheet, 2);
    cfgSheet.getRange(2, 1, 1, 2).setValues([["configJson", JSON.stringify({
      isSample: false,
      tripMode: "intl",
      tripTitle: ss.getName(),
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
    })]]);
  }

  Object.keys(SHEET_SCHEMAS).forEach(function (sheetName) {
    let sh = ss.getSheetByName(sheetName);
    if (!sh) sh = ss.insertSheet(sheetName);
    const headers = SHEET_SCHEMAS[sheetName];
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
      styleHeader_(sh, headers.length);
    }
  });

  let memSheet = ss.getSheetByName("Members");
  if (!memSheet) memSheet = ss.insertSheet("Members");
  if (memSheet.getLastRow() === 0) {
    memSheet.getRange(1, 1, 1, MEMBERS_HEADERS.length).setValues([MEMBERS_HEADERS]);
    styleHeader_(memSheet, MEMBERS_HEADERS.length, "#5f8d58");
  }

  let logSheet = ss.getSheetByName("ActivityLog");
  if (!logSheet) logSheet = ss.insertSheet("ActivityLog");
  if (logSheet.getLastRow() === 0) {
    logSheet.getRange(1, 1, 1, LOG_HEADERS.length).setValues([LOG_HEADERS]);
    styleHeader_(logSheet, LOG_HEADERS.length, "#b07d56");
  }
}

function ensureSheet_(ss, name) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    ensureTripTemplate_(ss);
    sh = ss.getSheetByName(name);
  }
  return sh;
}

function readConfig_(ss) {
  const sh = ensureSheet_(ss, "Config");
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return {};
  const rows = sh.getRange(2, 1, lastRow - 1, 2).getValues();
  for (let i = 0; i < rows.length; i++) {
    if (rows[i][0] === "configJson" && rows[i][1]) {
      try { return JSON.parse(String(rows[i][1])); } catch (e) { return {}; }
    }
  }
  return {};
}

function writeConfig_(ss, cfgObj) {
  const sh = ensureSheet_(ss, "Config");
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

function readMembersRaw_(ss) {
  const sh = ensureSheet_(ss, "Members");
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

function writeMembersRaw_(ss, members) {
  const sh = ensureSheet_(ss, "Members");
  const lastRow = sh.getLastRow();
  if (lastRow >= 2) sh.getRange(2, 1, lastRow - 1, MEMBERS_HEADERS.length).clearContent();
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

function resolveTripAuth_(ss, input) {
  const authName = String((input && input.authName) || "").trim();
  const authPin = String((input && input.authPin) || "").trim();
  const members = readMembersRaw_(ss);
  const memberNames = members.map(function (m) { return m.name; });
  const cfg = readConfig_(ss);

  if (members.length === 0) {
    return {
      ok: true,
      authMode: "open",
      memberNames: [],
      user: { id: "open_user", name: authName || "旅伴", role: "owner", isGuest: false }
    };
  }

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
      if (authName && m.name === authName && m.role === "viewer" && !m.pin && !authPin) {
        return {
          ok: true,
          authMode: "members",
          memberNames: memberNames,
          user: { id: m.id, name: m.name, role: "viewer", isGuest: false }
        };
      }
    }
    return {
      ok: false,
      needsAuth: true,
      authMode: "members",
      memberNames: memberNames,
      publicView: Boolean(cfg.publicView),
      error: "名字或個人 PIN 碼不正確"
    };
  }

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

function canEdit_(role) { return role === "owner" || role === "editor"; }
function isOwner_(role) { return role === "owner"; }

function appendLog_(ss, user, action, target, summary) {
  try {
    const sh = ensureSheet_(ss, "ActivityLog");
    sh.appendRow([
      nowText_(),
      user ? user.name : "未知",
      user ? user.role : "",
      action || "",
      target || "",
      String(summary || "").slice(0, 120)
    ]);
    const lastRow = sh.getLastRow();
    if (lastRow > 301) sh.deleteRows(2, lastRow - 301);
  } catch (e) {}
}

function readLogs_(ss, limit) {
  const sh = ensureSheet_(ss, "ActivityLog");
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

function readCollection_(ss, sheetName) {
  const sh = ensureSheet_(ss, sheetName);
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
      if (key === "checked") val = val === true || String(val).toLowerCase() === "true";
      else if (key === "amount" || key === "order") val = val === "" ? 0 : Number(val);
      else if (val == null) val = "";
      else val = String(val);
      obj[key] = val;
    }
    out.push(obj);
  }
  return out;
}

function upsertRow_(ss, sheetName, item, actorName) {
  const sh = ensureSheet_(ss, sheetName);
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

function deleteRow_(ss, sheetName, id) {
  const sh = ensureSheet_(ss, sheetName);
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

function replaceCollection_(ss, sheetName, list, actorName) {
  const sh = ensureSheet_(ss, sheetName);
  const headers = SHEET_SCHEMAS[sheetName];
  const lastRow = sh.getLastRow();
  if (lastRow >= 2) sh.getRange(2, 1, lastRow - 1, sh.getLastColumn()).clearContent();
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

/* ---------------- GET 入口 ---------------- */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = String(params.action || "listTrips");

    if (action === "ping") {
      return hubJson_({ ok: true, message: "hub pong", mode: "unified" });
    }

    // 1. 總目錄清單
    if (action === "listTrips") {
      if (!checkHubPasscode_(params)) {
        return hubJson_({ ok: false, needsHubAuth: true, error: "總目錄通行碼錯誤或未輸入" });
      }
      return hubJson_({ ok: true, mode: "unified", trips: readTrips_() });
    }

    // 2. 代理讀取任一已登記的旅程試算表
    if (action === "getAll" || action === "getMembers" || action === "getLogs") {
      if (!checkHubPasscode_(params)) {
        return hubJson_({ ok: false, needsHubAuth: true, error: "總目錄通行碼錯誤或未輸入" });
      }
      const ss = openRegisteredTripSpreadsheet_(params.sheetId);
      const auth = resolveTripAuth_(ss, params);
      if (!auth.ok) {
        return hubJson_({
          ok: false,
          needsAuth: Boolean(auth.needsAuth),
          authMode: auth.authMode,
          memberNames: auth.memberNames || [],
          publicView: Boolean(auth.publicView),
          error: auth.error
        });
      }

      if (action === "getAll") {
        const cfg = readConfig_(ss);
        return hubJson_({
          ok: true,
          authMode: auth.authMode,
          user: auth.user,
          memberNames: auth.memberNames,
          publicView: Boolean(cfg.publicView),
          data: {
            config: cfg,
            flights: readCollection_(ss, "Flights"),
            hotels: readCollection_(ss, "Hotels"),
            itinerary: readCollection_(ss, "Itinerary"),
            expenses: readCollection_(ss, "Expenses"),
            packing: readCollection_(ss, "Packing"),
            spots: readCollection_(ss, "Spots")
          }
        });
      }

      if (action === "getMembers") {
        if (!isOwner_(auth.user.role)) {
          return hubJson_({ ok: false, error: "只有管理員（owner）可以查看成員權限與 PIN 碼" });
        }
        return hubJson_({
          ok: true,
          authMode: auth.authMode,
          members: readMembersRaw_(ss),
          logs: readLogs_(ss, 50)
        });
      }

      if (action === "getLogs") {
        if (!isOwner_(auth.user.role) && auth.user.role !== "editor") {
          return hubJson_({ ok: false, error: "權限不足" });
        }
        return hubJson_({ ok: true, logs: readLogs_(ss, 50) });
      }
    }

    return hubJson_({ ok: false, error: "不支援的 action：" + action });
  } catch (err) {
    return hubJson_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/* ---------------- POST 入口 ---------------- */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    const body = JSON.parse(raw);
    if (!checkHubPasscode_(body)) {
      return hubJson_({ ok: false, needsHubAuth: true, error: "總目錄通行碼錯誤或未輸入" });
    }
    const action = String(body.action || "");
    const sh = getHubSheet_();
    const now = new Date().toISOString();

    // 1. 總目錄維護
    if (action === "upsertTrip") {
      const t = body.trip || {};
      const apiUrl = String(t.apiUrl || "").trim();
      const sheetId = extractSheetId_(t.sheetId || "");
      if (!sheetId && (!apiUrl || !/^https:\/\/script\.google\.com\//i.test(apiUrl))) {
        return hubJson_({ ok: false, error: "請填寫有效的試算表 ID（sheetId）或 Web App 網址" });
      }
      if (sh.getLastColumn() < HUB_HEADERS.length) {
        sh.getRange(1, 10).setValue("sheetId");
      }
      const id = String(t.id || ("trip_" + Date.now().toString(36)));
      const rowData = [
        id,
        String(t.title || "未命名旅程").trim(),
        String(t.destination || "").trim(),
        String(t.startDate || "").trim(),
        String(t.endDate || "").trim(),
        String(t.status || "進行中").trim(),
        apiUrl,
        String(t.note || "").trim(),
        now,
        sheetId
      ];

      const lastRow = sh.getLastRow();
      let foundRow = -1;
      if (lastRow >= 2) {
        const rows = sh.getRange(2, 1, lastRow - 1, Math.min(sh.getLastColumn(), HUB_HEADERS.length)).getValues();
        for (let i = 0; i < rows.length; i++) {
          const rid = String(rows[i][0] || "").trim();
          const rurl = String(rows[i][6] || "").trim();
          const rsid = extractSheetId_(rows[i].length > 9 ? rows[i][9] : "");
          if (rid === id || (sheetId && rsid === sheetId) || (apiUrl && rurl === apiUrl)) {
            foundRow = i + 2;
            break;
          }
        }
      }
      if (foundRow > 0) sh.getRange(foundRow, 1, 1, HUB_HEADERS.length).setValues([rowData]);
      else sh.appendRow(rowData);
      return hubJson_({ ok: true, trips: readTrips_() });
    }

    if (action === "deleteTrip") {
      const id = String(body.id || "").trim();
      if (!id) return hubJson_({ ok: false, error: "缺少 id" });
      const lastRow = sh.getLastRow();
      if (lastRow >= 2) {
        const ids = sh.getRange(2, 1, lastRow - 1, 1).getValues();
        for (let i = ids.length - 1; i >= 0; i--) {
          if (String(ids[i][0]).trim() === id) sh.deleteRow(i + 2);
        }
      }
      return hubJson_({ ok: true, trips: readTrips_() });
    }

    // 2. 代理寫入任一已登記的旅程試算表
    const tripActions = ["upsert", "delete", "saveConfig", "replaceAll", "saveMembers", "uploadImage"];
    if (tripActions.indexOf(action) >= 0) {
      const ss = openRegisteredTripSpreadsheet_(body.sheetId);
      const auth = resolveTripAuth_(ss, body);
      if (!auth.ok) {
        return hubJson_({
          ok: false,
          needsAuth: Boolean(auth.needsAuth),
          authMode: auth.authMode,
          memberNames: auth.memberNames || [],
          error: auth.error
        });
      }
      const role = auth.user.role;
      if (!canEdit_(role)) {
        return hubJson_({ ok: false, error: "你的身分是「僅查看（viewer）」，無法修改資料" });
      }

      if (action === "upsert") {
        const sheetName = COLLECTION_TO_SHEET[body.collection];
        if (!sheetName) throw new Error("不支援的資料表：" + body.collection);
        const verb = upsertRow_(ss, sheetName, body.item || {}, auth.user.name);
        appendLog_(ss, auth.user, verb, COLLECTION_LABELS[body.collection] || body.collection, summarizeItem_(body.collection, body.item));
        return hubJson_({ ok: true, updatedBy: auth.user.name, updatedAt: nowText_() });
      }

      if (action === "delete") {
        const sheetName = COLLECTION_TO_SHEET[body.collection];
        if (!sheetName) throw new Error("不支援的資料表：" + body.collection);
        const label = deleteRow_(ss, sheetName, body.id);
        appendLog_(ss, auth.user, "刪除", COLLECTION_LABELS[body.collection] || body.collection, label || body.id);
        return hubJson_({ ok: true });
      }

      if (action === "saveConfig") {
        if (!isOwner_(role)) return hubJson_({ ok: false, error: "只有管理員（owner）可以修改旅遊設定" });
        writeConfig_(ss, body.config || {});
        appendLog_(ss, auth.user, "更新", "旅遊設定", (body.config && body.config.tripTitle) || "");
        return hubJson_({ ok: true });
      }

      if (action === "replaceAll") {
        if (!isOwner_(role)) return hubJson_({ ok: false, error: "只有管理員（owner）可以覆寫或清空整份資料" });
        const data = body.data || {};
        if (data.config) writeConfig_(ss, data.config);
        Object.keys(COLLECTION_TO_SHEET).forEach(function (col) {
          if (Array.isArray(data[col])) {
            replaceCollection_(ss, COLLECTION_TO_SHEET[col], data[col], auth.user.name);
          }
        });
        appendLog_(ss, auth.user, "覆寫", "全部資料", "同步覆寫整份旅遊手冊");
        return hubJson_({ ok: true });
      }

      if (action === "saveMembers") {
        if (!isOwner_(role)) return hubJson_({ ok: false, error: "只有管理員（owner）可以管理成員與權限" });
        const incoming = Array.isArray(body.members) ? body.members : [];
        const hasOwner = incoming.some(function (m) {
          return String(m.role || "").toLowerCase() === "owner" && String(m.name || "").trim();
        });
        if (incoming.length > 0 && !hasOwner) return hubJson_({ ok: false, error: "至少需要保留一位管理員（owner）！" });
        writeMembersRaw_(ss, incoming);
        appendLog_(ss, auth.user, "更新", "成員權限", "共 " + incoming.length + " 位成員");
        return hubJson_({ ok: true });
      }

      if (action === "uploadImage") {
        const url = saveImageToDrive_(body.filename, body.mimeType, body.dataUrl);
        appendLog_(ss, auth.user, "上傳", "圖片", body.filename || "");
        return hubJson_({ ok: true, url: url });
      }
    }

    return hubJson_({ ok: false, error: "不支援的 action：" + action });
  } catch (err) {
    return hubJson_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}
