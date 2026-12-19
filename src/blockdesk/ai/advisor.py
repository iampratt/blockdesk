from __future__ import annotations

import os
from typing import Any

import httpx
from pydantic import BaseModel


class AiAdviceResponse(BaseModel):
    available: bool
    provider: str
    advice_only: bool = True
    can_place_orders: bool = False
    summary: str
    invalidation_notes: list[str]


def advise_on_risk_digest(digest: dict[str, Any], prompt: str = "") -> AiAdviceResponse:
    """Advice-only local Ollama helper (OFF by default, zero broker/order access)."""
    enabled = os.environ.get("BLOCKDESK_AI_ENABLED", "false").lower() == "true"
    model = os.environ.get("OLLAMA_MODEL", "llama3.2")
    host = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434").rstrip("/")

    if not enabled:
        return AiAdviceResponse(
            available=False,
            provider="ollama (disabled)",
            summary="Local AI advisor is off by default ($0 mode). Set BLOCKDESK_AI_ENABLED=true and run Ollama locally to enable plain-English risk commentary.",
            invalidation_notes=[
                "AI output is strictly advice-only and never submits or modifies orders.",
                "Deterministic Risk Meter sizing works fully with AI turned off.",
            ],
        )

    user_q = prompt.strip() or "What could make this position lose, and what early signs invalidate it?"
    full_prompt = (
        "You are a concise trading risk reviewer. Advice only. Never promise profit. "
        f"Question: {user_q}\nStructured digest: {digest}"
    )
    try:
        with httpx.Client(timeout=15.0) as client:
            r = client.post(
                f"{host}/api/generate",
                json={"model": model, "prompt": full_prompt, "stream": False},
            )
            r.raise_for_status()
            text = str(r.json().get("response", "")).strip()
        return AiAdviceResponse(
            available=True,
            provider=f"ollama:{model}",
            summary=text or "No response text returned from local model.",
            invalidation_notes=["Advice only — verify all numbers against the Risk Engine."],
        )
    except Exception as exc:
        return AiAdviceResponse(
            available=False,
            provider=f"ollama:{model}",
            summary=f"Local Ollama unavailable ({exc}). Core suite continues unaffected.",
            invalidation_notes=["Advice only — zero order access."],
        )
