from __future__ import annotations

import hashlib
import hmac
import os
from pathlib import Path

from pydantic import BaseModel, Field

REQUIRED_CONFIRM_PHRASE = "CONFIRM LIVE"
MIN_PAPER_TRADING_DAYS = 20


class LiveGateError(PermissionError):
    """Raised whenever any Gate G or live-mode precondition is not met."""


class GateGChecklist(BaseModel):
    strategy_id: str
    net_of_cost_backtest_passed: bool = False
    walkforward_oos_passed: bool = False
    paper_trading_days: int = Field(default=0, ge=0)
    user_approved: bool = False


def sign_config_digest(config_path: str | Path, signing_secret: str) -> str:
    data = Path(config_path).read_bytes()
    return hmac.new(signing_secret.encode("utf-8"), data, hashlib.sha256).hexdigest()


def verify_config_signature(config_path: str | Path, signature: str, signing_secret: str) -> bool:
    expected = sign_config_digest(config_path, signing_secret)
    return hmac.compare_digest(expected, signature)


def assert_live_allowed(
    gate: GateGChecklist,
    config_path: str | Path | None,
    config_signature: str | None,
    signing_secret: str | None,
    confirmation_text: str | None,
) -> None:
    """Fail-closed live mode gate. Every single precondition MUST pass."""
    if os.environ.get("LIVE_ENABLED", "").lower() != "true":
        raise LiveGateError("LIVE_ENABLED=true environment variable is required.")

    if not config_path or not Path(config_path).exists():
        raise LiveGateError("Signed config file is required for live mode.")

    if not config_signature or not signing_secret:
        raise LiveGateError("Config signature and signing secret are required.")

    if not verify_config_signature(config_path, config_signature, signing_secret):
        raise LiveGateError("Config HMAC signature verification failed.")

    if not gate.net_of_cost_backtest_passed:
        raise LiveGateError(f"Strategy '{gate.strategy_id}' has not passed net-of-cost backtest gate.")

    if not gate.walkforward_oos_passed:
        raise LiveGateError(f"Strategy '{gate.strategy_id}' has not passed walk-forward OOS gate.")

    if gate.paper_trading_days < MIN_PAPER_TRADING_DAYS:
        raise LiveGateError(
            f"Strategy '{gate.strategy_id}' needs >= {MIN_PAPER_TRADING_DAYS} paper trading days (got {gate.paper_trading_days})."
        )

    if not gate.user_approved:
        raise LiveGateError(f"Strategy '{gate.strategy_id}' lacks explicit user Gate G approval.")

    if (confirmation_text or "").strip() != REQUIRED_CONFIRM_PHRASE:
        raise LiveGateError(f"Interactive confirmation must equal '{REQUIRED_CONFIRM_PHRASE}'.")
