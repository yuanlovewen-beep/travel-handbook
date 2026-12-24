/* =========================================================
   彈窗系統（通用表單、設定與共編管理、確認對話框、圖片燈箱）
   ========================================================= */
(function () {
  const { escapeHtml, safeUrl, THEMES, TRIP_LEG_MODES, getLegModeMeta, TRANSPORT_MODES, EXPENSE_CATEGORIES, DEFAULT_CURRENCIES, PACKING_CATEGORIES, SPOT_CATEGORIES } = window.TravelData;

  let activeSubmit = null;

  function openModal({ title, bodyHtml, footerHtml, wide, onMount }) {
    const backdrop = document.getElementById("modalBackdrop");
    const dialog = document.getElementById("modalDialog");
    const titleEl = document.getElementById("modalTitle");
    const bodyEl = document.getElementById("modalBody");
    const footerEl = document.getElementById("modalFooter");

    titleEl.textContent = title || "";
    bodyEl.innerHTML = bodyHtml || "";
    footerEl.innerHTML = footerHtml || "";
    dialog.classList.toggle("wide", Boolean(wide));
    backdrop.hidden = false;
    document.body.style.overflow = "hidden";

    if (typeof onMount === "function") onMount(bodyEl, footerEl);
  }

  function closeModal() {
    const backdrop = document.getElementById("modalBackdrop");
    backdrop.hidden = true;
    document.body.style.overflow = "";
    activeSubmit = null;
  }

  function confirmDialog({ title, message, confirmText, cancelText, danger, onConfirm }) {
    openModal({
      title: title || "確認操作",
      bodyHtml: `<p style="margin:4px 0 0;font-size:14.5px;line-height:1.65;color:var(--text);">${escapeHtml(message)}</p>`,
      footerHtml: `
        <button type="button" class="btn" id="cfmCancel">${escapeHtml(cancelText || "取消")}</button>
        <button type="button" class="btn ${danger ? "btn-danger-soft" : "btn-primary"}" id="cfmOk">${escapeHtml(confirmText || "確定")}</button>
      `,
      onMount(_, footer) {
        footer.querySelector("#cfmCancel").onclick = closeModal;
        footer.querySelector("#cfmOk").onclick = () => {
          closeModal();
          if (typeof onConfirm === "function") onConfirm();
        };
      }
    });
  }

  function openLightbox(src, caption) {
    const url = safeUrl(src);
    if (!url) return;
    document.getElementById("lightboxImg").src = url;
    document.getElementById("lightboxCaption").textContent = caption || "";
    document.getElementById("lightboxBackdrop").hidden = false;
  }

  function closeLightbox() {
    document.getElementById("lightboxBackdrop").hidden = true;
    document.getElementById("lightboxImg").src = "";
  }

  /* 圖片上傳輔助（綁定到某個 URL input 旁） */
  function bindImageUpload(container, inputId, btnId, statusId) {
    const btn = container.querySelector("#" + btnId);
    const input = container.querySelector("#" + inputId);
    const status = container.querySelector("#" + statusId);
    if (!btn || !input) return;

    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "image/*";
    fileInput.hidden = true;
    btn.after(fileInput);

    btn.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      btn.disabled = true;
      if (status) status.textContent = "圖片壓縮處理中…";
      try {
        const res = await window.TravelStorage.uploadOrInlineImage(file);
        input.value = res.url;
        if (status) {
          status.textContent = res.mode === "drive"
            ? "已上傳至 Google Drive 並填入連結"
            : "已壓縮填入本機預覽（建議同步 Drive 節省容量）";
        }
        window.TravelApp.toast("圖片已加入", "success");
      } catch (err) {
        if (status) status.textContent = "圖片處理失敗：" + err.message;
        window.TravelApp.toast("圖片處理失敗", "error");
      } finally {
        btn.disabled = false;
        fileInput.value = "";
      }
    });
  }

  /* ---------------- 去回程交通（航班／船班／高鐵／客運／自駕）表單 ---------------- */
  function openFlightModal(flight, onSave) {
    const defaultMode = window.TravelApp.state.config.tripMode === "domestic" ? "train" : "plane";
    const f = flight || {
      mode: defaultMode,
      direction: "outbound",
      date: window.TravelApp.state.config.startDate || "",
      airline: "",
      flightNo: "",
      fromCode: "",
      fromAirport: "",
      depTime: "",
      toCode: "",
      toAirport: "",
      arrTime: "",
      duration: "",
      baggage: "",
      bookingRef: "",
      docUrl: "",
      note: ""
    };

    const meta = getLegModeMeta(f.mode || "plane");

    openModal({
      title: flight ? "編輯去／回程交通" : "新增去／回程交通",
      bodyHtml: `
        <form id="itemForm" class="form-grid">
          <div class="form-group">
            <label class="form-label">交通工具</label>
            <select name="mode" id="legModeSelect" class="form-select">
              ${TRIP_LEG_MODES.map((m) => `<option value="${m.id}" ${(f.mode || "plane") === m.id ? "selected" : ""}>${escapeHtml(m.label)}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">航段／行程方向</label>
            <select name="direction" class="form-select">
              <option value="outbound" ${f.direction === "outbound" ? "selected" : ""}>去程</option>
              <option value="return" ${f.direction === "return" ? "selected" : ""}>回程</option>
              <option value="transit" ${f.direction === "transit" ? "selected" : ""}>中途轉乘／跳島段</option>
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">日期</label>
            <input name="date" type="date" class="form-input" value="${escapeHtml(f.date)}" />
          </div>
          <div class="form-group">
            <label class="form-label" id="lblCarrier">${escapeHtml(meta.carrierLabel)}</label>
            <input name="airline" id="inpCarrier" class="form-input" placeholder="${escapeHtml(meta.carrierPlaceholder)}" value="${escapeHtml(f.airline)}" />
          </div>
          <div class="form-group">
            <label class="form-label" id="lblNo">${escapeHtml(meta.noLabel)}</label>
            <input name="flightNo" id="inpNo" class="form-input" placeholder="${escapeHtml(meta.noPlaceholder)}" value="${escapeHtml(f.flightNo)}" />
          </div>
          <div class="form-group">
            <label class="form-label" id="lblFromCode">${escapeHtml(meta.fromCodeLabel)}</label>
            <input name="fromCode" id="inpFromCode" class="form-input" placeholder="${escapeHtml(meta.fromCodePlaceholder)}" value="${escapeHtml(f.fromCode)}" />
          </div>
          <div class="form-group">
            <label class="form-label">出發時間</label>
            <input name="depTime" type="time" class="form-input" value="${escapeHtml(f.depTime)}" />
          </div>
          <div class="form-group full">
            <label class="form-label" id="lblFromPlace">${escapeHtml(meta.fromPlaceLabel)}</label>
            <input name="fromAirport" id="inpFromPlace" class="form-input" placeholder="${escapeHtml(meta.fromPlacePlaceholder)}" value="${escapeHtml(f.fromAirport)}" />
          </div>
          <div class="form-group">
            <label class="form-label" id="lblToCode">${escapeHtml(meta.toCodeLabel)}</label>
            <input name="toCode" id="inpToCode" class="form-input" placeholder="${escapeHtml(meta.toCodePlaceholder)}" value="${escapeHtml(f.toCode)}" />
          </div>
          <div class="form-group">
            <label class="form-label">抵達時間</label>
            <input name="arrTime" type="time" class="form-input" value="${escapeHtml(f.arrTime)}" />
          </div>
          <div class="form-group full">
            <label class="form-label" id="lblToPlace">${escapeHtml(meta.toPlaceLabel)}</label>
            <input name="toAirport" id="inpToPlace" class="form-input" placeholder="${escapeHtml(meta.toPlacePlaceholder)}" value="${escapeHtml(f.toAirport)}" />
          </div>
          <div class="form-group">
            <label class="form-label" id="lblDuration">${escapeHtml(meta.durationLabel)}</label>
            <input name="duration" id="inpDuration" class="form-input" placeholder="${escapeHtml(meta.durationPlaceholder)}" value="${escapeHtml(f.duration)}" />
          </div>
          <div class="form-group">
            <label class="form-label" id="lblRef">${escapeHtml(meta.refLabel)}</label>
            <input name="bookingRef" class="form-input" placeholder="例如：ABC123" value="${escapeHtml(f.bookingRef)}" />
          </div>
          <div class="form-group full">
            <label class="form-label" id="lblBaggage">${escapeHtml(meta.baggageLabel)}</label>
            <input name="baggage" id="inpBaggage" class="form-input" placeholder="${escapeHtml(meta.baggagePlaceholder)}" value="${escapeHtml(f.baggage)}" />
          </div>
          <div class="form-group full">
            <label class="form-label" id="lblDoc">${escapeHtml(meta.docLabel)}</label>
            <input name="docUrl" type="url" class="form-input" placeholder="https://drive.google.com/..." value="${escapeHtml(f.docUrl)}" />
          </div>
          <div class="form-group full">
            <label class="form-label">備註</label>
            <textarea name="note" class="form-textarea" placeholder="報到提醒、取票窗口、選位或接駁方式…">${escapeHtml(f.note)}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="mCancel">取消</button>
        <button type="button" class="btn btn-primary" id="mSave">儲存</button>
      `,
      onMount(body, footer) {
        const modeSel = body.querySelector("#legModeSelect");
        modeSel.addEventListener("change", () => {
          const m = getLegModeMeta(modeSel.value);
          body.querySelector("#lblCarrier").textContent = m.carrierLabel;
          body.querySelector("#inpCarrier").placeholder = m.carrierPlaceholder;
          body.querySelector("#lblNo").textContent = m.noLabel;
          body.querySelector("#inpNo").placeholder = m.noPlaceholder;
          body.querySelector("#lblFromCode").textContent = m.fromCodeLabel;
          body.querySelector("#inpFromCode").placeholder = m.fromCodePlaceholder;
          body.querySelector("#lblFromPlace").textContent = m.fromPlaceLabel;
          body.querySelector("#inpFromPlace").placeholder = m.fromPlacePlaceholder;
          body.querySelector("#lblToCode").textContent = m.toCodeLabel;
          body.querySelector("#inpToCode").placeholder = m.toCodePlaceholder;
          body.querySelector("#lblToPlace").textContent = m.toPlaceLabel;
          body.querySelector("#inpToPlace").placeholder = m.toPlacePlaceholder;
          body.querySelector("#lblDuration").textContent = m.durationLabel;
          body.querySelector("#inpDuration").placeholder = m.durationPlaceholder;
          body.querySelector("#lblRef").textContent = m.refLabel;
          body.querySelector("#lblBaggage").textContent = m.baggageLabel;
          body.querySelector("#inpBaggage").placeholder = m.baggagePlaceholder;
          body.querySelector("#lblDoc").textContent = m.docLabel;
        });

        footer.querySelector("#mCancel").onclick = closeModal;
        footer.querySelector("#mSave").onclick = () => {
          const fd = new FormData(body.querySelector("#itemForm"));
          const obj = Object.fromEntries(fd.entries());
          obj.id = flight ? flight.id : window.TravelData.uid("flt");
          onSave(obj);
          closeModal();
        };
      }
    });
  }

  /* ---------------- 住宿表單 ---------------- */
  function openHotelModal(hotel, onSave) {
    const h = hotel || {
      name: "",
      cityArea: "",
      checkIn: window.TravelApp.state.config.startDate || "",
      checkInTime: "15:00",
      checkOut: "",
      checkOutTime: "11:00",
      nights: "",
      address: "",
      phone: "",
      bookingRef: "",
      mapUrl: "",
      docUrl: "",
      imageUrl: "",
      note: ""
    };

    openModal({
      title: hotel ? "編輯住宿資訊" : "新增住宿資訊",
      wide: true,
      bodyHtml: `
        <form id="itemForm" class="form-grid">
          <div class="form-group full">
            <label class="form-label">飯店／住宿名稱 *</label>
            <input name="name" class="form-input" required placeholder="請輸入飯店名稱" value="${escapeHtml(h.name)}" />
          </div>
          <div class="form-group">
            <label class="form-label">區域／交通位置</label>
            <input name="cityArea" class="form-input" placeholder="例如：近 XX 車站" value="${escapeHtml(h.cityArea)}" />
          </div>
          <div class="form-group">
            <label class="form-label">入住晚數</label>
            <input name="nights" class="form-input" placeholder="例如：2 晚" value="${escapeHtml(h.nights)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Check-in 日期</label>
            <input name="checkIn" type="date" class="form-input" value="${escapeHtml(h.checkIn)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Check-in 時間</label>
            <input name="checkInTime" type="time" class="form-input" value="${escapeHtml(h.checkInTime)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Check-out 日期</label>
            <input name="checkOut" type="date" class="form-input" value="${escapeHtml(h.checkOut)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Check-out 時間</label>
            <input name="checkOutTime" type="time" class="form-input" value="${escapeHtml(h.checkOutTime)}" />
          </div>
          <div class="form-group full">
            <label class="form-label">地址</label>
            <input name="address" class="form-input" placeholder="請輸入實際地址" value="${escapeHtml(h.address)}" />
          </div>
          <div class="form-group">
            <label class="form-label">電話</label>
            <input name="phone" class="form-input" placeholder="飯店聯絡電話" value="${escapeHtml(h.phone)}" />
          </div>
          <div class="form-group">
            <label class="form-label">訂房代號</label>
            <input name="bookingRef" class="form-input" placeholder="訂單編號" value="${escapeHtml(h.bookingRef)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Google Maps 連結</label>
            <input name="mapUrl" type="url" class="form-input" placeholder="https://maps.google.com/..." value="${escapeHtml(h.mapUrl)}" />
          </div>
          <div class="form-group">
            <label class="form-label">訂房確認單／文件連結</label>
            <input name="docUrl" type="url" class="form-input" placeholder="https://drive.google.com/..." value="${escapeHtml(h.docUrl)}" />
          </div>
          <div class="form-group full">
            <label class="form-label">飯店圖片網址（或上傳本地圖片）</label>
            <input id="htlImgUrl" name="imageUrl" class="form-input" placeholder="https://..." value="${escapeHtml(h.imageUrl)}" />
            <div class="inline-upload-row">
              <button type="button" class="btn btn-sm" id="htlImgBtn">上傳壓縮圖片</button>
              <span class="form-hint" id="htlImgStatus"></span>
            </div>
          </div>
          <div class="form-group full">
            <label class="form-label">備註</label>
            <textarea name="note" class="form-textarea" placeholder="早餐時間、寄放行李、入住房型…">${escapeHtml(h.note)}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="mCancel">取消</button>
        <button type="button" class="btn btn-primary" id="mSave">儲存住宿</button>
      `,
      onMount(body, footer) {
        bindImageUpload(body, "htlImgUrl", "htlImgBtn", "htlImgStatus");
        footer.querySelector("#mCancel").onclick = closeModal;
        footer.querySelector("#mSave").onclick = () => {
          const form = body.querySelector("#itemForm");
          if (!form.reportValidity()) return;
          const obj = Object.fromEntries(new FormData(form).entries());
          obj.id = hotel ? hotel.id : window.TravelData.uid("htl");
          onSave(obj);
          closeModal();
        };
      }
    });
  }

  /* ---------------- 每日行程表單 ---------------- */
  function openItineraryModal(item, defaultDate, onSave) {
    const hotelNames = (window.TravelApp.state.hotels || []).map((h) => h.name).filter(Boolean);
    const t = item || {
      date: defaultDate || window.TravelApp.state.config.startDate || "",
      time: "10:00",
      transport: "地鐵",
      spot: "",
      duration: "1 小時",
      hotel: window.TravelApp.state.config.dayHotels?.[defaultDate] || hotelNames[0] || "",
      note: "",
      mapUrl: "",
      docUrl: "",
      imageUrl: ""
    };

    const transportOptions = TRANSPORT_MODES.map((m) => `<option value="${escapeHtml(m.value)}">`).join("");
    const hotelOptions = hotelNames.map((n) => `<option value="${escapeHtml(n)}">`).join("");

    openModal({
      title: item ? "編輯行程項目" : "新增行程項目",
      wide: true,
      bodyHtml: `
        <form id="itemForm" class="form-grid">
          <div class="form-group">
            <label class="form-label">日期 *</label>
            <input name="date" type="date" class="form-input" required value="${escapeHtml(t.date)}" />
          </div>
          <div class="form-group">
            <label class="form-label">時間</label>
            <input name="time" type="time" class="form-input" value="${escapeHtml(t.time)}" />
          </div>
          <div class="form-group full">
            <label class="form-label">景點／活動名稱 *</label>
            <input name="spot" class="form-input" required placeholder="例如：XX 景點參觀／午餐" value="${escapeHtml(t.spot)}" />
          </div>
          <div class="form-group">
            <label class="form-label">交通方式（可選或自訂）</label>
            <input name="transport" list="transportList" class="form-input" placeholder="地鐵／計程車／步行…" value="${escapeHtml(t.transport)}" />
            <datalist id="transportList">${transportOptions}</datalist>
          </div>
          <div class="form-group">
            <label class="form-label">預計停留時間</label>
            <input name="duration" class="form-input" placeholder="例如：90 分鐘／2 小時" value="${escapeHtml(t.duration)}" />
          </div>
          <div class="form-group full">
            <label class="form-label">當日住宿（可選或自訂）</label>
            <input name="hotel" list="hotelList" class="form-input" placeholder="飯店名稱或溫暖的家" value="${escapeHtml(t.hotel)}" />
            <datalist id="hotelList">${hotelOptions}</datalist>
          </div>
          <div class="form-group">
            <label class="form-label">Google Maps 連結</label>
            <input name="mapUrl" type="url" class="form-input" placeholder="https://maps.google.com/..." value="${escapeHtml(t.mapUrl)}" />
          </div>
          <div class="form-group">
            <label class="form-label">票券／參考網址／文件連結</label>
            <input name="docUrl" type="url" class="form-input" placeholder="https://..." value="${escapeHtml(t.docUrl)}" />
          </div>
          <div class="form-group full">
            <label class="form-label">圖片網址（或上傳本地圖片）</label>
            <input id="itiImgUrl" name="imageUrl" class="form-input" placeholder="https://..." value="${escapeHtml(t.imageUrl)}" />
            <div class="inline-upload-row">
              <button type="button" class="btn btn-sm" id="itiImgBtn">上傳壓縮圖片</button>
              <span class="form-hint" id="itiImgStatus"></span>
            </div>
          </div>
          <div class="form-group full">
            <label class="form-label">行程備註／路線細節</label>
            <textarea name="note" class="form-textarea" placeholder="轉乘資訊、預約編號、注意事項…">${escapeHtml(t.note)}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="mCancel">取消</button>
        <button type="button" class="btn btn-primary" id="mSave">儲存行程</button>
      `,
      onMount(body, footer) {
        bindImageUpload(body, "itiImgUrl", "itiImgBtn", "itiImgStatus");
        footer.querySelector("#mCancel").onclick = closeModal;
        footer.querySelector("#mSave").onclick = () => {
          const form = body.querySelector("#itemForm");
          if (!form.reportValidity()) return;
          const obj = Object.fromEntries(new FormData(form).entries());
          obj.id = item ? item.id : window.TravelData.uid("iti");
          obj.order = item ? item.order : (Date.now() % 100000);
          onSave(obj);
          closeModal();
        };
      }
    });
  }

  /* ---------------- 記帳表單 ---------------- */
  function openExpenseModal(expense, onSave) {
    const companions = window.TravelApp.state.config.companions || ["旅伴 A"];
    const customRates = Object.keys(window.TravelApp.state.config.rates || {});
    const currencies = Array.from(new Set(DEFAULT_CURRENCIES.concat(customRates)));
    const today = new Date().toISOString().slice(0, 10);

    const e = expense || {
      date: window.TravelApp.state.config.startDate || today,
      item: "",
      category: "餐飲",
      amount: "",
      currency: "TWD",
      payer: companions[0] || "",
      note: ""
    };

    const catOptions = EXPENSE_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">`).join("");
    const curOptions = currencies.map((c) => `<option value="${escapeHtml(c)}">`).join("");
    const payerOptions = companions.map((p) => `<option value="${escapeHtml(p)}">`).join("");

    openModal({
      title: expense ? "編輯花費紀錄" : "新增花費紀錄",
      bodyHtml: `
        <form id="itemForm" class="form-grid">
          <div class="form-group">
            <label class="form-label">日期 *</label>
            <input name="date" type="date" class="form-input" required value="${escapeHtml(e.date)}" />
          </div>
          <div class="form-group">
            <label class="form-label">分類（可選或自行輸入）*</label>
            <input name="category" list="expCatList" class="form-input" required placeholder="餐飲／住宿／門票／伴手禮…" value="${escapeHtml(e.category)}" />
            <datalist id="expCatList">${catOptions}</datalist>
          </div>
          <div class="form-group full">
            <label class="form-label">項目名稱 *</label>
            <input name="item" class="form-input" required placeholder="例如：午餐、景點門票、伴手禮" value="${escapeHtml(e.item)}" />
          </div>
          <div class="form-group">
            <label class="form-label">金額 *</label>
            <input name="amount" type="number" step="any" min="0" class="form-input" required placeholder="0" value="${escapeHtml(e.amount)}" />
          </div>
          <div class="form-group">
            <label class="form-label">幣別（可選或自行輸入）*</label>
            <input name="currency" list="expCurList" class="form-input" required placeholder="TWD／JPY／USD…" value="${escapeHtml(e.currency)}" />
            <datalist id="expCurList">${curOptions}</datalist>
          </div>
          <div class="form-group full">
            <label class="form-label">誰付款（可選或自行輸入）</label>
            <input name="payer" list="expPayerList" class="form-input" placeholder="選擇旅伴" value="${escapeHtml(e.payer)}" />
            <datalist id="expPayerList">${payerOptions}</datalist>
          </div>
          <div class="form-group full">
            <label class="form-label">備註</label>
            <textarea name="note" class="form-textarea" placeholder="刷卡／現金、分店名稱或備忘…">${escapeHtml(e.note)}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="mCancel">取消</button>
        <button type="button" class="btn btn-primary" id="mSave">儲存花費</button>
      `,
      onMount(body, footer) {
        footer.querySelector("#mCancel").onclick = closeModal;
        footer.querySelector("#mSave").onclick = () => {
          const form = body.querySelector("#itemForm");
          if (!form.reportValidity()) return;
          const obj = Object.fromEntries(new FormData(form).entries());
          obj.id = expense ? expense.id : window.TravelData.uid("exp");
          obj.amount = Number(obj.amount) || 0;
          obj.currency = (obj.currency || "TWD").trim().toUpperCase();
          obj.category = (obj.category || "其他").trim();
          onSave(obj);
          closeModal();
        };
      }
    });
  }

  /* ---------------- 行李清單表單 ---------------- */
  function openPackingModal(item, onSave) {
    const companions = ["全員"].concat(window.TravelApp.state.config.companions || []);
    const p = item || {
      category: "證件票券",
      name: "",
      scope: "個人",
      owner: "全員",
      qty: "",
      checked: false,
      note: ""
    };

    const catOptions = PACKING_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">`).join("");
    const ownerOptions = companions.map((c) => `<option value="${escapeHtml(c)}">`).join("");

    openModal({
      title: item ? "編輯行李項目" : "新增行李項目",
      bodyHtml: `
        <form id="itemForm" class="form-grid">
          <div class="form-group">
            <label class="form-label">分類 *</label>
            <input name="category" list="pkgCatList" class="form-input" required value="${escapeHtml(p.category)}" />
            <datalist id="pkgCatList">${catOptions}</datalist>
          </div>
          <div class="form-group">
            <label class="form-label">數量</label>
            <input name="qty" class="form-input" placeholder="例如：1、3 套" value="${escapeHtml(p.qty)}" />
          </div>
          <div class="form-group full">
            <label class="form-label">物品名稱 *</label>
            <input name="name" class="form-input" required placeholder="例如：行動電源、護照、轉接頭" value="${escapeHtml(p.name)}" />
          </div>
          <div class="form-group">
            <label class="form-label">類型</label>
            <select name="scope" class="form-select">
              <option value="個人" ${p.scope === "個人" ? "selected" : ""}>個人攜帶</option>
              <option value="共同" ${p.scope === "共同" ? "selected" : ""}>共同攜帶</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">負責人（可選或自訂）</label>
            <input name="owner" list="pkgOwnerList" class="form-input" placeholder="全員或指定旅伴" value="${escapeHtml(p.owner)}" />
            <datalist id="pkgOwnerList">${ownerOptions}</datalist>
          </div>
          <div class="form-group full">
            <label class="form-label">備註</label>
            <textarea name="note" class="form-textarea" placeholder="需隨身／不可託運等提醒…">${escapeHtml(p.note)}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="mCancel">取消</button>
        <button type="button" class="btn btn-primary" id="mSave">儲存項目</button>
      `,
      onMount(body, footer) {
        footer.querySelector("#mCancel").onclick = closeModal;
        footer.querySelector("#mSave").onclick = () => {
          const form = body.querySelector("#itemForm");
          if (!form.reportValidity()) return;
          const obj = Object.fromEntries(new FormData(form).entries());
          obj.id = item ? item.id : window.TravelData.uid("pkg");
          obj.checked = item ? Boolean(item.checked) : false;
          onSave(obj);
          closeModal();
        };
      }
    });
  }

  /* ---------------- 打卡與美食表單 ---------------- */
  function openSpotModal(spot, onSave) {
    const s = spot || {
      name: "",
      category: "景點",
      area: "",
      status: "wishlist",
      mapUrl: "",
      docUrl: "",
      imageUrl: "",
      note: ""
    };

    const catOptions = SPOT_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">`).join("");

    openModal({
      title: spot ? "編輯打卡／美食" : "新增打卡／美食",
      wide: true,
      bodyHtml: `
        <form id="itemForm" class="form-grid">
          <div class="form-group full">
            <label class="form-label">地點／店名 *</label>
            <input name="name" class="form-input" required placeholder="請輸入景點、餐廳或伴手禮名稱" value="${escapeHtml(s.name)}" />
          </div>
          <div class="form-group">
            <label class="form-label">分類（可選或自訂）</label>
            <input name="category" list="spotCatList" class="form-input" value="${escapeHtml(s.category)}" />
            <datalist id="spotCatList">${catOptions}</datalist>
          </div>
          <div class="form-group">
            <label class="form-label">狀態</label>
            <select name="status" class="form-select">
              <option value="wishlist" ${s.status !== "visited" ? "selected" : ""}>想去</option>
              <option value="visited" ${s.status === "visited" ? "selected" : ""}>已去／已買</option>
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">區域／車站</label>
            <input name="area" class="form-input" placeholder="例如：市中心／近 XX 站" value="${escapeHtml(s.area)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Google Maps 連結</label>
            <input name="mapUrl" type="url" class="form-input" placeholder="https://maps.google.com/..." value="${escapeHtml(s.mapUrl)}" />
          </div>
          <div class="form-group">
            <label class="form-label">參考網址／文件連結</label>
            <input name="docUrl" type="url" class="form-input" placeholder="IG、部落格或攻略連結" value="${escapeHtml(s.docUrl)}" />
          </div>
          <div class="form-group full">
            <label class="form-label">照片網址（或上傳本地圖片）</label>
            <input id="sptImgUrl" name="imageUrl" class="form-input" placeholder="https://..." value="${escapeHtml(s.imageUrl)}" />
            <div class="inline-upload-row">
              <button type="button" class="btn btn-sm" id="sptImgBtn">上傳壓縮圖片</button>
              <span class="form-hint" id="sptImgStatus"></span>
            </div>
          </div>
          <div class="form-group full">
            <label class="form-label">推薦理由／營業時間備註</label>
            <textarea name="note" class="form-textarea" placeholder="公休日、必點品項、想拍的角度…">${escapeHtml(s.note)}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="mCancel">取消</button>
        <button type="button" class="btn btn-primary" id="mSave">儲存地點</button>
      `,
      onMount(body, footer) {
        bindImageUpload(body, "sptImgUrl", "sptImgBtn", "sptImgStatus");
        footer.querySelector("#mCancel").onclick = closeModal;
        footer.querySelector("#mSave").onclick = () => {
          const form = body.querySelector("#itemForm");
          if (!form.reportValidity()) return;
          const obj = Object.fromEntries(new FormData(form).entries());
          obj.id = spot ? spot.id : window.TravelData.uid("spt");
          onSave(obj);
          closeModal();
        };
      }
    });
  }

  /* ---------------- 成員登入／身分切換彈窗 ---------------- */
  function openAuthModal(opts) {
    const o = opts || {};
    const conn = window.TravelStorage.loadConnection();
    const names = Array.isArray(o.memberNames) && o.memberNames.length
      ? o.memberNames
      : (window.TravelApp.session.memberNames || []);
    const allowGuest = Boolean(o.publicView || window.TravelApp.session.publicView);
    const curUser = window.TravelApp.session.user;

    const nameFieldHtml = names.length
      ? `<select id="authNameInp" class="form-select">
          <option value="">— 請選擇你的名字 —</option>
          ${names.map((n) => `<option value="${escapeHtml(n)}" ${conn.authName === n ? "selected" : ""}>${escapeHtml(n)}</option>`).join("")}
        </select>`
      : `<input id="authNameInp" class="form-input" placeholder="請輸入你在 Members 表中的名字" value="${escapeHtml(conn.authName || "")}" />`;

    openModal({
      title: o.title || "成員登入／切換身分",
      bodyHtml: `
        <div style="font-size:13.5px;color:var(--text-muted);line-height:1.6;margin-bottom:12px;">
          ${o.message ? `<p style="margin:0 0 8px;color:var(--danger);font-weight:600;">${escapeHtml(o.message)}</p>` : ""}
          ${curUser && curUser.name ? `<p style="margin:0 0 8px;">目前身分：<strong>${escapeHtml(curUser.name)}</strong>（${escapeHtml(window.TravelApp.roleLabel(curUser.role))}）</p>` : ""}
          <p style="margin:0;">請選擇你的名字並輸入專屬 <strong>PIN 碼</strong>，系統會依你的角色（管理員／可編輯／僅查看）開放對應權限。</p>
        </div>
        <form id="authForm" class="form-grid">
          <div class="form-group full">
            <label class="form-label">成員名字</label>
            ${nameFieldHtml}
          </div>
          <div class="form-group full">
            <label class="form-label">個人 PIN 碼</label>
            <input id="authPinInp" type="password" inputmode="text" class="form-input" placeholder="輸入你的 PIN 碼（免密碼唯讀成員可留空）" value="${escapeHtml(o.clearPin ? "" : (conn.authPin || ""))}" />
          </div>
        </form>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
          ${allowGuest ? `<button type="button" class="btn btn-sm btn-ghost" id="guestViewBtn">以未登入親友身分唯讀查看</button>` : ""}
          ${conn.authName || conn.authPin ? `<button type="button" class="btn btn-sm" id="logoutBtn">清除本機登入紀錄</button>` : ""}
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn" id="mCancel">取消</button>
        <button type="button" class="btn btn-primary" id="mLogin">登入並同步</button>
      `,
      onMount(body, footer) {
        footer.querySelector("#mCancel").onclick = closeModal;

        const doLogin = async (useGuest) => {
          const c = window.TravelStorage.loadConnection();
          if (useGuest) {
            c.authName = "";
            c.authPin = "";
          } else {
            c.authName = body.querySelector("#authNameInp").value.trim();
            c.authPin = body.querySelector("#authPinInp").value.trim();
          }
          window.TravelStorage.saveConnection(c);
          const btn = footer.querySelector("#mLogin");
          btn.disabled = true;
          btn.textContent = "驗證中…";
          try {
            const res = await window.TravelStorage.pullAll(c);
            if (res) {
              window.TravelApp.applySyncResult(res);
              window.TravelApp.toast(`已切換為「${res.user.name}」（${window.TravelApp.roleLabel(res.user.role)}）`, "success");
              closeModal();
            }
          } catch (err) {
            btn.disabled = false;
            btn.textContent = "登入並同步";
            window.TravelApp.toast(err.message || "登入失敗", "error");
          }
        };

        footer.querySelector("#mLogin").onclick = () => doLogin(false);
        body.querySelector("#authPinInp").addEventListener("keydown", (e) => {
          if (e.key === "Enter") { e.preventDefault(); doLogin(false); }
        });
        const guestBtn = body.querySelector("#guestViewBtn");
        if (guestBtn) guestBtn.onclick = () => doLogin(true);
        const logoutBtn = body.querySelector("#logoutBtn");
        if (logoutBtn) {
          logoutBtn.onclick = () => {
            const c = window.TravelStorage.loadConnection();
            c.authName = "";
            c.authPin = "";
            window.TravelStorage.saveConnection(c);
            window.TravelApp.toast("已清除登入紀錄", "success");
            closeModal();
            window.TravelApp.syncFromCloud();
          };
        }
      }
    });
  }

  /* ---------------- 設定與共編管理彈窗 ---------------- */
  function openSettingsModal() {
    const cfg = window.TravelApp.state.config;
    const conn = window.TravelStorage.loadConnection();
    const session = window.TravelApp.session;
    const isCloud = window.TravelStorage.isCloudEnabled(conn);
    const role = isCloud ? (session.user?.role || "viewer") : "owner";
    const isOwner = role === "owner";
    const isEditor = role === "editor";

    let draftCompanions = (cfg.companions || []).slice();
    let draftTheme = cfg.theme || "sky";
    let draftMembers = [];

    const rateKeys = Array.from(new Set(Object.keys(window.TravelData.DEFAULT_RATES).concat(Object.keys(cfg.rates || {})))).filter((k) => k !== "TWD");

    const themeSectionHtml = `
      <div class="settings-section">
        <h3 class="settings-section-title">主題色系（個人瀏覽喜好）</h3>
        <div class="theme-swatches" id="themeSwatches">
          ${THEMES.map((t) => `
            <button type="button" class="theme-swatch ${t.id === draftTheme ? "active" : ""}" data-theme-id="${t.id}">
              <span class="swatch-dot" style="background:${t.color};"></span>
              <span>${escapeHtml(t.name)}</span>
            </button>
          `).join("")}
        </div>
      </div>
    `;

    const connSectionHtml = `
      <div class="settings-section">
        <h3 class="settings-section-title">${isOwner ? "5. " : ""}Google 試算表共編同步（Apps Script Web App）</h3>
        <div style="margin-bottom:10px;display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
          <button type="button" class="btn btn-sm" id="openHubFromSettingsBtn">開啟「雲端旅程總目錄」切換／新增旅程</button>
          <span class="form-hint" style="margin:0;">${window.TravelStorage.isHubEnabled(conn) ? "已綁定總目錄 ✅" : "尚未綁定總目錄（選填）"}</span>
        </div>
        <div class="form-grid">
          <div class="form-group full">
            <label class="form-label">Web App 網址</label>
            <input id="setApiUrl" type="url" class="form-input" placeholder="https://script.google.com/macros/s/.../exec" value="${escapeHtml(conn.apiUrl)}" />
          </div>
          <div class="form-group">
            <label class="form-label">舊版通用通行碼（未設成員表時使用）</label>
            <input id="setPasscode" class="form-input" placeholder="未設定可留空" value="${escapeHtml(conn.passcode)}" />
          </div>
          <div class="form-group" style="justify-content:flex-end;">
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              <button type="button" class="btn btn-sm btn-primary" id="testSyncBtn">連線並拉取</button>
              ${isOwner ? `<button type="button" class="btn btn-sm" id="pushAllBtn">上傳覆寫雲端</button>` : ""}
            </div>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;align-items:center;">
          <button type="button" class="btn btn-sm btn-ghost" id="copyShareLinkBtn">複製網站連結（給成員登入／唯讀看）</button>
          <button type="button" class="btn btn-sm" id="switchMemberBtn">切換／登入成員身分</button>
        </div>
      </div>
    `;

    // 非管理員（viewer 或 editor）顯示精簡設定畫面
    if (!isOwner) {
      openModal({
        title: `設定與帳號（${window.TravelApp.roleLabel(role)}）`,
        wide: true,
        bodyHtml: `
          <div class="settings-section">
            <h3 class="settings-section-title">目前權限身分</h3>
            <p style="margin:0;font-size:13.5px;color:var(--text-muted);line-height:1.6;">
              帳號：<strong>${escapeHtml(session.user?.name || "訪客")}</strong>　｜　角色：<span class="tag ${isEditor ? "tag-success" : "tag-neutral"}">${escapeHtml(window.TravelApp.roleLabel(role))}</span><br/>
              ${isEditor ? "你可以新增、編輯與刪除旅遊內容（航班／交通、住宿、行程、記帳、行李、打卡）。成員權限與整份設定由管理員維護。" : "目前為唯讀檢視模式，僅能查看內容，無法修改資料。"}
            </p>
          </div>
          ${themeSectionHtml}
          ${connSectionHtml}
          ${isEditor ? `
            <div class="settings-section">
              <h3 class="settings-section-title">最近修改紀錄</h3>
              <div class="log-list" id="activityLogBox"><span class="form-hint">讀取中…</span></div>
            </div>
          ` : ""}
        `,
        footerHtml: `<button type="button" class="btn btn-primary" id="mCancel">完成</button>`,
        onMount(body, footer) {
          body.querySelectorAll(".theme-swatch").forEach((sw) => {
            sw.onclick = () => {
              draftTheme = sw.dataset.themeId;
              body.querySelectorAll(".theme-swatch").forEach((x) => x.classList.toggle("active", x === sw));
              window.TravelApp.applyTheme(draftTheme);
              window.TravelApp.setLocalTheme(draftTheme);
            };
          });
          const hubFromSettings = body.querySelector("#openHubFromSettingsBtn");
        if (hubFromSettings) {
          hubFromSettings.onclick = () => {
            closeModal();
            openTripsModal();
          };
        }

        body.querySelector("#switchMemberBtn").onclick = () => { closeModal(); openAuthModal({ clearPin: true }); };
          body.querySelector("#copyShareLinkBtn").onclick = async () => {
            const url = window.TravelStorage.buildShareUrl(conn);
            try {
              await navigator.clipboard.writeText(url);
              window.TravelApp.toast("已複製分享連結！", "success");
            } catch (_) { prompt("請複製以下連結：", url); }
          };
          body.querySelector("#testSyncBtn").onclick = async () => {
            const c = Object.assign({}, conn, {
              apiUrl: body.querySelector("#setApiUrl").value.trim(),
              passcode: body.querySelector("#setPasscode").value.trim()
            });
            window.TravelStorage.saveConnection(c);
            try {
              const res = await window.TravelStorage.pullAll(c);
              if (res) { window.TravelApp.applySyncResult(res); window.TravelApp.toast("已同步最新資料！", "success"); closeModal(); }
            } catch (err) {
              if (err.needsAuth) { closeModal(); openAuthModal({ memberNames: err.memberNames, publicView: err.publicView, message: err.message }); }
              else window.TravelApp.toast("連線失敗：" + err.message, "error");
            }
          };
          if (isEditor && isCloud) {
            window.TravelStorage.fetchActivityLogs(conn).then((res) => {
              const box = body.querySelector("#activityLogBox");
              if (box) box.innerHTML = renderLogItems(res.logs || []);
            }).catch(() => {
              const box = body.querySelector("#activityLogBox");
              if (box) box.innerHTML = `<span class="form-hint">無法載入修改紀錄</span>`;
            });
          }
          footer.querySelector("#mCancel").onclick = closeModal;
        }
      });
      return;
    }

    openModal({
      title: "設定與共編權限管理",
      wide: true,
      bodyHtml: `
        <div class="settings-section">
          <h3 class="settings-section-title">1. 旅遊基本資訊</h3>
          <div class="form-grid">
            <div class="form-group full">
              <label class="form-label">手冊標題</label>
              <input id="setTripTitle" class="form-input" value="${escapeHtml(cfg.tripTitle)}" placeholder="例如：2027 春季旅行手帳" />
            </div>
            <div class="form-group">
              <label class="form-label">旅遊類型</label>
              <select id="setTripMode" class="form-select">
                <option value="intl" ${(cfg.tripMode || "intl") === "intl" ? "selected" : ""}>出國旅遊（顯示「航班住宿」）</option>
                <option value="domestic" ${cfg.tripMode === "domestic" ? "selected" : ""}>國內／離島旅遊（顯示「交通住宿」）</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">旅遊地點</label>
              <input id="setDestination" class="form-input" value="${escapeHtml(cfg.destination)}" placeholder="國家／城市" />
            </div>
            <div class="form-group">
              <label class="form-label">旅遊人數</label>
              <input id="setHeadcount" class="form-input" value="${escapeHtml(cfg.headcount)}" placeholder="例如：2 人" />
            </div>
            <div class="form-group">
              <label class="form-label">出發日期</label>
              <input id="setStartDate" type="date" class="form-input" value="${escapeHtml(cfg.startDate)}" />
            </div>
            <div class="form-group">
              <label class="form-label">回程日期</label>
              <input id="setEndDate" type="date" class="form-input" value="${escapeHtml(cfg.endDate)}" />
            </div>
            <div class="form-group full">
              <label class="form-label">其他旅遊資訊／緊急聯絡提醒</label>
              <textarea id="setNotes" class="form-textarea" placeholder="保險單號、注意事項、集合資訊…">${escapeHtml(cfg.notes)}</textarea>
            </div>
          </div>
        </div>

        <div class="settings-section">
          <h3 class="settings-section-title">2. 主題色系</h3>
          <div class="theme-swatches" id="themeSwatches">
            ${THEMES.map((t) => `
              <button type="button" class="theme-swatch ${t.id === draftTheme ? "active" : ""}" data-theme-id="${t.id}">
                <span class="swatch-dot" style="background:${t.color};"></span>
                <span>${escapeHtml(t.name)}</span>
              </button>
            `).join("")}
          </div>
        </div>

        <div class="settings-section">
          <h3 class="settings-section-title">3. 旅伴名單（用於記帳付款人與行李負責人）</h3>
          <div style="display:flex;gap:8px;">
            <input id="newCompanionInput" class="form-input" placeholder="輸入旅伴名稱，按新增" />
            <button type="button" class="btn btn-primary" id="addCompanionBtn">新增</button>
          </div>
          <div class="companion-chips" id="companionChips"></div>
        </div>

        <div class="settings-section">
          <h3 class="settings-section-title">4. 匯率設定（換算為台幣 TWD）</h3>
          <div class="rate-grid" id="rateGrid">
            ${rateKeys.map((k) => `
              <div class="form-group">
                <label class="form-label">1 ${escapeHtml(k)} = ? TWD</label>
                <input type="number" step="any" min="0" class="form-input" data-rate-cur="${escapeHtml(k)}" value="${escapeHtml(cfg.rates?.[k] ?? window.TravelData.DEFAULT_RATES[k] ?? 1)}" />
              </div>
            `).join("")}
          </div>
          <p class="form-hint" style="margin:6px 0 0;">※ 記帳時僅用於估算台幣總計，可隨時依實際換匯匯率手動調整。</p>
        </div>

        ${connSectionHtml}

        <div class="settings-section">
          <h3 class="settings-section-title">6. 成員與權限管理（誰可編輯 vs 僅查看）</h3>
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;margin-bottom:8px;cursor:pointer;">
            <input type="checkbox" id="setPublicView" ${cfg.publicView ? "checked" : ""} />
            允許「未登入的親友」以唯讀模式直接瀏覽（不可編輯）
          </label>
          <p class="form-hint" style="margin:0 0 8px;">
            ${isCloud
              ? "※ 一旦新增至少一位成員，後端就會啟動嚴格權限驗證：<strong>管理員 (owner)</strong> 可改全部與成員表；<strong>可編輯 (editor)</strong> 可編內容；<strong>僅查看 (viewer)</strong> 僅能瀏覽。請記得保留至少一位 <code>owner</code>。"
              : "※ 目前為本機模式。串接 Google 試算表後，這裡就能直接設定每位成員的角色與個人 PIN 碼。"}
          </p>
          ${isCloud ? `
            <div class="member-list" id="memberListBox"><span class="form-hint">載入成員權限表中…</span></div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;">
              <button type="button" class="btn btn-sm" id="addMemberRowBtn">+ 新增成員</button>
              <button type="button" class="btn btn-sm btn-primary" id="saveMembersBtn">儲存成員權限</button>
            </div>
            <div style="margin-top:14px;">
              <div class="form-label" style="margin-bottom:6px;">最近修改紀錄（誰改了什麼）</div>
              <div class="log-list" id="activityLogBox"><span class="form-hint">載入中…</span></div>
            </div>
          ` : ""}
        </div>

        <div class="settings-section">
          <h3 class="settings-section-title">7. 備份與模板管理</h3>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button type="button" class="btn btn-sm" id="exportJsonBtn">匯出 JSON 備份</button>
            <button type="button" class="btn btn-sm" id="importJsonBtn">匯入 JSON 還原</button>
            <input type="file" id="importJsonFile" accept="application/json,.json" hidden />
            <button type="button" class="btn btn-sm" id="loadSampleBtn">載入範例資料</button>
            <button type="button" class="btn btn-sm btn-danger-soft" id="clearAllBtn">清空開始新旅程</button>
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn" id="mCancel">關閉</button>
        <button type="button" class="btn btn-primary" id="mSave">儲存設定</button>
      `,
      onMount(body, footer) {
        const chipsBox = body.querySelector("#companionChips");
        const renderChips = () => {
          chipsBox.innerHTML = draftCompanions.map((name, i) => `
            <span class="companion-chip">${escapeHtml(name)} <button type="button" data-rm="${i}" aria-label="移除">×</button></span>
          `).join("");
          chipsBox.querySelectorAll("button[data-rm]").forEach((b) => {
            b.onclick = () => {
              draftCompanions.splice(Number(b.dataset.rm), 1);
              renderChips();
            };
          });
        };
        renderChips();

        const addComp = () => {
          const inp = body.querySelector("#newCompanionInput");
          const val = inp.value.trim();
          if (!val) return;
          if (!draftCompanions.includes(val)) draftCompanions.push(val);
          inp.value = "";
          renderChips();
        };
        body.querySelector("#addCompanionBtn").onclick = addComp;
        body.querySelector("#newCompanionInput").addEventListener("keydown", (e) => {
          if (e.key === "Enter") { e.preventDefault(); addComp(); }
        });

        body.querySelectorAll(".theme-swatch").forEach((sw) => {
          sw.onclick = () => {
            draftTheme = sw.dataset.themeId;
            body.querySelectorAll(".theme-swatch").forEach((x) => x.classList.toggle("active", x === sw));
            window.TravelApp.applyTheme(draftTheme);
          };
        });

        const getDraftConn = () => Object.assign({}, conn, {
          apiUrl: body.querySelector("#setApiUrl").value.trim(),
          passcode: body.querySelector("#setPasscode").value.trim()
        });

        const hubFromSettings = body.querySelector("#openHubFromSettingsBtn");
        if (hubFromSettings) {
          hubFromSettings.onclick = () => {
            closeModal();
            openTripsModal();
          };
        }

        body.querySelector("#switchMemberBtn").onclick = () => {
          closeModal();
          openAuthModal({ clearPin: true });
        };

        body.querySelector("#testSyncBtn").onclick = async () => {
          const c = getDraftConn();
          if (!c.apiUrl) {
            window.TravelApp.toast("請先貼上 Google Apps Script Web App 網址", "warn");
            return;
          }
          window.TravelStorage.saveConnection(c);
          try {
            const res = await window.TravelStorage.pullAll(c);
            if (res) {
              window.TravelApp.applySyncResult(res);
              window.TravelApp.toast("已成功連線並同步 Google 試算表！", "success");
              closeModal();
            }
          } catch (err) {
            if (err.needsAuth) {
              closeModal();
              openAuthModal({ memberNames: err.memberNames, publicView: err.publicView, message: err.message });
            } else {
              window.TravelApp.toast("連線失敗：" + err.message, "error");
            }
          }
        };

        const pushBtn = body.querySelector("#pushAllBtn");
        if (pushBtn) {
          pushBtn.onclick = async () => {
            const c = getDraftConn();
            if (!c.apiUrl) {
              window.TravelApp.toast("請先貼上 Web App 網址", "warn");
              return;
            }
            window.TravelStorage.saveConnection(c);
            confirmDialog({
              title: "確認上傳覆寫雲端",
              message: "這會將目前網頁上的所有資料完整寫入 Google 試算表（覆寫原本試算表內容）。確定要繼續嗎？",
              confirmText: "確定上傳",
              onConfirm: async () => {
                try {
                  window.TravelStorage.setStatus("syncing", "上傳中…");
                  await window.TravelStorage.apiPost({ action: "replaceAll", data: window.TravelApp.state }, c);
                  c.lastSyncedAt = new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" });
                  window.TravelStorage.saveConnection(c);
                  window.TravelStorage.setStatus("synced", `已同步 ${c.lastSyncedAt}`);
                  window.TravelApp.toast("已將資料完整上傳至試算表！", "success");
                } catch (err) {
                  window.TravelStorage.setStatus("error", "上傳失敗");
                  window.TravelApp.toast("上傳失敗：" + err.message, "error");
                }
              }
            });
          };
        }

        body.querySelector("#copyShareLinkBtn").onclick = async () => {
          const c = getDraftConn();
          window.TravelStorage.saveConnection(c);
          const url = window.TravelStorage.buildShareUrl(c);
          try {
            await navigator.clipboard.writeText(url);
            window.TravelApp.toast("已複製分享連結！（不含個人 PIN 碼）", "success");
          } catch (_) {
            prompt("請複製以下連結給旅伴：", url);
          }
        };

        // 雲端模式下：載入 Members 與 ActivityLog
        if (isCloud) {
          const memBox = body.querySelector("#memberListBox");
          const logBox = body.querySelector("#activityLogBox");

          const renderMembers = () => {
            if (!draftMembers.length) {
              memBox.innerHTML = `<span class="form-hint">目前尚未設定成員（開放共編中）。點「+ 新增成員」建立你的管理員帳號與旅伴角色！</span>`;
              return;
            }
            memBox.innerHTML = draftMembers.map((m, idx) => `
              <div class="member-row" data-mem-idx="${idx}">
                <input class="form-input" data-mf="name" placeholder="名字" value="${escapeHtml(m.name)}" />
                <select class="form-select" data-mf="role">
                  <option value="owner" ${m.role === "owner" ? "selected" : ""}>管理員</option>
                  <option value="editor" ${m.role === "editor" ? "selected" : ""}>可編輯</option>
                  <option value="viewer" ${m.role === "viewer" ? "selected" : ""}>僅查看</option>
                </select>
                <input class="form-input" data-mf="pin" placeholder="個人 PIN 碼" value="${escapeHtml(m.pin)}" />
                <button type="button" class="mini-action delete btn-del-mem" data-del-mem="${idx}" title="移除">${window.TravelIcons.get("trash")}</button>
              </div>
            `).join("");

            memBox.querySelectorAll(".member-row").forEach((row) => {
              const i = Number(row.dataset.memIdx);
              row.querySelectorAll("[data-mf]").forEach((inp) => {
                inp.addEventListener("input", () => { draftMembers[i][inp.dataset.mf] = inp.value; });
                inp.addEventListener("change", () => { draftMembers[i][inp.dataset.mf] = inp.value; });
              });
            });
            memBox.querySelectorAll("[data-del-mem]").forEach((b) => {
              b.onclick = () => {
                draftMembers.splice(Number(b.dataset.delMem), 1);
                renderMembers();
              };
            });
          };

          window.TravelStorage.fetchMembersAndLogs(conn).then((res) => {
            draftMembers = Array.isArray(res.members) ? res.members.map((x) => Object.assign({}, x)) : [];
            renderMembers();
            logBox.innerHTML = renderLogItems(res.logs || []);
          }).catch((err) => {
            memBox.innerHTML = `<span class="form-hint" style="color:var(--danger);">無法載入成員表：${escapeHtml(err.message)}</span>`;
            logBox.innerHTML = `<span class="form-hint">請確認已更新並重新部署新版 Code.gs</span>`;
          });

          body.querySelector("#addMemberRowBtn").onclick = () => {
            const firstRole = draftMembers.length === 0 ? "owner" : "editor";
            draftMembers.push({
              id: window.TravelData.uid("mem"),
              name: "",
              role: firstRole,
              pin: "",
              note: ""
            });
            renderMembers();
          };

          body.querySelector("#saveMembersBtn").onclick = async () => {
            const cleaned = draftMembers
              .map((m) => Object.assign({}, m, { name: String(m.name || "").trim(), pin: String(m.pin || "").trim() }))
              .filter((m) => m.name);

            if (cleaned.length > 0 && !cleaned.some((m) => m.role === "owner")) {
              window.TravelApp.toast("至少需要保留一位管理員（owner）！", "warn");
              return;
            }
            const missingOwnerPin = cleaned.find((m) => m.role === "owner" && !m.pin);
            if (missingOwnerPin) {
              window.TravelApp.toast("管理員必須設定個人 PIN 碼以免被鎖在外面！", "warn");
              return;
            }

            try {
              await window.TravelStorage.saveMembersList(cleaned, conn);
              // 若自己原本在未設成員表狀態，存檔後自動記住第一位管理員憑證
              if (cleaned.length > 0 && !conn.authPin) {
                const firstOwner = cleaned.find((m) => m.role === "owner");
                if (firstOwner) {
                  conn.authName = firstOwner.name;
                  conn.authPin = firstOwner.pin;
                  window.TravelStorage.saveConnection(conn);
                }
              }
              window.TravelApp.toast("成員權限已儲存！", "success");
              const res = await window.TravelStorage.pullAll(conn);
              if (res) window.TravelApp.applySyncResult(res);
            } catch (err) {
              window.TravelApp.toast("儲存成員權限失敗：" + err.message, "error");
            }
          };
        }

        body.querySelector("#exportJsonBtn").onclick = () => {
          window.TravelStorage.exportJson(window.TravelApp.state);
          window.TravelApp.toast("已下載 JSON 備份檔", "success");
        };

        const fileInp = body.querySelector("#importJsonFile");
        body.querySelector("#importJsonBtn").onclick = () => fileInp.click();
        fileInp.onchange = () => {
          const file = fileInp.files && fileInp.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = async () => {
            try {
              const parsed = window.TravelStorage.normalizeData(JSON.parse(reader.result));
              window.TravelApp.replaceState(parsed);
              window.TravelStorage.saveLocalData(parsed);
              fileInp.value = "";
              if (window.TravelStorage.isCloudEnabled()) {
                window.TravelApp.toast("已在本機載入 JSON 資料！", "success");
                confirmDialog({
                  title: "是否同步覆寫雲端試算表？",
                  message: "目前網頁已載入這份 JSON。若要一併覆寫目前連線的 Google 試算表，請按「同步覆寫雲端」；若只是預覽測試（或目前連著空白共用模板），請按「僅本機預覽」以免覆蓋模板。（註：僅本機預覽時，重新整理網頁會自動抓回雲端試算表資料。）",
                  cancelText: "僅本機預覽",
                  confirmText: "同步覆寫雲端",
                  danger: true,
                  onConfirm: async () => {
                    try {
                      await window.TravelStorage.syncMutation("replaceAll", { data: parsed });
                      window.TravelApp.toast("已同步覆寫雲端試算表！", "success");
                    } catch (err) {
                      window.TravelApp.toast("雲端覆寫失敗：" + err.message, "error");
                    }
                  }
                });
              } else {
                window.TravelApp.toast("已還原 JSON 資料！", "success");
                closeModal();
              }
            } catch (err) {
              fileInp.value = "";
              window.TravelApp.toast("JSON 格式錯誤：" + err.message, "error");
            }
          };
          reader.readAsText(file, "utf-8");
        };

        body.querySelector("#loadSampleBtn").onclick = () => {
          confirmDialog({
            title: "載入範例模板資料",
            message: "確定要載入 [範例] 通用模板資料嗎？目前尚未備份的本機資料將被覆蓋。",
            confirmText: "載入範例",
            onConfirm: () => {
              const sample = window.TravelData.createSampleData();
              window.TravelApp.replaceState(sample);
              window.TravelStorage.saveLocalData(sample);
              window.TravelApp.toast("已載入範例模板資料", "success");
              closeModal();
            }
          });
        };

        body.querySelector("#clearAllBtn").onclick = () => {
          confirmDialog({
            title: "清空範例開始新旅程",
            message: "確定要清空所有範例行程、航班、住宿、記帳與打卡清單，只保留常見行李分類與旅伴／匯率設定嗎？",
            confirmText: "清空開始",
            danger: true,
            onConfirm: async () => {
              const empty = window.TravelData.createEmptyData(window.TravelApp.state.config);
              window.TravelApp.replaceState(empty);
              window.TravelStorage.saveLocalData(empty);
              if (window.TravelStorage.isCloudEnabled()) {
                try {
                  await window.TravelStorage.syncMutation("replaceAll", { data: empty });
                } catch (_) {}
              }
              window.TravelApp.toast("已清空，祝你規劃愉快！", "success");
              closeModal();
            }
          });
        };

        footer.querySelector("#mCancel").onclick = () => {
          window.TravelApp.applyTheme(window.TravelApp.state.config.theme || "sky");
          closeModal();
        };

        footer.querySelector("#mSave").onclick = async () => {
          const nextRates = Object.assign({ TWD: 1 }, cfg.rates || {});
          body.querySelectorAll("input[data-rate-cur]").forEach((inp) => {
            const val = Number(inp.value);
            if (val > 0) nextRates[inp.dataset.rateCur] = val;
          });

          const nextConfig = Object.assign({}, cfg, {
            isSample: false,
            tripMode: body.querySelector("#setTripMode").value,
            tripTitle: body.querySelector("#setTripTitle").value.trim() || "我的旅遊手帳",
            destination: body.querySelector("#setDestination").value.trim(),
            headcount: body.querySelector("#setHeadcount").value.trim(),
            startDate: body.querySelector("#setStartDate").value,
            endDate: body.querySelector("#setEndDate").value,
            notes: body.querySelector("#setNotes").value,
            publicView: Boolean(body.querySelector("#setPublicView").checked),
            theme: draftTheme,
            companions: draftCompanions.length ? draftCompanions : ["旅伴 A"],
            rates: nextRates
          });

          window.TravelStorage.saveConnection(getDraftConn());
          window.TravelApp.saveConfig(nextConfig);
          closeModal();
        };
      }
    });
  }

  function renderLogItems(logs) {
    if (!logs || !logs.length) return `<span class="form-hint">目前還沒有修改紀錄</span>`;
    return logs.map((l) => `
      <div class="log-item">
        <span class="log-time">${escapeHtml(l.timestamp)}</span>
        <span class="tag">${escapeHtml(l.member)}</span>
        <strong>${escapeHtml(l.action)} ${escapeHtml(l.target)}</strong>
        <span style="color:var(--text-muted);">${escapeHtml(l.summary)}</span>
      </div>
    `).join("");
  }

  function openTripsModal() {
    let conn = window.TravelStorage.loadConnection();
    let trips = Array.isArray(conn.cachedTrips) ? conn.cachedTrips.slice() : [];
    let showAddForm = false;

    const statusBadgeClass = (s) => {
      if (s === "進行中") return "active";
      if (s === "已結束") return "done";
      return "planned";
    };

    const renderTripCards = (container) => {
      const box = container.querySelector("#hubTripList");
      if (!box) return;
      if (!trips.length) {
        box.innerHTML = `<p class="form-hint" style="margin:4px 0 0;">${
          window.TravelStorage.isHubEnabled(conn)
            ? "目前總目錄還沒有登記旅程，按「+ 新增／登記旅程」把目前這趟加入吧！"
            : "尚未綁定「雲端旅程總目錄」。請先在下方貼上總目錄的 Web App 網址並按「儲存並連線」，以後電腦每新增一趟新旅行，手機按重新整理就會自動出現！"
        }</p>`;
        return;
      }
      box.innerHTML = trips.map((t) => {
        const isCurrent = Boolean(
          (conn.sheetId && t.sheetId && conn.sheetId === t.sheetId) ||
          (!conn.sheetId && conn.apiUrl && t.apiUrl && conn.apiUrl === t.apiUrl)
        );
        const dateText = [t.startDate, t.endDate].filter(Boolean).join(" ～ ");
        return `
          <div class="trip-dir-card ${isCurrent ? "active" : ""}" data-trip-id="${escapeHtml(t.id)}">
            <div class="trip-dir-main" data-switch-idx="${escapeHtml(t.id)}">
              <div class="trip-dir-title-row">
                <span class="trip-dir-title">${escapeHtml(t.title || "未命名旅程")}</span>
                <span class="trip-status-badge ${statusBadgeClass(t.status)}">${escapeHtml(t.status || "籌備中")}</span>
                ${isCurrent ? `<span class="tag">目前檢視</span>` : ""}
              </div>
              <div class="trip-dir-meta">
                ${t.destination ? `${escapeHtml(t.destination)}` : ""}
                ${t.destination && dateText ? " · " : ""}
                ${dateText ? `${escapeHtml(dateText)}` : ""}
                ${t.note ? `<br/>${escapeHtml(t.note)}` : ""}
              </div>
            </div>
            <div class="trip-dir-actions">
              <button type="button" class="btn btn-sm ${isCurrent ? "" : "btn-primary"}" data-switch-btn="${escapeHtml(t.id)}">${isCurrent ? "重整" : "切換"}</button>
              ${window.TravelStorage.isHubEnabled(conn) ? `<button type="button" class="mini-action delete" data-del-trip="${escapeHtml(t.id)}" title="從總目錄移除">${window.TravelIcons.get("trash")}</button>` : ""}
            </div>
          </div>
        `;
      }).join("");

      const handleSwitchById = async (tripId) => {
        const found = trips.find((x) => x.id === tripId);
        if (!found || (!found.sheetId && !found.apiUrl)) {
          window.TravelApp.toast("這筆旅程尚未填入 sheetId 或 Web App 網址", "warn");
          return;
        }
        closeModal();
        await window.TravelApp.switchTrip(found);
      };

      box.querySelectorAll("[data-switch-idx]").forEach((el) => {
        el.onclick = () => handleSwitchById(el.dataset.switchIdx);
      });
      box.querySelectorAll("[data-switch-btn]").forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          handleSwitchById(btn.dataset.switchBtn);
        };
      });
      box.querySelectorAll("[data-del-trip]").forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const delId = btn.dataset.delTrip;
          confirmDialog({
            title: "從總目錄移除旅程",
            message: "確定要從旅程清單移除這筆紀錄嗎？（原本該趟的 Google 試算表不會被刪除，仍可從雲端硬碟開啟。）",
            confirmText: "移除紀錄",
            danger: true,
            onConfirm: async () => {
              try {
                trips = await window.TravelStorage.deleteHubTrip(delId, conn);
                window.TravelApp.toast("已從總目錄移除", "success");
                openTripsModal();
              } catch (err) {
                window.TravelApp.toast("移除失敗：" + err.message, "error");
              }
            }
          });
        };
      });
    };

    const cfg = window.TravelApp.state.config || {};
    openModal({
      title: "我的旅程總目錄（一鍵切換）",
      wide: true,
      bodyHtml: `
        <div class="settings-section">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
            <h3 class="settings-section-title" style="margin:0;">雲端旅程清單</h3>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              <button type="button" class="btn btn-sm" id="hubRefreshBtn">重新整理清單</button>
              <button type="button" class="btn btn-sm btn-primary" id="hubToggleAddBtn">+ 新增／登記旅程</button>
            </div>
          </div>
          <div class="trip-list" id="hubTripList"></div>
        </div>

        <div class="settings-section" id="hubAddFormWrap" hidden>
          <h3 class="settings-section-title">登記旅程到雲端總目錄</h3>
          <div class="form-grid">
            <div class="form-group full">
              <label class="form-label">旅程名稱</label>
              <input id="hubTripTitle" class="form-input" placeholder="例如：2027 東京賞櫻 5 天" value="${escapeHtml(cfg.isSample ? "" : (cfg.tripTitle || ""))}" />
            </div>
            <div class="form-group">
              <label class="form-label">地點</label>
              <input id="hubTripDest" class="form-input" placeholder="例如：日本東京" value="${escapeHtml(cfg.isSample ? "" : (cfg.destination || ""))}" />
            </div>
            <div class="form-group">
              <label class="form-label">狀態</label>
              <select id="hubTripStatus" class="form-select">
                <option value="進行中">進行中</option>
                <option value="籌備中">籌備中</option>
                <option value="已結束">已結束</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">出發日期</label>
              <input id="hubTripStart" type="date" class="form-input" value="${escapeHtml(cfg.isSample ? "" : (cfg.startDate || ""))}" />
            </div>
            <div class="form-group">
              <label class="form-label">回程日期</label>
              <input id="hubTripEnd" type="date" class="form-input" value="${escapeHtml(cfg.isSample ? "" : (cfg.endDate || ""))}" />
            </div>
            <div class="form-group full">
              <label class="form-label">試算表 ID（sheetId，推薦免部署！）</label>
              <input id="hubTripSheetId" class="form-input" placeholder="貼上 Google 試算表網址或 ID 即可" value="${escapeHtml(conn.sheetId || "")}" />
            </div>
            <div class="form-group full">
              <label class="form-label">或該趟獨立 Web App 網址（選填・舊版相容）</label>
              <input id="hubTripApi" type="url" class="form-input" placeholder="https://script.google.com/macros/s/.../exec" value="${escapeHtml(conn.apiUrl || "")}" />
            </div>
            <div class="form-group full">
              <label class="form-label">簡短備註（選填）</label>
              <input id="hubTripNote" class="form-input" placeholder="例如：2 大 2 小・飯店連住 3 晚" />
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
            <button type="button" class="btn btn-sm" id="hubCancelAddBtn">收起</button>
            <button type="button" class="btn btn-sm btn-primary" id="hubSaveTripBtn">儲存至總目錄</button>
          </div>
        </div>

        <div class="settings-section">
          <h3 class="settings-section-title">總目錄連線設定（只需設定一次）</h3>
          <div class="form-grid">
            <div class="form-group full">
              <label class="form-label">總目錄試算表 Web App 網址</label>
              <input id="hubUrlInput" type="url" class="form-input" placeholder="https://script.google.com/macros/s/.../exec" value="${escapeHtml(conn.hubUrl || "")}" />
            </div>
            <div class="form-group full">
              <label class="form-label">總目錄通行碼（選填，若有在 HubCode.gs 設定 PASSCODE）</label>
              <input id="hubPassInput" type="password" class="form-input" placeholder="未設定可留空" value="${escapeHtml(conn.hubPasscode || "")}" />
            </div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;">
            <button type="button" class="btn btn-sm btn-primary" id="hubConnectBtn">儲存並連線總目錄</button>
            <button type="button" class="btn btn-sm" id="hubCopyLinkBtn">複製手機總目錄連結 (?hub=...)</button>
          </div>
          <p class="form-hint" style="margin:8px 0 0;">※ 綁定總目錄後，以後在電腦把新旅程登記進【總目錄】試算表，手機 App 只要打開或點「重新整理清單」就會自動出現，免重裝、免重貼連結！</p>
        </div>
      `,
      footerHtml: `<button type="button" class="btn" id="mCancel">關閉</button>`,
      onMount(body, footer) {
        footer.querySelector("#mCancel").onclick = closeModal;
        renderTripCards(body);

        const addWrap = body.querySelector("#hubAddFormWrap");
        const toggleAdd = () => {
          showAddForm = !showAddForm;
          addWrap.hidden = !showAddForm;
        };
        body.querySelector("#hubToggleAddBtn").onclick = () => {
          if (!window.TravelStorage.isHubEnabled(conn)) {
            window.TravelApp.toast("請先在下方連線「總目錄 Web App 網址」", "warn");
            return;
          }
          toggleAdd();
        };
        body.querySelector("#hubCancelAddBtn").onclick = () => {
          showAddForm = false;
          addWrap.hidden = true;
        };

        const doRefresh = async (silent) => {
          if (!window.TravelStorage.isHubEnabled(conn)) {
            if (!silent) window.TravelApp.toast("請先填入並連線總目錄 Web App 網址", "warn");
            return;
          }
          try {
            trips = await window.TravelStorage.fetchHubTrips(conn);
            renderTripCards(body);
            if (!silent) window.TravelApp.toast(`已更新旅程清單（共 ${trips.length} 筆）`, "success");
          } catch (err) {
            if (!silent) window.TravelApp.toast("讀取總目錄失敗：" + err.message, "error");
          }
        };

        body.querySelector("#hubRefreshBtn").onclick = () => doRefresh(false);

        body.querySelector("#hubConnectBtn").onclick = async () => {
          const nextUrl = body.querySelector("#hubUrlInput").value.trim();
          const nextCode = body.querySelector("#hubPassInput").value.trim();
          conn.hubUrl = nextUrl;
          conn.hubPasscode = nextCode;
          window.TravelStorage.saveConnection(conn);
          if (!nextUrl) {
            trips = [];
            renderTripCards(body);
            window.TravelApp.toast("已清除總目錄連線", "success");
            return;
          }
          await doRefresh(false);
        };

        body.querySelector("#hubCopyLinkBtn").onclick = async () => {
          conn.hubUrl = body.querySelector("#hubUrlInput").value.trim();
          conn.hubPasscode = body.querySelector("#hubPassInput").value.trim();
          if (!window.TravelStorage.isHubEnabled(conn)) {
            window.TravelApp.toast("請先貼上有效的總目錄 Web App 網址", "warn");
            return;
          }
          window.TravelStorage.saveConnection(conn);
          const url = window.TravelStorage.buildHubShareUrl(conn);
          try {
            await navigator.clipboard.writeText(url);
            window.TravelApp.toast("已複製手機總目錄連結！", "success");
          } catch (_) {
            prompt("請複製以下總目錄連結：", url);
          }
        };

        body.querySelector("#hubSaveTripBtn").onclick = async () => {
          const trip = {
            title: body.querySelector("#hubTripTitle").value.trim(),
            destination: body.querySelector("#hubTripDest").value.trim(),
            status: body.querySelector("#hubTripStatus").value,
            startDate: body.querySelector("#hubTripStart").value,
            endDate: body.querySelector("#hubTripEnd").value,
            sheetId: body.querySelector("#hubTripSheetId").value.trim(),
            apiUrl: body.querySelector("#hubTripApi").value.trim(),
            note: body.querySelector("#hubTripNote").value.trim()
          };
          if (!trip.title) {
            window.TravelApp.toast("請填寫旅程名稱", "warn");
            return;
          }
          if (!trip.sheetId && !/^https:\/\/script\.google\.com\//i.test(trip.apiUrl)) {
            window.TravelApp.toast("請填寫試算表 ID（sheetId）或 Web App 網址", "warn");
            return;
          }
          try {
            trips = await window.TravelStorage.upsertHubTrip(trip, conn);
            showAddForm = false;
            addWrap.hidden = true;
            renderTripCards(body);
            window.TravelApp.toast("已登記至雲端旅程總目錄！", "success");
          } catch (err) {
            window.TravelApp.toast("登記失敗：" + err.message, "error");
          }
        };

        if (window.TravelStorage.isHubEnabled(conn)) {
          doRefresh(true);
        }
      }
    });
  }

  window.TravelModals = {
    openModal,
    closeModal,
    confirmDialog,
    openLightbox,
    closeLightbox,
    openAuthModal,
    openTripsModal,
    openFlightModal,
    openHotelModal,
    openItineraryModal,
    openExpenseModal,
    openPackingModal,
    openSpotModal,
    openSettingsModal
  };
})();
