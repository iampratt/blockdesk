export type MarketId = "india" | "us" | "crypto";
export type AssetClass = "stock" | "etf" | "crypto" | "index";
export type TradingMode = "all" | "intraday" | "interday" | "longterm" | "etf" | "options" | "crypto";
export type SortMode = "MAX_GAINS" | "SETUP_SCORE" | "FLOW_SCORE";
export type ObStatus = "IN_ZONE" | "RETESTED_HELD" | "UNTESTED";
export type DataTier = "LIVE" | "CACHED" | "SAMPLE";

export interface VolumeProfileBin {
  price: number;
  vol: number;
  buyVol: number;
  sellVol: number;
}

export interface MiniCandle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface StockFlowRow {
  symbol: string;
  ticker: string;
  name: string;
  market: MarketId;
  sector: string;
  assetClass?: AssetClass;
  optionsLiquid?: boolean;
  currency: "₹" | "$";
  isLive: boolean;
  dataTier: DataTier;
  ltp: number;
  chgPct: number;
  chgAbs: number;
  dayOpen: number;
  dayHigh: number;
  dayLow: number;
  volume: number;
  relVol: number;
  rsi14: number;
  atr14: number;
  vwap: number;
  poc: number;
  buyPct: number;
  cvdCr: number;
  imbPct: number;
  oiChgPct: number;
  buildup: "LONG BUILD-UP" | "SHORT COVERING" | "SHORT BUILD-UP" | "LONG UNWINDING";
  signals: {
    vwap: boolean;
    poc: boolean;
    buy: boolean;
    cvd: boolean;
    imb: boolean;
  };
  agree: number;
  side: "BULL" | "BEAR" | "FLAT";
  strengthScore: number;
  setupScore: number;
  obBot: number;
  obTop: number;
  obStatus: ObStatus;
  s1: number;
  s2: number;
  r1: number;
  r2: number;
  riskPct: number;
  rr: number;
  spark: number[];
  miniCandles: MiniCandle[];
  volumeProfile: VolumeProfileBin[];
  rank: number;
  rankSide: number;
  rankPct: number;
}

export interface IndexTapeItem {
  symbol: string;
  label: string;
  price: number;
  chgPct: number;
  isLive: boolean;
}

export interface UniversePayload {
  source: DataTier;
  liveCount: number;
  fetchedAt?: string;
  sourceNote?: string;
  totalCount: number;
  bullCount: number;
  bearCount: number;
  indices?: IndexTapeItem[];
  sectors: Array<{ sector: string; count: number; avgChgPct: number }>;
  heroBull: StockFlowRow[];
  heroBear: StockFlowRow[];
  mosaicBull: StockFlowRow[];
  mosaicBear: StockFlowRow[];
  rows: StockFlowRow[];
  breadthBullPath: number[];
  breadthBearPath: number[];
}

interface SeedItem {
  ticker: string;
  name: string;
  sector: string;
  market: MarketId;
  base: number;
  assetClass?: AssetClass;
  optionsLiquid?: boolean;
}

const RAW_UNIVERSE: SeedItem[] = [
  // India NSE F&O (96 symbols across 14 sectors)
  { ticker: "RELIANCE", name: "Reliance Industries", sector: "Oil & Gas", market: "india", base: 2942 },
  { ticker: "TCS", name: "Tata Consultancy Services", sector: "IT", market: "india", base: 4128 },
  { ticker: "INFY", name: "Infosys Limited", sector: "IT", market: "india", base: 1892 },
  { ticker: "HDFCBANK", name: "HDFC Bank", sector: "Bank", market: "india", base: 1742 },
  { ticker: "ICICIBANK", name: "ICICI Bank", sector: "Bank", market: "india", base: 1296 },
  { ticker: "SBIN", name: "State Bank of India", sector: "PSU Bank", market: "india", base: 834 },
  { ticker: "KOTAKBANK", name: "Kotak Mahindra Bank", sector: "Bank", market: "india", base: 1785 },
  { ticker: "AXISBANK", name: "Axis Bank", sector: "Bank", market: "india", base: 1164 },
  { ticker: "INDUSINDBK", name: "IndusInd Bank", sector: "Bank", market: "india", base: 992 },
  { ticker: "AUBANK", name: "AU Small Finance Bank", sector: "Bank", market: "india", base: 618 },
  { ticker: "BANDHANBNK", name: "Bandhan Bank", sector: "Bank", market: "india", base: 164 },
  { ticker: "BANKBARODA", name: "Bank of Baroda", sector: "PSU Bank", market: "india", base: 246 },
  { ticker: "BANKINDIA", name: "Bank of India", sector: "PSU Bank", market: "india", base: 108 },
  { ticker: "PNB", name: "Punjab National Bank", sector: "PSU Bank", market: "india", base: 103 },
  { ticker: "CANBK", name: "Canara Bank", sector: "PSU Bank", market: "india", base: 101 },
  { ticker: "UNIONBANK", name: "Union Bank of India", sector: "PSU Bank", market: "india", base: 119 },
  { ticker: "BAJFINANCE", name: "Bajaj Finance", sector: "NBFC", market: "india", base: 7020 },
  { ticker: "BAJAJFINSV", name: "Bajaj Finserv", sector: "NBFC", market: "india", base: 1642 },
  { ticker: "CHOLAFIN", name: "Cholamandalam Inv", sector: "NBFC", market: "india", base: 1288 },
  { ticker: "ABCAPITAL", name: "Aditya Birla Capital", sector: "NBFC", market: "india", base: 194 },
  { ticker: "MUTHOOTFIN", name: "Muthoot Finance", sector: "NBFC", market: "india", base: 1986 },
  { ticker: "SHRIRAMFIN", name: "Shriram Finance", sector: "NBFC", market: "india", base: 2985 },
  { ticker: "BSE", name: "BSE Limited", sector: "Cap Mkts", market: "india", base: 5412 },
  { ticker: "CDSL", name: "CDSL India", sector: "Cap Mkts", market: "india", base: 1695 },
  { ticker: "CAMS", name: "CAMS Services", sector: "Cap Mkts", market: "india", base: 4690 },
  { ticker: "ANGELONE", name: "Angel One Limited", sector: "Cap Mkts", market: "india", base: 2980 },
  { ticker: "360ONE", name: "360 ONE WAM", sector: "Cap Mkts", market: "india", base: 1125 },
  { ticker: "HDFCAMC", name: "HDFC AMC", sector: "Cap Mkts", market: "india", base: 4320 },
  { ticker: "KFINTECH", name: "KFin Technologies", sector: "Cap Mkts", market: "india", base: 1194 },
  { ticker: "MCX", name: "Multi Commodity Exchange", sector: "Cap Mkts", market: "india", base: 6280 },
  { ticker: "WIPRO", name: "Wipro Limited", sector: "IT", market: "india", base: 562 },
  { ticker: "HCLTECH", name: "HCL Technologies", sector: "IT", market: "india", base: 1918 },
  { ticker: "TECHM", name: "Tech Mahindra", sector: "IT", market: "india", base: 1744 },
  { ticker: "COFORGE", name: "Coforge Limited", sector: "IT", market: "india", base: 8940 },
  { ticker: "LTIM", name: "LTIMindtree", sector: "IT", market: "india", base: 6120 },
  { ticker: "PERSISTENT", name: "Persistent Systems", sector: "IT", market: "india", base: 6215 },
  { ticker: "TATAELXSI", name: "Tata Elxsi", sector: "IT", market: "india", base: 6910 },
  { ticker: "KPITTECH", name: "KPIT Technologies", sector: "IT", market: "india", base: 1422 },
  { ticker: "PATANJALI", name: "Patanjali Foods", sector: "FMCG", market: "india", base: 1842 },
  { ticker: "ITC", name: "ITC Limited", sector: "FMCG", market: "india", base: 472 },
  { ticker: "HINDUNILVR", name: "Hindustan Unilever", sector: "FMCG", market: "india", base: 2412 },
  { ticker: "BRITANNIA", name: "Britannia Industries", sector: "FMCG", market: "india", base: 4920 },
  { ticker: "NESTLEIND", name: "Nestle India", sector: "FMCG", market: "india", base: 2264 },
  { ticker: "COLPAL", name: "Colgate Palmolive", sector: "FMCG", market: "india", base: 2810 },
  { ticker: "TATACONSUM", name: "Tata Consumer", sector: "FMCG", market: "india", base: 942 },
  { ticker: "DABUR", name: "Dabur India", sector: "FMCG", market: "india", base: 518 },
  { ticker: "GODREJCP", name: "Godrej Consumer", sector: "FMCG", market: "india", base: 1126 },
  { ticker: "MARUTI", name: "Maruti Suzuki", sector: "Auto", market: "india", base: 11420 },
  { ticker: "TATAMOTORS", name: "Tata Motors", sector: "Auto", market: "india", base: 794 },
  { ticker: "M&M", name: "Mahindra & Mahindra", sector: "Auto", market: "india", base: 3042 },
  { ticker: "BAJAJ-AUTO", name: "Bajaj Auto", sector: "Auto", market: "india", base: 9120 },
  { ticker: "HEROMOTOCO", name: "Hero MotoCorp", sector: "Auto", market: "india", base: 4410 },
  { ticker: "TVSMOTOR", name: "TVS Motor", sector: "Auto", market: "india", base: 2490 },
  { ticker: "EICHERMOT", name: "Eicher Motors", sector: "Auto", market: "india", base: 4865 },
  { ticker: "ASHOKLEY", name: "Ashok Leyland", sector: "Auto", market: "india", base: 228 },
  { ticker: "BHARATFORG", name: "Bharat Forge", sector: "Auto", market: "india", base: 1318 },
  { ticker: "SUNPHARMA", name: "Sun Pharma", sector: "Pharma", market: "india", base: 1848 },
  { ticker: "CIPLA", name: "Cipla Limited", sector: "Pharma", market: "india", base: 1492 },
  { ticker: "DRREDDY", name: "Dr Reddys Labs", sector: "Pharma", market: "india", base: 1274 },
  { ticker: "DIVISLAB", name: "Divis Labs", sector: "Pharma", market: "india", base: 5890 },
  { ticker: "APOLLOHOSP", name: "Apollo Hospitals", sector: "Pharma", market: "india", base: 7190 },
  { ticker: "ALKEM", name: "Alkem Labs", sector: "Pharma", market: "india", base: 5510 },
  { ticker: "AUROPHARMA", name: "Aurobindo Pharma", sector: "Pharma", market: "india", base: 1265 },
  { ticker: "BIOCON", name: "Biocon Limited", sector: "Pharma", market: "india", base: 346 },
  { ticker: "LUPIN", name: "Lupin Limited", sector: "Pharma", market: "india", base: 2145 },
  { ticker: "BEL", name: "Bharat Electronics", sector: "Defence", market: "india", base: 306 },
  { ticker: "HAL", name: "Hindustan Aeronautics", sector: "Defence", market: "india", base: 4380 },
  { ticker: "BDL", name: "Bharat Dynamics", sector: "Defence", market: "india", base: 1245 },
  { ticker: "COCHINSHIP", name: "Cochin Shipyard", sector: "Defence", market: "india", base: 1580 },
  { ticker: "MAZDOCK", name: "Mazagon Dock", sector: "Defence", market: "india", base: 2440 },
  { ticker: "TATASTEEL", name: "Tata Steel", sector: "Metal", market: "india", base: 148 },
  { ticker: "JSWSTEEL", name: "JSW Steel", sector: "Metal", market: "india", base: 964 },
  { ticker: "HINDALCO", name: "Hindalco Industries", sector: "Metal", market: "india", base: 642 },
  { ticker: "VEDL", name: "Vedanta Limited", sector: "Metal", market: "india", base: 474 },
  { ticker: "ADANIENT", name: "Adani Enterprises", sector: "Metal", market: "india", base: 2515 },
  { ticker: "NATIONALUM", name: "National Aluminium", sector: "Metal", market: "india", base: 224 },
  { ticker: "BPCL", name: "Bharat Petroleum", sector: "Oil & Gas", market: "india", base: 298 },
  { ticker: "COALINDIA", name: "Coal India", sector: "Oil & Gas", market: "india", base: 404 },
  { ticker: "ONGC", name: "ONGC Limited", sector: "Oil & Gas", market: "india", base: 252 },
  { ticker: "NTPC", name: "NTPC Limited", sector: "Power", market: "india", base: 348 },
  { ticker: "POWERGRID", name: "Power Grid Corp", sector: "Power", market: "india", base: 326 },
  { ticker: "TATAPOWER", name: "Tata Power", sector: "Power", market: "india", base: 416 },
  { ticker: "ADANIPOWER", name: "Adani Power", sector: "Power", market: "india", base: 542 },
  { ticker: "ADANIGREEN", name: "Adani Green Energy", sector: "Power", market: "india", base: 1120 },
  { ticker: "IREDA", name: "IREDA Limited", sector: "Power", market: "india", base: 214 },
  { ticker: "ABB", name: "ABB India", sector: "Cap Goods", market: "india", base: 7240 },
  { ticker: "SIEMENS", name: "Siemens India", sector: "Cap Goods", market: "india", base: 6910 },
  { ticker: "CGPOWER", name: "CG Power", sector: "Cap Goods", market: "india", base: 722 },
  { ticker: "BHEL", name: "BHEL India", sector: "Cap Goods", market: "india", base: 244 },
  { ticker: "LT", name: "Larsen & Toubro", sector: "Cap Goods", market: "india", base: 3690 },
  { ticker: "BHARTIARTL", name: "Bharti Airtel", sector: "Telecom", market: "india", base: 1624 },
  { ticker: "IDEA", name: "Vodafone Idea", sector: "Telecom", market: "india", base: 8.15 },
  { ticker: "ULTRACEMCO", name: "UltraTech Cement", sector: "Cement", market: "india", base: 11520 },
  { ticker: "AMBUJACEM", name: "Ambuja Cements", sector: "Cement", market: "india", base: 554 },
  { ticker: "ADANIPORTS", name: "Adani Ports", sector: "Logistics", market: "india", base: 1236 },
  { ticker: "CONCOR", name: "Container Corp", sector: "Logistics", market: "india", base: 814 },
  { ticker: "DLF", name: "DLF Limited", sector: "Realty", market: "india", base: 862 },
  { ticker: "GODREJPROP", name: "Godrej Properties", sector: "Realty", market: "india", base: 2890 },
  { ticker: "LODHA", name: "Macrotech Developers", sector: "Realty", market: "india", base: 1412 },
  { ticker: "ASIANPAINT", name: "Asian Paints", sector: "Consumer", market: "india", base: 2348 },
  { ticker: "TITAN", name: "Titan Company", sector: "Consumer", market: "india", base: 3418 },
  { ticker: "TRENT", name: "Trent Limited", sector: "Consumer", market: "india", base: 7120 },
  { ticker: "ZOMATO", name: "Zomato Limited", sector: "New-Age", market: "india", base: 284 },
  { ticker: "PAYTM", name: "One97 Paytm", sector: "New-Age", market: "india", base: 985 },
  { ticker: "SWIGGY", name: "Swiggy Limited", sector: "New-Age", market: "india", base: 562 },
  // India Nifty Next 50, Insurance, Chem & Midcap Leaders (+34)
  { ticker: "PIDILITIND", name: "Pidilite Industries", sector: "Chemicals", market: "india", base: 3020 },
  { ticker: "DMART", name: "Avenue Supermarts", sector: "Consumer", market: "india", base: 3680 },
  { ticker: "VBL", name: "Varun Beverages", sector: "FMCG", market: "india", base: 615 },
  { ticker: "SRF", name: "SRF Limited", sector: "Chemicals", market: "india", base: 2310 },
  { ticker: "PIIND", name: "PI Industries", sector: "Chemicals", market: "india", base: 4045 },
  { ticker: "INDIGO", name: "InterGlobe Aviation", sector: "Logistics", market: "india", base: 4390 },
  { ticker: "IRCTC", name: "IRCTC Limited", sector: "Consumer", market: "india", base: 812 },
  { ticker: "NAUKRI", name: "Info Edge India", sector: "New-Age", market: "india", base: 8420 },
  { ticker: "HAVELLS", name: "Havells India", sector: "Cap Goods", market: "india", base: 1690 },
  { ticker: "VOLTAS", name: "Voltas Limited", sector: "Consumer", market: "india", base: 1715 },
  { ticker: "PAGEIND", name: "Page Industries", sector: "Consumer", market: "india", base: 45200 },
  { ticker: "BERGEPAINT", name: "Berger Paints", sector: "Consumer", market: "india", base: 492 },
  { ticker: "SBILIFE", name: "SBI Life Insurance", sector: "Insurance", market: "india", base: 1445 },
  { ticker: "HDFCLIFE", name: "HDFC Life Insurance", sector: "Insurance", market: "india", base: 632 },
  { ticker: "ICICIPRULI", name: "ICICI Prudential Life", sector: "Insurance", market: "india", base: 668 },
  { ticker: "ICICIGI", name: "ICICI Lombard GI", sector: "Insurance", market: "india", base: 1920 },
  { ticker: "SBICARD", name: "SBI Cards", sector: "NBFC", market: "india", base: 718 },
  { ticker: "LICI", name: "LIC of India", sector: "Insurance", market: "india", base: 924 },
  { ticker: "JIOFIN", name: "Jio Financial Services", sector: "NBFC", market: "india", base: 318 },
  { ticker: "TORNTPHARM", name: "Torrent Pharma", sector: "Pharma", market: "india", base: 3340 },
  { ticker: "MAXHEALTH", name: "Max Healthcare", sector: "Pharma", market: "india", base: 1120 },
  { ticker: "ZYDUSLIFE", name: "Zydus Lifesciences", sector: "Pharma", market: "india", base: 985 },
  { ticker: "GAIL", name: "GAIL India", sector: "Oil & Gas", market: "india", base: 198 },
  { ticker: "IOC", name: "Indian Oil Corp", sector: "Oil & Gas", market: "india", base: 142 },
  { ticker: "HINDPETRO", name: "HPCL India", sector: "Oil & Gas", market: "india", base: 392 },
  { ticker: "PFC", name: "Power Finance Corp", sector: "NBFC", market: "india", base: 468 },
  { ticker: "RECLTD", name: "REC Limited", sector: "NBFC", market: "india", base: 526 },
  { ticker: "MOTHERSON", name: "Samvardhana Motherson", sector: "Auto", market: "india", base: 162 },
  { ticker: "CUMMINSIND", name: "Cummins India", sector: "Cap Goods", market: "india", base: 3480 },
  { ticker: "POLYCAB", name: "Polycab India", sector: "Cap Goods", market: "india", base: 7120 },
  { ticker: "INDHOTEL", name: "Indian Hotels Co", sector: "Consumer", market: "india", base: 842 },
  { ticker: "NMDC", name: "NMDC Limited", sector: "Metal", market: "india", base: 222 },
  { ticker: "SAIL", name: "Steel Authority India", sector: "Metal", market: "india", base: 119 },
  { ticker: "GRASIM", name: "Grasim Industries", sector: "Cement", market: "india", base: 2610 },
  // US Equities (30)
  { ticker: "NVDA", name: "NVIDIA Corp", sector: "US Tech", market: "us", base: 142.4, optionsLiquid: true },
  { ticker: "AAPL", name: "Apple Inc", sector: "US Tech", market: "us", base: 238.1, optionsLiquid: true },
  { ticker: "MSFT", name: "Microsoft Corp", sector: "US Tech", market: "us", base: 446.8, optionsLiquid: true },
  { ticker: "META", name: "Meta Platforms", sector: "US Tech", market: "us", base: 618.2, optionsLiquid: true },
  { ticker: "AMZN", name: "Amazon.com Inc", sector: "US Tech", market: "us", base: 229.4, optionsLiquid: true },
  { ticker: "GOOGL", name: "Alphabet Inc", sector: "US Tech", market: "us", base: 194.6, optionsLiquid: true },
  { ticker: "TSLA", name: "Tesla Inc", sector: "US Auto", market: "us", base: 432.9, optionsLiquid: true },
  { ticker: "AMD", name: "Advanced Micro Devices", sector: "US Tech", market: "us", base: 134.7, optionsLiquid: true },
  { ticker: "PLTR", name: "Palantir Tech", sector: "US Tech", market: "us", base: 79.4, optionsLiquid: true },
  { ticker: "AVGO", name: "Broadcom Inc", sector: "US Tech", market: "us", base: 224.0, optionsLiquid: true },
  { ticker: "NFLX", name: "Netflix Inc", sector: "US Media", market: "us", base: 912.0, optionsLiquid: true },
  { ticker: "ORCL", name: "Oracle Corp", sector: "US Tech", market: "us", base: 174.0, optionsLiquid: true },
  { ticker: "CRM", name: "Salesforce Inc", sector: "US Tech", market: "us", base: 344.0, optionsLiquid: true },
  { ticker: "INTC", name: "Intel Corp", sector: "US Tech", market: "us", base: 21.4, optionsLiquid: true },
  { ticker: "MU", name: "Micron Technology", sector: "US Tech", market: "us", base: 102.5, optionsLiquid: true },
  { ticker: "ARM", name: "Arm Holdings", sector: "US Tech", market: "us", base: 146.0, optionsLiquid: true },
  { ticker: "COIN", name: "Coinbase Global", sector: "US Finance", market: "us", base: 298.0, optionsLiquid: true },
  { ticker: "MSTR", name: "MicroStrategy Inc", sector: "US Tech", market: "us", base: 382.0, optionsLiquid: true },
  { ticker: "UBER", name: "Uber Technologies", sector: "US Tech", market: "us", base: 64.2, optionsLiquid: true },
  { ticker: "LLY", name: "Eli Lilly & Co", sector: "US Pharma", market: "us", base: 785.0, optionsLiquid: true },
  { ticker: "UNH", name: "UnitedHealth Group", sector: "US Pharma", market: "us", base: 518.0, optionsLiquid: true },
  { ticker: "V", name: "Visa Inc", sector: "US Finance", market: "us", base: 318.0, optionsLiquid: true },
  { ticker: "MA", name: "Mastercard Inc", sector: "US Finance", market: "us", base: 528.0, optionsLiquid: true },
  { ticker: "COST", name: "Costco Wholesale", sector: "US Retail", market: "us", base: 942.0, optionsLiquid: true },
  { ticker: "WMT", name: "Walmart Inc", sector: "US Retail", market: "us", base: 93.4, optionsLiquid: true },
  { ticker: "DIS", name: "Walt Disney Co", sector: "US Media", market: "us", base: 112.0, optionsLiquid: true },
  { ticker: "BA", name: "Boeing Co", sector: "US Aero", market: "us", base: 174.5, optionsLiquid: true },
  { ticker: "XOM", name: "Exxon Mobil Corp", sector: "US Energy", market: "us", base: 109.2, optionsLiquid: true },
  { ticker: "BRK-B", name: "Berkshire Hathaway B", sector: "US Finance", market: "us", base: 454.0, optionsLiquid: true },
  { ticker: "SPY", name: "SPDR S&P 500 ETF", sector: "US ETF", market: "us", base: 604.2, assetClass: "etf", optionsLiquid: true },
  { ticker: "QQQ", name: "Invesco QQQ Trust", sector: "US ETF", market: "us", base: 526.8, assetClass: "etf", optionsLiquid: true },
  { ticker: "IWM", name: "iShares Russell 2000 ETF", sector: "US ETF", market: "us", base: 224.5, assetClass: "etf", optionsLiquid: true },
  { ticker: "VOO", name: "Vanguard S&P 500 ETF", sector: "US ETF", market: "us", base: 554.0, assetClass: "etf", optionsLiquid: true },
  { ticker: "VTI", name: "Vanguard Total Stock ETF", sector: "US ETF", market: "us", base: 294.0, assetClass: "etf", optionsLiquid: true },
  { ticker: "SCHD", name: "Schwab US Dividend ETF", sector: "US ETF", market: "us", base: 28.4, assetClass: "etf", optionsLiquid: true },
  { ticker: "XLK", name: "Technology Select Sector ETF", sector: "US ETF", market: "us", base: 236.0, assetClass: "etf", optionsLiquid: true },
  { ticker: "XLF", name: "Financial Select Sector ETF", sector: "US ETF", market: "us", base: 48.5, assetClass: "etf", optionsLiquid: true },
  { ticker: "XLE", name: "Energy Select Sector ETF", sector: "US ETF", market: "us", base: 88.0, assetClass: "etf", optionsLiquid: true },
  { ticker: "TLT", name: "iShares 20+ Yr Treasury Bond", sector: "Bonds ETF", market: "us", base: 90.2, assetClass: "etf", optionsLiquid: true },
  { ticker: "GLD", name: "SPDR Gold Shares ETF", sector: "Gold ETF", market: "us", base: 244.0, assetClass: "etf", optionsLiquid: true },
  { ticker: "SLV", name: "iShares Silver Trust ETF", sector: "Gold ETF", market: "us", base: 28.2, assetClass: "etf", optionsLiquid: true },
  { ticker: "SMH", name: "VanEck Semiconductor ETF", sector: "US ETF", market: "us", base: 248.0, assetClass: "etf", optionsLiquid: true },
  { ticker: "SOXX", name: "iShares Semiconductor ETF", sector: "US ETF", market: "us", base: 218.0, assetClass: "etf", optionsLiquid: true },
  { ticker: "ARKK", name: "ARK Innovation ETF", sector: "US ETF", market: "us", base: 56.5, assetClass: "etf", optionsLiquid: true },
  // India ETFs (12)
  { ticker: "NIFTYBEES", name: "Nippon India Nifty 50 ETF", sector: "IN ETF", market: "india", base: 268.0, assetClass: "etf" },
  { ticker: "SETFNIF50", name: "SBI Nifty 50 ETF", sector: "IN ETF", market: "india", base: 256.0, assetClass: "etf" },
  { ticker: "BANKBEES", name: "Nippon India Bank ETF", sector: "IN ETF", market: "india", base: 540.0, assetClass: "etf" },
  { ticker: "JUNIORBEES", name: "Nippon India Nifty Next 50", sector: "IN ETF", market: "india", base: 685.0, assetClass: "etf" },
  { ticker: "MID150BEES", name: "Nippon Midcap 150 ETF", sector: "IN ETF", market: "india", base: 212.0, assetClass: "etf" },
  { ticker: "GOLDBEES", name: "Nippon India Gold ETF", sector: "Gold ETF", market: "india", base: 65.0, assetClass: "etf" },
  { ticker: "SILVERBEES", name: "Nippon India Silver ETF", sector: "Gold ETF", market: "india", base: 88.0, assetClass: "etf" },
  { ticker: "ITBEES", name: "Nippon India IT ETF", sector: "IN ETF", market: "india", base: 44.0, assetClass: "etf" },
  { ticker: "PHARMABEES", name: "Nippon India Pharma ETF", sector: "IN ETF", market: "india", base: 22.8, assetClass: "etf" },
  { ticker: "AUTOBEES", name: "Nippon India Auto ETF", sector: "IN ETF", market: "india", base: 242.0, assetClass: "etf" },
  { ticker: "MOM100", name: "Motilal Nifty Midcap 100 ETF", sector: "IN ETF", market: "india", base: 61.5, assetClass: "etf" },
  { ticker: "MON100", name: "Motilal Nasdaq 100 ETF", sector: "IN ETF", market: "india", base: 186.0, assetClass: "etf" },
  { ticker: "LIQUIDBEES", name: "Nippon Liquid ETF (Cash)", sector: "Bonds ETF", market: "india", base: 1000.0, assetClass: "etf" },
  { ticker: "JPM", name: "JPMorgan Chase", sector: "US Bank", market: "us", base: 244.5, optionsLiquid: true },
  // Crypto (20)
  { ticker: "BTCUSDT", name: "Bitcoin / USDT", sector: "Crypto L1", market: "crypto", base: 96420 },
  { ticker: "ETHUSDT", name: "Ethereum / USDT", sector: "Crypto L1", market: "crypto", base: 3480 },
  { ticker: "SOLUSDT", name: "Solana / USDT", sector: "Crypto L1", market: "crypto", base: 214.6 },
  { ticker: "BNBUSDT", name: "BNB / USDT", sector: "Crypto L1", market: "crypto", base: 698.4 },
  { ticker: "XRPUSDT", name: "Ripple / USDT", sector: "Crypto Pay", market: "crypto", base: 2.38 },
  { ticker: "ADAUSDT", name: "Cardano / USDT", sector: "Crypto L1", market: "crypto", base: 0.96 },
  { ticker: "AVAXUSDT", name: "Avalanche / USDT", sector: "Crypto L1", market: "crypto", base: 44.2 },
  { ticker: "LINKUSDT", name: "Chainlink / USDT", sector: "Crypto DeFi", market: "crypto", base: 25.4 },
  { ticker: "SUIUSDT", name: "Sui / USDT", sector: "Crypto L1", market: "crypto", base: 4.52 },
  { ticker: "TONUSDT", name: "Toncoin / USDT", sector: "Crypto L1", market: "crypto", base: 5.84 },
  { ticker: "TRXUSDT", name: "TRON / USDT", sector: "Crypto L1", market: "crypto", base: 0.26 },
  { ticker: "DOTUSDT", name: "Polkadot / USDT", sector: "Crypto L1", market: "crypto", base: 7.92 },
  { ticker: "NEARUSDT", name: "NEAR Protocol / USDT", sector: "Crypto AI", market: "crypto", base: 5.65 },
  { ticker: "APTUSDT", name: "Aptos / USDT", sector: "Crypto L1", market: "crypto", base: 11.4 },
  { ticker: "UNIUSDT", name: "Uniswap / USDT", sector: "Crypto DeFi", market: "crypto", base: 14.2 },
  { ticker: "AAVEUSDT", name: "Aave / USDT", sector: "Crypto DeFi", market: "crypto", base: 342.0 },
  { ticker: "OPUSDT", name: "Optimism / USDT", sector: "Crypto L2", market: "crypto", base: 2.18 },
  { ticker: "DOGEUSDT", name: "Dogecoin / USDT", sector: "Crypto Meme", market: "crypto", base: 0.34 },
  { ticker: "PEPEUSDT", name: "Pepe / USDT", sector: "Crypto Meme", market: "crypto", base: 0.000019 },
  { ticker: "ARBUSDT", name: "Arbitrum / USDT", sector: "Crypto L2", market: "crypto", base: 0.94 },
];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

function buildRow(item: SeedItem): StockFlowRow {
  const rand = rng(hashSeed(item.ticker + "2026-12-19"));
  const prefix = item.market === "india" ? "NSE" : item.market === "us" ? "US" : "CRYPTO";
  const symbol = `${prefix}:${item.ticker}`;
  const currency = item.market === "india" ? "₹" : "$";

  // Skewed realistic intraday % distribution (-6.5% .. +6.8%)
  const rawMove = (rand() - 0.52) * 11.0;
  const chgPct = r2(Math.max(-6.8, Math.min(6.9, rawMove + (rand() - 0.5) * 1.4)));
  const isBull = chgPct >= 0;
  const ltp = r2(item.base * (1 + chgPct / 100));
  const chgAbs = r2(ltp - item.base);

  const vwap = r2(item.base * (1 + (chgPct * 0.42 + (rand() - 0.5) * 0.6) / 100));
  const poc = r2(item.base * (1 + (chgPct * 0.35 + (rand() - 0.5) * 0.8) / 100));
  const buyPct = Math.round(Math.max(24, Math.min(78, 50 + chgPct * 3.1 + (rand() - 0.5) * 12)));
  const cvdCr = r2((isBull ? 1 : -1) * (2 + Math.abs(chgPct) * 6.5 + rand() * 14) * (rand() > 0.14 ? 1 : -0.35));
  const imbPct = Math.round(Math.max(-85, Math.min(85, chgPct * 9.5 + (rand() - 0.5) * 24)));
  const oiChgPct = r2((rand() - 0.4) * 7.5);

  const signals = {
    vwap: isBull ? ltp > vwap : ltp < vwap,
    poc: isBull ? ltp > poc : ltp < poc,
    buy: isBull ? buyPct > 50 : buyPct < 50,
    cvd: isBull ? cvdCr > 0 : cvdCr < 0,
    imb: isBull ? imbPct > 0 : imbPct < 0,
  };
  const agree = Object.values(signals).filter(Boolean).length;
  const side: "BULL" | "BEAR" | "FLAT" = chgPct > 0.05 ? "BULL" : chgPct < -0.05 ? "BEAR" : "FLAT";

  const buildup = isBull
    ? oiChgPct >= 0
      ? "LONG BUILD-UP"
      : "SHORT COVERING"
    : oiChgPct >= 0
    ? "SHORT BUILD-UP"
    : "LONG UNWINDING";

  const obSpread = Math.max(ltp * 0.004, ltp * (0.004 + rand() * 0.006));
  const obMid = isBull ? ltp * (0.988 - rand() * 0.012) : ltp * (1.012 + rand() * 0.012);
  const obBot = r2(obMid - obSpread / 2);
  const obTop = r2(obMid + obSpread / 2);
  const distToOb = isBull ? Math.max(0, (ltp - obTop) / ltp) : Math.max(0, (obBot - ltp) / ltp);
  const obStatus: ObStatus = distToOb < 0.004 ? "IN_ZONE" : distToOb < 0.016 ? "RETESTED_HELD" : "UNTESTED";

  const s1 = r2(isBull ? obBot * 0.994 : ltp * 0.982);
  const r1 = r2(isBull ? ltp * 1.014 : obTop * 1.006);
  const r2Lvl = r2(isBull ? ltp * 1.032 : ltp * 0.962);
  const riskDist = Math.max(ltp * 0.003, Math.abs(ltp - (isBull ? obBot : obTop)));
  const rewardDist = Math.abs((isBull ? r2Lvl : s1) - ltp);
  const rr = r2(Math.min(14.0, Math.max(1.1, rewardDist / riskDist)));

  const strengthScore = Math.min(
    99,
    Math.max(18, Math.round(agree * 9 + Math.abs(chgPct) * 5.2 + Math.abs(imbPct) * 0.22 + rand() * 14))
  );
  const proxBonus = obStatus === "IN_ZONE" ? 18 : obStatus === "RETESTED_HELD" ? 12 : 4;
  const setupScore = Math.min(99, Math.max(20, Math.round(strengthScore * 0.62 + Math.abs(chgPct) * 3.1 + proxBonus)));

  // 28-point intraday sparkline trending realistically from base -> ltp
  const spark: number[] = [];
  let p = item.base;
  for (let i = 0; i < 28; i++) {
    const target = item.base + (ltp - item.base) * ((i + 1) / 28);
    p = p + (target - p) * 0.55 + (rand() - 0.5) * item.base * 0.007;
    spark.push(r2(p));
  }
  spark[27] = ltp;

  return {
    symbol,
    ticker: item.ticker,
    name: item.name,
    market: item.market,
    sector: item.sector,
    assetClass: item.assetClass ?? (item.market === "crypto" ? "crypto" : "stock"),
    optionsLiquid: Boolean(item.optionsLiquid),
    currency,
    ltp,
    chgPct,
    chgAbs,
    vwap,
    poc,
    buyPct,
    cvdCr,
    imbPct,
    oiChgPct,
    buildup,
    signals,
    agree,
    side,
    strengthScore,
    setupScore,
    obBot,
    obTop,
    obStatus,
    s1,
    s2: r2(s1 * 0.985),
    r1,
    r2: r2Lvl,
    riskPct: r2((Math.abs(ltp - (isBull ? obBot : obTop)) / Math.max(1e-6, ltp)) * 100),
    rr,
    spark,
    miniCandles: [],
    volumeProfile: [],
    isLive: false,
    dataTier: "SAMPLE",
    dayOpen: spark[0] ?? ltp,
    dayHigh: Math.max(...spark, ltp),
    dayLow: Math.min(...spark, ltp),
    volume: 0,
    relVol: 1,
    rsi14: isBull ? 58 : 42,
    atr14: r2(ltp * 0.012),
    rank: 0,
    rankSide: 0,
    rankPct: 0,
  };
}

function pickHeroWithSectorCap(sorted: StockFlowRow[], count = 3): StockFlowRow[] {
  const picked: StockFlowRow[] = [];
  const sectorCounts: Record<string, number> = {};
  for (const r of sorted) {
    if (picked.length >= count) break;
    const sc = sectorCounts[r.sector] ?? 0;
    if (sc >= 2) continue;
    picked.push(r);
    sectorCounts[r.sector] = sc + 1;
  }
  return picked;
}

export function getUniversePayload(opts?: {
  market?: string;
  sector?: string;
  side?: string;
  sort?: SortMode;
  q?: string;
}): UniversePayload {
  const allRows = RAW_UNIVERSE.map(buildRow);

  // Market & search filter for breadth
  const marketFilter = opts?.market && opts.market !== "all" ? opts.market : null;
  const scoped = marketFilter ? allRows.filter((r) => r.market === marketFilter) : allRows;

  // Sector aggregation across scoped market
  const secMap = new Map<string, { sum: number; count: number }>();
  for (const r of scoped) {
    const prev = secMap.get(r.sector) ?? { sum: 0, count: 0 };
    secMap.set(r.sector, { sum: prev.sum + r.chgPct, count: prev.count + 1 });
  }
  const sectors = Array.from(secMap.entries())
    .map(([sector, v]) => ({ sector, count: v.count, avgChgPct: r2(v.sum / v.count) }))
    .sort((a, b) => b.avgChgPct - a.avgChgPct);

  const sectorFilter = opts?.sector && opts.sector !== "all" ? opts.sector : null;
  const q = (opts?.q ?? "").trim().toLowerCase();
  const filtered = scoped.filter((r) => {
    if (sectorFilter && r.sector !== sectorFilter) return false;
    if (q && !r.ticker.toLowerCase().includes(q) && !r.name.toLowerCase().includes(q) && !r.sector.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const sortMode: SortMode = opts?.sort ?? "MAX_GAINS";
  const cmp = (a: StockFlowRow, b: StockFlowRow): number => {
    if (sortMode === "SETUP_SCORE") {
      return b.setupScore - a.setupScore || b.agree - a.agree || b.strengthScore - a.strengthScore;
    }
    if (sortMode === "FLOW_SCORE") {
      return b.agree - a.agree || b.strengthScore - a.strengthScore || Math.abs(b.chgPct) - Math.abs(a.chgPct);
    }
    return Math.abs(b.chgPct) - Math.abs(a.chgPct) || b.strengthScore - a.strengthScore;
  };

  const bulls = filtered.filter((r) => r.side === "BULL").sort(cmp);
  const bears = filtered.filter((r) => r.side === "BEAR").sort(cmp);

  bulls.forEach((r, idx) => {
    r.rankSide = idx + 1;
    r.rank = idx + 1;
    r.rankPct = r2(((bulls.length - idx) / Math.max(1, bulls.length)) * 100);
  });
  bears.forEach((r, idx) => {
    r.rankSide = idx + 1;
    r.rank = idx + 1;
    r.rankPct = r2(((bears.length - idx) / Math.max(1, bears.length)) * 100);
  });

  const heroBull = pickHeroWithSectorCap(bulls, 3);
  const heroBear = pickHeroWithSectorCap(bears, 3);
  const heroIds = new Set([...heroBull, ...heroBear].map((r) => r.symbol));

  const mosaicBull = bulls.filter((r) => !heroIds.has(r.symbol)).slice(0, 32);
  const mosaicBear = bears.filter((r) => !heroIds.has(r.symbol)).slice(0, 32);

  const sideFilter = opts?.side && opts.side !== "all" ? opts.side : null;
  const rows =
    sideFilter === "bull" ? bulls : sideFilter === "bear" ? bears : [...filtered].sort(cmp);

  const bullCount = scoped.filter((r) => r.side === "BULL").length;
  const bearCount = scoped.filter((r) => r.side === "BEAR").length;

  // Deterministic breadth curves
  const topBull = bulls[0]?.spark ?? Array(28).fill(100);
  const topBear = bears[0]?.spark ?? Array(28).fill(100);
  const norm = (arr: number[], sign: number) =>
    arr.map((v) => r2(((v - arr[0]) / Math.max(1e-6, arr[0])) * 100 * (sign >= 0 ? 1 : 1)));

  return {
    source: "SAMPLE",
    liveCount: 0,
    totalCount: scoped.length,
    bullCount,
    bearCount,
    sectors,
    heroBull,
    heroBear,
    mosaicBull,
    mosaicBear,
    rows,
    breadthBullPath: norm(topBull, 1),
    breadthBearPath: norm(topBear, -1),
  };
}
