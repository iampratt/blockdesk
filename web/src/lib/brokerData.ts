// Reference Broker Catalog: Mutual Funds (Coin/Groww style), IPOs, Bonds/T-Bills/SGBs, Commodities & FX.
// Explicitly labeled research/indicative — connect a live broker API (Zerodha/OpenAlgo/Upstox) for real-time NAV/orderbooks.

export type MfCategory =
  | "All"
  | "Large Cap"
  | "Flexi Cap"
  | "Mid Cap"
  | "Small Cap"
  | "Index"
  | "ELSS"
  | "Hybrid"
  | "Debt / Liquid"
  | "Gold / Intl";

export interface MutualFundItem {
  id: string;
  name: string;
  amc: string;
  category: Exclude<MfCategory, "All">;
  plan: "Direct · Growth";
  risk: "Low" | "Moderate" | "High" | "Very High";
  cagr1y: number;
  cagr3y: number;
  cagr5y: number;
  expenseRatio: number;
  exitLoad: string;
  aumCr: number;
  minSip: number;
  nav: number;
  rating: number; // 1-5 stars
  fundManager: string;
  topHoldings: string[];
  benchmark: string;
}

export const MUTUAL_FUNDS: MutualFundItem[] = [
  { id: "ppfas-flexi", name: "Parag Parikh Flexi Cap Fund", amc: "PPFAS", category: "Flexi Cap", plan: "Direct · Growth", risk: "Very High", cagr1y: 22.4, cagr3y: 19.8, cagr5y: 23.1, expenseRatio: 0.63, exitLoad: "2% <1Y, 1% <2Y", aumCr: 84620, minSip: 1000, nav: 86.42, rating: 5, fundManager: "Rajeev Thakkar", topHoldings: ["HDFC Bank", "Bajaj Holdings", "Alphabet", "Microsoft", "Coal India"], benchmark: "NIFTY 500 TRI" },
  { id: "hdfc-flexi", name: "HDFC Flexi Cap Fund", amc: "HDFC MF", category: "Flexi Cap", plan: "Direct · Growth", risk: "Very High", cagr1y: 24.8, cagr3y: 21.5, cagr5y: 24.4, expenseRatio: 0.72, exitLoad: "1% <1Y", aumCr: 66400, minSip: 100, nav: 1982.5, rating: 5, fundManager: "Roshi Jain", topHoldings: ["ICICI Bank", "HDFC Bank", "Axis Bank", "SBI", "Infosys"], benchmark: "NIFTY 500 TRI" },
  { id: "uti-nifty50", name: "UTI Nifty 50 Index Fund", amc: "UTI MF", category: "Index", plan: "Direct · Growth", risk: "Very High", cagr1y: 14.2, cagr3y: 13.8, cagr5y: 16.5, expenseRatio: 0.18, exitLoad: "Nil", aumCr: 21500, minSip: 500, nav: 164.3, rating: 5, fundManager: "Sharwan Kumar Goyal", topHoldings: ["HDFC Bank", "Reliance", "ICICI Bank", "Infosys", "TCS"], benchmark: "NIFTY 50 TRI" },
  { id: "navi-nifty50", name: "Navi Nifty 50 Index Fund", amc: "Navi MF", category: "Index", plan: "Direct · Growth", risk: "Very High", cagr1y: 14.3, cagr3y: 13.9, cagr5y: 16.6, expenseRatio: 0.06, exitLoad: "Nil", aumCr: 2840, minSip: 10, nav: 16.12, rating: 4, fundManager: "Aditya Mulki", topHoldings: ["HDFC Bank", "Reliance", "ICICI Bank", "Infosys", "TCS"], benchmark: "NIFTY 50 TRI" },
  { id: "icici-bluechip", name: "ICICI Pru Bluechip Fund", amc: "ICICI Pru", category: "Large Cap", plan: "Direct · Growth", risk: "Very High", cagr1y: 19.6, cagr3y: 17.9, cagr5y: 19.4, expenseRatio: 0.86, exitLoad: "1% <1Y", aumCr: 64200, minSip: 100, nav: 112.4, rating: 5, fundManager: "Anish Tawakley", topHoldings: ["ICICI Bank", "Reliance", "L&T", "HDFC Bank", "Infosys"], benchmark: "NIFTY 100 TRI" },
  { id: "nippon-largecap", name: "Nippon India Large Cap Fund", amc: "Nippon", category: "Large Cap", plan: "Direct · Growth", risk: "Very High", cagr1y: 21.2, cagr3y: 19.4, cagr5y: 21.0, expenseRatio: 0.74, exitLoad: "1% <7D", aumCr: 35800, minSip: 100, nav: 94.8, rating: 5, fundManager: "Sailesh Raj Bhan", topHoldings: ["HDFC Bank", "Reliance", "SBI", "ICICI Bank", "ITC"], benchmark: "BSE 100 TRI" },
  { id: "motilal-midcap", name: "Motilal Oswal Midcap Fund", amc: "Motilal Oswal", category: "Mid Cap", plan: "Direct · Growth", risk: "Very High", cagr1y: 38.4, cagr3y: 29.6, cagr5y: 28.9, expenseRatio: 0.59, exitLoad: "1% <1Y", aumCr: 22900, minSip: 500, nav: 114.6, rating: 5, fundManager: "Niket Shah", topHoldings: ["Persistent", "Coforge", "Kalyan Jewellers", "Trent", "PolyCab"], benchmark: "NIFTY Midcap 150 TRI" },
  { id: "hdfc-midcap", name: "HDFC Mid-Cap Opportunities", amc: "HDFC MF", category: "Mid Cap", plan: "Direct · Growth", risk: "Very High", cagr1y: 28.1, cagr3y: 25.4, cagr5y: 26.8, expenseRatio: 0.75, exitLoad: "1% <1Y", aumCr: 76400, minSip: 100, nav: 198.2, rating: 5, fundManager: "Chirag Setalvad", topHoldings: ["Max Healthcare", "Indian Hotels", "Coforge", "Bharat Electronics", "Persistent"], benchmark: "NIFTY Midcap 150 TRI" },
  { id: "nippon-smallcap", name: "Nippon India Small Cap Fund", amc: "Nippon", category: "Small Cap", plan: "Direct · Growth", risk: "Very High", cagr1y: 26.4, cagr3y: 26.9, cagr5y: 32.1, expenseRatio: 0.68, exitLoad: "1% <1Y", aumCr: 61800, minSip: 100, nav: 186.9, rating: 5, fundManager: "Samir Rachh", topHoldings: ["Tube Inv", "MCX", "HDFC Bank", "Voltamp", "Apar Ind"], benchmark: "NIFTY Smallcap 250 TRI" },
  { id: "quant-smallcap", name: "Quant Small Cap Fund", amc: "Quant MF", category: "Small Cap", plan: "Direct · Growth", risk: "Very High", cagr1y: 21.8, cagr3y: 25.2, cagr5y: 35.4, expenseRatio: 0.64, exitLoad: "1% <1Y", aumCr: 26400, minSip: 1000, nav: 274.3, rating: 4, fundManager: "Sanjeev Sharma", topHoldings: ["Reliance", "Jio Financial", "Aegis Logistics", "RBL Bank", "HFCL"], benchmark: "NIFTY Smallcap 250 TRI" },
  { id: "sbi-smallcap", name: "SBI Small Cap Fund", amc: "SBI MF", category: "Small Cap", plan: "Direct · Growth", risk: "Very High", cagr1y: 22.9, cagr3y: 21.4, cagr5y: 26.2, expenseRatio: 0.72, exitLoad: "1% <1Y", aumCr: 33200, minSip: 500, nav: 194.1, rating: 4, fundManager: "R. Srinivasan", topHoldings: ["Blue Star", "GE Vernova T&D", "Lemon Tree", "SBI", "Kalpataru"], benchmark: "BSE 250 SmallCap" },
  { id: "mirae-elss", name: "Mirae Asset ELSS Tax Saver", amc: "Mirae Asset", category: "ELSS", plan: "Direct · Growth", risk: "Very High", cagr1y: 19.8, cagr3y: 16.9, cagr5y: 20.6, expenseRatio: 0.54, exitLoad: "3Y Lock-in", aumCr: 25400, minSip: 500, nav: 51.2, rating: 5, fundManager: "Neelesh Surana", topHoldings: ["HDFC Bank", "ICICI Bank", "Axis Bank", "Infosys", "Reliance"], benchmark: "NIFTY 500 TRI" },
  { id: "quant-elss", name: "Quant ELSS Tax Saver Fund", amc: "Quant MF", category: "ELSS", plan: "Direct · Growth", risk: "Very High", cagr1y: 18.2, cagr3y: 19.4, cagr5y: 27.9, expenseRatio: 0.71, exitLoad: "3Y Lock-in", aumCr: 10900, minSip: 500, nav: 392.4, rating: 4, fundManager: "Ankit Pande", topHoldings: ["Reliance", "Adani Power", "Samvardhana", "ITC", "SBI"], benchmark: "NIFTY 500 TRI" },
  { id: "icici-eq-debt", name: "ICICI Pru Equity & Debt Fund", amc: "ICICI Pru", category: "Hybrid", plan: "Direct · Growth", risk: "Very High", cagr1y: 20.4, cagr3y: 18.8, cagr5y: 21.5, expenseRatio: 0.96, exitLoad: "1% <1Y", aumCr: 40500, minSip: 100, nav: 412.6, rating: 5, fundManager: "Sankaran Naren", topHoldings: ["NTPC", "ICICI Bank", "Bharti Airtel", "GOI Bonds", "Sun Pharma"], benchmark: "CRISIL Hybrid 35+65" },
  { id: "hdfc-bal-adv", name: "HDFC Balanced Advantage", amc: "HDFC MF", category: "Hybrid", plan: "Direct · Growth", risk: "High", cagr1y: 21.6, cagr3y: 22.1, cagr5y: 23.4, expenseRatio: 0.78, exitLoad: "1% <1Y", aumCr: 94800, minSip: 100, nav: 528.9, rating: 5, fundManager: "Gopal Agrawal", topHoldings: ["SBI", "HDFC Bank", "NTPC", "GOI Sec", "Coal India"], benchmark: "NIFTY 50 Hybrid" },
  { id: "parag-liquid", name: "Parag Parikh Liquid Fund", amc: "PPFAS", category: "Debt / Liquid", plan: "Direct · Growth", risk: "Low", cagr1y: 6.9, cagr3y: 6.3, cagr5y: 5.4, expenseRatio: 0.16, exitLoad: "Graded <7D", aumCr: 2940, minSip: 1000, nav: 1412.3, rating: 5, fundManager: "Raj Mehta", topHoldings: ["91D T-Bill", "182D T-Bill", "TREPS", "AAA CP"], benchmark: "CRISIL Liquid Debt" },
  { id: "icici-short-term", name: "ICICI Pru Short Term Fund", amc: "ICICI Pru", category: "Debt / Liquid", plan: "Direct · Growth", risk: "Moderate", cagr1y: 7.8, cagr3y: 6.8, cagr5y: 6.9, expenseRatio: 0.36, exitLoad: "Nil", aumCr: 19600, minSip: 1000, nav: 62.4, rating: 4, fundManager: "Manish Banthia", topHoldings: ["GOI 2028", "NABARD AAA", "SIDBI AAA", "HDFC Bank CD"], benchmark: "CRISIL Short Duration" },
  { id: "sbi-gold", name: "SBI Gold Direct Plan Growth", amc: "SBI MF", category: "Gold / Intl", plan: "Direct · Growth", risk: "High", cagr1y: 21.4, cagr3y: 16.2, cagr5y: 13.8, expenseRatio: 0.1, exitLoad: "1% <15D", aumCr: 2740, minSip: 500, nav: 26.8, rating: 4, fundManager: "Viral Chhadva", topHoldings: ["SBI Gold ETF", "Cash/TREPS"], benchmark: "Domestic Gold Price" },
  { id: "motilal-nasdaq", name: "Motilal Oswal Nasdaq 100 FoF", amc: "Motilal Oswal", category: "Gold / Intl", plan: "Direct · Growth", risk: "Very High", cagr1y: 29.5, cagr3y: 19.1, cagr5y: 22.8, expenseRatio: 0.24, exitLoad: "1% <15D", aumCr: 5840, minSip: 500, nav: 39.6, rating: 5, fundManager: "Swapnil Mayekar", topHoldings: ["Apple", "NVIDIA", "Microsoft", "Amazon", "Meta"], benchmark: "NASDAQ-100 TRI" },
  { id: "uti-next50", name: "UTI Nifty Next 50 Index Fund", amc: "UTI MF", category: "Index", plan: "Direct · Growth", risk: "Very High", cagr1y: 28.4, cagr3y: 19.6, cagr5y: 21.2, expenseRatio: 0.34, exitLoad: "Nil", aumCr: 4920, minSip: 500, nav: 24.8, rating: 5, fundManager: "Sharwan Kumar Goyal", topHoldings: ["HAL", "BEL", "Trent", "Zomato", "IndiGo"], benchmark: "NIFTY Next 50 TRI" },
  { id: "canara-bluechip", name: "Canara Robeco Bluechip Equity", amc: "Canara Robeco", category: "Large Cap", plan: "Direct · Growth", risk: "Very High", cagr1y: 19.2, cagr3y: 16.4, cagr5y: 19.8, expenseRatio: 0.49, exitLoad: "1% <1Y", aumCr: 15200, minSip: 1000, nav: 66.4, rating: 5, fundManager: "Shridatta Bhandwaldar", topHoldings: ["HDFC Bank", "ICICI Bank", "Infosys", "Reliance", "Bharti Airtel"], benchmark: "BSE 100 TRI" },
  { id: "tata-digital", name: "Tata Digital India Fund", amc: "Tata MF", category: "Large Cap", plan: "Direct · Growth", risk: "Very High", cagr1y: 27.6, cagr3y: 12.8, cagr5y: 26.4, expenseRatio: 0.34, exitLoad: "0.25% <30D", aumCr: 12400, minSip: 150, nav: 52.8, rating: 4, fundManager: "Meeta Shetty", topHoldings: ["Infosys", "TCS", "Tech Mahindra", "HCL Tech", "LTIMindtree"], benchmark: "NIFTY IT TRI" },
  { id: "icici-next50", name: "ICICI Pru Nifty Next 50 Index", amc: "ICICI Pru", category: "Index", plan: "Direct · Growth", risk: "Very High", cagr1y: 28.2, cagr3y: 19.4, cagr5y: 21.0, expenseRatio: 0.31, exitLoad: "Nil", aumCr: 6180, minSip: 100, nav: 61.9, rating: 5, fundManager: "Kayzad Eghlim", topHoldings: ["HAL", "BEL", "Trent", "Zomato", "PFC"], benchmark: "NIFTY Next 50 TRI" },
  { id: "axis-midcap", name: "Axis Midcap Fund", amc: "Axis MF", category: "Mid Cap", plan: "Direct · Growth", risk: "Very High", cagr1y: 25.4, cagr3y: 17.8, cagr5y: 22.9, expenseRatio: 0.54, exitLoad: "1% <12M", aumCr: 30400, minSip: 100, nav: 118.2, rating: 4, fundManager: "Shreyash Devalkar", topHoldings: ["Trent", "Indian Hotels", "Supreme Ind", "Persistent", "Cummins"], benchmark: "BSE Midcap 150" },
];

export interface IpoItem {
  name: string;
  board: "Mainboard" | "SME";
  status: "OPEN" | "UPCOMING" | "LISTED";
  priceBand: string;
  lotSize: number;
  issueSizeCr: number;
  subTimes: string;
  gmpIndicative: string;
  dates: string;
}

export const IPO_CALENDAR: IpoItem[] = [
  { name: "National Tech Infra Ltd", board: "Mainboard", status: "OPEN", priceBand: "₹342–₹360", lotSize: 41, issueSizeCr: 1850, subTimes: "6.4×", gmpIndicative: "+₹48 (+13%)", dates: "18–20 Dec" },
  { name: "Aether Renewable Energy", board: "Mainboard", status: "OPEN", priceBand: "₹510–₹535", lotSize: 28, issueSizeCr: 2400, subTimes: "11.2×", gmpIndicative: "+₹95 (+18%)", dates: "19–23 Dec" },
  { name: "Vanguard MedTech India", board: "Mainboard", status: "UPCOMING", priceBand: "₹680–₹715", lotSize: 21, issueSizeCr: 1200, subTimes: "—", gmpIndicative: "+₹62 (+9%)", dates: "24–27 Dec" },
  { name: "MicroPrecision Robotics", board: "SME", status: "OPEN", priceBand: "₹122–₹128", lotSize: 1000, issueSizeCr: 64, subTimes: "28.5×", gmpIndicative: "+₹34 (+27%)", dates: "18–20 Dec" },
  { name: "Horizon Logistics Grid", board: "Mainboard", status: "UPCOMING", priceBand: "₹210–₹222", lotSize: 67, issueSizeCr: 940, subTimes: "—", gmpIndicative: "TBD", dates: "29–31 Dec" },
  { name: "CloudStack Fintech", board: "Mainboard", status: "LISTED", priceBand: "₹450", lotSize: 33, issueSizeCr: 1620, subTimes: "42.1×", gmpIndicative: "Listed +24%", dates: "Listed 12 Dec" },
  { name: "Deccan BioPharma", board: "Mainboard", status: "UPCOMING", priceBand: "₹880–₹925", lotSize: 16, issueSizeCr: 3100, subTimes: "—", gmpIndicative: "+₹110 (+12%)", dates: "02–05 Jan" },
  { name: "SolarEdge Components", board: "SME", status: "LISTED", priceBand: "₹180", lotSize: 800, issueSizeCr: 48, subTimes: "61.8×", gmpIndicative: "Listed +38%", dates: "Listed 09 Dec" },
];

export interface BondItem {
  name: string;
  type: "T-Bill" | "G-Sec" | "SGB" | "Corporate AAA";
  couponPct: number;
  ytmPct: number;
  maturity: string;
  rating: string;
  minInvest: string;
  payout: string;
}

export const BONDS_AND_SGB: BondItem[] = [
  { name: "91-Day Treasury Bill (RBI)", type: "T-Bill", couponPct: 0, ytmPct: 6.45, maturity: "Mar 2027", rating: "Sovereign", minInvest: "₹10,000", payout: "Discounted" },
  { name: "182-Day Treasury Bill (RBI)", type: "T-Bill", couponPct: 0, ytmPct: 6.58, maturity: "Jun 2027", rating: "Sovereign", minInvest: "₹10,000", payout: "Discounted" },
  { name: "364-Day Treasury Bill (RBI)", type: "T-Bill", couponPct: 0, ytmPct: 6.64, maturity: "Dec 2027", rating: "Sovereign", minInvest: "₹10,000", payout: "Discounted" },
  { name: "7.18% GS 2033 Central G-Sec", type: "G-Sec", couponPct: 7.18, ytmPct: 6.84, maturity: "Aug 2033", rating: "Sovereign", minInvest: "₹10,000", payout: "Semi-Annual" },
  { name: "7.30% GS 2053 Long Bond", type: "G-Sec", couponPct: 7.30, ytmPct: 7.06, maturity: "Jun 2053", rating: "Sovereign", minInvest: "₹10,000", payout: "Semi-Annual" },
  { name: "Sovereign Gold Bond (Secondary)", type: "SGB", couponPct: 2.50, ytmPct: 2.50, maturity: "2031–32", rating: "Sovereign + Gold", minInvest: "1 gram (~₹7,850)", payout: "Semi-Annual + Tax-free Maturity" },
  { name: "REC Ltd Tax-Free / Infra Bond", type: "Corporate AAA", couponPct: 7.62, ytmPct: 7.48, maturity: "Oct 2030", rating: "CRISIL AAA", minInvest: "₹1,000", payout: "Annual" },
  { name: "PFC Ltd Secured NCD", type: "Corporate AAA", couponPct: 7.75, ytmPct: 7.62, maturity: "Jan 2031", rating: "ICRA AAA", minInvest: "₹10,000", payout: "Annual" },
  { name: "HDFC Bank Tier-II Bond", type: "Corporate AAA", couponPct: 7.45, ytmPct: 7.34, maturity: "Sep 2032", rating: "CARE AAA", minInvest: "₹1,00,000", payout: "Annual" },
  { name: "NABARD Green Bond 2029", type: "Corporate AAA", couponPct: 7.52, ytmPct: 7.41, maturity: "Nov 2029", rating: "CRISIL AAA", minInvest: "₹10,000", payout: "Annual" },
  { name: "7.26% GS 2032 Benchmark", type: "G-Sec", couponPct: 7.26, ytmPct: 6.79, maturity: "Aug 2032", rating: "Sovereign", minInvest: "₹10,000", payout: "Semi-Annual" },
];

export interface CommodityFxItem {
  symbol: string;
  name: string;
  segment: "MCX Commodity" | "Currency CDS";
  price: string;
  chgPct: number;
  lotSize: string;
  expiry: string;
  marginProxy: string;
}

export const COMMODITIES_AND_FX: CommodityFxItem[] = [
  { symbol: "GOLDM", name: "Gold Mini (100g)", segment: "MCX Commodity", price: "₹78,420", chgPct: 0.64, lotSize: "100g", expiry: "05 Feb", marginProxy: "~₹56,000" },
  { symbol: "SILVERM", name: "Silver Mini (5kg)", segment: "MCX Commodity", price: "₹92,180", chgPct: 1.22, lotSize: "5kg", expiry: "28 Feb", marginProxy: "~₹44,000" },
  { symbol: "CRUDEOILM", name: "Crude Oil Mini", segment: "MCX Commodity", price: "₹5,912", chgPct: -0.84, lotSize: "10 bbl", expiry: "19 Jan", marginProxy: "~₹14,200" },
  { symbol: "NATURALGAS", name: "Natural Gas", segment: "MCX Commodity", price: "₹288.4", chgPct: 2.45, lotSize: "1250 mmBtu", expiry: "27 Jan", marginProxy: "~₹62,000" },
  { symbol: "COPPER", name: "Copper Futures", segment: "MCX Commodity", price: "₹814.6", chgPct: 0.35, lotSize: "2500 kg", expiry: "31 Jan", marginProxy: "~₹1,45,000" },
  { symbol: "USDINR", name: "US Dollar / INR", segment: "Currency CDS", price: "84.9250", chgPct: 0.11, lotSize: "$1,000", expiry: "28 Jan", marginProxy: "~₹2,200" },
  { symbol: "EURINR", name: "Euro / INR", segment: "Currency CDS", price: "89.1425", chgPct: -0.18, lotSize: "€1,000", expiry: "28 Jan", marginProxy: "~₹2,850" },
  { symbol: "GBPINR", name: "British Pound / INR", segment: "Currency CDS", price: "107.4850", chgPct: 0.24, lotSize: "£1,000", expiry: "28 Jan", marginProxy: "~₹3,400" },
  { symbol: "JPYINR", name: "Japanese Yen / INR", segment: "Currency CDS", price: "54.9200", chgPct: -0.42, lotSize: "¥100,000", expiry: "28 Jan", marginProxy: "~₹2,600" },
  { symbol: "ZINC", name: "Zinc Futures", segment: "MCX Commodity", price: "₹286.2", chgPct: 0.48, lotSize: "5000 kg", expiry: "31 Jan", marginProxy: "~₹1,18,000" },
  { symbol: "ALUMINIUM", name: "Aluminium Futures", segment: "MCX Commodity", price: "₹244.8", chgPct: -0.31, lotSize: "5000 kg", expiry: "31 Jan", marginProxy: "~₹96,000" },
];
