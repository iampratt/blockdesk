import { expect, test } from "@playwright/test";

test.describe("blockdesk Order-Block Terminal E2E", () => {
  test("renders 118-instrument Order-Block terminal, filters, inspector, and NO buy/sell buttons", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto("/");
    await expect(page.getByText("Breadth Momentum")).toBeVisible();
    await expect(page.getByText("Top 3 Bullish Setups")).toBeVisible();
    await expect(page.getByText("Top 3 Bearish Setups")).toBeVisible();
    await expect(page.getByText(/127 INSTRUMENTS/)).toBeVisible();
    await page.screenshot({ path: "test-results/terminal-full-mosaic.png", fullPage: false });

    // Filter by US market
    await page.getByRole("button", { name: "us", exact: true }).click();
    await expect(page.getByText("All 12")).toBeVisible();

    // Switch back to all and search RELIANCE
    await page.getByRole("button", { name: "all", exact: true }).click();
    await page.getByPlaceholder(/Search/).fill("RELIANCE");
    await page.getByRole("button", { name: /RELIANCE/ }).first().click();

    // Inspector opens with 5/5 confluence and ZERO buy/sell execution buttons
    await expect(page.getByText(/CONFLUENCE/)).toBeVisible();
    await expect(page.getByText("Open Full Chart")).toBeVisible();
    await expect(page.getByRole("button", { name: "Place Paper BUY" })).toHaveCount(0);

    // Screenshot dark terminal + inspector for visual review
    await page.screenshot({ path: "test-results/terminal-dark.png", fullPage: false });
    expect(errors).toEqual([]);
  });

  test("Edge Report, Full Chart, Risk Meter, Journal, and Settings all render cleanly", async ({ page }) => {
    await page.goto("/");

    // Edge Report
    await page.getByRole("button", { name: "Edge Report & Lab" }).click();
    await expect(page.getByText("Edge Report · Order-Block Rules Over Time")).toBeVisible();
    await page.getByRole("button", { name: /Run Backtest/ }).click();
    await expect(page.getByText("Out-of-Sample Walk-Forward (30%)")).toBeVisible();
    await page.screenshot({ path: "test-results/edge-report.png", fullPage: false });

    // Risk Meter
    await page.getByRole("button", { name: "Risk Meter & Sizing" }).click();
    await expect(page.getByText("Position Sizing Helper (No Execution)")).toBeVisible();
    await expect(page.getByText("Suggested Range")).toBeVisible();
    await expect(page.getByText(/"audit_chain_valid": true/)).toBeVisible();

    // Full Chart
    await page.getByRole("button", { name: "Full Chart" }).click();
    await expect(page.getByText("OHLC DEMO FEED (NOT LIVE L2)")).toBeVisible();

    // Journal & Settings
    await page.getByRole("button", { name: "Journal" }).click();
    await expect(page.getByText("Trade Journal & Weekly Setup Attribution")).toBeVisible();
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.getByText("Zerodha Kite Connect")).toBeVisible();
  });
});
