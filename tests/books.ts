import { open } from "node:fs/promises";
import { crc32, deflateSync } from "node:zlib";
import { zipSync } from "fflate";
import { PDFDocument, rgb } from "pdf-lib";
import { readFile, mkdir, writeFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

function int(n: number, width = 4) {
  const bytes = Buffer.alloc(width);
  bytes.writeUIntLE(n >>> 0, 0, width);
  return bytes;
}
function vint(n: number): Buffer {
  return n < 128
    ? Buffer.from([n])
    : Buffer.concat([Buffer.from([n | 128]), vint(n >>> 7)]);
}
export function png(
  color: number[],
  width = 80,
  pixel?: (x: number, y: number) => number[],
) {
  const be = (n: number) => int(n).reverse();
  function chunk(name: string, data = Buffer.alloc(0) as Buffer) {
    const body = Buffer.concat([Buffer.from(name), data]);
    return Buffer.concat([be(data.length), body, be(crc32(body))]);
  }
  const row = Buffer.from([0, ...Array(width).fill(color).flat()]);
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk(
      "IHDR",
      Buffer.concat([be(width), be(120), Buffer.from([8, 2, 0, 0, 0])]),
    ),
    chunk(
      "IDAT",
      deflateSync(
        Buffer.concat(
          pixel
            ? Array.from({ length: 120 }, (_, y) =>
                Buffer.from([
                  0,
                  ...Array.from({ length: width }, (_, x) =>
                    pixel(x, y),
                  ).flat(),
                ]),
              )
            : Array(120).fill(row),
        ),
      ),
    ),
    chunk("IEND"),
  ]);
}
export const images: Record<string, Buffer> = {
  "10.png": png([30, 60, 220]),
  "2.png": png([30, 180, 80]),
  "1.png": png([210, 40, 50]),
};

// Minimal single-volume RAR archives, method Store. No proprietary encoder required.
function rar5() {
  function header(...fields: Buffer[]) {
    const data = Buffer.concat(fields),
      body = Buffer.concat([vint(data.length), data]);
    return Buffer.concat([int(crc32(body)), body]);
  }
  const parts: Buffer[] = [
    Buffer.from("526172211a070100", "hex"),
    header(Buffer.from([1, 0, 0])),
  ];
  for (const [name, data] of Object.entries(images)) {
    parts.push(
      header(
        Buffer.from([2, 2]),
        vint(data.length),
        vint(4),
        vint(data.length),
        vint(32),
        int(crc32(data)),
        Buffer.from([0, 0, name.length]),
        Buffer.from(name),
      ),
      data,
    );
  }
  return Buffer.concat([...parts, header(Buffer.from([5, 0, 0]))]);
}
function rar4() {
  function header(type: number, flags: number, data: Buffer) {
    const body = Buffer.concat([
      Buffer.from([type]),
      int(flags, 2),
      int(data.length + 7, 2),
      data,
    ]);
    return Buffer.concat([int(crc32(body) & 65535, 2), body]);
  }
  const parts: Buffer[] = [
    Buffer.from("526172211a0700", "hex"),
    header(0x73, 0, Buffer.alloc(6)),
  ];
  for (const [name, data] of Object.entries(images)) {
    parts.push(
      header(
        0x74,
        0x8000,
        Buffer.concat([
          int(data.length),
          int(data.length),
          Buffer.from([2]),
          int(crc32(data)),
          int(0),
          Buffer.from([29, 48]),
          int(name.length, 2),
          int(32),
          Buffer.from(name),
        ]),
      ),
      data,
    );
  }
  return Buffer.concat([...parts, header(0x7b, 0, Buffer.alloc(0))]);
}
export async function books() {
  const root = await mkdtemp(join(tmpdir(), "Folio-"));
  const dir = join(root, "Série 2", "巻");
  await mkdir(dir, { recursive: true });
  const pdf = await PDFDocument.create();
  for (const color of [rgb(1, 0, 0), rgb(0, 1, 0), rgb(0, 0, 1)])
    pdf.addPage([200, 300]).drawRectangle({ width: 200, height: 300, color });
  const files: Record<string, Uint8Array> = {
    "Book 4.cbr": await readFile("tests/fixtures/solid4.cbr"),
    "Book 5.cbr": await readFile("tests/fixtures/solid5.cbr"),
    "Book 6.cbr": zipSync(
      Object.fromEntries(
        Object.entries(images).map(([name, data]) => ["Tome 01/" + name, data]),
      ),
    ),
    "Book 7.cbr": await readFile("tests/fixtures/pages.7z"),
    "Book 8.cbz": rar5(),
    "Book 10.CbZ": zipSync(images),
    "Book 2.CBR": rar5(),
    "Book 1.cbr": rar4(),
    "Print.pdf": await pdf.save(),
    "Print copy.cbr": await pdf.save(),
    "Broken.cbz": Buffer.from("oops"),
  };
  for (const [name, data] of Object.entries(files))
    await writeFile(join(dir, name), data);
  return { dir, root, files };
}

// Separate the xref from the page objects with a sparse, unreferenced stream.
// This exercises seeks across a large file without allocating it in JS.
export async function largePdf(file: string) {
  const doc = await PDFDocument.create();
  for (const color of [rgb(1, 0, 0), rgb(0, 1, 0), rgb(0, 0, 1)])
    doc.addPage([200, 300]).drawRectangle({ width: 200, height: 300, color });
  const padding = doc.context.register(doc.context.stream("PAD_HERE"));
  const data = Buffer.from(await doc.save({ useObjectStreams: false }));
  const start = data.indexOf("xref\n");
  if (start < 0) throw Error("Missing xref");
  const offset = 128 * 1024 ** 2;
  // Replace only the last stream. All object offsets remain unchanged.
  const at = data.lastIndexOf(
    String(padding.objectNumber) + " 0" + " obj",
    start,
  );
  if (at < 0 || !data.subarray(at, start).includes("PAD_HERE"))
    throw Error("Missing padding stream");
  const end = "\nendstream\nendobj\n";
  const header =
    String(padding.objectNumber) +
    " 0" +
    " obj\n<< /Length 0000000000 >>\nstream\n";
  const size = offset - at - header.length - end.length;
  const trailer =
    end +
    data
      .subarray(start)
      .toString("latin1")
      .replace(/startxref\s+\d+/, "startxref\n" + offset);
  const handle = await open(file, "wx");
  try {
    await handle.write(data.subarray(0, at));
    await handle.write(
      header.replace("0000000000", String(size).padStart(10, "0")),
    );
    await handle.write(
      Buffer.from(trailer, "latin1"),
      0,
      trailer.length,
      offset - end.length,
    );
  } finally {
    await handle.close();
  }
}
