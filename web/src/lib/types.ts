export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  ema20: number;
  vwap: number;
}

export interface SmcZone {
  zone_type: string;
  direction: number;
  bottom: number;
  top: number;
  anchor_time: number;
  confirmed_at_time: number;
  strength: number;
  mitigated: boolean;
}

export interface ChartPayload {
  symbol: string;
  market: string;
  timeframe: string;
  data_source_tier: string;
  is_synthetic_orderflow: boolean;
  candles: Candle[];
  smc_zones: SmcZone[];
}

export interface RiskMeterResponse {
  preset: "conservative" | "balanced" | "aggressive";
  recommended_low_pct: number;
  recommended_high_pct: number;
  hard_cap_pct: number;
  n_eff: number;
  confidence_weight: number;
  drawdown_taper_multiplier: number;
  volatility_multiplier: number;
  ruin_probability: number;
  reasons: string[];
  advice_only: boolean;
}

export interface BacktestMetrics {
  strategy_id: string;
  symbol: string;
  market: string;
  bars: number;
  initial_cash: number;
  final_equity: number;
  net_return_pct: number;
  total_fees_and_tax: number;
  total_slippage: number;
  max_drawdown_pct: number;
  sharpe: number;
  sortino: number;
  num_fills: number;
  num_risk_rejections: number;
  overfit_warning: string | null;
}

export interface ScanMatch {
  symbol: string;
  market: string;
  last_close: number;
  score: number;
  reasons: string[];
}
