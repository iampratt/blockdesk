from __future__ import annotations

from typing import Any

from blockdesk.core.models import Position


def run_stress_test(
    positions: dict[str, Position],
    prices: dict[str, float],
    equity: float,
    shocks: tuple[float, ...] = (-0.10, -0.20),
) -> dict[str, Any]:
    """Zero-side-effect shock simulation for the open book and optional local AI digest."""
    gross_exposure = sum(abs(p.quantity) * prices.get(sym, p.avg_price) for sym, p in positions.items())
    results: dict[float, dict[str, float]] = {}
    for shock in shocks:
        pnl_impact = sum(
            p.quantity * prices.get(sym, p.avg_price) * shock
            for sym, p in positions.items()
        )
        pct_key = round(shock * 100.0, 2)
        results[pct_key] = {
            "pnl_impact": round(pnl_impact, 2),
            "equity_after": round(equity + pnl_impact, 2),
            "drawdown_pct": round(abs(min(0.0, pnl_impact)) / max(equity, 1e-9), 4),
        }
    return {
        "equity": round(equity, 2),
        "gross_exposure": round(gross_exposure, 2),
        "shocks": results,
        "advice_only": True,
    }
