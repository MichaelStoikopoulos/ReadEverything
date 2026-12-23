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
  console.log("Testing page turn motion");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open();
  await expectPages(0);
  await surface.click();
  await button("Reading settings").click();
  const speed = page.getByRole("slider", { name: "Page turn speed" });
  const motion = page.getByRole("switch", { name: "Animate turns" });
  const bounds = (await motion.boundingBox())!;
  assert.ok(bounds.width >= 44 && bounds.height >= 24);
  assert.equal(await speed.inputValue(), "1");
  await speed.press("Home");
  await button("Reading settings").click();
  await keys.press("Escape");
  await open();
  await expectPages(0);
  await surface.click();
  await button("Reading settings").click();
  assert.equal(await speed.inputValue(), "0.5");
  await button("Next page").click();
  await expectPages(1);
  assert.equal(
    await surface.evaluate(
      (node) =>
        node.lastElementChild!.getAnimations()[0]?.effect?.getTiming().duration,
    ),
    640,
  );
  await speed.press("End");
  assert.equal(await speed.inputValue(), "2");
  await motion.click();
  assert.ok(await speed.isDisabled());
  await button("Previous page").click();
  await expectPages(0);
  assert.equal(
    await surface.evaluate(
      (node) => node.getAnimations({ subtree: true }).length,
    ),
    0,
  );
  await button("Reset reading settings").click();
  assert.ok(await motion.isChecked());
  assert.equal(await speed.inputValue(), "1");
  await button("Reading settings").click();
  await surface.click();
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
  await page.getByText("Spreads", { exact: true }).click();
  await page.locator(".sheet canvas").waitFor();
  await page.keyboard.press("Home");
  await page.locator(".sheet:last-child canvas[data-index='0']").waitFor();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Reading settings" }).click();
  const fit = page.getByLabel("Fit", { exact: true });
  const mode = page.getByLabel("Layout", { exact: true });
  const pageBox = async () =>
    (await page.locator(".sheet:last-child canvas").first().boundingBox())!;
  await fit.selectOption({ label: "Height" });
  assert.equal((await pageBox()).height, 800);
  await fit.selectOption({ label: "Original" });
  assert.equal((await pageBox()).width, 80);
  await fit.selectOption({ label: "Custom" });
  await page.locator(".options input").first().press("ArrowRight");
  assert.equal((await pageBox()).width, 84);
  await page.locator(".options select").last().selectOption({ label: "Left" });
  assert.equal((await pageBox()).x, 0);
  await page.locator(".options input").nth(1).press("ArrowRight");
  assert.equal((await pageBox()).x, 1);
  await mode.selectOption({ label: "Double" });
  await page.locator(".sheet:last-child canvas").nth(1).waitFor();
  await page.locator(".options input").nth(2).press("ArrowRight");
  assert.equal(
    (await page.locator(".sheet:last-child canvas").nth(1).boundingBox())!.x,
    86,
  );
  await mode.selectOption({ label: "Automatic" });
  await page.getByRole("button", { name: "Next page" }).click();
  await page.locator(".sheet:last-child canvas[data-index='1']").waitFor();
  await page.getByRole("button", { name: "Next page" }).click();
  await page.locator(".sheet:last-child canvas[data-index='2']").waitFor();
  await page.getByRole("button", { name: "Next page" }).click();
  await page.locator(".sheet:last-child canvas[data-index='4']").waitFor();
  await page.setViewportSize({ width: 520, height: 700 });
  await page.waitForFunction(
    () => document.querySelectorAll(".sheet:last-child canvas").length === 1,
  );
  await page.waitForTimeout(3800);
  await page.locator(".options").waitFor();
  await page.getByRole("button", { name: "Reset reading settings" }).click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  console.log(
    "Fit, zoom, alignment, gap, margins, automatic layout, focus and resize passed",
  );
}
