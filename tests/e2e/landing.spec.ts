import { expect, test } from "@playwright/test";

test("classroom tools stay accessible on narrow phones", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/learn");
  const tools = page.getByRole("navigation", { name: "Learning tools" });
  await page.getByLabel("Ask a doubt").fill("Explain a lunar eclipse");
  for (const name of ["Whiteboard", "Quiz", "Chat"]) {
    const button = tools.getByRole("button", { name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-current", "page");
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(360);
  }
  await expect(page.getByLabel("Ask a doubt")).toHaveValue("Explain a lunar eclipse");
});

test("ConstructEd landing page renders cleanly on desktop and mobile", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: /Two students say.*Yes.*Only one understands why/i,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Try Demo — No API Key/i }),
  ).toHaveAttribute("href", "/learn?practice=binary_tree_v1");
  await expect(
    page.getByRole("link", { name: /Ask Your Own Topic/i }),
  ).toHaveAttribute("href", "/learn");
  await expect(page.getByLabel("How TeachMe works")).toBeVisible();
  await expect(page.getByLabel("ConstructEd themes")).toBeVisible();

  const desktopOverflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(desktopOverflow).toBe(false);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileOverflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(mobileOverflow).toBe(false);

  expect(errors).toEqual([]);
});

test("Try Demo CTA opens Quiz and hamburger menu switches views", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Try Demo — No API Key/i }).click();
  await expect(page).toHaveURL(/\/learn\?practice=binary_tree_v1/);
  await expect(page.getByLabel("Explanation language")).toBeVisible();
  await page.getByRole("button", { name: /Open navigation menu/i }).click();
  await page.getByRole("button", { name: /^Chat/i }).click();
  await expect(page.getByLabel("Ask a doubt")).toBeVisible();
  await page.getByRole("button", { name: /Open navigation menu/i }).click();
  await page.getByRole("button", { name: /^Whiteboard/i }).click();
  await expect(page.getByLabel("Flowchart topic")).toBeVisible();
});
