import { libraryChecks } from "./library.js";
import { readerChecks } from "./reader.js";
import { png } from "./books.js";
import { _electron } from "playwright";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { readFile, mkdtemp } from "node:fs/promises";
import assert from "node:assert/strict";
import { zipSync } from "fflate";
import { writeFile } from "node:fs/promises";
import { books, images, largePdf } from "./books.js";

const { root, dir, files } = await books();
await largePdf(join(dir, "Large.pdf"));
files["Spreads.cbz"] = zipSync({
  "1.png": images["1.png"],
  "2.png": images["2.png"],
  "3.png": png([25, 80, 150], 220),
  "4.png": images["10.png"],
  "5.png": images["1.png"],
});
await writeFile(join(dir, "Spreads.cbz"), files["Spreads.cbz"]);
files["Damaged.cbz"] = zipSync({ ...images, "1.png": Buffer.from("broken") });
await writeFile(join(dir, "Damaged.cbz"), files["Damaged.cbz"]);
const profile = await mkdtemp(join(tmpdir(), "folio-test-"));
const executablePath = process.env.FOLIO_EXE;
const args = [...(executablePath ? [] : ["."]), "--user-data-dir=" + profile];
const app = await _electron.launch({ executablePath, args, timeout: 45000 });
try {
  const page = await app.firstWindow();
  page.setDefaultTimeout(18000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  // Substitute only the OS picker result. No test hooks in the shipped app.
  await app.evaluate(({ dialog }, folder) => {
    Object.assign(dialog, {
      showOpenDialog: async () => ({ canceled: false, filePaths: [folder] }),
    });
  }, root);
  const { version } = JSON.parse(await readFile("package.json", "utf8"));
  await page.getByText("v" + version, { exact: true }).waitFor();
  await page.getByText("Choose folder").waitFor();
  assert.equal(await page.title(), "Selida");
  assert.deepEqual(
    await app.evaluate(({ app }) => [app.getName(), app.getPath("userData")]),
    ["Selida", profile],
  );
  await page.waitForFunction(
    () =>
      document.querySelector<HTMLImageElement>(".welcome img")?.naturalWidth ===
      256,
  );
  if (process.platform === "win32") {
    const state = await app.evaluate(async ({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows()[0];
      if (!win.isVisible())
        await new Promise<void>((resolve) => win.once("show", () => resolve()));
      return [win.isVisible(), win.isMaximized(), win.isFullScreen()];
    });
    assert.deepEqual(state, [true, true, false]);
  }
  // Let the compositor present the first frame before capture on Xvfb.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await page.screenshot({
    path: join(profile, "start.png"),
    animations: "disabled",
  });
  console.log(profile);
  await page.getByText("Choose folder").click();
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page.locator(".stack canvas").first().waitFor();
  await page.waitForFunction(
    () => document.querySelectorAll(".stack canvas").length === 3,
  );
  for (let n = 0; n < 3; n++) await page.locator(".tile").click();
  await page.getByRole("navigation").getByText("Série 2").click();
  await page.locator(".tile").click();
  // Covers outside the viewport are released. Verify each on screen.
  for (const name of [...Object.keys(files), "Large.pdf"]) {
    if (name === "Broken.cbz") continue;
    const tile = page
      .locator(".tile")
      .filter({ has: page.getByText(name.slice(0, -4), { exact: true }) });
    await tile.scrollIntoViewIfNeeded();
    await tile.locator("canvas, .cover[title]").first().waitFor();
    assert.equal(
      await tile.locator(".cover").first().getAttribute("title"),
      null,
      name +
        " cover failed: " +
        (await tile.locator(".cover").first().getAttribute("title")),
    );
    await tile.locator("canvas").waitFor();
  }
  await page.locator(".shelf").evaluate((el) => el.scrollTo(0, 0));
  await page.screenshot({
    path: join(profile, "library.png"),
    animations: "disabled",
  });
  for (const [width, height] of [
    [520, 460],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    assert.ok(
      await page
        .locator(".shelf")
        .evaluate((el) => el.scrollWidth === el.clientWidth),
    );
  }
  for (const title of [
    "Large",
    "Book 1",
    "Book 2",
    "Book 4",
    "Book 5",
    "Book 6",
    "Book 7",
    "Book 8",
    "Print copy",
    "Book 10",
    "Print",
  ]) {
    console.log("Reading", title);
    const reduce = title === "Print";
    await page.emulateMedia({
      reducedMotion: reduce ? "reduce" : "no-preference",
    });
    await page.getByText(title, { exact: true }).click();
    const color = async (channel: number) =>
      page.waitForFunction((c) => {
        const canvas = document.querySelector<HTMLCanvasElement>(
          ".surface .sheet:last-child canvas:last-child",
        );
        return (
          canvas &&
          canvas.getContext("2d")!.getImageData(5, 5, 1, 1).data[c] > 150
        );
      }, channel);
    await color(0);
    await page.keyboard.press("ArrowRight");
    await color(1);
    if (reduce)
      assert.equal(
        await page
          .locator(".surface")
          .evaluate((node) => node.getAnimations({ subtree: true }).length),
        0,
      );
    const box = await page.locator(".surface").boundingBox();
    await page.locator(".surface").click();
    assert.deepEqual(await page.locator(".surface").boundingBox(), box);
    await page.getByText("2 / 3").waitFor();
    await page.screenshot({
      path: join(profile, "reader.png"),
      animations: "disabled",
    });
    await page.locator(".surface").click();
    await page.waitForFunction(() => {
      const bars = document.querySelector<HTMLElement>(".bars");
      return bars?.inert && getComputedStyle(bars).opacity === "0";
    });
    await page.locator(".surface").click();
    const slider = page.getByRole("slider", { name: "Page", exact: true });
    await slider.press("Home");
    await color(0);
    await slider.press("ArrowRight");
    await color(1);
    await page.getByLabel("Next page").click();
    await color(2);
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await page.getByText(title, { exact: true }).click();
    await color(2);
    await page.keyboard.press("Home");
    await color(0);
    await page.keyboard.press("End");
    await color(2);
    await page.keyboard.press("Shift+Space");
    await color(1);
    await page.keyboard.press("Space");
    await color(2);
    await page.keyboard.press("Home");
    await color(0);
    await page.mouse.move(300, 300);
    await page.mouse.wheel(0, 100);
    await color(1);
    await page.waitForTimeout(200);
    await page.mouse.wheel(0, -100);
    await color(0);
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "detached" });
  }
  await page.getByText("v" + version, { exact: true }).waitFor();
  await page
    .getByTitle("File is too short to be a book. Check the download.", {
      exact: true,
    })
    .waitFor();
  await readerChecks(page);
  await page.getByText("Damaged", { exact: true }).click();
  await page.getByRole("alert").filter({ hasText: "Page 1" }).waitFor();
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(
    () => document.querySelector("output")?.textContent === "2 / 3",
  );
  await page.keyboard.press("Escape");
  await page.getByText("Broken", { exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "File is too short to be a book. Check the download." })
    .waitFor();
  await page.getByLabel("Back to library").click();
  for (const [name, data] of Object.entries(files))
    assert.deepEqual(await readFile(join(dir, name)), Buffer.from(data));
  await libraryChecks(page, dir, files["Book 10.CbZ"]);
  assert.deepEqual(errors, []);
  console.log("Desktop smoke passed");
} finally {
  await app.close();
}
