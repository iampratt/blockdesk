import { expect, test } from "@playwright/test";

test.describe("blockdesk regression suite (Loops 1-5 + hardening)", () => {
  test("navigates all views with zero console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        // Ignore expected offline fetch messages when FastAPI isn't started separately
        if (!text.includes("Failed to fetch") && !text.includes("ERR_CONNECTION_REFUSED")) {
          errors.push(text);
        }
      }
    });

    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();

    const views: Array<string | RegExp> = [
      "Best Setups Right Now",
      /Strategy Vault \(\d+\)/,
      "Full Chart & News",
      "Options Chain & Greeks",
      "Mutual Funds & SIP",
      "IPOs, Bonds & MCX/FX",
      "Edge Report & Lab",
      "Risk Meter & Sizing",
      "Journal",
      "Settings",
      "Order Block Terminal",
    ];
    for (const label of views) {
      await page.getByRole("button", { name: label }).click();
      await page.waitForTimeout(200);
    }

    expect(errors).toEqual([]);
  });

  test("opens keyboard cheat sheet, paper trade ticket, and watchlist drawer", async ({ page }) => {
    await page.goto("/");

    // Keyboard cheat sheet via '?'
    await page.keyboard.press("?");
    await expect(page.getByRole("dialog", { name: "Keyboard Shortcuts" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Keyboard Shortcuts" })).toBeHidden();

    // Dry-run Paper Trade Ticket via 't'
    await page.keyboard.press("t");
    await expect(page.getByRole("dialog", { name: "Dry-Run Paper Trade Ticket" })).toBeVisible();
    await expect(page.getByText("SIMULATION ONLY")).toBeVisible();
    await page.keyboard.press("Escape");

    // Watchlist & Price Alerts drawer via 'w'
    await page.keyboard.press("w");
    await expect(page.getByRole("dialog", { name: "Watchlist and Price Alerts" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Export Watchlist JSON backup" })).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("switches light/dark theme and renders Edge Lab 18 strategies", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Light theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("button", { name: "Dark theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await page.getByRole("button", { name: "Edge Report & Lab" }).click();
    const stratSelect = page.getByRole("combobox", { name: "Select strategy to backtest" });
    await expect(stratSelect).toBeVisible();
    const count = await stratSelect.locator("option").count();
    expect(count).toBe(18);
    await expect(page.getByRole("button", { name: "LOOKAHEAD CHECK" })).toBeVisible();
  });

  test("mobile viewport renders without horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2
    );
    expect(overflow).toBe(false);
  });

  test("renders Risk Meter full preset names, Stress Test panel, and Vault filters", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Risk Meter & Sizing" }).click();
    await expect(page.getByRole("button", { name: "Conservative" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Balanced" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Aggressive" })).toBeVisible();
    await expect(page.getByText("Portfolio Stress Test")).toBeVisible();

    await page.getByRole("button", { name: /Strategy Vault \(\d+\)/ }).click();
    await expect(page.getByRole("button", { name: "Repaint-Safe" })).toBeVisible();
    await expect(page.getByRole("button", { name: "CSV" })).toBeVisible();

    await page.getByRole("button", { name: "Options Chain & Greeks" }).click();
    await expect(page.getByText("Expiry Payoff Preview")).toBeVisible();
    await expect(page.getByText("PCR (OI)")).toBeVisible();
    await expect(page.getByText("Max Pain")).toBeVisible();

    await page.getByRole("button", { name: "IPOs, Bonds & MCX/FX" }).click();
    await page.getByRole("button", { name: "Bonds & SGBs" }).click();
    await expect(page.getByText("Post-Tax AAA Yield Estimator")).toBeVisible();
    await page.getByRole("button", { name: "Commodities & FX" }).click();
    await expect(page.getByText("GOLDM")).toBeVisible();

    await page.getByRole("button", { name: "Mutual Funds & SIP" }).click();
    await expect(page.getByText("Step-Up SIP")).toBeVisible();
    await expect(page.getByText("Direct plan saves")).toBeVisible();
  });
});
