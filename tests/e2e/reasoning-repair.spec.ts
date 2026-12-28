import { expect, test } from "@playwright/test";

for (const width of [1280, 390]) {
  test(`binary tree demo verifies repair and transfer at ${width}px`, async ({
    page,
  }) => {
    const fixture = process.env.E2E_FIXTURE_ORIGIN;
    if (fixture) {
      await page.route("**/api/v1/**", async (route) => {
        const url = new URL(route.request().url());
        const response = await route.fetch({
          url: fixture + url.pathname + url.search,
        });
        await route.fulfill({ response });
      });
    }
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await page.getByRole("link", { name: /Try Demo/ }).click();
    const input = page.getByLabel("Question or check answer");
    const submit = async (text: string) => {
      await input.fill(text);
      await page.getByRole("button", { name: "Submit", exact: true }).click();
      await page.getByRole("button", { name: "Show tutor feedback" }).click();
    };
    await expect(page.getByLabel("Demo example answers")).toBeVisible();
    await page.getByRole("button", { name: "Certain", exact: true }).click();
    await submit("Yes, every parent must have exactly two children.");
    const lab = page.getByLabel("Branch experiment");
    await expect(lab).toContainText("Put your prediction");
    await lab.getByText("− Remove child").click();
    await expect(lab).toContainText("leaf");
    const add = lab.getByText("+ Add child");
    await add.click();
    await add.click();
    await expect(lab).toContainText("Valid · 2");
    await add.click();
    await expect(lab).toContainText("Too many");
    await expect(add).toBeDisabled();
    await expect(
      page.getByText("Tutor feedback", { exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await submit("B has one child and one is within the limit of two.");
    await expect(page.locator('[aria-current="step"]')).toHaveText("Apply");
    await expect(page.getByLabel("Demo example answers")).toHaveCount(0);
    if (width === 390) {
      await page.getByRole("button", { name: /Ask in Chat/ }).click();
      await page
        .getByLabel("Ask a doubt")
        .fill("How do I count children in a binary tree?");
      await page.getByRole("button", { name: "Send", exact: true }).click();
      await expect(page.locator('[data-role="assistant"]')).toBeVisible();
      await page.getByRole("button", { name: /Open navigation menu/ }).click();
      await page.getByRole("button", { name: /^Quiz 2 tried/i }).click();
    }
    await submit("No, Projects has three direct children.");
    const receipt = page.getByLabel("Learning receipt", { exact: true });
    await expect(receipt).toHaveAttribute(
      "data-end-reason",
      "completed_after_repair",
    );
    await expect(receipt).toContainText(
      width === 390 ? "Assisted" : "Independent",
    );
    await expect(receipt).toContainText("Projects has three direct children");
    const download = page.waitForEvent("download");
    await receipt.getByText("Save my learning receipt").click();
    expect((await download).suggestedFilename()).toBe(
      "chalktalk-binary-trees.txt",
    );
  });
}
