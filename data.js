/* =========================================================
   通用旅遊模板資料結構、常數與安全範例資料
   原則：僅提供明確標示 [範例] 的通用骨架，不編造任何真實航班、地址或電話
   ========================================================= */
(function () {
  const THEMES = [
    { id: "sky", name: "清爽晴空藍", color: "#4b91c4", meta: "#3b82b6" },
    { id: "milk-tea", name: "溫暖奶茶色", color: "#b07d56", meta: "#9e6f4b" },
    { id: "matcha", name: "日系抹茶綠", color: "#5f8d58", meta: "#4f7849" },
    { id: "coral", name: "溫柔珊瑚橘", color: "#de7a68", meta: "#c96857" }
  ];

  const TRIP_LEG_MODES = [
    {
      id: "plane",
      label: "飛機",
      icon: "plane",
      outLabel: "去程航班",
      retLabel: "回程航班",
      transitLabel: "轉機／國內線",
      carrierLabel: "航空公司",
      carrierPlaceholder: "例如：航空公司名稱",
      noLabel: "班機編號",
      noPlaceholder: "例如：XX000",
      fromCodeLabel: "出發機場代碼",
      fromCodePlaceholder: "例如：TPE",
      fromPlaceLabel: "出發機場／航廈",
      fromPlacePlaceholder: "例如：第一航廈",
      toCodeLabel: "抵達機場代碼",
      toCodePlaceholder: "例如：NRT",
      toPlaceLabel: "抵達機場／航廈",
      toPlacePlaceholder: "例如：第二航廈",
      durationLabel: "飛行時間",
      durationPlaceholder: "例如：約 3h20m",
      refLabel: "訂位代號（PNR）",
      baggageLabel: "行李額度",
      baggagePlaceholder: "例如：託運 23kg／手提 7kg",
      docLabel: "電子機票／文件網址（選填）"
    },
    {
      id: "ship",
      label: "船／渡輪",
      icon: "ship",
      outLabel: "去程船班",
      retLabel: "回程船班",
      transitLabel: "跳島／接駁船",
      carrierLabel: "船公司／航線",
      carrierPlaceholder: "例如：航運公司名稱",
      noLabel: "船班編號",
      noPlaceholder: "例如：09:30 班次",
      fromCodeLabel: "出發港口簡稱",
      fromCodePlaceholder: "例如：東港",
      fromPlaceLabel: "出發碼頭／登船處",
      fromPlacePlaceholder: "例如：XX 碼頭 2 號窗口",
      toCodeLabel: "抵達港口簡稱",
      toCodePlaceholder: "例如：小琉球",
      toPlaceLabel: "抵達碼頭",
      toPlacePlaceholder: "例如：白沙尾觀光港",
      durationLabel: "航行時間",
      durationPlaceholder: "例如：約 25 分鐘",
      refLabel: "取票／訂位代號",
      baggageLabel: "行李／攜車提醒",
      baggagePlaceholder: "例如：提前 30 分鐘報到取票、可否攜帶行李箱",
      docLabel: "船票憑證／文件網址（選填）"
    },
    {
      id: "train",
      label: "高鐵／台鐵",
      icon: "train",
      outLabel: "去程車次",
      retLabel: "回程車次",
      transitLabel: "中途轉乘",
      carrierLabel: "鐵路／車種",
      carrierPlaceholder: "例如：台灣高鐵／台鐵自強號",
      noLabel: "車次編號",
      noPlaceholder: "例如：0615 車次",
      fromCodeLabel: "出發站",
      fromCodePlaceholder: "例如：台北",
      fromPlaceLabel: "月台／出口／車廂座位",
      fromPlacePlaceholder: "例如：3車 12A",
      toCodeLabel: "抵達站",
      toCodePlaceholder: "例如：左營",
      toPlaceLabel: "出口／轉乘備註",
      toPlacePlaceholder: "例如：2 號出口轉接駁車",
      durationLabel: "乘車時間",
      durationPlaceholder: "例如：約 1h35m",
      refLabel: "訂位／取票代號",
      baggageLabel: "行李／座位提醒",
      baggagePlaceholder: "例如：大件行李放置區、自由座／對號座",
      docLabel: "電子車票／文件網址（選填）"
    },
    {
      id: "bus",
      label: "客運／巴士",
      icon: "bus",
      outLabel: "去程客運",
      retLabel: "回程客運",
      transitLabel: "接駁巴士",
      carrierLabel: "客運業者／路線",
      carrierPlaceholder: "例如：客運公司名稱",
      noLabel: "班次／路線號",
      noPlaceholder: "例如：1819 / 08:20",
      fromCodeLabel: "上車站",
      fromCodePlaceholder: "例如：轉運站",
      fromPlaceLabel: "乘車月台／站牌",
      fromPlacePlaceholder: "例如：3 號月台",
      toCodeLabel: "下車站",
      toCodePlaceholder: "例如：目的地",
      toPlaceLabel: "下車地點",
      toPlacePlaceholder: "例如：XX 站前",
      durationLabel: "車程時間",
      durationPlaceholder: "例如：約 2h",
      refLabel: "訂票代號",
      baggageLabel: "行李／搭車提醒",
      baggagePlaceholder: "例如：提前 15 分鐘到月台排隊",
      docLabel: "電子車票／文件網址（選填）"
    },
    {
      id: "car",
      label: "自駕／租車",
      icon: "car",
      outLabel: "取車／出發",
      retLabel: "還車／返程",
      transitLabel: "中途移動",
      carrierLabel: "租車公司／車型",
      carrierPlaceholder: "例如：租車行名稱・休旅車",
      noLabel: "車牌／方案",
      noPlaceholder: "例如：自駕／ABC-1234",
      fromCodeLabel: "出發／取車",
      fromCodePlaceholder: "例如：台北",
      fromPlaceLabel: "取車／集合地點",
      fromPlacePlaceholder: "例如：XX 站前門市",
      toCodeLabel: "抵達／還車",
      toCodePlaceholder: "例如：花蓮",
      toPlaceLabel: "還車／停車地點",
      toPlacePlaceholder: "例如：甲租乙還／飯店停車場",
      durationLabel: "預估車程",
      durationPlaceholder: "例如：約 3 小時",
      refLabel: "租車訂單編號",
      baggageLabel: "油資／保險／證件",
      baggagePlaceholder: "例如：滿油還車、記得帶駕照與行照",
      docLabel: "租車契約／保險文件網址（選填）"
    }
  ];

  function getLegModeMeta(modeId) {
    return TRIP_LEG_MODES.find((m) => m.id === modeId) || TRIP_LEG_MODES[0];
  }

  const TRANSPORT_MODES = [
    { value: "地鐵", label: "地鐵" },
    { value: "火車", label: "火車" },
    { value: "高鐵／新幹線", label: "高鐵／新幹線" },
    { value: "巴士", label: "巴士" },
    { value: "計程車", label: "計程車" },
    { value: "步行", label: "步行" },
    { value: "自駕", label: "自駕" },
    { value: "飛機", label: "飛機" },
    { value: "船／渡輪", label: "船／渡輪" },
    { value: "無／停留", label: "無／停留" }
  ];

  const EXPENSE_CATEGORIES = [
    "餐飲",
    "住宿",
    "交通",
    "門票",
    "伴手禮",
    "購物",
    "保險／網卡",
    "其他"
  ];

  const DEFAULT_CURRENCIES = ["TWD", "JPY", "KRW", "USD", "EUR", "THB", "GBP", "SGD"];

  const DEFAULT_RATES = {
    TWD: 1,
    JPY: 0.21,
    KRW: 0.023,
    USD: 32,
    EUR: 34.5,
    THB: 0.92,
    GBP: 40.5,
    SGD: 24
  };

  const PACKING_CATEGORIES = [
    "證件票券",
    "衣物鞋包",
    "3C充電",
    "盥洗保養",
    "常備藥品",
    "隨身小物",
    "其他"
  ];

  const SPOT_CATEGORIES = ["景點", "美食", "咖啡廳", "伴手禮", "逛街", "其他"];

  function uid(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(raw) {
    const url = String(raw || "").trim();
    if (!url) return "";
    if (/^(https?:\/\/|mailto:|tel:)/i.test(url)) return url;
    if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(url)) return url;
    return "";
  }

  function formatDateShort(isoDate) {
    if (!isoDate) return "";
    const parts = String(isoDate).split("-");
    if (parts.length !== 3) return isoDate;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    const week = ["日", "一", "二", "三", "四", "五", "六"][d.getDay()] || "";
    return `${Number(parts[1])}/${Number(parts[2])} (${week})`;
  }

  function buildDateRange(startDate, endDate, existingDates) {
    const set = new Set();
    if (startDate && endDate && startDate <= endDate) {
      const s = new Date(startDate + "T00:00:00");
      const e = new Date(endDate + "T00:00:00");
      let guard = 0;
      for (let d = new Date(s); d <= e && guard < 60; d.setDate(d.getDate() + 1), guard++) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        set.add(`${y}-${m}-${day}`);
      }
    }
    (existingDates || []).forEach((dt) => {
      if (dt) set.add(dt);
    });
    return Array.from(set).sort();
  }

  function formatMoney(amount, currency) {
    const n = Number(amount) || 0;
    const isZeroDecimal = currency === "TWD" || currency === "JPY" || currency === "KRW";
    return n.toLocaleString("zh-TW", {
      minimumFractionDigits: 0,
      maximumFractionDigits: isZeroDecimal ? 0 : 2
    });
  }

  /* 通用範例模板資料（清楚標示 [範例]，不編造真實資訊） */
  function createSampleData() {
    return {
      config: {
        isSample: true,
        tripMode: "intl",
        tripTitle: "[範例] 國家／城市 旅遊手冊",
        destination: "[範例] 填入國家／城市",
        startDate: "2027-04-01",
        endDate: "2027-04-04",
        headcount: "2 人",
        theme: "sky",
        notes: "[範例] 可在此填寫旅遊保險編號、緊急聯絡資訊、集合提醒或行前備註。",
        companions: ["旅伴 A", "旅伴 B"],
        rates: Object.assign({}, DEFAULT_RATES),
        dayHotels: {
          "2027-04-01": "[範例] 第一間飯店名稱",
          "2027-04-02": "[範例] 第一間飯店名稱",
          "2027-04-03": "[範例] 第二間飯店名稱",
          "2027-04-04": "溫暖的家"
        }
      },
      flights: [
        {
          id: "flt_out_sample",
          mode: "plane",
          direction: "outbound",
          date: "2027-04-01",
          airline: "[範例] 航空公司名稱",
          flightNo: "XX000",
          fromCode: "DEP",
          fromAirport: "[範例] 出發機場／航廈",
          depTime: "09:00",
          toCode: "ARR",
          toAirport: "[範例] 抵達機場／航廈",
          arrTime: "12:30",
          duration: "約 3h30m",
          baggage: "[範例] 託運 20kg／手提 7kg",
          bookingRef: "ABC123",
          note: "[範例] 請自行填入實際航班編號、報到櫃檯、電子機票連結等資訊。",
          docUrl: ""
        },
        {
          id: "flt_ret_sample",
          mode: "plane",
          direction: "return",
          date: "2027-04-04",
          airline: "[範例] 航空公司名稱",
          flightNo: "XX001",
          fromCode: "ARR",
          fromAirport: "[範例] 回程出發機場／航廈",
          depTime: "18:00",
          toCode: "DEP",
          toAirport: "[範例] 回程抵達機場／航廈",
          arrTime: "21:15",
          duration: "約 3h15m",
          baggage: "[範例] 託運 20kg／手提 7kg",
          bookingRef: "ABC123",
          note: "[範例] 建議提前 2.5～3 小時抵達機場辦理退稅與登機。",
          docUrl: ""
        }
      ],
      hotels: [
        {
          id: "htl_1_sample",
          name: "[範例] 第一間飯店名稱",
          cityArea: "[範例] 區域／近 XX 車站",
          checkIn: "2027-04-01",
          checkInTime: "15:00",
          checkOut: "2027-04-03",
          checkOutTime: "11:00",
          nights: "2 晚",
          address: "[範例] 請填入飯店實際地址",
          phone: "",
          bookingRef: "HTL-001",
          mapUrl: "",
          docUrl: "",
          imageUrl: "",
          note: "[範例] 可紀錄寄放行李資訊、早餐時間、訂房確認單連結。"
        },
        {
          id: "htl_2_sample",
          name: "[範例] 第二間飯店名稱",
          cityArea: "[範例] 區域／市中心",
          checkIn: "2027-04-03",
          checkInTime: "15:00",
          checkOut: "2027-04-04",
          checkOutTime: "11:00",
          nights: "1 晚",
          address: "[範例] 請填入第二間飯店實際地址",
          phone: "",
          bookingRef: "HTL-002",
          mapUrl: "",
          docUrl: "",
          imageUrl: "",
          note: "[範例] 可在此貼上住宿訂單 PDF（Google Drive 分享連結）方便手機隨時查。"
        }
      ],
      itinerary: [
        {
          id: "iti_1",
          date: "2027-04-01",
          time: "12:30",
          transport: "飛機",
          spot: "[範例] 抵達機場・入境與領行李",
          duration: "60 分鐘",
          hotel: "[範例] 第一間飯店名稱",
          note: "[範例] 領取 Wi-Fi／確認 eSIM 連線，順便買交通卡或兌換零錢。",
          mapUrl: "",
          docUrl: "",
          imageUrl: "",
          order: 1
        },
        {
          id: "iti_2",
          date: "2027-04-01",
          time: "14:00",
          transport: "地鐵",
          spot: "[範例] 前往第一間飯店 Check-in／寄放行李",
          duration: "45 分鐘",
          hotel: "[範例] 第一間飯店名稱",
          note: "[範例] 這裡可以紀錄乘車路線、轉乘站名與預估票價。",
          mapUrl: "",
          docUrl: "",
          imageUrl: "",
          order: 2
        },
        {
          id: "iti_3",
          date: "2027-04-01",
          time: "16:30",
          transport: "步行",
          spot: "[範例] 市區散步與晚餐景點",
          duration: "2 小時",
          hotel: "[範例] 第一間飯店名稱",
          note: "[範例] 點擊右上角編輯圖示即可修改時間、交通方式與加入圖片／連結。",
          mapUrl: "",
          docUrl: "",
          imageUrl: "",
          order: 3
        },
        {
          id: "iti_4",
          date: "2027-04-02",
          time: "09:30",
          transport: "巴士",
          spot: "[範例] 第二天主要景點 A",
          duration: "2.5 小時",
          hotel: "[範例] 第一間飯店名稱",
          note: "[範例] 若已預約門票，可把憑證網址貼在「文件連結」欄位。",
          mapUrl: "",
          docUrl: "",
          imageUrl: "",
          order: 1
        },
        {
          id: "iti_5",
          date: "2027-04-03",
          time: "11:00",
          transport: "計程車",
          spot: "[範例] 退房並移動至第二間飯店",
          duration: "30 分鐘",
          hotel: "[範例] 第二間飯店名稱",
          note: "[範例] 大件行李可搭計程車移動較輕鬆。",
          mapUrl: "",
          docUrl: "",
          imageUrl: "",
          order: 1
        },
        {
          id: "iti_6",
          date: "2027-04-04",
          time: "14:00",
          transport: "高鐵／新幹線",
          spot: "[範例] 前往機場・採買最後伴手禮",
          duration: "2 小時",
          hotel: "溫暖的家",
          note: "[範例] 回程前確認護照、退稅單與隨身行李液體規定。",
          mapUrl: "",
          docUrl: "",
          imageUrl: "",
          order: 1
        }
      ],
      expenses: [
        {
          id: "exp_1",
          date: "2027-04-01",
          item: "[範例] 機場交通車票",
          category: "交通",
          amount: 1200,
          currency: "JPY",
          payer: "旅伴 A",
          note: "單純示範多幣別換算"
        },
        {
          id: "exp_2",
          date: "2027-04-01",
          item: "[範例] 第一天晚餐",
          category: "餐飲",
          amount: 4500,
          currency: "JPY",
          payer: "旅伴 B",
          note: ""
        },
        {
          id: "exp_3",
          date: "2027-04-01",
          item: "[範例] 旅遊不便險／網卡",
          category: "保險／網卡",
          amount: 850,
          currency: "TWD",
          payer: "旅伴 A",
          note: ""
        }
      ],
      packing: [
        { id: "pkg_1", category: "證件票券", name: "護照（確認效期 6 個月以上）", scope: "個人", owner: "全員", qty: "1", checked: false, note: "" },
        { id: "pkg_2", category: "證件票券", name: "機票／住宿確認單（離線檔）", scope: "共同", owner: "旅伴 A", qty: "1 份", checked: false, note: "" },
        { id: "pkg_3", category: "證件票券", name: "外幣現金與海外刷卡信用卡", scope: "個人", owner: "全員", qty: "", checked: false, note: "" },
        { id: "pkg_4", category: "3C充電", name: "行動電源（須放隨身行李）", scope: "個人", owner: "全員", qty: "1", checked: false, note: "" },
        { id: "pkg_5", category: "3C充電", name: "萬國轉接頭／多孔充電器", scope: "共同", owner: "旅伴 B", qty: "1", checked: false, note: "" },
        { id: "pkg_6", category: "衣物鞋包", name: "換洗衣物與好走球鞋", scope: "個人", owner: "全員", qty: "", checked: false, note: "" },
        { id: "pkg_7", category: "盥洗保養", name: "牙刷牙膏／保養品（分裝瓶）", scope: "個人", owner: "全員", qty: "", checked: false, note: "" },
        { id: "pkg_8", category: "常備藥品", name: "個人常備藥／腸胃藥／OK繃", scope: "共同", owner: "旅伴 A", qty: "1 袋", checked: false, note: "" },
        { id: "pkg_9", category: "隨身小物", name: "摺疊傘／輕便購物袋", scope: "共同", owner: "全員", qty: "", checked: false, note: "" }
      ],
      spots: [
        {
          id: "spt_1",
          name: "[範例] 想去的打卡景點",
          category: "景點",
          area: "[範例] 區域／車站",
          status: "wishlist",
          mapUrl: "",
          docUrl: "",
          imageUrl: "",
          note: "[範例] 可貼上 Google Maps 網址、IG/部落格參考連結或照片網址。"
        },
        {
          id: "spt_2",
          name: "[範例] 必吃在地美食清單",
          category: "美食",
          area: "[範例] 市區／商圈",
          status: "wishlist",
          mapUrl: "",
          docUrl: "",
          imageUrl: "",
          note: "[範例] 可備註營業時間、公休日、是否需要排隊或預約。"
        },
        {
          id: "spt_3",
          name: "[範例] 伴手禮採買清單",
          category: "伴手禮",
          area: "[範例] 百貨／機場免稅",
          status: "wishlist",
          mapUrl: "",
          docUrl: "",
          imageUrl: "",
          note: "[範例] 記錄要買給誰、數量或參考價格。"
        }
      ]
    };
  }

  /* 清空範例開始新旅程（保留基本架構、常見分類與匯率） */
  function createEmptyData(keepSettings) {
    const prev = keepSettings || {};
    const tripMode = prev.tripMode || "intl";
    const defaultPacking = tripMode === "domestic"
      ? [
          { id: uid("pkg"), category: "證件票券", name: "身分證／健保卡", scope: "個人", owner: "全員", qty: "1", checked: false, note: "" },
          { id: uid("pkg"), category: "證件票券", name: "駕照（自駕／租機車必帶）", scope: "個人", owner: "", qty: "", checked: false, note: "" },
          { id: uid("pkg"), category: "3C充電", name: "手機充電線／行動電源", scope: "個人", owner: "全員", qty: "1", checked: false, note: "" },
          { id: uid("pkg"), category: "常備藥品", name: "個人常備藥／防蚊液／防曬", scope: "個人", owner: "全員", qty: "", checked: false, note: "" }
        ]
      : [
          { id: uid("pkg"), category: "證件票券", name: "護照", scope: "個人", owner: "全員", qty: "1", checked: false, note: "" },
          { id: uid("pkg"), category: "3C充電", name: "行動電源（隨身）", scope: "個人", owner: "全員", qty: "1", checked: false, note: "" },
          { id: uid("pkg"), category: "3C充電", name: "充電器與轉接頭", scope: "共同", owner: "", qty: "1", checked: false, note: "" },
          { id: uid("pkg"), category: "常備藥品", name: "個人常備藥", scope: "個人", owner: "全員", qty: "", checked: false, note: "" }
        ];
    return {
      config: {
        isSample: false,
        tripMode,
        tripTitle: "新旅程手帳",
        destination: "",
        startDate: "",
        endDate: "",
        headcount: "",
        theme: prev.theme || "sky",
        notes: "",
        companions: Array.isArray(prev.companions) && prev.companions.length ? prev.companions.slice() : ["旅伴 A", "旅伴 B"],
        rates: prev.rates ? Object.assign({}, prev.rates) : Object.assign({}, DEFAULT_RATES),
        dayHotels: {}
      },
      flights: [],
      hotels: [],
      itinerary: [],
      expenses: [],
      packing: defaultPacking,
      spots: []
    };
  }

  window.TravelData = {
    THEMES,
    TRIP_LEG_MODES,
    getLegModeMeta,
    TRANSPORT_MODES,
    EXPENSE_CATEGORIES,
    DEFAULT_CURRENCIES,
    DEFAULT_RATES,
    PACKING_CATEGORIES,
    SPOT_CATEGORIES,
    uid,
    escapeHtml,
    safeUrl,
    formatDateShort,
    buildDateRange,
    formatMoney,
    createSampleData,
    createEmptyData
  };
})();
