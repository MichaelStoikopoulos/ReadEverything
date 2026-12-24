import { _electron } from "playwright";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, writeFile, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { extended, novel } from "./formats.js";
import { zipSync, strToU8 } from "fflate";
const folder = await extended();
const dotted = "Choujin.X.T01.FRENCH.CBZ.eBook-Paprika+";
const zipBook = await readFile(join(folder, "Panels.zip"));
await writeFile(join(folder, dotted + ".cbz"), zipBook);
const rawName = "2013_10---INFINITY---01 (Jonathan Hickman)";
const longName =
  "A very long title with more than enough words to fill several lines of the featured book heading in a wide window";
const comic = await readFile(join(folder, "Archive.rar"));
for (const name of [longName, rawName])
  await writeFile(join(folder, name + ".cbr"), comic);
const file = join(folder, "Morning.epub"),
  original = await novel();
await writeFile(file, original);
await writeFile(
  join(folder, "Invalid.epub"),
  zipSync({
    "META-INF/container.xml": strToU8(
      '<!DOCTYPE root [<!ENTITY x "test">]><root>&x;</root>',
    ),
  }),
);
const profile = await mkdtemp(join(tmpdir(), "folio-phase4-"));
const executablePath = process.env.FOLIO_EXE;
const app = await _electron.launch({
  executablePath,
  args: [...(executablePath ? [] : ["."]), "--user-data-dir=" + profile],
});
try {
  const page = await app.firstWindow();
  page.setDefaultTimeout(15000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await app.evaluate(({ dialog }, path) => {
    Object.assign(dialog, {
      showOpenDialog: async () => ({ canceled: false, filePaths: [path] }),
    });
  }, folder);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const title = (name: string) =>
    page
      .locator(".tile")
      .filter({ has: page.getByText(name, { exact: true }) });
  const key = (name: string) => page.keyboard.press(name);
  await button("Choose folder").click();
  await button("Library").click();
  await page.locator(".tile").click();
  for (const name of ["Archive", "Seven", "Bundle", "Panels"]) {
    console.log("Reading", name);
    await title(name).scrollIntoViewIfNeeded();
    await title(name).locator("canvas").waitFor();
    await title(name).click();
    for (let i = 0; i < 3; i++) {
      if (i) await key("ArrowRight");
      await page
        .locator(".sheet:last-child canvas[data-index='" + i + "']")
        .waitFor();
    }
    await key("Escape");
  }
  await title("Invalid").click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Unsupported XML" })
    .waitFor();
  await key("Escape");
  console.log("Testing EPUB pagination");
  await title("Morning").scrollIntoViewIfNeeded();
  await title("Morning").locator("canvas").waitFor();
  await title("Morning").click();
  await page.getByText("Morning light", { exact: true }).waitFor();
  assert.equal(
    await page
      .locator(".prose script,.prose iframe,.prose [src^=http]")
      .count(),
    0,
  );
  await key("ArrowRight");
  await page.waitForFunction(
    () => document.querySelector(".prose")!.scrollLeft > 0,
  );
  await key("Enter");
  const position = page.getByLabel("Book position");
  const offset = await position.inputValue();
  assert.ok(Number(offset) > 0);
  await button("Bookmark page").click();
  await button("Reading settings").click();
  await page.getByLabel("Text size", { exact: true }).press("ArrowRight");
  assert.equal(await position.inputValue(), offset);
  await page.getByLabel("Reading mode").selectOption("Continuous");
  await page.waitForFunction(
    () => document.querySelector(".prose")!.scrollTop > 0,
  );
  await key("Escape");
  await key("Escape");
  await title("Morning").click();
  await page.locator(".prose.continuous h2").first().waitFor();
  await key("Enter");
  assert.equal(await position.inputValue(), offset);
  await button("Reading settings").click();
  await page
    .getByLabel("Chapter", { exact: true })
    .selectOption({ label: "Evening" });
  await page.waitForFunction(
    () =>
      document.querySelector<HTMLImageElement>(".prose img")?.naturalWidth ===
      90,
  );
  await page.locator(".mark-rail button").click();
  assert.equal(await position.inputValue(), offset);
  await button("Reading settings").click();
  await page.getByLabel("Bookmarks", { exact: true }).selectOption(offset);
  await page.waitForFunction(
    (value) =>
      document.querySelector<HTMLInputElement>('[aria-label="Book position"]')
        ?.value === value,
    offset,
  );
  await key("Escape");
  await key("Escape");
  console.log("Testing preferences");
  await button("Settings").click();
  await page.getByLabel("Theme", { exact: true }).selectOption("Light");
  await button("Mint").click();
  await page
    .getByLabel("Reader background", { exact: true })
    .press("ArrowRight");
  assert.equal(
    await page
      .locator("main")
      .evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgb(246, 247, 249)",
  );
  await button("Shortcuts").click();
  await page.getByLabel("Next page shortcut").selectOption("N");
  await button("Close settings").click();
  for (const name of ["Choujin X · Tome 01", longName, "Infinity · Issue 01"]) {
    await title(name).click();
    await page.locator(".sheet canvas").first().waitFor();
    await key("Escape");
  }
  await title("Seven").click();
  await page.locator(".sheet canvas").first().waitFor();
  await key("Home");
  const cover = page.locator(".sheet:last-child canvas[data-index='0']");
  await cover.waitFor();
  await key("Enter");
  await button("Reading settings").click();
  await page.getByRole("switch", { name: "Only this book" }).click();
  await page.getByRole("switch", { name: "Trim white edges" }).click();
  await page.getByLabel("Rotation", { exact: true }).selectOption("90");
  const calibrated = () =>
    page.waitForFunction(() => {
      const c = document.querySelector<HTMLCanvasElement>(
        ".sheet:last-child canvas[data-index='0']",
      );
      return c && c.width > c.height && c.width < 130;
    });
  await calibrated();
  await key("Escape");
  await key("Escape");
  await title("Seven").click();
  await calibrated();
  await key("n");
  await page.locator(".sheet:last-child canvas[data-index='1']").waitFor();
  await key("Escape");
  console.log("Testing cinematic home");
  await button("Home").click();
  await page.locator(".feature h1").filter({ hasText: "Seven" }).waitFor();
  await page.locator(".jacket canvas").waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.ok(
    await page.evaluate(() => {
      const source =
        document.querySelector<HTMLCanvasElement>(".jacket canvas")!;
      const background =
        document.querySelector<HTMLCanvasElement>(".backdrop-art")!;
      return (
        source.toDataURL() === background.toDataURL() &&
        document.fonts.check('16px "Manrope Variable"') &&
        getComputedStyle(document.querySelector(".feature h1")!).fontFamily ===
          getComputedStyle(document.querySelector(".eyebrow")!).fontFamily
      );
    }),
  );
  await page.screenshot({ path: join(profile, "home.png") });
  await button("Toggle sidebar").click();
  await page.locator("aside.compact").waitFor();
  await button("Toggle sidebar").click();
  await button("Settings").click();
  await page.getByLabel("Theme", { exact: true }).selectOption("Dark");
  await button("Close settings").click();
  for (const [width, height] of [
    [480, 480],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    assert.ok(
      await page
        .locator(".home .shelf")
        .evaluate((el) => el.scrollWidth === el.clientWidth),
    );
    await page.screenshot({ path: join(profile, "home-" + width + ".png") });
  }
  console.log("Testing filename cleanup and stable Continue reading height");
  for (const [width, height] of [
    [480, 480],
    [960, 720],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    const geometry = () =>
      page.evaluate(() => {
        const pos = (selector: string) =>
          document.querySelector(selector)!.getBoundingClientRect();
        return [
          pos(".feature").height,
          pos(".feature-actions").top,
          pos(".rows").top,
        ];
      });
    const baseline = await geometry();
    await button("Next featured book").click();
    await page.locator(".feature h1").filter({ hasText: "Infinity" }).waitFor();
    await page
      .getByText("Issue 01 · Jonathan Hickman · 2013", { exact: true })
      .waitFor();
    assert.deepEqual(await geometry(), baseline);
    await page.screenshot({
      path: join(profile, "infinity-" + width + ".png"),
    });
    await button("Next featured book").click();
    await page.locator(".feature h1").filter({ hasText: longName }).waitFor();
    assert.deepEqual(await geometry(), baseline);
    await page.screenshot({ path: join(profile, "long-" + width + ".png") });
    await button("Next featured book").click();
    await page
      .locator(".feature h1")
      .filter({ hasText: "Choujin X" })
      .waitFor();
    await page
      .locator(".feature-meta")
      .filter({ hasText: "Tome 01" })
      .waitFor();
    assert.deepEqual(await geometry(), baseline);
    await button("Previous featured book").click();
    await button("Previous featured book").click();
    await button("Previous featured book").click();
    await page.locator(".feature h1").filter({ hasText: "Seven" }).waitFor();
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const query of [dotted, "Choujin X"]) {
    await page.getByRole("searchbox").fill(query);
    await title("Choujin X · Tome 01").waitFor();
  }
  await page.getByRole("searchbox").fill("");
  assert.deepEqual(await readFile(join(folder, dotted + ".cbz")), zipBook);
  await button("Actions for Infinity · Issue 01").click();
  await button("Book details").click();
  await button("Edit title").click();
  await page.getByLabel("Display title").fill("My first issue");
  await button("Save title").click();
  await page
    .locator(".details h2")
    .filter({ hasText: "My first issue" })
    .waitFor();
  await button("Close").click();
  for (const query of [rawName, "My first issue"]) {
    await page.getByRole("searchbox").fill(query);
    await title("My first issue").waitFor();
  }
  await button("Actions for My first issue").click();
  await button("Book details").click();
  await button("Edit title").click();
  await button("Use automatic title").click();
  await page.locator(".details h2").filter({ hasText: "Infinity" }).waitFor();
  await button("Close").click();
  await page.getByRole("searchbox").fill("Infinity · Issue 01");
  await title("Infinity · Issue 01").waitFor();
  await page.getByRole("searchbox").fill("");
  assert.deepEqual(await readFile(join(folder, rawName + ".cbr")), comic);
  await button("Resume reading").click();
  await page.locator(".sheet canvas[data-index='1']").waitFor();
  assert.ok(
    await page.evaluate(
      () => !!document.elementFromPoint(200, 20)?.closest(".reader"),
    ),
  );
  await key("Escape");
  await button("Actions for Seven").click();
  await button("Book details").click();
  await page
    .getByRole("dialog", { name: "Book details" })
    .getByText(/Page 2 of 3/)
    .waitFor();
  await button("Close").click();
  await button("History").click();
  await title("Seven").waitFor();
  await button("Home").click();
  await page.getByRole("searchbox").fill("Seven");
  await title("Seven").waitFor();
  await page.getByRole("searchbox").fill("");
  await page.locator(".folder-row button").first().click();
  await title("Seven").waitFor();
  await button("Home").click();
  await button("Settings").click();
  await page.getByRole("switch", { name: "Home cover background" }).click();
  await button("Close settings").click();
  await page.locator(".backdrop-art").waitFor({ state: "detached" });
  await button("Settings").click();
  const dialog = page.locator("dialog");
  await dialog.getByRole("button", { name: "Library", exact: true }).click();
  await dialog.getByRole("switch").click();
  await dialog.getByText(/^Clear covers/).click();
  await dialog.getByRole("button", { name: /^Remove / }).click();
  await button("Remove").click();
  await dialog.locator(".source").waitFor({ state: "detached" });
  await button("Close settings").click();
  await button("Choose folder").waitFor();
  assert.deepEqual(await readFile(file), Buffer.from(original));
  assert.deepEqual(errors, []);
  console.log("Extended format checks passed", profile);
} finally {
  await app.close();
}
