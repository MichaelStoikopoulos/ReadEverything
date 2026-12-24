import { cp } from "node:fs/promises";
for (const name of ["cmaps", "iccs", "standard_fonts", "wasm"]) {
  await cp("node_modules/pdfjs-dist/" + name, "dist/assets/" + name, {
    recursive: true,
    filter: (path) => !path.includes("quickjs"),
  });
}
await cp("branding/selida.png", "dist/assets/selida.png");
