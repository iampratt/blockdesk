from __future__ import annotations

from dataclasses import dataclass
from enum import Enum

import pandas as pd

from blockdesk.signals.indicators import vwap
from blockdesk.signals.smc import detect_smc


class ScanRule(str, Enum):
    ABOVE_VWAP = "above_vwap"
    VOLUME_SPIKE = "volume_spike"
    BREAKOUT_HIGH = "breakout_high"
    UNMITIGATED_OB_TOUCH = "unmitigated_ob_touch"
    FVG_FILL = "fvg_fill"
    LIQUIDITY_SWEEP = "liquidity_sweep"


@dataclass(frozen=True)
class ScanMatch:
    symbol: str
    last_close: float
    reasons: list[str]
    score: float


def _evaluate_rule(rule: ScanRule, df: pd.DataFrame) -> tuple[bool, str]:
    last = df.iloc[-1]
    close = float(last["close"])
    low = float(last["low"])
    high = float(last["high"])

    if rule == ScanRule.ABOVE_VWAP:
        v = float(vwap(df).iloc[-1])
        return (close > v, f"Close {close:.2f} > VWAP {v:.2f}")

    if rule == ScanRule.VOLUME_SPIKE:
        if len(df) < 5:
            return False, ""
        avg_vol = float(df["volume"].iloc[-21:-1].mean()) if len(df) >= 21 else float(df["volume"].iloc[:-1].mean())
        cur_vol = float(last["volume"])
        ratio = cur_vol / max(avg_vol, 1e-9)
        return (ratio >= 2.0, f"Volume spike {ratio:.1f}x avg")

    if rule == ScanRule.BREAKOUT_HIGH:
        if len(df) < 10:
            return False, ""
        prev_high = float(df["high"].iloc[-21:-1].max()) if len(df) >= 21 else float(df["high"].iloc[:-1].max())
        return (close > prev_high, f"Breakout above prior high {prev_high:.2f}")

    zones = detect_smc(df, swing_length=3)
    if rule == ScanRule.UNMITIGATED_OB_TOUCH:
        obs = [z for z in zones if "ob" in z.zone_type and not z.mitigated]
        for z in obs[-3:]:
            if z.bottom <= low <= z.top or z.bottom <= high <= z.top:
                return True, f"Touching unmitigated {z.zone_type} [{z.bottom:.2f}, {z.top:.2f}]"
        return False, ""

    if rule == ScanRule.FVG_FILL:
        fvgs = [z for z in zones if "fvg" in z.zone_type and not z.mitigated]
        for z in fvgs[-3:]:
            if z.bottom <= low <= z.top or z.bottom <= high <= z.top:
                return True, f"Filling {z.zone_type} [{z.bottom:.2f}, {z.top:.2f}]"
        return False, ""

    if rule == ScanRule.LIQUIDITY_SWEEP:
        swept = [z for z in zones if z.zone_type in ("bsl", "ssl") and z.mitigated]
        if swept:
            return True, f"Recent liquidity sweep ({swept[-1].zone_type} @ {swept[-1].top:.2f})"
        return False, ""

    return False, ""


def run_scan(
    universe: dict[str, pd.DataFrame],
    rules: list[ScanRule],
    whitelist: set[str] | None = None,
    blacklist: set[str] | None = None,
) -> list[ScanMatch]:
    """Piped scan pipeline: every symbol must satisfy ALL rules (returns reasons explaining each match)."""
    matches: list[ScanMatch] = []
    bl = {s.upper() for s in (blacklist or set())}
    wl = {s.upper() for s in whitelist} if whitelist else None

    for symbol, df in universe.items():
        sym_up = symbol.upper()
        if sym_up in bl:
            continue
        if wl is not None and sym_up not in wl:
            continue
        if df.empty or len(df) < 3:
            continue

        reasons: list[str] = []
        passed = True
        for rule in rules:
            ok, reason = _evaluate_rule(rule, df)
            if not ok:
                passed = False
                break
            reasons.append(reason)

        if passed:
            matches.append(
                ScanMatch(
                    symbol=symbol,
                    last_close=float(df["close"].iloc[-1]),
                    reasons=reasons,
                    score=round(float(len(reasons)) / max(1, len(rules)), 2),
                )
            )
    return sorted(matches, key=lambda m: (-m.score, m.symbol))
