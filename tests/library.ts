import { mkdir, mkdtemp, rename, writeFile, unlink } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { Page } from "playwright";
import assert from "node:assert/strict";

export async function libraryChecks(
  page: Page,
  dir: string,
  bytes: Uint8Array,
) {
  console.log("Testing automatic library changes");
  await page.setViewportSize({ width: 1152, height: 800 });
  const title = (name: string) =>
    page
      .locator(".tile")
      .filter({ has: page.getByText(name, { exact: true }) });
  const action = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const filter = page.getByLabel("Filter books");
  const search = page.getByRole("searchbox");
  const file = join(dir, "New arrival.cbz");
  await writeFile(file, "small");
  await title("New arrival").locator(".cover[title]").waitFor();
  await writeFile(file, bytes);
  await title("New arrival").locator("canvas").waitFor();
  await title("New arrival").click();
  await page.locator(".sheet canvas").waitFor();
  await page.keyboard.press("ArrowRight");
  await page.locator(".sheet:last-child canvas[data-index='1']").waitFor();
  await page.keyboard.press("Enter");
  await action("Favorite").click();
  await action("Bookmark page").click();
  await page
    .locator('button[aria-label="Bookmark page"][aria-pressed=true]')
    .waitFor();
  await action("Previous page").click();
  await page.locator(".sheet canvas[data-index='0']").waitFor();
  await action("Bookmark page").click();
  const jumps = page.getByLabel("Jump to bookmark", { exact: true });
  await jumps.locator("option[value='0']").waitFor({ state: "attached" });
  await action("Go to Page 2").click();
  await page.locator(".sheet canvas[data-index='1']").waitFor();
  await jumps.selectOption("0");
  await page.locator(".sheet canvas[data-index='0']").waitFor();
  await action("Bookmark page").click();
  await action("Go to Page 1").waitFor({ state: "detached" });
  await action("Go to Page 2").click();
  await page.locator(".sheet canvas[data-index='1']").waitFor();
  await page.keyboard.press("Escape");
  await filter.selectOption("Favorites");
  await title("New arrival").waitFor();
  assert.equal(await page.locator(".tile").count(), 1);
  const sub = join(dir, "Moving");
  await mkdir(sub);
  const moved = join(sub, "Renamed.cbz");
  await rename(file, moved);
  await title("Renamed").waitFor();
  await filter.selectOption("Bookmarks");
  await title("Renamed").click({ button: "right" });
  await action("Page 2").click();
  await page.locator(".sheet canvas[data-index='1']").waitFor();
  await page.keyboard.press("Escape");
  await action("Actions for Renamed").click();
  await action("Mark read").click();
  await filter.selectOption("Completed");
  await title("Renamed").waitFor();
  await action("Actions for Renamed").click();
  await action("Mark unread").click();
  await filter.selectOption("Unread");
  await title("Renamed").waitFor();
  await unlink(moved);
  await title("Renamed").waitFor({ state: "detached" });
  await action("Clear").click();
  await action("Library").click();
  await search.fill("book 10");
  await title("Book 10").waitFor();
  assert.equal(await page.locator(".tile").count(), 1);
  await search.fill("");
  await action("Continue reading").click();
  await title("Book 10").waitFor();
  await action("Clear").click();
  console.log("Testing virtual grid");
  const start = Date.now();
  for (let i = 1; i <= 1000; i += 25)
    await Promise.all(
      Array.from({ length: 25 }, (_, j) =>
        writeFile(join(sub, "Issue " + (i + j) + ".cbz"), bytes),
      ),
    );
  await search.fill("Issue ");
  await page.getByText("1000 books", { exact: true }).waitFor();
  await title("Issue 1").locator("canvas").waitFor();
  const mounted = await page.locator(".tile").count();
  assert.ok(mounted > 0 && mounted < 80);
  const shelf = page.locator(".shelf");
  await shelf.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await title("Issue 1000").locator("canvas").waitFor();
  console.log(
    "1,000 CBZs including writes, debounce and first/last covers:",
    Date.now() - start,
    "ms,",
    mounted,
    "mounted",
  );
  const offset = await shelf.evaluate((el) => el.scrollTop);
  await rename(join(sub, "Issue 1000.cbz"), join(sub, "Issue 1001.cbz"));
  await title("Issue 1001").waitFor();
  assert.ok(
    Math.abs((await shelf.evaluate((el) => el.scrollTop)) - offset) < 3,
  );
  await search.fill("");
  console.log("Testing drop");
  const outside = await mkdtemp(join(tmpdir(), "folio-drop-"));
  const dropped = join(outside, "Dropped.cbz");
  await writeFile(dropped, bytes);
  const client = await page.context().newCDPSession(page);
  for (const type of ["dragEnter", "dragOver", "drop"] as const) {
    await client.send("Input.dispatchDragEvent", {
      type,
      x: 120,
      y: 160,
      data: { items: [], files: [dropped], dragOperationsMask: 1 },
    });
  }
  await page.getByRole("dialog", { name: "Dropped" }).waitFor();
  await page.locator(".sheet canvas").waitFor();
  await page.keyboard.press("Escape");
  await client.detach();
}
