import { _electron } from "playwright";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdir, mkdtemp, writeFile, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { zipSync } from "fflate";
import { png, images } from "./books.js";
import { PDFDocument } from "pdf-lib";

const folder = await mkdtemp(join(tmpdir(), "folio-volumes-"));
await mkdir(join(folder, "Tie-ins"));
await writeFile(join(folder, "Tie-ins", "Crossover.cbz"), zipSync(images));
await mkdir(join(folder, "Guides"));
const panels = (gap: number) =>
  png([], 80, (x, y) =>
    Math.abs(x - 40) < 3 || Math.abs(y - 60) < 3
      ? [gap, gap, gap]
      : [x < 40 ? 20 : 200, y < 60 ? 50 : 180, 30],
  );
await writeFile(
  join(folder, "Guides", "Sequence.cbz"),
  zipSync({
    "1.png": panels(255),
    "2.png": images["1.png"],
    "3.png": panels(0),
  }),
);
const original = zipSync(
  Object.fromEntries(
    Array.from({ length: 27 }, (_, n) => [
      n + 1 + ".png",
      png([200, n * 10, 50]),
    ]),
  ),
);
await writeFile(join(folder, "Volume 1.cbz"), original);
for (const n of [10, 2])
  await writeFile(join(folder, "Volume " + n + ".cbz"), zipSync(images));
const pdf = await PDFDocument.create();
pdf.addPage([180, 240]);
pdf.addPage([240, 280]);
await writeFile(join(folder, "Manual.pdf"), await pdf.save());
const profile = await mkdtemp(join(tmpdir(), "folio-advanced-"));
const executablePath = process.env.FOLIO_EXE;
const app = await _electron.launch({
  executablePath,
  args: [...(executablePath ? [] : ["."]), "--user-data-dir=" + profile],
});
try {
  const page = await app.firstWindow();
  page.setDefaultTimeout(15000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await app.evaluate(({ dialog }, dir) => {
    Object.assign(dialog, {
      showOpenDialog: async () => ({ canceled: false, filePaths: [dir] }),
    });
  }, folder);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const key = (value: string) => page.keyboard.press(value);
  const at = (index: number) =>
    page
      .locator(".sheet:last-child canvas[data-index='" + index + "']")
      .waitFor();
  const open = async (name: string) => {
    await page
      .locator(".tile")
      .filter({ has: page.getByText(name, { exact: true }) })
      .click();
    await page.locator(".sheet canvas").first().waitFor();
  };
  await button("Choose folder").click();
  await button("Library").click();
  await page.locator(".tile").click();
  await open("Volume 1");
  const surface = page.locator(".surface");
  const box = (await surface.boundingBox())!;
  await page.mouse.move(box.width / 2, box.height / 2);
  await page.mouse.down({ button: "right" });
  await page.locator(".lens").waitFor();
  assert.deepEqual(
    await page
      .locator(".lens")
      .evaluate((el: HTMLCanvasElement) =>
        Array.from(el.getContext("2d")!.getImageData(208, 208, 1, 1).data),
      ),
    [200, 0, 50, 255],
  );
  await page.mouse.wheel(0, 120);
  await page.mouse.up({ button: "right" });
  await page.locator(".lens").waitFor({ state: "hidden" });
  await at(0);
  await key("Enter");
  await button("Page overview").click();
  await button("Go to page 1").locator("canvas").waitFor();
  assert.equal(await page.locator(".overview button").count(), 12);
  const range = page.getByLabel("Thumbnail range");
  await range.press("End");
  await button("Go to page 27").locator("canvas").waitFor();
  await range.press("Home");
  await button("Later pages").click();
  await button("Go to page 13").locator("canvas").waitFor();
  await button("Go to page 13").click();
  await at(12);
  await key("Enter");
  await button("Page overview").click();
  await key("Escape");
  await page.locator(".reader-dialog").waitFor({ state: "detached" });
  await at(12);
  console.log("Magnification and overview passed", profile);
  const settings = async () => {
    await key("Enter");
    await button("Reading settings").click();
  };
  const profileChoice = page.getByLabel("Reading profile", { exact: true });
  await settings();
  await profileChoice.selectOption("Manga");
  assert.equal(await button("Manga mode").getAttribute("aria-pressed"), "true");
  await page.getByLabel("Fit", { exact: true }).selectOption("Height");
  await profileChoice.selectOption("Comics");
  assert.equal(
    await button("Manga mode").getAttribute("aria-pressed"),
    "false",
  );
  assert.equal(
    await page.getByLabel("Fit", { exact: true }).inputValue(),
    "Whole page",
  );
  await profileChoice.selectOption("Manga");
  assert.equal(
    await page.getByLabel("Fit", { exact: true }).inputValue(),
    "Height",
  );
  await key("Escape");
  await key("ArrowLeft");
  await at(13);
  await key("End");
  await at(26);
  await key("ArrowLeft");
  await button("Read again").click();
  await at(0);
  await key("End");
  await at(26);
  await key("F11");
  await page.waitForFunction(() => !!document.fullscreenElement);
  await key("ArrowLeft");
  await button("Next volume · Volume 2").click();
  await page.getByRole("dialog", { name: "Volume 2", exact: true }).waitFor();
  await at(0);
  assert.ok(await page.evaluate(() => !!document.fullscreenElement));
  await key("Escape");
  await page.waitForFunction(() => !document.fullscreenElement);
  await settings();
  assert.equal(await profileChoice.inputValue(), "Manga");
  await key("Escape");
  await key("Escape");
  await button("Settings").click();
  await button("Reading").click();
  await page.getByRole("switch", { name: "Auto-open next volume" }).click();
  await button("Close settings").click();
  console.log("Checking automatic continuation and folder boundaries");
  await open("Volume 2");
  await key("End");
  await at(2);
  await key("ArrowLeft");
  await page.getByRole("dialog", { name: "Volume 10", exact: true }).waitFor();
  await at(0);
  await key("End");
  await at(2);
  await key("ArrowLeft");
  await button("Return to library").click();
  await page.locator(".reader").waitFor({ state: "detached" });
  await page
    .locator(".tile")
    .filter({ hasText: "Volume 2" })
    .getByText(/Read/)
    .waitFor();
  await open("Manual");
  await settings();
  assert.equal(await profileChoice.inputValue(), "Default");
  await profileChoice.selectOption("PDF");
  await key("Escape");
  await button("Page overview").click();
  await button("Go to page 2").locator("canvas").waitFor();
  await button("Go to page 2").click();
  await at(1);
  await key("ArrowRight");
  await button("Return to library").click();
  await open("Manual");
  await settings();
  assert.equal(await profileChoice.inputValue(), "PDF");
  await key("Escape");
  await key("Escape");
  console.log("Profiles, PDF thumbnails and end-of-book checks passed");
  console.log("Checking reading lists");
  async function add(name: string) {
    await page.getByRole("searchbox").fill(name);
    await button("Actions for " + name).click();
    await button("Add to reading list").click();
  }
  await add("Volume 1");
  await page.getByLabel("List name").fill("Event");
  await button("Create and add").click();
  await add("Crossover");
  await button("Event").click();
  await button("Reading lists").click();
  await button("Move up Crossover").click();
  await button("Rename list").click();
  await page.getByLabel("List name").fill("Event order");
  await button("Save").click();
  await page.reload();
  await button("Reading lists").click();
  await page
    .getByRole("option", { name: "Event order (2)" })
    .waitFor({ state: "attached" });
  const entries = page.locator(".list-open");
  await entries.first().filter({ hasText: "Crossover" }).waitFor();
  await entries.first().click();
  await at(0);
  await key("End");
  await at(2);
  await key("ArrowRight");
  await page.getByRole("dialog", { name: "Volume 1", exact: true }).waitFor();
  await page.locator(".sheet canvas").first().waitFor();
  await key("End");
  await at(26);
  await key("ArrowLeft");
  await button("Return to library").click();
  // Make the next list entry differ from the ordinary folder successor.
  await button("Move down Crossover").click();
  async function finishVolumeOne() {
    await page.locator(".sheet canvas").first().waitFor();
    await key("End");
    await at(26);
    await key("ArrowLeft");
    await button("Next volume · Volume 2").waitFor();
    await button("Continue reading list · Event order Crossover").waitFor();
  }
  await entries.first().click();
  await finishVolumeOne();
  await button("Continue reading list · Event order Crossover").click();
  await page.getByRole("dialog", { name: "Crossover", exact: true }).waitFor();
  await page.locator(".sheet canvas").first().waitFor();
  await key("Escape");
  await button("Library").click();
  await page.getByRole("searchbox").fill("Volume 1");
  await open("Volume 1");
  await finishVolumeOne();
  await button("Next volume · Volume 2").click();
  await page.getByRole("dialog", { name: "Volume 2", exact: true }).waitFor();
  await page.locator(".sheet canvas").first().waitFor();
  await key("Escape");
  await button("Reading lists").click();
  await button("Remove from list Crossover").click();
  assert.equal(await entries.count(), 1);
  await button("Delete list").click();
  await button("Confirm deletion").click();
  await page.getByText("Choose your reading order").waitFor();
  await button("Library").click();
  await page.getByRole("searchbox").fill("Volume 1");
  await open("Volume 1");
  await key("End");
  await at(26);
  await key("ArrowLeft");
  await page.getByRole("dialog", { name: "Volume 2", exact: true }).waitFor();
  await key("Escape");
  console.log(
    "List persistence, cross-folder continuation and folder fallback passed",
  );
  assert.deepEqual(
    await readFile(join(folder, "Volume 1.cbz")),
    Buffer.from(original),
  );
  await page.getByRole("searchbox").fill("Sequence");
  await open("Sequence");
  await at(0);
  await key("Enter");
  const guide = button("Guided reading");
  assert.equal(await guide.getAttribute("aria-pressed"), "false");
  await guide.click();
  const panel = async (n: number, red: number, green: number) => {
    await page.getByText("Panel " + n + " of 4", { exact: true }).waitFor();
    assert.equal(
      await button("Go to panel " + n).getAttribute("aria-current"),
      "step",
    );
    assert.deepEqual(
      await page
        .locator(".sheet:last-child canvas")
        .evaluate((el: HTMLCanvasElement) =>
          Array.from(el.getContext("2d")!.getImageData(10, 10, 1, 1).data),
        ),
      [red, green, 30, 255],
    );
  };
  await panel(1, 20, 50);
  await button("Go to panel 4").click();
  await panel(4, 200, 180);
  await button("Go to panel 1").click();
  await panel(1, 20, 50);
  await key("Escape");
  await open("Sequence");
  await key("Enter");
  await guide.click();
  await panel(1, 20, 50);
  await page.mouse.move(260, 240);
  await page.mouse.wheel(0, 120);
  await panel(2, 200, 50);
  await key("ArrowRight");
  await panel(3, 20, 180);
  await key("ArrowRight");
  await panel(4, 200, 180);
  await key("ArrowRight");
  await at(1);
  await page.getByText("Full page", { exact: true }).waitFor();
  assert.equal(await page.locator(".panel-map").count(), 0);
  await key("ArrowLeft");
  await panel(4, 200, 180);
  await button("Manga mode").click();
  await panel(1, 200, 50);
  await guide.click();
  assert.equal(
    await page
      .locator(".sheet:last-child canvas")
      .evaluate((el: HTMLCanvasElement) => el.width),
    80,
  );
  await guide.click();
  await key("End");
  await at(2);
  await panel(1, 200, 50);
  for (let i = 0; i < 3; i++) await key("ArrowLeft");
  await panel(4, 20, 180);
  await key("ArrowLeft");
  await button("Return to library").click();
  await open("Sequence");
  await key("Enter");
  assert.equal(await guide.getAttribute("aria-pressed"), "false");
  await key("Escape");
  console.log("Guided panel order, wheel, fallback, manga and opt-in passed");
  assert.deepEqual(errors, []);
} finally {
  await app.close();
}
