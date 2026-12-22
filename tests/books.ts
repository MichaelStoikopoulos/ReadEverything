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
function png(color: number[]) {
  const be = (n: number) => int(n).reverse();
  function chunk(name: string, data = Buffer.alloc(0) as Buffer) {
    const body = Buffer.concat([Buffer.from(name), data]);
    return Buffer.concat([be(data.length), body, be(crc32(body))]);
  }
  const row = Buffer.from([0, ...Array(80).fill(color).flat()]);
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk(
      "IHDR",
      Buffer.concat([be(80), be(120), Buffer.from([8, 2, 0, 0, 0])]),
    ),
    chunk("IDAT", deflateSync(Buffer.concat(Array(120).fill(row)))),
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
