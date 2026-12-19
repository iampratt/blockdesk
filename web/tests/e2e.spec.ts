import { expect, test } from "@playwright/test";

test.describe("blockdesk full-stack E2E", () => {
  test("loads chart workspace, paper mode banner, SMC overlays, and disclaimer", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto("/");
    await expect(page.getByText("blockdesk")).toBeVisible();
    await expect(page.getByText("Paper Mode")).toBeVisible();
    await expect(page.getByText("OHLC DEMO FEED (NOT LIVE L2)")).toBeVisible();
    await expect(page.getByText("LIVE GATE: LOCKED · MODE: PAPER")).toBeVisible();
    await expect(page.getByText(/Trading has risk of loss/i)).toBeVisible();

    // Switch symbol via watchlist
    await page.getByRole("button", { name: /US:AAPL/ }).click();
    await expect(page.getByText("US:AAPL · 5m")).toBeVisible();

    // Toggle SMC / VWAP / EMA20 overlays
    await page.getByRole("button", { name: "EMA20" }).click();
    await page.getByRole("button", { name: "VWAP" }).click();
    await page.getByRole("button", { name: "SMC" }).click();
    await page.getByRole("button", { name: "SMC" }).click();

    expect(errors).toEqual([]);
  });

  test("Risk Meter updates suggested range, Scanner, Backtest Lab, Journal, and Risk audit", async ({ page }) => {
    await page.goto("/");

    // Risk Meter is visible and shows Advice Only + Suggested Range
    await expect(page.getByText("Risk Meter")).toBeVisible();
    await expect(page.getByText("Advice Only")).toBeVisible();
    await expect(page.getByText("Suggested Range")).toBeVisible();

    // Switch preset to AGGR and back to BALA
    await page.getByRole("button", { name: "aggr" }).click();
    await expect(page.getByText(/P\(DD≥15%\)/)).toBeVisible();

    // Scanner tab
    await page.getByRole("button", { name: /SC\s*Scanner/ }).click();
    await expect(page.getByText(/Scanner · Active Rule: ABOVE_VWAP/)).toBeVisible();

    // Backtest Lab tab
    await page.getByRole("button", { name: /BT\s*Lab/ }).click();
    await page.getByRole("button", { name: "Run Backtest + OOS" }).click();
    await expect(page.getByText("Full Sample (Net of Cost)")).toBeVisible();
    await expect(page.getByText("Out-of-Sample Walk-Forward")).toBeVisible();

    // Journal tab
    await page.getByRole("button", { name: /JRN\s*Journal/ }).click();
    await expect(page.getByText("Trade Journal & Weekly Setup Attribution")).toBeVisible();

    // Risk tab verifies hash-chained audit log
    await page.getByRole("button", { name: /RSK\s*Risk/ }).click();
    await expect(page.getByText("Risk Engine Status & Hash-Chained Audit Log")).toBeVisible();
    await expect(page.getByText(/"audit_chain_valid": true/)).toBeVisible();
  });

  test("Position Sizing Helper has NO buy/sell buttons and emergency freeze works", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("OHLC DEMO FEED (NOT LIVE L2)")).toBeVisible();

    // Ensure clean breaker first
    await page.request.post("http://127.0.0.1:8000/api/risk/reset-breaker");

    // Verify pure helper UI: Position Sizing Helper present, NO Buy/Sell order buttons
    await expect(page.getByText("Position Sizing Helper")).toBeVisible();
    await expect(page.getByText("Suggested Qty")).toBeVisible();
    await expect(page.getByRole("button", { name: "Place Paper BUY" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Place Paper SELL" })).toHaveCount(0);

    // Trigger 2-step Kill Switch (emergency freeze)
    await page.getByRole("button", { name: "Kill Switch" }).click();
    await page.getByRole("button", { name: "Confirm Kill" }).click();
    await expect(page.getByText(/EMERGENCY FREEZE/)).toBeVisible();

    // Reset breaker cleanly after test
    await page.request.post("http://127.0.0.1:8000/api/risk/reset-breaker");
  });
});
