/* ============================================================
   股票模擬器 資料定義 (Stock Simulator Data Definitions)
   ============================================================ */

// 中英對照文字標籤 (Bilingual UI labels: Chinese / English)
const LABELS = {
  appTitle: ["新手股票模擬器", "Beginner Stock Simulator"],
  subtitle: ["零風險學習投資，涵蓋美股、台股、日股與加密貨幣", "Learn to invest risk-free — US, Taiwan, Japan stocks & crypto"],
  tabDashboard: ["總覽", "Overview"],
  tabUS: ["美股", "US Stocks"],
  tabTW: ["台股", "TW Stocks"],
  tabJP: ["日股", "JP Stocks"],
  tabCrypto: ["加密貨幣", "Crypto"],
  tabHoldings: ["我的持股", "My Holdings"],
  tabHistory: ["交易紀錄", "Transaction History"],

  cashBalance: ["現金餘額", "Cash Balance"],
  totalAssets: ["總資產淨值", "Total Net Assets"],
  totalPL: ["總損益", "Total Profit / Loss"],
  totalPLPercent: ["總報酬率", "Total Return"],
  startingCapital: ["起始資金", "Starting Capital"],
  allocation: ["資產配置", "Asset Allocation"],
  cashPortion: ["現金", "Cash"],

  symbol: ["代號", "Symbol"],
  name: ["名稱", "Name"],
  price: ["價格", "Price"],
  change: ["漲跌", "Change"],
  changePercent: ["漲跌幅", "Change %"],
  action: ["操作", "Action"],
  trade: ["交易", "Trade"],
  buy: ["買進", "Buy"],
  sell: ["賣出", "Sell"],
  quantity: ["數量", "Quantity"],
  unit: ["股", "unit(s)"],
  unitCrypto: ["枚", "coin(s)"],
  totalAmount: ["總金額", "Total Amount"],
  confirm: ["確認送出", "Confirm"],
  cancel: ["取消", "Cancel"],
  close: ["關閉", "Close"],

  holdingQty: ["持有數量", "Holding Qty"],
  avgCost: ["平均成本", "Average Cost"],
  marketValue: ["市值", "Market Value"],
  unrealizedPL: ["未實現損益", "Unrealized P/L"],
  market: ["市場", "Market"],
  time: ["時間", "Time"],
  side: ["買/賣", "Side"],
  noHoldings: ["尚無持股，快去選購股票吧！", "No holdings yet — start trading!"],
  noHistory: ["尚無交易紀錄", "No transaction history yet"],

  resetSim: ["重置模擬器", "Reset Simulator"],
  resetConfirm: ["確定要重置所有資料嗎？此動作無法復原。", "Reset all data? This cannot be undone."],
  insufficientFunds: ["現金餘額不足", "Insufficient cash balance"],
  insufficientShares: ["持有數量不足", "Insufficient shares held"],
  invalidQty: ["請輸入有效的數量", "Please enter a valid quantity"],
  tradeSuccessBuy: ["買進成功", "Buy order successful"],
  tradeSuccessSell: ["賣出成功", "Sell order successful"],

  fxRate: ["匯率", "Exchange Rate"],
  yourHolding: ["您目前持有", "You currently hold"],
  estCost: ["預估花費", "Estimated Cost"],
  estProceeds: ["預估收入", "Estimated Proceeds"],
  availableCash: ["可用現金", "Available Cash"],

  colorNoteTitle: ["顏色說明", "Color Convention"],
  colorNote: [
    "紅漲、綠跌（採中式慣例，與美股媒體常見的綠漲紅跌相反）",
    "Red = Up, Green = Down (Chinese/Asian convention — opposite of common US media colors)"
  ],
  lotNote: [
    "為方便新手學習，本模擬器以「股」為交易單位（實際台股是以 1,000 股「一張」為交易單位）",
    "For simplicity, trades here are per single share (the real TW market trades in board lots of 1,000 shares)"
  ],
  disclaimer: [
    "本模擬器僅供學習使用，所有價格皆為隨機模擬產生，不代表真實市場行情，請勿作為投資依據。",
    "Educational use only. All prices are randomly simulated and do not reflect real market data. Not investment advice."
  ],
  liveSim: ["模擬盤全天候即時跳動", "Simulated prices tick live, 24/7"],
};

// 語系輔助函式：回傳「中文 (English)」格式字串
// Bilingual label helper: returns "Chinese (English)"
function L(key) {
  const pair = LABELS[key];
  if (!pair) return key;
  return `${pair[0]}（${pair[1]}）`;
}
// 只取中文
function Lzh(key) { return (LABELS[key] || [key])[0]; }
// 只取英文
function Len(key) { return (LABELS[key] || ["", key])[1]; }

// 市場定義 (Market definitions)
const MARKETS = {
  us: { id: "us", nameZh: "美股", nameEn: "US Stocks", currency: "USD", currencyZh: "美元" },
  tw: { id: "tw", nameZh: "台股", nameEn: "TW Stocks", currency: "TWD", currencyZh: "新台幣" },
  jp: { id: "jp", nameZh: "日股", nameEn: "JP Stocks", currency: "JPY", currencyZh: "日圓" },
  crypto: { id: "crypto", nameZh: "加密貨幣", nameEn: "Crypto", currency: "USD", currencyZh: "美元" },
};

// 匯率：兌換為新台幣 (Fixed FX rates, converted to TWD)
const FX_TO_TWD = {
  TWD: 1,
  USD: 32.5,
  JPY: 0.213,
};

// 股票清單 (Stock list): symbol, 中文名稱, 英文名稱, 市場, 初始價格, 波動度, 是否可小數交易
const STOCKS = [
  // ---- 美股 US Stocks ----
  { symbol: "AAPL", nameZh: "蘋果", nameEn: "Apple Inc.", market: "us", price: 195.4, volatility: 0.004 },
  { symbol: "MSFT", nameZh: "微軟", nameEn: "Microsoft Corp.", market: "us", price: 421.3, volatility: 0.0035 },
  { symbol: "GOOGL", nameZh: "谷歌", nameEn: "Alphabet Inc.", market: "us", price: 176.2, volatility: 0.004 },
  { symbol: "AMZN", nameZh: "亞馬遜", nameEn: "Amazon.com Inc.", market: "us", price: 186.5, volatility: 0.0045 },
  { symbol: "TSLA", nameZh: "特斯拉", nameEn: "Tesla Inc.", market: "us", price: 248.7, volatility: 0.008 },
  { symbol: "NVDA", nameZh: "輝達", nameEn: "NVIDIA Corp.", market: "us", price: 131.9, volatility: 0.007 },
  { symbol: "META", nameZh: "Meta平台", nameEn: "Meta Platforms Inc.", market: "us", price: 503.2, volatility: 0.005 },
  { symbol: "JPM", nameZh: "摩根大通", nameEn: "JPMorgan Chase & Co.", market: "us", price: 201.6, volatility: 0.003 },
  { symbol: "V", nameZh: "威士卡", nameEn: "Visa Inc.", market: "us", price: 276.4, volatility: 0.0025 },
  { symbol: "KO", nameZh: "可口可樂", nameEn: "The Coca-Cola Co.", market: "us", price: 62.3, volatility: 0.002 },

  // ---- 台股 TW Stocks ----
  { symbol: "2330", nameZh: "台積電", nameEn: "TSMC", market: "tw", price: 1005, volatility: 0.003 },
  { symbol: "2317", nameZh: "鴻海", nameEn: "Hon Hai (Foxconn)", market: "tw", price: 203, volatility: 0.0035 },
  { symbol: "2454", nameZh: "聯發科", nameEn: "MediaTek", market: "tw", price: 1210, volatility: 0.004 },
  { symbol: "2881", nameZh: "富邦金", nameEn: "Fubon Financial", market: "tw", price: 91.2, volatility: 0.0025 },
  { symbol: "2882", nameZh: "國泰金", nameEn: "Cathay Financial", market: "tw", price: 55.8, volatility: 0.0025 },
  { symbol: "1301", nameZh: "台塑", nameEn: "Formosa Plastics", market: "tw", price: 28.4, volatility: 0.002 },
  { symbol: "2412", nameZh: "中華電", nameEn: "Chunghwa Telecom", market: "tw", price: 125.5, volatility: 0.0015 },
  { symbol: "2308", nameZh: "台達電", nameEn: "Delta Electronics", market: "tw", price: 402.0, volatility: 0.0035 },
  { symbol: "3008", nameZh: "大立光", nameEn: "Largan Precision", market: "tw", price: 2405, volatility: 0.004 },
  { symbol: "2603", nameZh: "長榮", nameEn: "Evergreen Marine", market: "tw", price: 182.5, volatility: 0.005 },

  // ---- 日股 JP Stocks ----
  { symbol: "7203", nameZh: "豐田汽車", nameEn: "Toyota Motor", market: "jp", price: 2905, volatility: 0.003 },
  { symbol: "6758", nameZh: "索尼集團", nameEn: "Sony Group", market: "jp", price: 3512, volatility: 0.0035 },
  { symbol: "9984", nameZh: "軟銀集團", nameEn: "SoftBank Group", market: "jp", price: 9020, volatility: 0.006 },
  { symbol: "7974", nameZh: "任天堂", nameEn: "Nintendo", market: "jp", price: 9480, volatility: 0.004 },
  { symbol: "6098", nameZh: "瑞可利控股", nameEn: "Recruit Holdings", market: "jp", price: 7050, volatility: 0.0035 },
  { symbol: "8306", nameZh: "三菱UFJ金融", nameEn: "Mitsubishi UFJ Financial", market: "jp", price: 1705, volatility: 0.003 },
  { symbol: "9432", nameZh: "日本電信電話", nameEn: "NTT Corp.", market: "jp", price: 162, volatility: 0.0015 },
  { symbol: "6501", nameZh: "日立製作所", nameEn: "Hitachi Ltd.", market: "jp", price: 3210, volatility: 0.003 },
  { symbol: "4063", nameZh: "信越化學工業", nameEn: "Shin-Etsu Chemical", market: "jp", price: 4820, volatility: 0.0035 },
  { symbol: "8035", nameZh: "東京威力科創", nameEn: "Tokyo Electron", market: "jp", price: 27950, volatility: 0.005 },

  // ---- 加密貨幣 Crypto ----
  { symbol: "BTC", nameZh: "比特幣", nameEn: "Bitcoin", market: "crypto", price: 65200, volatility: 0.008, fractional: true },
  { symbol: "ETH", nameZh: "以太幣", nameEn: "Ethereum", market: "crypto", price: 3420, volatility: 0.009, fractional: true },
  { symbol: "BNB", nameZh: "幣安幣", nameEn: "BNB", market: "crypto", price: 582, volatility: 0.008, fractional: true },
  { symbol: "SOL", nameZh: "索拉納幣", nameEn: "Solana", market: "crypto", price: 151.5, volatility: 0.012, fractional: true },
  { symbol: "XRP", nameZh: "瑞波幣", nameEn: "XRP", market: "crypto", price: 0.552, volatility: 0.01, fractional: true },
  { symbol: "ADA", nameZh: "艾達幣", nameEn: "Cardano", market: "crypto", price: 0.452, volatility: 0.01, fractional: true },
  { symbol: "DOGE", nameZh: "狗狗幣", nameEn: "Dogecoin", market: "crypto", price: 0.121, volatility: 0.014, fractional: true },
  { symbol: "DOT", nameZh: "波卡幣", nameEn: "Polkadot", market: "crypto", price: 6.48, volatility: 0.011, fractional: true },
  { symbol: "AVAX", nameZh: "雪崩幣", nameEn: "Avalanche", market: "crypto", price: 35.2, volatility: 0.012, fractional: true },
  { symbol: "LINK", nameZh: "鏈鏈幣", nameEn: "Chainlink", market: "crypto", price: 15.1, volatility: 0.011, fractional: true },
];

const STARTING_CASH_TWD = 1000000; // 起始資金 新台幣 100 萬元
