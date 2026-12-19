from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

import pandas as pd


@dataclass(frozen=True)
class SmcZone:
    """Strictly causal SMC zone/event with dual timestamps (see docs/SMC_SPEC.md)."""

    zone_type: str  # swing_high, swing_low, bullish_fvg, bearish_fvg, bos, choch, bullish_ob, bearish_ob, bsl, ssl
    direction: int  # +1 bullish, -1 bearish
    bottom: float
    top: float
    anchor_time: datetime
    confirmed_at_time: datetime
    timeframe: str = "5m"
    higher_timeframe: str | None = None
    strength: float = 0.5
    mitigated: bool = False
    mitigated_at_time: datetime | None = None


def detect_smc(
    df: pd.DataFrame,
    swing_length: int = 5,
    timeframe: str = "5m",
    higher_timeframe: str | None = None,
    liquidity_range_pct: float = 0.002,
    close_break: bool = True,
) -> list[SmcZone]:
    """Deterministic, strictly causal (zero look-ahead) SMC detector.

    Guarantee: adding any future candles after bar T NEVER changes the existence,
    price range, anchor_time, or confirmed_at_time of any zone with confirmed_at_time <= T.
    """
    if df.empty or len(df) < 3:
        return []

    work = df.copy().reset_index(drop=True)
    times = list(pd.to_datetime(work["time"], utc=True))
    opens = work["open"].to_numpy(dtype=float)
    highs = work["high"].to_numpy(dtype=float)
    lows = work["low"].to_numpy(dtype=float)
    closes = work["close"].to_numpy(dtype=float)
    vols = work["volume"].to_numpy(dtype=float) if "volume" in work.columns else [1.0] * len(work)

    n = len(work)
    zones: list[SmcZone] = []
    open_fvgs: list[int] = []
    open_obs: list[int] = []
    confirmed_swing_highs: list[tuple[int, float]] = []
    confirmed_swing_lows: list[tuple[int, float]] = []
    last_sh: float | None = None
    last_sl: float | None = None
    last_sh_broken = False
    last_sl_broken = False
    trend = 0  # +1 bull, -1 bear, 0 unknown
    pool_levels_bsl: list[tuple[float, int]] = []
    pool_levels_ssl: list[tuple[float, int]] = []

    for i in range(n):
        t_i = times[i]

        # 1) Sequentially mitigate existing FVGs and OBs using ONLY closed bar i
        for idx in list(open_fvgs):
            z = zones[idx]
            if z.direction == 1 and lows[i] <= z.top:
                zones[idx] = SmcZone(
                    **{**z.__dict__, "mitigated": True, "mitigated_at_time": t_i}
                )
                open_fvgs.remove(idx)
            elif z.direction == -1 and highs[i] >= z.bottom:
                zones[idx] = SmcZone(
                    **{**z.__dict__, "mitigated": True, "mitigated_at_time": t_i}
                )
                open_fvgs.remove(idx)

        for idx in list(open_obs):
            z = zones[idx]
            if z.direction == 1 and lows[i] <= z.top:
                zones[idx] = SmcZone(
                    **{**z.__dict__, "mitigated": True, "mitigated_at_time": t_i}
                )
                open_obs.remove(idx)
            elif z.direction == -1 and highs[i] >= z.bottom:
                zones[idx] = SmcZone(
                    **{**z.__dict__, "mitigated": True, "mitigated_at_time": t_i}
                )
                open_obs.remove(idx)

        # 2) Sweep checks against confirmed liquidity pools
        for level, z_idx in list(pool_levels_bsl):
            if highs[i] > level and closes[i] < level:
                z = zones[z_idx]
                zones[z_idx] = SmcZone(**{**z.__dict__, "mitigated": True, "mitigated_at_time": t_i})
                pool_levels_bsl.remove((level, z_idx))
        for level, z_idx in list(pool_levels_ssl):
            if lows[i] < level and closes[i] > level:
                z = zones[z_idx]
                zones[z_idx] = SmcZone(**{**z.__dict__, "mitigated": True, "mitigated_at_time": t_i})
                pool_levels_ssl.remove((level, z_idx))

        # 3) Fair Value Gap (causal: confirmed on candle 3 close `i`, anchored on candle 2 `i-1`)
        if i >= 2:
            if highs[i - 2] < lows[i] and closes[i - 1] > opens[i - 1]:
                gap = lows[i] - highs[i - 2]
                strength = min(1.0, gap / max(abs(closes[i - 1]) * 0.005, 1e-9))
                zones.append(
                    SmcZone(
                        zone_type="bullish_fvg",
                        direction=1,
                        bottom=float(highs[i - 2]),
                        top=float(lows[i]),
                        anchor_time=times[i - 1],
                        confirmed_at_time=t_i,
                        timeframe=timeframe,
                        higher_timeframe=higher_timeframe,
                        strength=round(float(strength), 4),
                    )
                )
                open_fvgs.append(len(zones) - 1)
            elif lows[i - 2] > highs[i] and closes[i - 1] < opens[i - 1]:
                gap = lows[i - 2] - highs[i]
                strength = min(1.0, gap / max(abs(closes[i - 1]) * 0.005, 1e-9))
                zones.append(
                    SmcZone(
                        zone_type="bearish_fvg",
                        direction=-1,
                        bottom=float(highs[i]),
                        top=float(lows[i - 2]),
                        anchor_time=times[i - 1],
                        confirmed_at_time=t_i,
                        timeframe=timeframe,
                        higher_timeframe=higher_timeframe,
                        strength=round(float(strength), 4),
                    )
                )
                open_fvgs.append(len(zones) - 1)

        # 4) Causal Swing High / Swing Low (candidate pivot is p = i - swing_length, confirmed at i)
        if swing_length >= 1 and i >= 2 * swing_length:
            p = i - swing_length
            win_h = highs[p - swing_length : i + 1]
            win_l = lows[p - swing_length : i + 1]
            if highs[p] == win_h.max() and (win_h == highs[p]).sum() == 1:
                sh_val = float(highs[p])
                zones.append(
                    SmcZone(
                        zone_type="swing_high",
                        direction=-1,
                        bottom=sh_val,
                        top=sh_val,
                        anchor_time=times[p],
                        confirmed_at_time=t_i,
                        timeframe=timeframe,
                        higher_timeframe=higher_timeframe,
                        strength=0.6,
                    )
                )
                # Liquidity pool detection (equal highs)
                for _, prev_h in confirmed_swing_highs[-5:]:
                    if abs(sh_val - prev_h) / max(prev_h, 1e-9) <= liquidity_range_pct:
                        lvl = (sh_val + prev_h) / 2.0
                        zones.append(
                            SmcZone(
                                zone_type="bsl",
                                direction=-1,
                                bottom=lvl,
                                top=lvl,
                                anchor_time=times[p],
                                confirmed_at_time=t_i,
                                timeframe=timeframe,
                                higher_timeframe=higher_timeframe,
                                strength=0.75,
                            )
                        )
                        pool_levels_bsl.append((lvl, len(zones) - 1))
                        break
                confirmed_swing_highs.append((p, sh_val))
                last_sh = sh_val
                last_sh_broken = False

            if lows[p] == win_l.min() and (win_l == lows[p]).sum() == 1:
                sl_val = float(lows[p])
                zones.append(
                    SmcZone(
                        zone_type="swing_low",
                        direction=1,
                        bottom=sl_val,
                        top=sl_val,
                        anchor_time=times[p],
                        confirmed_at_time=t_i,
                        timeframe=timeframe,
                        higher_timeframe=higher_timeframe,
                        strength=0.6,
                    )
                )
                for _, prev_l in confirmed_swing_lows[-5:]:
                    if abs(sl_val - prev_l) / max(prev_l, 1e-9) <= liquidity_range_pct:
                        lvl = (sl_val + prev_l) / 2.0
                        zones.append(
                            SmcZone(
                                zone_type="ssl",
                                direction=1,
                                bottom=lvl,
                                top=lvl,
                                anchor_time=times[p],
                                confirmed_at_time=t_i,
                                timeframe=timeframe,
                                higher_timeframe=higher_timeframe,
                                strength=0.75,
                            )
                        )
                        pool_levels_ssl.append((lvl, len(zones) - 1))
                        break
                confirmed_swing_lows.append((p, sl_val))
                last_sl = sl_val
                last_sl_broken = False

        # 5) BOS / CHoCH + Order Block creation (strictly from confirmed swings)
        bull_price = closes[i] if close_break else highs[i]
        bear_price = closes[i] if close_break else lows[i]

        if last_sh is not None and not last_sh_broken and bull_price > last_sh:
            ztype = "bos" if trend >= 0 else "choch"
            trend = 1
            last_sh_broken = True
            zones.append(
                SmcZone(
                    zone_type=ztype,
                    direction=1,
                    bottom=last_sh,
                    top=last_sh,
                    anchor_time=t_i,
                    confirmed_at_time=t_i,
                    timeframe=timeframe,
                    higher_timeframe=higher_timeframe,
                    strength=0.8 if ztype == "choch" else 0.7,
                )
            )
            # Last bearish candle before break -> Bullish OB
            for k in range(i - 1, max(-1, i - 15), -1):
                if closes[k] < opens[k]:
                    avg_vol = float(sum(vols[max(0, k - 10) : k + 1]) / max(1, min(11, k + 1)))
                    strength = min(1.0, float(vols[k]) / max(avg_vol, 1e-9) * 0.5)
                    zones.append(
                        SmcZone(
                            zone_type="bullish_ob",
                            direction=1,
                            bottom=float(lows[k]),
                            top=float(highs[k]),
                            anchor_time=times[k],
                            confirmed_at_time=t_i,
                            timeframe=timeframe,
                            higher_timeframe=higher_timeframe,
                            strength=round(strength, 4),
                        )
                    )
                    open_obs.append(len(zones) - 1)
                    break

        if last_sl is not None and not last_sl_broken and bear_price < last_sl:
            ztype = "bos" if trend <= 0 else "choch"
            trend = -1
            last_sl_broken = True
            zones.append(
                SmcZone(
                    zone_type=ztype,
                    direction=-1,
                    bottom=last_sl,
                    top=last_sl,
                    anchor_time=t_i,
                    confirmed_at_time=t_i,
                    timeframe=timeframe,
                    higher_timeframe=higher_timeframe,
                    strength=0.8 if ztype == "choch" else 0.7,
                )
            )
            # Last bullish candle before break -> Bearish OB
            for k in range(i - 1, max(-1, i - 15), -1):
                if closes[k] > opens[k]:
                    avg_vol = float(sum(vols[max(0, k - 10) : k + 1]) / max(1, min(11, k + 1)))
                    strength = min(1.0, float(vols[k]) / max(avg_vol, 1e-9) * 0.5)
                    zones.append(
                        SmcZone(
                            zone_type="bearish_ob",
                            direction=-1,
                            bottom=float(lows[k]),
                            top=float(highs[k]),
                            anchor_time=times[k],
                            confirmed_at_time=t_i,
                            timeframe=timeframe,
                            higher_timeframe=higher_timeframe,
                            strength=round(strength, 4),
                        )
                    )
                    open_obs.append(len(zones) - 1)
                    break

    return zones


def premium_discount(price: float, swing_high: float, swing_low: float) -> dict[str, object]:
    if swing_high <= swing_low:
        return {"zone": "neutral", "equilibrium": swing_high, "pct": 0.5}
    eq = (swing_high + swing_low) / 2.0
    pct = (price - swing_low) / (swing_high - swing_low)
    zone = "premium" if price > eq else ("discount" if price < eq else "equilibrium")
    return {"zone": zone, "equilibrium": round(eq, 6), "pct": round(pct, 4)}
