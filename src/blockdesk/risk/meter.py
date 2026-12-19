from __future__ import annotations

import math
from enum import Enum

from pydantic import BaseModel, Field


class RiskPreset(str, Enum):
    CONSERVATIVE = "conservative"
    BALANCED = "balanced"
    AGGRESSIVE = "aggressive"


_PRESET_MULTIPLIER: dict[RiskPreset, float] = {
    RiskPreset.CONSERVATIVE: 0.4,
    RiskPreset.BALANCED: 0.7,
    RiskPreset.AGGRESSIVE: 1.0,
}


class RiskMeterInput(BaseModel):
    preset: RiskPreset = RiskPreset.BALANCED
    max_risk_per_trade_pct: float = Field(default=0.01, gt=0, le=0.05)
    max_drawdown_cap_pct: float = Field(default=0.15, gt=0, le=0.50)
    current_drawdown_pct: float = Field(default=0.0, ge=0.0)
    wins: int = Field(default=0, ge=0)
    losses: int = Field(default=0, ge=0)
    payoff_ratio: float = Field(default=1.5, gt=0)
    volatility_percentile: float = Field(default=0.5, ge=0.0, le=1.0)
    kappa: float = Field(default=30.0, gt=0)  # Bayesian shrinkage strength
    breach_tolerance_alpha: float = Field(default=0.05, gt=0, lt=0.5)


class RiskMeterRecommendation(BaseModel):
    preset: RiskPreset
    recommended_low_pct: float
    recommended_high_pct: float
    hard_cap_pct: float
    n_eff: int
    confidence_weight: float
    drawdown_taper_multiplier: float
    volatility_multiplier: float
    ruin_probability: float
    reasons: list[str]
    advice_only: bool = True


def _drawdown_taper(current_dd: float, max_dd_cap: float) -> float:
    if max_dd_cap <= 0:
        return 0.0
    ratio = min(1.0, current_dd / max_dd_cap)
    if ratio >= 1.0:
        return 0.0
    # Smooth quadratic taper down to 0 at cap
    return round(max(0.0, 1.0 - (ratio**1.5)), 4)


def _drawdown_constrained_kelly_fraction(max_dd_cap: float, alpha: float) -> float:
    """c_max = 2 / (1 + ln(alpha) / ln(1 - D)) from continuous GBM drawdown bound."""
    if max_dd_cap <= 0 or max_dd_cap >= 1.0:
        return 0.25
    denom = 1.0 + (math.log(alpha) / math.log(1.0 - max_dd_cap))
    if denom <= 0:
        return 0.5
    return min(0.5, max(0.05, 2.0 / denom))


def recommend_risk_pct(inp: RiskMeterInput) -> RiskMeterRecommendation:
    """Deterministic zero-cost risk sizing predictor (never exceeds hard safety cap)."""
    reasons: list[str] = []
    n_eff = inp.wins + inp.losses
    confidence = n_eff / (n_eff + inp.kappa) if n_eff > 0 else 0.0

    # Beta(1, 1) conjugate prior posterior mean win probability
    alpha_post = 1.0 + inp.wins
    beta_post = 1.0 + inp.losses
    p_bar = alpha_post / (alpha_post + beta_post)

    raw_kelly = max(0.0, p_bar - ((1.0 - p_bar) / inp.payoff_ratio))
    bayes_kelly = raw_kelly * confidence

    # Drawdown-constrained fractional Kelly cap (never above Half-Kelly)
    c_max = _drawdown_constrained_kelly_fraction(inp.max_drawdown_cap_pct, inp.breach_tolerance_alpha)
    constrained_kelly = bayes_kelly * c_max

    dd_taper = _drawdown_taper(inp.current_drawdown_pct, inp.max_drawdown_cap_pct)
    # High volatility (>75th pct) scales size down; low vol keeps at most 1.0x
    vol_mult = 1.0 if inp.volatility_percentile <= 0.6 else max(0.5, 1.0 - (inp.volatility_percentile - 0.6))
    preset_mult = _PRESET_MULTIPLIER[inp.preset]

    if n_eff == 0:
        reasons.append("No closed trade history (n_eff=0): keep risk at 0% / paper mode until edge is proven.")
    elif n_eff < inp.kappa:
        reasons.append(f"Small sample size (n_eff={n_eff}, confidence={confidence:.2f}): Bayesian shrinkage applied.")
    else:
        reasons.append(f"Sample size n_eff={n_eff} (confidence={confidence:.2f}), posterior win rate {p_bar:.1%}.")

    if raw_kelly <= 0.0 and n_eff > 0:
        reasons.append("Negative or zero estimated expectancy after payoff ratio: size set to 0%.")

    if inp.current_drawdown_pct > 0:
        reasons.append(
            f"Drawdown taper {dd_taper:.2f}x applied (current DD {inp.current_drawdown_pct:.2%} vs cap {inp.max_drawdown_cap_pct:.2%})."
        )

    if vol_mult < 1.0:
        reasons.append(
            f"Elevated volatility ({inp.volatility_percentile:.0%} percentile): scaling size by {vol_mult:.2f}x."
        )

    reasons.append(f"Preset '{inp.preset.value}' ({preset_mult:.1f}x) capped strictly at {inp.max_risk_per_trade_pct:.2%}.")

    # Cap base sizing at hard safety ceiling FIRST, then always taper down for drawdown & high volatility
    base = min(inp.max_risk_per_trade_pct, max(0.0, constrained_kelly * preset_mult))
    capped = min(inp.max_risk_per_trade_pct, max(0.0, base * dd_taper * vol_mult))
    low = round(capped * 0.75, 6)
    high = round(capped, 6)

    # Approximate drawdown breach probability at recommended high fraction
    if bayes_kelly > 0 and high > 0:
        eff_c = min(2.0, high / max(bayes_kelly, 1e-6))
        exponent = max(0.1, (2.0 / max(eff_c, 0.05)) - 1.0)
        ruin_prob = round(min(1.0, max(0.0, (1.0 - inp.max_drawdown_cap_pct) ** exponent)), 4)
    else:
        ruin_prob = 0.0

    return RiskMeterRecommendation(
        preset=inp.preset,
        recommended_low_pct=low,
        recommended_high_pct=high,
        hard_cap_pct=inp.max_risk_per_trade_pct,
        n_eff=n_eff,
        confidence_weight=round(confidence, 4),
        drawdown_taper_multiplier=dd_taper,
        volatility_multiplier=round(vol_mult, 4),
        ruin_probability=ruin_prob,
        reasons=reasons,
        advice_only=True,
    )
