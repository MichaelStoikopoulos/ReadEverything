import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { path7z } from "7zip-bin-full";
import { zipSync, strToU8 } from "fflate";

export async function extended() {
  const dir = await mkdtemp(join(tmpdir(), "folio-formats-"));
  for (const [name, type] of [
    ["Seven.cb7", "7z"],
    ["Bundle.cbt", "tar"],
    ["Panels.zip", "zip"],
  ]) {
    execFileSync(
      path7z,
      ["a", "-t" + type, join(dir, name), "10.gif", "2.webp", "1.jpg"],
      { cwd: resolve("tests/fixtures/images") },
    );
  }
  await writeFile(
    join(dir, "Archive.rar"),
    await readFile("tests/fixtures/solid5.cbr"),
  );
  return dir;
}
export async function novel() {
  const text = Array.from(
    { length: 80 },
    (_, i) =>
      "<p>Section " +
      i +
      ". A quiet morning in the garden. Sunlight reaches the trees along the edge of the path.</p>",
  ).join("");
  return zipSync({
    mimetype: [strToU8("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": strToU8(
      '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="Book/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
    ),
    "Book/content.opf": strToU8(
      '<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="id" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Morning</dc:title><dc:language>en</dc:language><dc:identifier id="id">urn:folio:morning</dc:identifier><meta property="dcterms:modified">2026-01-01T00:00:00Z</meta></metadata><manifest><item id="cover" href="art.jpg" properties="cover-image" media-type="image/jpeg"/><item id="one" href="start.xhtml" media-type="application/xhtml+xml"/><item id="two" href="end.xhtml" media-type="application/xhtml+xml"/><item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="one"/><itemref idref="two"/></spine></package>',
    ),
    "Book/art.jpg": await readFile("tests/fixtures/images/1.jpg"),
    "Book/nav.xhtml": strToU8(
      '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><ol><li><a href="start.xhtml">Start</a></li></ol></nav></body></html>',
    ),
    "Book/start.xhtml": strToU8(
      '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Start</title></head><body><h1>Morning light</h1><script>window.injected=true</script><img src="https://example.org/remote.jpg" alt=""/>' +
        text +
        "</body></html>",
    ),
    "Book/end.xhtml": strToU8(
      '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>End</title></head><body><h2>Evening</h2><img src="art.jpg" alt="Artwork"/></body></html>',
    ),
  });
}
