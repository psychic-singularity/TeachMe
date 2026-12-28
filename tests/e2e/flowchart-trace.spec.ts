import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) {
  test(
    "Trace a loop and exit on a " + width + "px whiteboard",
    async ({ page }) => {
      await page.setViewportSize({ width, height: 840 });
      await page.route("**/api/v1/flowchart", (route) =>
        route.fulfill({
          json: {
            mode: "fixture",
            provider: "fixture",
            flowchart: {
              direction: width === 390 ? "TB" : "LR",
              nodes: [
                { id: "read", label: "Read n" },
                { id: "test", label: "Is n positive?", kind: "decision" },
                { id: "subtract", label: "Subtract 1" },
                { id: "stop", label: "Done" },
              ],
              edges: [
                { id: "a", source: "read", target: "test" },
                { id: "b", source: "test", target: "subtract", label: "Yes" },
                { id: "c", source: "test", target: "stop", label: "No" },
                { id: "d", source: "subtract", target: "test" },
              ],
            },
          },
        }),
      );
      await page.goto("/learn?view=whiteboard");
      await page.getByLabel("Flowchart topic").fill("Count down");
      await page.getByText("Generate flowchart", { exact: true }).click();
      const walk = page.getByLabel("Trace a path");
      const choose = (name: RegExp) =>
        walk.getByRole("button", { name }).click();
      await choose(/^Start at/);
      await choose(/^Next/);
      await choose(/^Yes/);
      await choose(/^Return/);
      await expect(walk).toContainText("Step 4 · Is n positive?");
      await expect(page.locator(".fc-current")).toContainText("Is n positive?");
      await choose(/^No/);
      await expect(walk).toContainText("Path complete");
      await choose(/^Back/);
      await expect(walk).toContainText("Step 4");
      await choose(/^Reset/);
      await expect(walk).toContainText("Start at Read n");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page
        .getByText("Subtract 1", { exact: true })
        .click();
      await expect(page.getByLabel("Ask a doubt")).toHaveValue(/Subtract 1/);
    },
  );
}
