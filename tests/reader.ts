import type { Page } from "playwright";
import assert from "node:assert/strict";
export async function readerChecks(page: Page) {
  console.log("Testing spread navigation");
  const open = () => page.getByText("Spreads", { exact: true }).click();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const surface = page.locator(".surface");
  const keys = page.keyboard;
  const expectPages = async (...indices: number[]) => {
    await page.waitForFunction(
      (expected) =>
        Array.from(
          document.querySelectorAll<HTMLCanvasElement>(
            ".sheet:last-child canvas",
          ),
          (c) => Number(c.dataset.index),
        ).join(",") === expected,
      indices.join(","),
    );
  };
  await open();
  await expectPages(0);
  await keys.press("ArrowRight");
  await expectPages(1);
  await surface.click();
  await button("Double page").click();
  await expectPages(0, 1);
  await button("Manga mode").click();
  await expectPages(1, 0);
  await surface.click();
  await keys.press("ArrowLeft");
  await expectPages(2);
  await keys.press("ArrowLeft");
  await expectPages(3);
  await keys.press("ArrowRight");
  await expectPages(2);
  await keys.press("ArrowRight");
  await expectPages(1, 0);
  await keys.press("Escape");
  await open();
  await expectPages(1, 0);
  await surface.click();
  await button("Double page").click();
  await expectPages(1);
  await button("Manga mode").click();
  await button("Reading settings").click();
  const layout = page.getByLabel("Layout", { exact: true });
  await layout.selectOption({ label: "Separate cover" });
  await expectPages(1);
  await layout.selectOption({ label: "Single" });
  await page
    .getByLabel("Fit", { exact: true })
    .selectOption({ label: "Width" });
  await button("Reading settings").click();
  await page.mouse.move(200, 280);
  await page.mouse.wheel(0, 120);
  await page.waitForFunction(
    () => document.querySelector(".sheet:last-child")!.scrollTop > 0,
  );
  await expectPages(1);
  await page.mouse.down();
  await page.mouse.move(200, 210, { steps: 4 });
  await page.mouse.up();
  assert.ok(
    await page
      .locator(".sheet")
      .last()
      .evaluate((n) => n.scrollTop >= 180),
  );
  await button("Reading settings").click();
  await button("Reset reading settings").click();
  await button("Reading settings").click();
  console.log("Testing slider preview");
  const slider = page.getByRole("slider", { name: "Page", exact: true });
  const box = (await slider.boundingBox())!;
  await page.mouse.move(box.x + box.width / 4, box.y + box.height / 2);
  await page.locator(".preview canvas").waitFor();
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 4, box.y + box.height / 2, {
    steps: 5,
  });
  await page
    .locator(".preview")
    .filter({ hasText: "Page 5" })
    .locator("canvas")
    .waitFor();
  await expectPages(1);
  await page.mouse.up();
  await expectPages(4);
  await surface.click();
  for (const key of [
    "Home",
    "ArrowRight",
    "ArrowRight",
    "ArrowLeft",
    "ArrowRight",
    "ArrowRight",
  ])
    await keys.press(key);
  await expectPages(3);
  console.log("Testing fullscreen");
  await keys.press("Enter");
  await page.mouse.move(260, 210);
  await page
    .locator(".reader.idle .bars[inert]")
    .waitFor({ state: "attached" });
  await keys.press("F11");
  await page.waitForFunction(() => !!document.fullscreenElement);
  await keys.press("Escape");
  await page.waitForFunction(() => !document.fullscreenElement);
  await expectPages(3);
  await keys.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" });
}
