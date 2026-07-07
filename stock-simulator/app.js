/* ============================================================
   新手股票模擬器 主程式 (Beginner Stock Simulator — Main App)
   ============================================================ */

const STORAGE_KEY = "stockSimState_v1";
const HISTORY_LEN = 60;
const TICK_MS = 2500;

// ---------- 隨機數 (Random helpers) ----------
function randGaussian() {
  // Box-Muller transform
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// ---------- 格式化 (Formatting helpers) ----------
const CURRENCY_SYMBOL = { TWD: "NT$", USD: "US$", JPY: "¥" };

function fmtNum(n, maxFrac = 2) {
  if (n === null || n === undefined || isNaN(n)) return "-";
  return Number(n).toLocaleString("zh-TW", { maximumFractionDigits: maxFrac, minimumFractionDigits: 0 });
}

function fmtMoney(n, currency) {
  const sym = CURRENCY_SYMBOL[currency] || "";
  const frac = currency === "JPY" ? 0 : (Math.abs(n) < 10 ? 4 : 2);
  return `${sym}${Number(n).toLocaleString("zh-TW", { minimumFractionDigits: frac, maximumFractionDigits: frac })}`;
}

function fmtQty(n, fractional) {
  return fmtNum(n, fractional ? 6 : 0);
}

function toTWD(amountNative, currency) {
  return amountNative * FX_TO_TWD[currency];
}

// ---------- 應用程式狀態 (App State) ----------
const state = {
  cash: STARTING_CASH_TWD,
  holdings: {},     // symbol -> { qty, avgCostNative, avgCostTWD }
  transactions: [], // { id, ts, symbol, market, side, qty, priceNative, currency, totalTWD }
  stocks: {},       // symbol -> live stock object (price, prevClose, history, ...)
  activeTab: "dashboard",
};

function initStocks() {
  STOCKS.forEach((s) => {
    state.stocks[s.symbol] = {
      ...s,
      prevClose: s.price,
      openPrice: s.price,
      history: new Array(HISTORY_LEN).fill(s.price),
    };
  });
}

function loadState() {
  initStocks();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (typeof saved.cash === "number") state.cash = saved.cash;
    if (saved.holdings) state.holdings = saved.holdings;
    if (Array.isArray(saved.transactions)) state.transactions = saved.transactions;
    if (saved.prices) {
      Object.keys(saved.prices).forEach((sym) => {
        if (state.stocks[sym]) {
          state.stocks[sym].price = saved.prices[sym];
          state.stocks[sym].prevClose = saved.prevClose?.[sym] ?? saved.prices[sym];
          state.stocks[sym].history = new Array(HISTORY_LEN).fill(saved.prices[sym]);
        }
      });
    }
  } catch (e) {
    console.warn("無法讀取先前的模擬資料 (failed to load saved state)", e);
  }
}

let saveTimer = null;
function saveState() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const prices = {};
    const prevClose = {};
    Object.values(state.stocks).forEach((s) => {
      prices[s.symbol] = s.price;
      prevClose[s.symbol] = s.prevClose;
    });
    const payload = {
      cash: state.cash,
      holdings: state.holdings,
      transactions: state.transactions,
      prices,
      prevClose,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, 300);
}

function resetState() {
  localStorage.removeItem(STORAGE_KEY);
  state.cash = STARTING_CASH_TWD;
  state.holdings = {};
  state.transactions = [];
  initStocks();
  render();
}

// ---------- 價格模擬引擎 (Price Simulation Engine) ----------
function tickPrices() {
  Object.values(state.stocks).forEach((s) => {
    s.prevClose = s.price;
    const shock = randGaussian() * s.volatility;
    let next = s.price * (1 + shock);
    if (next < (s.fractional ? 0.0001 : 0.01)) next = s.fractional ? 0.0001 : 0.01;
    s.price = next;
    s.history.push(next);
    if (s.history.length > HISTORY_LEN) s.history.shift();
  });
  saveState();
  renderLiveNumbers();
}

// ---------- 交易邏輯 (Trading logic) ----------
function executeTrade(symbol, side, qty) {
  const s = state.stocks[symbol];
  if (!s) return { ok: false, msg: Lzh("invalidQty") };
  if (!qty || qty <= 0 || isNaN(qty)) return { ok: false, msg: L("invalidQty") };
  if (!s.fractional) qty = Math.floor(qty);

  const priceNative = s.price;
  const priceTWD = toTWD(priceNative, MARKETS[s.market].currency);
  const totalTWD = priceTWD * qty;

  const holding = state.holdings[symbol];

  if (side === "buy") {
    if (totalTWD > state.cash + 1e-6) {
      return { ok: false, msg: L("insufficientFunds") };
    }
    state.cash -= totalTWD;
    if (holding) {
      const newQty = holding.qty + qty;
      holding.avgCostTWD = (holding.avgCostTWD * holding.qty + totalTWD) / newQty;
      holding.avgCostNative = (holding.avgCostNative * holding.qty + priceNative * qty) / newQty;
      holding.qty = newQty;
    } else {
      state.holdings[symbol] = { qty, avgCostTWD: priceTWD, avgCostNative: priceNative };
    }
  } else {
    if (!holding || qty > holding.qty + 1e-9) {
      return { ok: false, msg: L("insufficientShares") };
    }
    state.cash += totalTWD;
    holding.qty -= qty;
    if (holding.qty <= 1e-9) delete state.holdings[symbol];
  }

  state.transactions.unshift({
    id: Date.now() + Math.random().toString(36).slice(2, 7),
    ts: Date.now(),
    symbol,
    market: s.market,
    side,
    qty,
    priceNative,
    currency: MARKETS[s.market].currency,
    totalTWD,
  });

  saveState();
  return { ok: true, msg: side === "buy" ? L("tradeSuccessBuy") : L("tradeSuccessSell") };
}

// ---------- 計算 (Derived calculations) ----------
function getHoldingsValueTWD() {
  let total = 0;
  Object.keys(state.holdings).forEach((symbol) => {
    const h = state.holdings[symbol];
    const s = state.stocks[symbol];
    if (!s) return;
    total += toTWD(s.price, MARKETS[s.market].currency) * h.qty;
  });
  return total;
}

function getTotalAssetsTWD() {
  return state.cash + getHoldingsValueTWD();
}

// ============================================================
// 畫面渲染 (Rendering)
// ============================================================
const root = document.getElementById("app");
let activeModalSymbol = null;
let modalSide = "buy";

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

function render() {
  root.innerHTML = "";
  root.appendChild(renderHeader());
  root.appendChild(renderTabs());
  const body = el("div", "tab-body");
  body.id = "tab-body";
  root.appendChild(body);
  renderTabBody();
  if (activeModalSymbol) openTradeModal(activeModalSymbol, modalSide, true);
}

function renderHeader() {
  const header = el("header", "app-header");
  header.innerHTML = `
    <div class="title-block">
      <h1>${Lzh("appTitle")} <span class="en">${Len("appTitle")}</span></h1>
      <p class="subtitle">${Lzh("subtitle")} <span class="en">${Len("subtitle")}</span></p>
    </div>
    <div class="summary-cards" id="summary-cards"></div>
  `;
  header.querySelector("#summary-cards").appendChild(renderSummaryCards());
  return header;
}

function renderSummaryCards() {
  const frag = el("div", "cards-row");
  const totalAssets = getTotalAssetsTWD();
  const pl = totalAssets - STARTING_CASH_TWD;
  const plPct = (pl / STARTING_CASH_TWD) * 100;
  const plClass = pl > 0 ? "up" : pl < 0 ? "down" : "";

  frag.innerHTML = `
    <div class="card">
      <div class="card-label">${L("cashBalance")}</div>
      <div class="card-value">${fmtMoney(state.cash, "TWD")}</div>
    </div>
    <div class="card">
      <div class="card-label">${L("totalAssets")}</div>
      <div class="card-value">${fmtMoney(totalAssets, "TWD")}</div>
    </div>
    <div class="card">
      <div class="card-label">${L("totalPL")}</div>
      <div class="card-value ${plClass}">${pl >= 0 ? "+" : ""}${fmtMoney(pl, "TWD")}
        <span class="pl-pct">(${plPct >= 0 ? "+" : ""}${fmtNum(plPct, 2)}%)</span>
      </div>
    </div>
    <div class="card">
      <div class="card-label">${L("startingCapital")}</div>
      <div class="card-value">${fmtMoney(STARTING_CASH_TWD, "TWD")}</div>
    </div>
  `;
  return frag;
}

const TABS = [
  { id: "dashboard", labelKey: "tabDashboard" },
  { id: "us", labelKey: "tabUS" },
  { id: "tw", labelKey: "tabTW" },
  { id: "jp", labelKey: "tabJP" },
  { id: "crypto", labelKey: "tabCrypto" },
  { id: "holdings", labelKey: "tabHoldings" },
  { id: "history", labelKey: "tabHistory" },
];

function renderTabs() {
  const nav = el("nav", "tabs");
  TABS.forEach((t) => {
    const btn = el("button", "tab-btn" + (state.activeTab === t.id ? " active" : ""));
    btn.innerHTML = `${Lzh(t.labelKey)}<span class="en">${Len(t.labelKey)}</span>`;
    btn.onclick = () => {
      state.activeTab = t.id;
      renderTabsOnly();
      renderTabBody();
    };
    nav.appendChild(btn);
  });
  const resetBtn = el("button", "reset-btn");
  resetBtn.innerHTML = `${Lzh("resetSim")}<span class="en">${Len("resetSim")}</span>`;
  resetBtn.onclick = () => {
    if (confirm(Lzh("resetConfirm") + "\n" + Len("resetConfirm"))) resetState();
  };
  nav.appendChild(resetBtn);
  return nav;
}

function renderTabsOnly() {
  const oldNav = root.querySelector(".tabs");
  const newNav = renderTabs();
  oldNav.replaceWith(newNav);
}

function renderTabBody() {
  const body = document.getElementById("tab-body");
  body.innerHTML = "";
  if (state.activeTab === "dashboard") body.appendChild(renderDashboard());
  else if (["us", "tw", "jp", "crypto"].includes(state.activeTab)) body.appendChild(renderMarketTable(state.activeTab));
  else if (state.activeTab === "holdings") body.appendChild(renderHoldings());
  else if (state.activeTab === "history") body.appendChild(renderHistory());
}

// ---------- 總覽頁 (Dashboard) ----------
function renderDashboard() {
  const wrap = el("div", "dashboard");

  const holdingsValue = getHoldingsValueTWD();
  const totalAssets = state.cash + holdingsValue;
  const cashPct = totalAssets > 0 ? (state.cash / totalAssets) * 100 : 100;

  const allocByMarket = { us: 0, tw: 0, jp: 0, crypto: 0 };
  Object.keys(state.holdings).forEach((symbol) => {
    const h = state.holdings[symbol];
    const s = state.stocks[symbol];
    allocByMarket[s.market] += toTWD(s.price, MARKETS[s.market].currency) * h.qty;
  });

  const allocCard = el("div", "panel");
  allocCard.innerHTML = `<h3>${L("allocation")}</h3>`;
  const bar = el("div", "alloc-bar");
  const segments = [
    { label: Lzh("cashPortion") + " " + Len("cashPortion"), pct: cashPct, cls: "seg-cash" },
    { label: `${MARKETS.us.nameZh} ${MARKETS.us.nameEn}`, pct: totalAssets ? (allocByMarket.us / totalAssets) * 100 : 0, cls: "seg-us" },
    { label: `${MARKETS.tw.nameZh} ${MARKETS.tw.nameEn}`, pct: totalAssets ? (allocByMarket.tw / totalAssets) * 100 : 0, cls: "seg-tw" },
    { label: `${MARKETS.jp.nameZh} ${MARKETS.jp.nameEn}`, pct: totalAssets ? (allocByMarket.jp / totalAssets) * 100 : 0, cls: "seg-jp" },
    { label: `${MARKETS.crypto.nameZh} ${MARKETS.crypto.nameEn}`, pct: totalAssets ? (allocByMarket.crypto / totalAssets) * 100 : 0, cls: "seg-crypto" },
  ];
  segments.forEach((seg) => {
    if (seg.pct <= 0) return;
    const segEl = el("div", `alloc-seg ${seg.cls}`);
    segEl.style.width = seg.pct + "%";
    segEl.title = `${seg.label}: ${fmtNum(seg.pct, 1)}%`;
    bar.appendChild(segEl);
  });
  allocCard.appendChild(bar);
  const legend = el("div", "alloc-legend");
  legend.innerHTML = segments
    .filter((s) => s.pct > 0)
    .map((s) => `<span class="legend-item"><i class="dot ${s.cls}"></i>${s.label} ${fmtNum(s.pct, 1)}%</span>`)
    .join("");
  allocCard.appendChild(legend);
  wrap.appendChild(allocCard);

  const noteCard = el("div", "panel note-panel");
  noteCard.innerHTML = `
    <h3>${L("colorNoteTitle")}</h3>
    <p>${Lzh("colorNote")}<br><span class="en">${Len("colorNote")}</span></p>
    <p>${Lzh("lotNote")}<br><span class="en">${Len("lotNote")}</span></p>
    <p>${Lzh("liveSim")} <span class="en">${Len("liveSim")}</span></p>
    <p class="disclaimer">${Lzh("disclaimer")}<br><span class="en">${Len("disclaimer")}</span></p>
  `;
  wrap.appendChild(noteCard);

  return wrap;
}

// ---------- 市場列表 (Market table) ----------
function renderMarketTable(marketId) {
  const market = MARKETS[marketId];
  const wrap = el("div", "panel");
  const stocks = Object.values(state.stocks).filter((s) => s.market === marketId);

  const table = el("table", "stock-table");
  table.innerHTML = `
    <thead>
      <tr>
        <th>${L("symbol")}</th>
        <th>${L("name")}</th>
        <th>${L("price")} (${market.currencyZh} ${market.currency})</th>
        <th>${L("change")}</th>
        <th>${L("changePercent")}</th>
        <th>${L("action")}</th>
      </tr>
    </thead>
    <tbody id="market-tbody-${marketId}"></tbody>
  `;
  wrap.appendChild(table);
  fillMarketTbody(marketId);
  return wrap;
}

function fillMarketTbody(marketId) {
  const tbody = document.getElementById(`market-tbody-${marketId}`);
  if (!tbody) return;
  const market = MARKETS[marketId];
  const stocks = Object.values(state.stocks).filter((s) => s.market === marketId);
  tbody.innerHTML = "";
  stocks.forEach((s) => {
    const change = s.price - s.prevClose;
    const changePct = (change / s.prevClose) * 100;
    const dir = change > 0 ? "up" : change < 0 ? "down" : "";
    const tr = el("tr");
    tr.innerHTML = `
      <td class="mono">${s.symbol}</td>
      <td>${s.nameZh} <span class="en">${s.nameEn}</span></td>
      <td class="mono">${fmtMoney(s.price, market.currency)}</td>
      <td class="mono ${dir}">${change >= 0 ? "+" : ""}${fmtNum(change, s.fractional ? 4 : 2)}</td>
      <td class="mono ${dir}">${changePct >= 0 ? "+" : ""}${fmtNum(changePct, 2)}%</td>
      <td><button class="trade-btn">${L("trade")}</button></td>
    `;
    tr.querySelector(".trade-btn").onclick = () => openTradeModal(s.symbol, "buy");
    tbody.appendChild(tr);
  });
}

// ---------- 我的持股 (Holdings) ----------
function renderHoldings() {
  const wrap = el("div", "panel");
  const symbols = Object.keys(state.holdings);
  if (symbols.length === 0) {
    wrap.innerHTML = `<p class="empty-msg">${L("noHoldings")}</p>`;
    return wrap;
  }
  const table = el("table", "stock-table");
  table.innerHTML = `
    <thead>
      <tr>
        <th>${L("market")}</th>
        <th>${L("symbol")}</th>
        <th>${L("name")}</th>
        <th>${L("holdingQty")}</th>
        <th>${L("avgCost")}</th>
        <th>${L("price")}</th>
        <th>${L("marketValue")} (TWD)</th>
        <th>${L("unrealizedPL")}</th>
        <th>${L("action")}</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;
  const tbody = table.querySelector("tbody");
  symbols.forEach((symbol) => {
    const h = state.holdings[symbol];
    const s = state.stocks[symbol];
    const market = MARKETS[s.market];
    const marketValueTWD = toTWD(s.price, market.currency) * h.qty;
    const costTWD = h.avgCostTWD * h.qty;
    const pl = marketValueTWD - costTWD;
    const plPct = (pl / costTWD) * 100;
    const dir = pl > 0 ? "up" : pl < 0 ? "down" : "";
    const tr = el("tr");
    tr.innerHTML = `
      <td>${market.nameZh}<span class="en">${market.nameEn}</span></td>
      <td class="mono">${s.symbol}</td>
      <td>${s.nameZh} <span class="en">${s.nameEn}</span></td>
      <td class="mono">${fmtQty(h.qty, s.fractional)}</td>
      <td class="mono">${fmtMoney(h.avgCostNative, market.currency)}</td>
      <td class="mono">${fmtMoney(s.price, market.currency)}</td>
      <td class="mono">${fmtMoney(marketValueTWD, "TWD")}</td>
      <td class="mono ${dir}">${pl >= 0 ? "+" : ""}${fmtMoney(pl, "TWD")} (${plPct >= 0 ? "+" : ""}${fmtNum(plPct, 1)}%)</td>
      <td><button class="trade-btn sell-btn">${L("sell")}</button></td>
    `;
    tr.querySelector(".sell-btn").onclick = () => openTradeModal(symbol, "sell");
    tbody.appendChild(tr);
  });
  wrap.appendChild(table);
  return wrap;
}

// ---------- 交易紀錄 (History) ----------
function renderHistory() {
  const wrap = el("div", "panel");
  if (state.transactions.length === 0) {
    wrap.innerHTML = `<p class="empty-msg">${L("noHistory")}</p>`;
    return wrap;
  }
  const table = el("table", "stock-table");
  table.innerHTML = `
    <thead>
      <tr>
        <th>${L("time")}</th>
        <th>${L("market")}</th>
        <th>${L("symbol")}</th>
        <th>${L("side")}</th>
        <th>${L("quantity")}</th>
        <th>${L("price")}</th>
        <th>${L("totalAmount")} (TWD)</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;
  const tbody = table.querySelector("tbody");
  state.transactions.forEach((t) => {
    const s = state.stocks[t.symbol];
    const market = MARKETS[t.market];
    const dt = new Date(t.ts);
    const sideLabel = t.side === "buy" ? L("buy") : L("sell");
    const sideClass = t.side === "buy" ? "up" : "down";
    const tr = el("tr");
    tr.innerHTML = `
      <td class="mono">${dt.toLocaleString("zh-TW")}</td>
      <td>${market.nameZh}<span class="en">${market.nameEn}</span></td>
      <td class="mono">${t.symbol}</td>
      <td class="${sideClass}">${sideLabel}</td>
      <td class="mono">${fmtQty(t.qty, s?.fractional)}</td>
      <td class="mono">${fmtMoney(t.priceNative, t.currency)}</td>
      <td class="mono">${fmtMoney(t.totalTWD, "TWD")}</td>
    `;
    tbody.appendChild(tr);
  });
  wrap.appendChild(table);
  return wrap;
}

// ---------- 即時數字更新（不重繪整頁）(Live number refresh without full re-render) ----------
function renderLiveNumbers() {
  // 更新頂部摘要卡片 (summary cards)
  const cardsHost = document.getElementById("summary-cards");
  if (cardsHost) {
    cardsHost.innerHTML = "";
    cardsHost.appendChild(renderSummaryCards());
  }
  // 更新目前分頁的表格數據
  if (["us", "tw", "jp", "crypto"].includes(state.activeTab)) {
    fillMarketTbody(state.activeTab);
  } else if (state.activeTab === "holdings") {
    renderTabBody();
  }
  // 更新交易彈窗中的即時價格
  if (activeModalSymbol) updateModalPrice();
}

// ============================================================
// 交易彈窗 (Trade Modal)
// ============================================================
function openTradeModal(symbol, side, skipStateReset) {
  activeModalSymbol = symbol;
  modalSide = side;
  let overlay = document.getElementById("modal-overlay");
  if (!overlay) {
    overlay = el("div", "modal-overlay");
    overlay.id = "modal-overlay";
    document.body.appendChild(overlay);
  }
  overlay.innerHTML = "";
  overlay.style.display = "flex";
  overlay.onclick = (e) => {
    if (e.target === overlay) closeTradeModal();
  };

  const s = state.stocks[symbol];
  const market = MARKETS[s.market];
  const holding = state.holdings[symbol];
  const unitKey = s.market === "crypto" ? "unitCrypto" : "unit";

  const modal = el("div", "modal");
  modal.innerHTML = `
    <div class="modal-header">
      <h2>${s.nameZh} <span class="en">${s.nameEn}</span> <span class="mono modal-symbol">${s.symbol}</span></h2>
      <button class="modal-close">${L("close")}</button>
    </div>
    <div class="modal-price-row">
      <span class="modal-price mono" id="modal-price"></span>
      <span class="mono" id="modal-change"></span>
    </div>
    <canvas id="modal-sparkline" width="440" height="90"></canvas>
    <div class="modal-side-toggle">
      <button class="side-btn ${side === "buy" ? "active buy" : ""}" data-side="buy">${L("buy")}</button>
      <button class="side-btn ${side === "sell" ? "active sell" : ""}" data-side="sell">${L("sell")}</button>
    </div>
    <div class="modal-info-row">
      <span>${L("availableCash")}: <strong class="mono">${fmtMoney(state.cash, "TWD")}</strong></span>
      <span>${L("yourHolding")}: <strong class="mono">${fmtQty(holding?.qty || 0, s.fractional)} ${Lzh(unitKey)}</strong></span>
    </div>
    <div class="modal-qty-row">
      <label>${L("quantity")} (${Lzh(unitKey)} ${Len(unitKey)})</label>
      <input type="number" id="modal-qty" min="0" step="${s.fractional ? "0.0001" : "1"}" placeholder="0" />
    </div>
    <div class="modal-est-row" id="modal-est"></div>
    <div class="modal-msg" id="modal-msg"></div>
    <div class="modal-actions">
      <button class="btn-secondary" id="modal-cancel">${L("cancel")}</button>
      <button class="btn-primary" id="modal-confirm">${L("confirm")}</button>
    </div>
  `;
  overlay.appendChild(modal);

  modal.querySelector(".modal-close").onclick = closeTradeModal;
  modal.querySelector("#modal-cancel").onclick = closeTradeModal;
  modal.querySelectorAll(".side-btn").forEach((btn) => {
    btn.onclick = () => {
      modalSide = btn.dataset.side;
      openTradeModal(symbol, modalSide);
    };
  });

  const qtyInput = modal.querySelector("#modal-qty");
  qtyInput.oninput = () => updateModalEstimate();

  modal.querySelector("#modal-confirm").onclick = () => {
    const qty = parseFloat(qtyInput.value);
    const result = executeTrade(symbol, modalSide, qty);
    const msgEl = modal.querySelector("#modal-msg");
    if (result.ok) {
      msgEl.className = "modal-msg success";
      msgEl.textContent = result.msg;
      renderTabBody();
      renderLiveNumbers();
      setTimeout(closeTradeModal, 650);
    } else {
      msgEl.className = "modal-msg error";
      msgEl.textContent = result.msg;
    }
  };

  updateModalPrice();
  updateModalEstimate();
  drawSparkline(s);
}

function updateModalPrice() {
  if (!activeModalSymbol) return;
  const s = state.stocks[activeModalSymbol];
  const market = MARKETS[s.market];
  const priceEl = document.getElementById("modal-price");
  const changeEl = document.getElementById("modal-change");
  if (!priceEl || !changeEl) return;
  const change = s.price - s.prevClose;
  const changePct = (change / s.prevClose) * 100;
  const dir = change > 0 ? "up" : change < 0 ? "down" : "";
  priceEl.textContent = fmtMoney(s.price, market.currency);
  priceEl.className = `modal-price mono ${dir}`;
  changeEl.textContent = `${change >= 0 ? "+" : ""}${fmtNum(change, s.fractional ? 4 : 2)} (${changePct >= 0 ? "+" : ""}${fmtNum(changePct, 2)}%)`;
  changeEl.className = `mono ${dir}`;
  updateModalEstimate();
  drawSparkline(s);
}

function updateModalEstimate() {
  if (!activeModalSymbol) return;
  const s = state.stocks[activeModalSymbol];
  const market = MARKETS[s.market];
  const qtyInput = document.getElementById("modal-qty");
  const estEl = document.getElementById("modal-est");
  if (!qtyInput || !estEl) return;
  const qty = parseFloat(qtyInput.value) || 0;
  const totalTWD = toTWD(s.price, market.currency) * qty;
  const label = modalSide === "buy" ? "estCost" : "estProceeds";
  estEl.innerHTML = `${L(label)}: <strong class="mono">${fmtMoney(totalTWD, "TWD")}</strong> <span class="fx-note">(${L("fxRate")} 1 ${market.currency} ≈ ${fmtNum(FX_TO_TWD[market.currency], 3)} TWD)</span>`;
}

function closeTradeModal() {
  activeModalSymbol = null;
  const overlay = document.getElementById("modal-overlay");
  if (overlay) overlay.style.display = "none";
}

function drawSparkline(s) {
  const canvas = document.getElementById("modal-sparkline");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const history = s.history;
  const min = Math.min(...history);
  const max = Math.max(...history);
  const range = max - min || 1;
  const stepX = w / (history.length - 1);

  const up = history[history.length - 1] >= history[0];
  ctx.strokeStyle = up ? "#e0413d" : "#1f9254";
  ctx.lineWidth = 2;
  ctx.beginPath();
  history.forEach((p, i) => {
    const x = i * stepX;
    const y = h - ((p - min) / range) * (h - 10) - 5;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

// ============================================================
// 初始化 (Init)
// ============================================================
loadState();
render();
setInterval(tickPrices, TICK_MS);
