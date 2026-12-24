/* =========================================================
   五大分頁渲染模組
   1. 航班住宿  2. 每日行程  3. 記帳  4. 行李準備  5. 打卡美食
   ========================================================= */
(function () {
  const {
    escapeHtml,
    safeUrl,
    formatDateShort,
    buildDateRange,
    formatMoney,
    getLegModeMeta,
    PACKING_CATEGORIES,
    SPOT_CATEGORIES
  } = window.TravelData;
  const I = window.TravelIcons;

  const viewState = {
    selectedDay: "",
    expCatFilter: "全部",
    expPayerFilter: "全部",
    expSearch: "",
    pkgCatFilter: "全部",
    pkgScopeFilter: "全部",
    pkgOwnerFilter: "全部",
    spotCatFilter: "全部",
    spotStatusFilter: "全部"
  };

  function dirLabel(item) {
    const m = getLegModeMeta(item.mode || "plane");
    if (item.direction === "outbound") return m.outLabel;
    if (item.direction === "return") return m.retLabel;
    return m.transitLabel;
  }

  function renderLinks(mapUrl, docUrl) {
    const m = safeUrl(mapUrl);
    const d = safeUrl(docUrl);
    if (!m && !d) return "";
    return `
      <div class="link-row">
        ${m ? `<a class="link-chip" href="${escapeHtml(m)}" target="_blank" rel="noopener noreferrer">${I.get("map")} Google Maps</a>` : ""}
        ${d ? `<a class="link-chip" href="${escapeHtml(d)}" target="_blank" rel="noopener noreferrer">${I.get("doc")} 文件／網址</a>` : ""}
      </div>
    `;
  }

  /* =========================================================
     Tab 1：航班／去回程交通（飛機、船、高鐵、客運、自駕）與住宿
     ========================================================= */
  function renderFlightsTab(container, state) {
    const flights = state.flights || [];
    const hotels = state.hotels || [];
    const isDomestic = state.config.tripMode === "domestic";
    const sectionHeading = isDomestic ? "去／回程交通資訊" : "航班／去回程交通";

    const flightsHtml = flights.length
      ? `<div class="flights-grid">${flights.map((f) => {
          const m = getLegModeMeta(f.mode || "plane");
          return `
          <article class="boarding-card">
            <div class="boarding-top ${f.direction === "return" ? "return" : ""}">
              <span class="boarding-dir">${I.get(m.icon)} ${escapeHtml(dirLabel(f))} · ${escapeHtml(formatDateShort(f.date) || "未定日期")}</span>
              <div class="card-actions">
                <button type="button" class="mini-action" data-edit-flight="${escapeHtml(f.id)}" title="編輯">${I.get("edit")}</button>
                <button type="button" class="mini-action delete" data-del-flight="${escapeHtml(f.id)}" title="刪除">${I.get("trash")}</button>
              </div>
            </div>
            <div class="boarding-body">
              <div class="flight-route">
                <div class="flight-point">
                  <div class="flight-code">${escapeHtml(f.fromCode || "---")}</div>
                  <div class="flight-airport">${escapeHtml(f.fromAirport || "")}</div>
                  <div class="flight-time">${escapeHtml(f.depTime || "--:--")}</div>
                </div>
                <div class="flight-arrow">
                  <div class="flight-arrow-line">${I.get(m.icon)}</div>
                  <span>${escapeHtml(f.duration || "")}</span>
                </div>
                <div class="flight-point end">
                  <div class="flight-code">${escapeHtml(f.toCode || "---")}</div>
                  <div class="flight-airport">${escapeHtml(f.toAirport || "")}</div>
                  <div class="flight-time">${escapeHtml(f.arrTime || "--:--")}</div>
                </div>
              </div>
              <div class="flight-meta-grid">
                <div>
                  <div class="meta-kv-label">${escapeHtml(m.carrierLabel)}／${escapeHtml(m.noLabel)}</div>
                  <div class="meta-kv-val">${escapeHtml([f.airline, f.flightNo].filter(Boolean).join(" ") || "—")}</div>
                </div>
                <div>
                  <div class="meta-kv-label">${escapeHtml(m.refLabel)}</div>
                  <div class="meta-kv-val">${escapeHtml(f.bookingRef || "—")}</div>
                </div>
                <div style="grid-column:1 / -1;">
                  <div class="meta-kv-label">${escapeHtml(m.baggageLabel)}</div>
                  <div class="meta-kv-val">${escapeHtml(f.baggage || "—")}</div>
                </div>
              </div>
              ${f.note ? `<div class="flight-note">${escapeHtml(f.note)}</div>` : ""}
              ${renderLinks("", f.docUrl)}
            </div>
          </article>
        `;
        }).join("")}</div>`
      : `<div class="empty-state">
          <div class="empty-state-icon">${I.get(isDomestic ? "ship" : "plane")}</div>
          <p>尚未新增去回程交通（支援飛機、船／渡輪、高鐵／台鐵、客運、自駕）</p>
          <button type="button" class="btn btn-primary btn-sm" id="emptyAddFlight">${I.get("plus")} 新增第一筆去／回程交通</button>
        </div>`;

    const hotelsHtml = hotels.length
      ? `<div class="hotels-grid">${hotels.map((h, idx) => `
          <article class="card card-tape hotel-card">
            <div class="hotel-head">
              <div>
                <span class="tag">${I.get("hotel")} 住宿 ${idx + 1}${h.nights ? " · " + escapeHtml(h.nights) : ""}</span>
                <h3 class="hotel-name">${escapeHtml(h.name || "未命名飯店")}</h3>
                ${h.cityArea ? `<div style="font-size:12.5px;color:var(--text-muted);margin-top:2px;">${escapeHtml(h.cityArea)}</div>` : ""}
              </div>
              <div class="card-actions">
                <button type="button" class="mini-action" data-edit-hotel="${escapeHtml(h.id)}" title="編輯">${I.get("edit")}</button>
                <button type="button" class="mini-action delete" data-del-hotel="${escapeHtml(h.id)}" title="刪除">${I.get("trash")}</button>
              </div>
            </div>

            <div class="hotel-dates">
              <div>
                <div class="meta-kv-label">Check-in</div>
                <div class="meta-kv-val">${escapeHtml(formatDateShort(h.checkIn) || "—")} ${escapeHtml(h.checkInTime || "")}</div>
              </div>
              <div>
                <div class="meta-kv-label">Check-out</div>
                <div class="meta-kv-val">${escapeHtml(formatDateShort(h.checkOut) || "—")} ${escapeHtml(h.checkOutTime || "")}</div>
              </div>
            </div>

            ${h.address ? `<div class="hotel-info-row">${I.get("pin")}<span>${escapeHtml(h.address)}</span></div>` : ""}
            ${h.phone ? `<div class="hotel-info-row">${I.get("phone")}<span>${escapeHtml(h.phone)}</span></div>` : ""}
            ${h.bookingRef ? `<div class="hotel-info-row">${I.get("doc")}<span>訂房代號：<strong>${escapeHtml(h.bookingRef)}</strong></span></div>` : ""}
            ${safeUrl(h.imageUrl) ? `<div class="card-thumb" data-zoom="${escapeHtml(h.imageUrl)}" data-caption="${escapeHtml(h.name)}"><img src="${escapeHtml(safeUrl(h.imageUrl))}" alt="${escapeHtml(h.name)}" loading="lazy" /></div>` : ""}
            ${h.note ? `<div class="flight-note" style="margin-top:0;">${escapeHtml(h.note)}</div>` : ""}
            ${renderLinks(h.mapUrl, h.docUrl)}
          </article>
        `).join("")}</div>`
      : `<div class="empty-state">
          <div class="empty-state-icon">${I.get("hotel")}</div>
          <p>尚未新增飯店住宿資訊</p>
          <button type="button" class="btn btn-primary btn-sm" id="emptyAddHotel">${I.get("plus")} 新增飯店</button>
        </div>`;

    container.innerHTML = `
      <div class="section-head">
        <h2 class="section-title">
          <span class="section-title-icon">${I.get(isDomestic ? "ship" : "plane")}</span>
          ${escapeHtml(sectionHeading)}
        </h2>
        <button type="button" class="btn btn-primary btn-sm" id="addFlightBtn">${I.get("plus")} 新增交通</button>
      </div>
      ${flightsHtml}

      <div class="section-head" style="margin-top:26px;">
        <h2 class="section-title">
          <span class="section-title-icon">${I.get("hotel")}</span>
          住宿資訊
        </h2>
        <button type="button" class="btn btn-primary btn-sm" id="addHotelBtn">${I.get("plus")} 新增住宿</button>
      </div>
      ${hotelsHtml}

      ${state.config.notes ? `
        <div class="section-head" style="margin-top:26px;">
          <h2 class="section-title">
            <span class="section-title-icon">${I.get("sparkle")}</span>
            其他旅遊備註
          </h2>
          <button type="button" class="btn btn-sm" id="editNotesBtn">${I.get("edit")} 編輯資訊</button>
        </div>
        <div class="card card-dashed">
          <div style="white-space:pre-wrap;font-size:13.5px;color:var(--text-muted);">${escapeHtml(state.config.notes)}</div>
        </div>
      ` : ""}
    `;

    const bindAddFlight = () => window.TravelModals.openFlightModal(null, (obj) => window.TravelApp.upsertItem("flights", obj));
    const bindAddHotel = () => window.TravelModals.openHotelModal(null, (obj) => window.TravelApp.upsertItem("hotels", obj));

    container.querySelector("#addFlightBtn").onclick = bindAddFlight;
    const ef = container.querySelector("#emptyAddFlight");
    if (ef) ef.onclick = bindAddFlight;

    container.querySelector("#addHotelBtn").onclick = bindAddHotel;
    const eh = container.querySelector("#emptyAddHotel");
    if (eh) eh.onclick = bindAddHotel;

    const en = container.querySelector("#editNotesBtn");
    if (en) en.onclick = () => window.TravelModals.openSettingsModal();

    container.querySelectorAll("[data-edit-flight]").forEach((btn) => {
      btn.onclick = () => {
        const item = flights.find((x) => x.id === btn.dataset.editFlight);
        if (item) window.TravelModals.openFlightModal(item, (obj) => window.TravelApp.upsertItem("flights", obj));
      };
    });
    container.querySelectorAll("[data-del-flight]").forEach((btn) => {
      btn.onclick = () => window.TravelModals.confirmDialog({
        title: "刪除去／回程交通",
        message: "確定要刪除這筆交通資訊嗎？",
        confirmText: "刪除",
        danger: true,
        onConfirm: () => window.TravelApp.deleteItem("flights", btn.dataset.delFlight)
      });
    });

    container.querySelectorAll("[data-edit-hotel]").forEach((btn) => {
      btn.onclick = () => {
        const item = hotels.find((x) => x.id === btn.dataset.editHotel);
        if (item) window.TravelModals.openHotelModal(item, (obj) => window.TravelApp.upsertItem("hotels", obj));
      };
    });
    container.querySelectorAll("[data-del-hotel]").forEach((btn) => {
      btn.onclick = () => window.TravelModals.confirmDialog({
        title: "刪除住宿",
        message: "確定要刪除這筆住宿資訊嗎？",
        confirmText: "刪除",
        danger: true,
        onConfirm: () => window.TravelApp.deleteItem("hotels", btn.dataset.delHotel)
      });
    });

    bindZoom(container);
  }

  /* =========================================================
     Tab 2：每日行程
     ========================================================= */
  function renderItineraryTab(container, state) {
    const items = state.itinerary || [];
    const existingDates = items.map((x) => x.date).filter(Boolean);
    const days = buildDateRange(state.config.startDate, state.config.endDate, existingDates);

    if (days.length && (!viewState.selectedDay || (viewState.selectedDay !== "__ALL__" && !days.includes(viewState.selectedDay)))) {
      viewState.selectedDay = days[0];
    } else if (!days.length) {
      viewState.selectedDay = "";
    }

    const activeDay = viewState.selectedDay;
    const filtered = activeDay === "__ALL__"
      ? items.slice()
      : items.filter((x) => x.date === activeDay);

    filtered.sort((a, b) => {
      if (a.date !== b.date) return String(a.date).localeCompare(String(b.date));
      const ta = String(a.time || "99:99");
      const tb = String(b.time || "99:99");
      if (ta !== tb) return ta.localeCompare(tb);
      return (Number(a.order) || 0) - (Number(b.order) || 0);
    });

    const dayIndex = days.indexOf(activeDay);
    const currentHotel = activeDay && activeDay !== "__ALL__"
      ? (state.config.dayHotels?.[activeDay] || filtered.find((x) => x.hotel)?.hotel || "")
      : "";

    const timelineHtml = days.length
      ? `<div class="date-timeline-wrap">
          <div class="date-timeline">
            ${days.map((d, i) => `
              <button type="button" class="day-pill ${activeDay === d ? "active" : ""}" data-day="${escapeHtml(d)}">
                <div class="day-pill-num">Day ${i + 1}</div>
                <div class="day-pill-date">${escapeHtml(formatDateShort(d))}</div>
              </button>
            `).join("")}
            <button type="button" class="day-pill ${activeDay === "__ALL__" ? "active" : ""}" data-day="__ALL__">
              <div class="day-pill-num">全部</div>
              <div class="day-pill-date">${days.length} 天</div>
            </button>
          </div>
        </div>`
      : "";

    const listHtml = filtered.length
      ? `<div class="itinerary-list">
          ${filtered.map((it) => `
            <div class="itinerary-item">
              <span class="itinerary-dot" aria-hidden="true"></span>
              <article class="card">
                <div class="itinerary-head">
                  <div class="itinerary-badges">
                    <span class="time-badge">${escapeHtml(it.time || "--:--")}</span>
                    ${it.transport ? `<span class="tag">${escapeHtml(it.transport)}</span>` : ""}
                    ${it.duration ? `<span class="tag tag-neutral">${I.get("clock")} 停留 ${escapeHtml(it.duration)}</span>` : ""}
                    ${activeDay === "__ALL__" && it.date ? `<span class="tag tag-accent">${escapeHtml(formatDateShort(it.date))}</span>` : ""}
                  </div>
                  <div class="card-actions">
                    <button type="button" class="mini-action" data-edit-iti="${escapeHtml(it.id)}" title="編輯">${I.get("edit")}</button>
                    <button type="button" class="mini-action delete" data-del-iti="${escapeHtml(it.id)}" title="刪除">${I.get("trash")}</button>
                  </div>
                </div>
                <h3 class="itinerary-spot">${escapeHtml(it.spot || "未命名景點")}</h3>
                ${it.hotel ? `<div class="itinerary-meta"><span>住宿：${escapeHtml(it.hotel)}</span></div>` : ""}
                ${safeUrl(it.imageUrl) ? `<div class="card-thumb" data-zoom="${escapeHtml(it.imageUrl)}" data-caption="${escapeHtml(it.spot)}"><img src="${escapeHtml(safeUrl(it.imageUrl))}" alt="${escapeHtml(it.spot)}" loading="lazy" /></div>` : ""}
                ${it.note ? `<div class="itinerary-note">${escapeHtml(it.note)}</div>` : ""}
                ${renderLinks(it.mapUrl, it.docUrl)}
              </article>
            </div>
          `).join("")}
        </div>`
      : `<div class="empty-state">
          <div class="empty-state-icon">${I.get("calendar")}</div>
          <p>${activeDay && activeDay !== "__ALL__" ? `${escapeHtml(formatDateShort(activeDay))} 尚未安排行程` : "目前還沒有行程，點下方按鈕新增第一站吧！"}</p>
          <button type="button" class="btn btn-primary btn-sm" id="emptyAddIti">${I.get("plus")} 新增行程</button>
        </div>`;

    container.innerHTML = `
      <div class="section-head">
        <h2 class="section-title">
          <span class="section-title-icon">${I.get("calendar")}</span>
          每日行程
        </h2>
        <button type="button" class="btn btn-primary btn-sm" id="addItiBtn">${I.get("plus")} 新增行程</button>
      </div>

      ${timelineHtml}

      ${activeDay ? `
        <div class="day-summary-bar">
          <div>
            <div class="day-summary-title">${activeDay === "__ALL__" ? `全部行程總覽（共 ${filtered.length} 個項目）` : `Day ${dayIndex + 1} · ${escapeHtml(formatDateShort(activeDay))}`}</div>
          </div>
          ${activeDay !== "__ALL__" ? `
            <span class="day-hotel-badge">${I.get("hotel")} 住宿：${escapeHtml(currentHotel || "未填寫")}</span>
          ` : ""}
        </div>
      ` : ""}

      ${listHtml}
    `;

    container.querySelectorAll(".day-pill").forEach((btn) => {
      btn.onclick = () => {
        viewState.selectedDay = btn.dataset.day;
        renderItineraryTab(container, state);
      };
    });

    const openAdd = () => {
      const defDate = (activeDay && activeDay !== "__ALL__") ? activeDay : (state.config.startDate || new Date().toISOString().slice(0, 10));
      window.TravelModals.openItineraryModal(null, defDate, (obj) => {
        viewState.selectedDay = obj.date || activeDay;
        window.TravelApp.upsertItem("itinerary", obj);
      });
    };
    container.querySelector("#addItiBtn").onclick = openAdd;
    const ei = container.querySelector("#emptyAddIti");
    if (ei) ei.onclick = openAdd;

    container.querySelectorAll("[data-edit-iti]").forEach((btn) => {
      btn.onclick = () => {
        const item = items.find((x) => x.id === btn.dataset.editIti);
        if (item) window.TravelModals.openItineraryModal(item, item.date, (obj) => window.TravelApp.upsertItem("itinerary", obj));
      };
    });
    container.querySelectorAll("[data-del-iti]").forEach((btn) => {
      btn.onclick = () => window.TravelModals.confirmDialog({
        title: "刪除行程項目",
        message: "確定要刪除這個行程項目嗎？",
        confirmText: "刪除",
        danger: true,
        onConfirm: () => window.TravelApp.deleteItem("itinerary", btn.dataset.delIti)
      });
    });

    bindZoom(container);
  }

  /* =========================================================
     Tab 3：記帳（多幣別小計 + 台幣總計 + 分類/誰付款統計）
     ========================================================= */
  function renderExpensesTab(container, state) {
    const expenses = state.expenses || [];
    const rates = Object.assign({ TWD: 1 }, window.TravelData.DEFAULT_RATES, state.config.rates || {});

    const toTwd = (exp) => {
      const cur = (exp.currency || "TWD").toUpperCase();
      const rate = Number(rates[cur]) || (cur === "TWD" ? 1 : 0);
      return (Number(exp.amount) || 0) * rate;
    };

    const currencyTotals = {};
    const categoryTotals = {};
    const payerTotals = {};
    let totalTwd = 0;

    expenses.forEach((exp) => {
      const cur = (exp.currency || "TWD").toUpperCase();
      const amt = Number(exp.amount) || 0;
      const twd = toTwd(exp);
      currencyTotals[cur] = (currencyTotals[cur] || 0) + amt;
      categoryTotals[exp.category || "其他"] = (categoryTotals[exp.category || "其他"] || 0) + twd;
      payerTotals[exp.payer || "未填寫"] = (payerTotals[exp.payer || "未填寫"] || 0) + twd;
      totalTwd += twd;
    });

    const curEntries = Object.entries(currencyTotals).sort((a, b) => a[0].localeCompare(b[0]));
    const catEntries = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
    const payerEntries = Object.entries(payerTotals).sort((a, b) => b[1] - a[1]);

    const catOptions = ["全部"].concat(Array.from(new Set(expenses.map((x) => x.category || "其他"))));
    const payerOptions = ["全部"].concat(Array.from(new Set(expenses.map((x) => x.payer || "未填寫"))));

    const filtered = expenses.filter((x) => {
      if (viewState.expCatFilter !== "全部" && (x.category || "其他") !== viewState.expCatFilter) return false;
      if (viewState.expPayerFilter !== "全部" && (x.payer || "未填寫") !== viewState.expPayerFilter) return false;
      if (viewState.expSearch) {
        const q = viewState.expSearch.toLowerCase();
        const hay = `${x.item} ${x.note} ${x.category} ${x.payer}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

    const maxCat = catEntries.length ? Math.max(...catEntries.map((x) => x[1]), 1) : 1;
    const maxPayer = payerEntries.length ? Math.max(...payerEntries.map((x) => x[1]), 1) : 1;

    container.innerHTML = `
      <div class="section-head">
        <h2 class="section-title">
          <span class="section-title-icon">${I.get("wallet")}</span>
          記帳與花費統計
        </h2>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn btn-sm" id="editRateBtn">匯率設定</button>
          <button type="button" class="btn btn-primary btn-sm" id="addExpBtn">${I.get("plus")} 新增花費</button>
        </div>
      </div>

      <div class="summary-grid">
        <div class="stat-card highlight">
          <div class="stat-label">換算台幣總花費（預估）</div>
          <div class="stat-value">NT$ ${formatMoney(totalTwd, "TWD")}</div>
          <div class="stat-sub">共 ${expenses.length} 筆紀錄</div>
        </div>
        ${curEntries.map(([cur, amt]) => `
          <div class="stat-card">
            <div class="stat-label">${escapeHtml(cur)} 小計</div>
            <div class="stat-value">${escapeHtml(cur)} ${formatMoney(amt, cur)}</div>
            <div class="stat-sub">${cur === "TWD" ? "基準幣別" : `≈ NT$ ${formatMoney(amt * (Number(rates[cur]) || 0), "TWD")}（匯率 ${rates[cur] || "未設"}）`}</div>
          </div>
        `).join("")}
      </div>

      ${expenses.length ? `
        <div class="breakdown-grid">
          <div class="card">
            <h3 class="breakdown-title">依分類統計（台幣估算）</h3>
            ${catEntries.map(([cat, val]) => `
              <div class="bar-row">
                <div class="bar-row-top">
                  <span>${escapeHtml(cat)}</span>
                  <span>NT$ ${formatMoney(val, "TWD")}（${totalTwd ? Math.round((val / totalTwd) * 100) : 0}%）</span>
                </div>
                <div class="bar-track"><div class="bar-fill" style="width:${Math.round((val / maxCat) * 100)}%"></div></div>
              </div>
            `).join("")}
          </div>
          <div class="card">
            <h3 class="breakdown-title">依誰付款統計（台幣估算）</h3>
            ${payerEntries.map(([payer, val]) => `
              <div class="bar-row">
                <div class="bar-row-top">
                  <span>${escapeHtml(payer)}</span>
                  <span>NT$ ${formatMoney(val, "TWD")}（${totalTwd ? Math.round((val / totalTwd) * 100) : 0}%）</span>
                </div>
                <div class="bar-track"><div class="bar-fill alt" style="width:${Math.round((val / maxPayer) * 100)}%"></div></div>
              </div>
            `).join("")}
          </div>
        </div>
      ` : ""}

      <div class="filter-bar">
        <select class="form-select" id="expCatFilter">
          ${catOptions.map((c) => `<option value="${escapeHtml(c)}" ${viewState.expCatFilter === c ? "selected" : ""}>分類：${escapeHtml(c)}</option>`).join("")}
        </select>
        <select class="form-select" id="expPayerFilter">
          ${payerOptions.map((p) => `<option value="${escapeHtml(p)}" ${viewState.expPayerFilter === p ? "selected" : ""}>付款人：${escapeHtml(p)}</option>`).join("")}
        </select>
        <input type="search" class="form-input" id="expSearch" placeholder="搜尋項目或備註…" value="${escapeHtml(viewState.expSearch)}" style="flex:1;min-width:150px;" />
      </div>

      ${filtered.length
        ? `<div class="expense-list">
            ${filtered.map((x) => {
              const cur = (x.currency || "TWD").toUpperCase();
              const twd = toTwd(x);
              return `
                <article class="card expense-row">
                  <div class="expense-main">
                    <div class="expense-title">${escapeHtml(x.item || "未命名項目")}</div>
                    <div class="expense-sub">
                      <span>${escapeHtml(formatDateShort(x.date) || "未定日期")}</span>
                      <span class="tag">${escapeHtml(x.category || "其他")}</span>
                      <span class="tag tag-accent">付款：${escapeHtml(x.payer || "未填寫")}</span>
                      ${x.note ? `<span>· ${escapeHtml(x.note)}</span>` : ""}
                    </div>
                  </div>
                  <div class="expense-amount-col">
                    <div>
                      <div class="expense-amount">${escapeHtml(cur)} ${formatMoney(x.amount, cur)}</div>
                      ${cur !== "TWD" ? `<div class="expense-twd">≈ NT$ ${formatMoney(twd, "TWD")}</div>` : ""}
                    </div>
                    <div class="card-actions" style="justify-content:flex-end;margin-top:4px;">
                      <button type="button" class="mini-action" data-edit-exp="${escapeHtml(x.id)}" title="編輯">${I.get("edit")}</button>
                      <button type="button" class="mini-action delete" data-del-exp="${escapeHtml(x.id)}" title="刪除">${I.get("trash")}</button>
                    </div>
                  </div>
                </article>
              `;
            }).join("")}
          </div>`
        : `<div class="empty-state">
            <div class="empty-state-icon">${I.get("wallet")}</div>
            <p>${expenses.length ? "沒有符合篩選條件的花費紀錄" : "尚未紀錄任何花費，點上方按鈕開始記帳！"}</p>
            ${!expenses.length ? `<button type="button" class="btn btn-primary btn-sm" id="emptyAddExp">${I.get("plus")} 新增第一筆花費</button>` : ""}
          </div>`}
    `;

    const openAdd = () => window.TravelModals.openExpenseModal(null, (obj) => window.TravelApp.upsertItem("expenses", obj));
    container.querySelector("#addExpBtn").onclick = openAdd;
    const ee = container.querySelector("#emptyAddExp");
    if (ee) ee.onclick = openAdd;
    container.querySelector("#editRateBtn").onclick = () => window.TravelModals.openSettingsModal();

    container.querySelector("#expCatFilter").onchange = (e) => {
      viewState.expCatFilter = e.target.value;
      renderExpensesTab(container, state);
    };
    container.querySelector("#expPayerFilter").onchange = (e) => {
      viewState.expPayerFilter = e.target.value;
      renderExpensesTab(container, state);
    };
    const searchInp = container.querySelector("#expSearch");
    searchInp.oninput = (e) => {
      viewState.expSearch = e.target.value;
      renderExpensesTab(container, state);
      const next = container.querySelector("#expSearch");
      if (next) {
        next.focus();
        next.setSelectionRange(next.value.length, next.value.length);
      }
    };

    container.querySelectorAll("[data-edit-exp]").forEach((btn) => {
      btn.onclick = () => {
        const item = expenses.find((x) => x.id === btn.dataset.editExp);
        if (item) window.TravelModals.openExpenseModal(item, (obj) => window.TravelApp.upsertItem("expenses", obj));
      };
    });
    container.querySelectorAll("[data-del-exp]").forEach((btn) => {
      btn.onclick = () => window.TravelModals.confirmDialog({
        title: "刪除花費紀錄",
        message: "確定要刪除這筆花費紀錄嗎？",
        confirmText: "刪除",
        danger: true,
        onConfirm: () => window.TravelApp.deleteItem("expenses", btn.dataset.delExp)
      });
    });
  }

  /* =========================================================
     Tab 4：行李準備
     ========================================================= */
  function renderPackingTab(container, state) {
    const items = state.packing || [];
    const total = items.length;
    const checkedCount = items.filter((x) => x.checked).length;
    const pct = total ? Math.round((checkedCount / total) * 100) : 0;

    const allCats = ["全部"].concat(Array.from(new Set(PACKING_CATEGORIES.concat(items.map((x) => x.category || "其他")))));
    const allOwners = ["全部"].concat(Array.from(new Set(["全員"].concat(state.config.companions || []).concat(items.map((x) => x.owner).filter(Boolean)))));

    const filtered = items.filter((x) => {
      if (viewState.pkgCatFilter !== "全部" && (x.category || "其他") !== viewState.pkgCatFilter) return false;
      if (viewState.pkgScopeFilter !== "全部" && (x.scope || "個人") !== viewState.pkgScopeFilter) return false;
      if (viewState.pkgOwnerFilter !== "全部" && (x.owner || "") !== viewState.pkgOwnerFilter) return false;
      return true;
    });

    // 依分類分組
    const groups = {};
    filtered.forEach((x) => {
      const cat = x.category || "其他";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(x);
    });
    const groupKeys = Object.keys(groups);

    container.innerHTML = `
      <div class="section-head">
        <h2 class="section-title">
          <span class="section-title-icon">${I.get("luggage")}</span>
          行李準備清單
        </h2>
        <div style="display:flex;gap:6px;">
          ${checkedCount > 0 ? `<button type="button" class="btn btn-sm" id="resetChecksBtn">重置勾選</button>` : ""}
          <button type="button" class="btn btn-primary btn-sm" id="addPkgBtn">${I.get("plus")} 新增物品</button>
        </div>
      </div>

      <div class="card progress-card">
        <div class="progress-top">
          <span style="font-weight:700;font-size:14px;">準備進度（${checkedCount} / ${total}）</span>
          <span class="progress-big">${pct}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>
      </div>

      <div class="pill-scroller">
        ${allCats.map((c) => `
          <button type="button" class="pill-btn ${viewState.pkgCatFilter === c ? "active" : ""}" data-pkg-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>
        `).join("")}
      </div>

      <div class="filter-bar">
        <select class="form-select" id="pkgScopeFilter">
          <option value="全部" ${viewState.pkgScopeFilter === "全部" ? "selected" : ""}>類型：全部</option>
          <option value="共同" ${viewState.pkgScopeFilter === "共同" ? "selected" : ""}>類型：共同攜帶</option>
          <option value="個人" ${viewState.pkgScopeFilter === "個人" ? "selected" : ""}>類型：個人攜帶</option>
        </select>
        <select class="form-select" id="pkgOwnerFilter">
          ${allOwners.map((o) => `<option value="${escapeHtml(o)}" ${viewState.pkgOwnerFilter === o ? "selected" : ""}>負責：${escapeHtml(o)}</option>`).join("")}
        </select>
      </div>

      ${groupKeys.length
        ? groupKeys.map((cat) => {
            const list = groups[cat];
            const done = list.filter((i) => i.checked).length;
            return `
              <div class="packing-group card">
                <div class="packing-group-head">
                  <span class="packing-group-title">${escapeHtml(cat)}</span>
                  <span class="tag ${done === list.length ? "tag-success" : "tag-neutral"}">${done} / ${list.length}</span>
                </div>
                ${list.map((p) => `
                  <div class="packing-item ${p.checked ? "checked" : ""}">
                    <button type="button" class="packing-check" data-toggle-pkg="${escapeHtml(p.id)}" aria-label="勾選">
                      ${p.checked ? "✓" : ""}
                    </button>
                    <div class="packing-info">
                      <div class="packing-name">${escapeHtml(p.name)}</div>
                      <div class="packing-meta">
                        <span class="tag ${p.scope === "共同" ? "tag-accent" : "tag-neutral"}">${escapeHtml(p.scope === "共同" ? "共同" : "個人")}</span>
                        ${p.owner ? `<span class="tag">${escapeHtml(p.owner)}</span>` : ""}
                        ${p.qty ? `<span>× ${escapeHtml(p.qty)}</span>` : ""}
                        ${p.note ? `<span>· ${escapeHtml(p.note)}</span>` : ""}
                      </div>
                    </div>
                    <div class="card-actions">
                      <button type="button" class="mini-action" data-edit-pkg="${escapeHtml(p.id)}" title="編輯">${I.get("edit")}</button>
                      <button type="button" class="mini-action delete" data-del-pkg="${escapeHtml(p.id)}" title="刪除">${I.get("trash")}</button>
                    </div>
                  </div>
                `).join("")}
              </div>
            `;
          }).join("")
        : `<div class="empty-state">
            <div class="empty-state-icon">${I.get("luggage")}</div>
            <p>${items.length ? "沒有符合篩選條件的行李項目" : "還沒有行李清單，快來新增吧！"}</p>
            ${!items.length ? `<button type="button" class="btn btn-primary btn-sm" id="emptyAddPkg">${I.get("plus")} 新增物品</button>` : ""}
          </div>`}
    `;

    const openAdd = () => window.TravelModals.openPackingModal(null, (obj) => window.TravelApp.upsertItem("packing", obj));
    container.querySelector("#addPkgBtn").onclick = openAdd;
    const ep = container.querySelector("#emptyAddPkg");
    if (ep) ep.onclick = openAdd;

    const resetBtn = container.querySelector("#resetChecksBtn");
    if (resetBtn) {
      resetBtn.onclick = () => window.TravelModals.confirmDialog({
        title: "重置全部勾選",
        message: "確定要將所有行李項目的勾選狀態取消嗎？（方便下一次旅行重新核對）",
        confirmText: "確定重置",
        onConfirm: () => window.TravelApp.resetPackingChecks()
      });
    }

    container.querySelectorAll("[data-pkg-cat]").forEach((btn) => {
      btn.onclick = () => {
        viewState.pkgCatFilter = btn.dataset.pkgCat;
        renderPackingTab(container, state);
      };
    });
    container.querySelector("#pkgScopeFilter").onchange = (e) => {
      viewState.pkgScopeFilter = e.target.value;
      renderPackingTab(container, state);
    };
    container.querySelector("#pkgOwnerFilter").onchange = (e) => {
      viewState.pkgOwnerFilter = e.target.value;
      renderPackingTab(container, state);
    };

    container.querySelectorAll("[data-toggle-pkg]").forEach((btn) => {
      btn.onclick = () => {
        const item = items.find((x) => x.id === btn.dataset.togglePkg);
        if (!item) return;
        const updated = Object.assign({}, item, { checked: !item.checked });
        window.TravelApp.upsertItem("packing", updated, true);
      };
    });
    container.querySelectorAll("[data-edit-pkg]").forEach((btn) => {
      btn.onclick = () => {
        const item = items.find((x) => x.id === btn.dataset.editPkg);
        if (item) window.TravelModals.openPackingModal(item, (obj) => window.TravelApp.upsertItem("packing", obj));
      };
    });
    container.querySelectorAll("[data-del-pkg]").forEach((btn) => {
      btn.onclick = () => window.TravelModals.confirmDialog({
        title: "刪除行李項目",
        message: "確定要刪除這個行李項目嗎？",
        confirmText: "刪除",
        danger: true,
        onConfirm: () => window.TravelApp.deleteItem("packing", btn.dataset.delPkg)
      });
    });
  }

  /* =========================================================
     Tab 5：打卡美食
     ========================================================= */
  function renderSpotsTab(container, state) {
    const spots = state.spots || [];
    const allCats = ["全部"].concat(Array.from(new Set(SPOT_CATEGORIES.concat(spots.map((s) => s.category || "其他")))));

    const filtered = spots.filter((s) => {
      if (viewState.spotCatFilter !== "全部" && (s.category || "其他") !== viewState.spotCatFilter) return false;
      if (viewState.spotStatusFilter !== "全部" && (s.status || "wishlist") !== viewState.spotStatusFilter) return false;
      return true;
    });

    container.innerHTML = `
      <div class="section-head">
        <h2 class="section-title">
          <span class="section-title-icon">${I.get("pin")}</span>
          打卡與美食清單
        </h2>
        <button type="button" class="btn btn-primary btn-sm" id="addSpotBtn">${I.get("plus")} 新增地點</button>
      </div>

      <div class="pill-scroller">
        ${allCats.map((c) => `
          <button type="button" class="pill-btn ${viewState.spotCatFilter === c ? "active" : ""}" data-spot-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>
        `).join("")}
      </div>

      <div class="filter-bar">
        <select class="form-select" id="spotStatusFilter">
          <option value="全部" ${viewState.spotStatusFilter === "全部" ? "selected" : ""}>狀態：全部（${spots.length}）</option>
          <option value="wishlist" ${viewState.spotStatusFilter === "wishlist" ? "selected" : ""}>狀態：想去</option>
          <option value="visited" ${viewState.spotStatusFilter === "visited" ? "selected" : ""}>狀態：已去／已買</option>
        </select>
      </div>

      ${filtered.length
        ? `<div class="spots-grid">
            ${filtered.map((s) => {
              const img = safeUrl(s.imageUrl);
              const visited = s.status === "visited";
              return `
                <article class="card spot-card">
                  <div class="spot-cover">
                    ${img
                      ? `<img src="${escapeHtml(img)}" alt="${escapeHtml(s.name)}" loading="lazy" data-zoom="${escapeHtml(img)}" data-caption="${escapeHtml(s.name)}" />`
                      : `<div class="spot-cover-placeholder">${I.get("camera")}<span>${escapeHtml(s.category || "景點")}</span></div>`
                    }
                    <button type="button" class="spot-status-btn ${visited ? "visited" : ""}" data-toggle-spot="${escapeHtml(s.id)}">
                      ${visited ? "✓ 已去" : "想去"}
                    </button>
                  </div>
                  <div class="spot-body">
                    <div class="spot-head">
                      <div>
                        <span class="tag">${escapeHtml(s.category || "景點")}</span>
                        <h3 class="spot-name">${escapeHtml(s.name || "未命名地點")}</h3>
                        ${s.area ? `<div class="spot-area">${escapeHtml(s.area)}</div>` : ""}
                      </div>
                      <div class="card-actions">
                        <button type="button" class="mini-action" data-edit-spot="${escapeHtml(s.id)}" title="編輯">${I.get("edit")}</button>
                        <button type="button" class="mini-action delete" data-del-spot="${escapeHtml(s.id)}" title="刪除">${I.get("trash")}</button>
                      </div>
                    </div>
                    ${s.note ? `<p class="spot-note">${escapeHtml(s.note)}</p>` : ""}
                    ${renderLinks(s.mapUrl, s.docUrl)}
                  </div>
                </article>
              `;
            }).join("")}
          </div>`
        : `<div class="empty-state">
            <div class="empty-state-icon">${I.get("pin")}</div>
            <p>${spots.length ? "沒有符合篩選條件的地點" : "收集想去的景點、餐廳或伴手禮吧！"}</p>
            ${!spots.length ? `<button type="button" class="btn btn-primary btn-sm" id="emptyAddSpot">${I.get("plus")} 新增第一個地點</button>` : ""}
          </div>`}
    `;

    const openAdd = () => window.TravelModals.openSpotModal(null, (obj) => window.TravelApp.upsertItem("spots", obj));
    container.querySelector("#addSpotBtn").onclick = openAdd;
    const es = container.querySelector("#emptyAddSpot");
    if (es) es.onclick = openAdd;

    container.querySelectorAll("[data-spot-cat]").forEach((btn) => {
      btn.onclick = () => {
        viewState.spotCatFilter = btn.dataset.spotCat;
        renderSpotsTab(container, state);
      };
    });
    container.querySelector("#spotStatusFilter").onchange = (e) => {
      viewState.spotStatusFilter = e.target.value;
      renderSpotsTab(container, state);
    };

    container.querySelectorAll("[data-toggle-spot]").forEach((btn) => {
      btn.onclick = () => {
        const item = spots.find((x) => x.id === btn.dataset.toggleSpot);
        if (!item) return;
        window.TravelApp.upsertItem("spots", Object.assign({}, item, {
          status: item.status === "visited" ? "wishlist" : "visited"
        }), true);
      };
    });
    container.querySelectorAll("[data-edit-spot]").forEach((btn) => {
      btn.onclick = () => {
        const item = spots.find((x) => x.id === btn.dataset.editSpot);
        if (item) window.TravelModals.openSpotModal(item, (obj) => window.TravelApp.upsertItem("spots", obj));
      };
    });
    container.querySelectorAll("[data-del-spot]").forEach((btn) => {
      btn.onclick = () => window.TravelModals.confirmDialog({
        title: "刪除地點",
        message: "確定要刪除這個打卡／美食地點嗎？",
        confirmText: "刪除",
        danger: true,
        onConfirm: () => window.TravelApp.deleteItem("spots", btn.dataset.delSpot)
      });
    });

    bindZoom(container);
  }

  function bindZoom(container) {
    container.querySelectorAll("[data-zoom]").forEach((el) => {
      el.onclick = () => window.TravelModals.openLightbox(el.dataset.zoom, el.dataset.caption || "");
    });
  }

  window.TravelViews = {
    flights: renderFlightsTab,
    itinerary: renderItineraryTab,
    expenses: renderExpensesTab,
    packing: renderPackingTab,
    spots: renderSpotsTab
  };
})();
