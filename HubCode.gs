/**
 * 旅途手帳｜雲端「旅程總目錄（Trip Hub）」Google Apps Script
 * 用途：集中管理歷年與進行中所有旅程的 Web App 網址，讓手機 App 一鍵自動更新並切換！
 *
 * 部署步驟：
 * 1. 打開【總目錄】旅途手帳旅程清單 Google 試算表 → 擴充功能 → Apps Script
 * 2. 清空預設內容，貼上本檔案全部程式碼並儲存（Ctrl+S）
 * 3. （選填）如需密碼保護，於「專案設定 → 指令碼屬性」新增 PASSCODE = 自訂密碼
 * 4. 在上方工具列選取 setupHub → 按「執行」（會自動建立 Trips 工作表與欄位）
 * 5. 右上角「部署 → 新增部署作業 → 網頁應用程式」
 *    - 執行身分：我
 *    - 誰可以存取：所有人
 * 6. 複製產生的 Web App 網址（https://script.google.com/macros/s/.../exec），
 *    在網站按「旅程」按鈕貼上（或開啟 https://你的網站/?hub=這組網址）即可！
 */

const HUB_SHEET_NAME = "Trips";
const HUB_HEADERS = [
  "id",
  "title",
  "destination",
  "startDate",
  "endDate",
  "status",
  "apiUrl",
  "note",
  "updatedAt"
];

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
    sh.getRange(1, 1, 1, HUB_HEADERS.length)
      .setFontWeight("bold")
      .setBackground("#e8f2fa")
      .setFontColor("#234e70");
    sh.setFrozenRows(1);
  }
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
  const given = String((params && params.passcode) || "").trim();
  return given === required;
}

function readTrips_() {
  const sh = getHubSheet_();
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return [];
  const values = sh.getRange(2, 1, lastRow - 1, HUB_HEADERS.length).getValues();
  const list = [];
  values.forEach(function (row) {
    const apiUrl = String(row[6] || "").trim();
    const title = String(row[1] || "").trim();
    if (!title && !apiUrl) return;
    list.push({
      id: String(row[0] || "").trim() || ("trip_" + Math.random().toString(36).slice(2, 8)),
      title: title || "未命名旅程",
      destination: String(row[2] || "").trim(),
      startDate: formatDateCell_(row[3]),
      endDate: formatDateCell_(row[4]),
      status: String(row[5] || "籌備中").trim(),
      apiUrl: apiUrl,
      note: String(row[7] || "").trim(),
      updatedAt: row[8] ? String(row[8]) : ""
    });
  });

  // 排序：進行中 → 籌備中 → 已結束，再依出發日期由新到舊
  const rank = { "進行中": 0, "籌備中": 1, "已結束": 2 };
  list.sort(function (a, b) {
    const ra = rank[a.status] !== undefined ? rank[a.status] : 1;
    const rb = rank[b.status] !== undefined ? rank[b.status] : 1;
    if (ra !== rb) return ra - rb;
    return String(b.startDate || "").localeCompare(String(a.startDate || ""));
  });
  return list;
}

function formatDateCell_(val) {
  if (!val) return "";
  if (Object.prototype.toString.call(val) === "[object Date]" && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, Session.getScriptTimeZone() || "Asia/Taipei", "yyyy-MM-dd");
  }
  return String(val).trim();
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = String(params.action || "listTrips");
    if (action === "ping") {
      return hubJson_({ ok: true, message: "hub pong" });
    }
    if (!checkHubPasscode_(params)) {
      return hubJson_({ ok: false, needsHubAuth: true, error: "總目錄通行碼錯誤或未輸入" });
    }
    if (action === "listTrips") {
      return hubJson_({ ok: true, trips: readTrips_() });
    }
    return hubJson_({ ok: false, error: "不支援的 action：" + action });
  } catch (err) {
    return hubJson_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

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

    if (action === "upsertTrip") {
      const t = body.trip || {};
      const apiUrl = String(t.apiUrl || "").trim();
      if (!apiUrl || !/^https:\/\/script\.google\.com\//i.test(apiUrl)) {
        return hubJson_({ ok: false, error: "請填寫有效的 Google Apps Script Web App 網址" });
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
        now
      ];

      const lastRow = sh.getLastRow();
      let foundRow = -1;
      if (lastRow >= 2) {
        const idsAndUrls = sh.getRange(2, 1, lastRow - 1, 7).getValues();
        for (let i = 0; i < idsAndUrls.length; i++) {
          if (String(idsAndUrls[i][0]).trim() === id || String(idsAndUrls[i][6]).trim() === apiUrl) {
            foundRow = i + 2;
            break;
          }
        }
      }
      if (foundRow > 0) {
        sh.getRange(foundRow, 1, 1, HUB_HEADERS.length).setValues([rowData]);
      } else {
        sh.appendRow(rowData);
      }
      return hubJson_({ ok: true, trips: readTrips_() });
    }

    if (action === "deleteTrip") {
      const id = String(body.id || "").trim();
      if (!id) return hubJson_({ ok: false, error: "缺少 id" });
      const lastRow = sh.getLastRow();
      if (lastRow >= 2) {
        const ids = sh.getRange(2, 1, lastRow - 1, 1).getValues();
        for (let i = ids.length - 1; i >= 0; i--) {
          if (String(ids[i][0]).trim() === id) {
            sh.deleteRow(i + 2);
          }
        }
      }
      return hubJson_({ ok: true, trips: readTrips_() });
    }

    return hubJson_({ ok: false, error: "不支援的 action：" + action });
  } catch (err) {
    return hubJson_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}
