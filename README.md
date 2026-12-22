# Folio

An offline desktop reader for local comics and PDFs. This development build covers the first reading workflow. There is no installer yet.

## Windows quick start and updates

Install Node.js 24 LTS. Close every Folio window, extract the latest ZIP into a **new folder**, then double-click **Start Folio.cmd** beside `package.json`. Leave the terminal open while reading. The launcher installs dependencies on first use and runs `npm start` from its own directory each time.

If npm reports `EUSAGE` or a missing lockfile, use **Extract All** on the full ZIP. Open the inner `ReadEverything-…` folder. Confirm that `Start Folio.cmd`, `package.json`, `package-lock.json`, `native` and `ui` are together. Launch from there. If all five are present, open a terminal in that folder and run `npm.cmd --prefix . ci --include=dev` followed by `npm.cmd --prefix . start`. This uses the project's locked versions.

Check for **v0.1.2** beside Folio in the library. GitHub updates do not change previously extracted copies. The message “Encrypted, solid or split archive” identifies the older reader. If a cover still fails, hover over it for the reason or open the comic to see the error. Your saved library and positions live outside the extracted folder.

## Run from source

Use Node.js 24 LTS (tested with 24.22.3), npm and a graphical desktop. On Windows start with x64 Windows 10 or 11 and run these commands in PowerShell at the repository root. No separately installed RAR utility, Rust toolchain or web server is required.

```sh
npm ci
npm start
```

Installation and the initial Electron binary download need internet access to npm and Electron's GitHub releases. To prepare the runtime before going offline, run `node node_modules/electron/install.js` after installation. Once built, `npx --no-install electron .` launches the existing build. Linux requires Electron's GTK/NSS libraries and a working Chromium sandbox.

Choose one or more folders. Each root opens as a collection. Use breadcrumbs, Backspace or Escape to go up, the size slider to adjust covers, and Rescan after changing files. Click a book to open it. Click the page to show or hide controls. Enter reveals them from the reading canvas.

| Action | Input |
| --- | --- |
| Next / previous | Wheel down / up, Right / Left, Space / Shift+Space |
| Jump | Home, End or the page slider |
| Return to the same shelf | Escape or the back arrow |

The current page is saved after it renders. Roots and zero-based positions live in `library.sqlite` in Electron's userData directory (normally `%APPDATA%\folio` on Windows). Identity is based on the canonical file path. Moving or renaming a book can lose its association. Replacing it at the same path can reuse a position. A missing root retains its records.

## Format evidence and limits

| Extension | Exercised on Linux x64 |
| --- | --- |
| CBZ | Deflated ZIP with PNG pages stored in 10, 2, 1 order and read as 1, 2, 10 |
| CBR | Single-volume RAR4 and RAR5 with both stored and solid-compressed PNG pages. |
| PDF | Three-page vector PDF rendered through a bundled PDF.js worker |

Folio lists files by extension and selects the decoder from their contents. A ZIP comic named `.cbr` uses the ZIP reader, and a RAR named `.cbz` uses the RAR reader. The library label still reflects the filename. A 7z archive or PDF with a comic extension can also open. Folio leaves the file and its name unchanged. Unknown headers produce an error showing the first eight bytes in hexadecimal.

Encrypted and multipart archives are unsupported. Solid RAR files can be slower to seek because 7-Zip may need to decode earlier entries before returning the requested page. JPEG, WebP and GIF are recognized but only PNG was exercised. Animated playback, raw ZIP/RAR extensions, EPUB, CB7 and CBT are outside this build. Complex PDFs, embedded fonts, very large files and damaged documents need broader testing.

- Archives are listed with native 7-Zip, then individual members are read to stdout without a shell or disk extraction. Limits include a 4 MiB listing, 10,000 entries, 32 MiB per image, 4 GiB total declared member bytes, 40 megapixels per image and 15 seconds per command. These checks do not provide full isolation against hostile decoders or concurrent filesystem changes.
- PDFs currently load into memory with a 96 MiB file limit. Pages render on demand. No PDF scripting, links or interactive forms. PDF.js worker, character maps, fonts, color profiles and decoder assets ship locally.
- Single-page, fit-entire-page, left-to-right reading. No spreads, zoom, fullscreen, preview scrubbing or settings yet. Covers are generated near the viewport. The index is rescanned at launch. Disk thumbnails, grid virtualization, automatic watching, search and managing saved roots remain future work.

## Architecture and distribution

Electron 42.11.18 provides the native picker and a consistent Chromium renderer. React 19.3.1, strict TypeScript 5.9.3 and Vite 7.3.8 power the interface. This environment lacked Cargo, WebKitGTK development libraries and administrator access. Electron made desktop testing possible here at the cost of a larger runtime. Tauri 2 with Rust and Windows WebView2 remains an alternative behind the typed bridge in `shared.ts`.

- `native/main.ts` serves only bundled assets, denies renderer permissions, navigation, popups and network loads, and checks IPC senders. An isolated preload exposes four operations. The renderer cannot supply arbitrary filesystem paths.
- `native/worker.ts` runs scans, Node SQLite persistence and archive requests off the window thread. The library skips symbolic links and checks resolved paths before reads. The application never writes to the original books.
- `ui/document.ts` adapts comics and PDFs to a common page interface. Two concurrent cover jobs, a three-page neighborhood and coalesced navigation bound routine work. The reader keeps the outgoing canvas until the next is ready. A charcoal shelf, pale blue accents, compact Lucide controls and a separate black reading surface keep artwork central. Reference screenshots are design guidance only.

Exact dependencies are locked in `package-lock.json`. Electron and React use MIT terms, Chromium includes third-party notices, Lucide uses ISC and inherited icon notices, PDF.js 6.5.438 uses Apache-2.0 with separate bundled asset licenses. The MIT wrapper `7zip-bin-full` 26.6.0 supplies 7-Zip 26.06. Its binaries carry LGPL, BSD and unRAR restrictions including restrictions on recreating RAR compression. Before distribution preserve platform license files, provide applicable source and notices, and review redistribution obligations. Package the Windows helper executable and its matching DLL together outside ASAR. A ZIP-only library would not decode CBR.

## Verification

```sh
npm run check
npm test
npm run build
npm run smoke
npm run fixtures
```

The check runs strict type checking, ESLint and Prettier. Core tests cover real archive bytes, natural order, library scope, restart persistence and input logic. The build produces `dist/`. The Playwright smoke test rebuilds, launches Electron with an isolated profile, substitutes only the OS picker result, and checks real files, covers, page colors, navigation, reopening, overlays, reduced motion, corrupt input and unchanged originals. On headless Linux use `xvfb-run -a npm run smoke`. Playwright's Linux launch disables Chromium sandboxing for this generated-fixture test. Normal startup retains sandboxing. The cloud machine lacked a configured sandbox helper, so a normal interactive launch remains unverified.

### Windows acceptance still required

1. Run the commands above on Windows x64. The workflow in `.github/workflows/windows.yml` automates install, checks, tests and the Electron smoke run when triggered. No Windows run has been observed.
2. Run `npm run fixtures` and copy the printed temporary folder path. Run `npm start`. Cancel the real picker, reopen it, select that folder and another root. Follow the nested Unicode folders. Books 1 and 2 are stored RAR4 and RAR5, Books 4 and 5 are solid-compressed RAR4 and RAR5, Book 6 is ZIP named CBR, Book 7 is 7z named CBR, Book 8 is RAR5 named CBZ, Book 10 is CBZ, and Print and Print copy are PDFs with different extensions. Expect red, green, blue in sequence. Broken should show a recoverable error.
3. Repeat with permitted compressed non-solid RAR4 and RAR5 comics created with WinRAR. Verify the archive type and compression method independently, confirm page order, and check distinct encrypted and multipart errors. Compare source hashes with PowerShell `Get-FileHash` before and after.
4. Disconnect the network, restart, verify exact resume and test physical mouse and precision trackpad input, rapid reversals, slider focus, keyboard-only use and reduced motion. Check small and maximized windows at 100%, 125%, 150% and 200% scaling. Profile long sessions and large libraries on real hardware before making frame-rate claims.
5. Installer creation, signing, clean-machine installation and packaged helper discovery are separate release work.

See [the checklist](DEVELOPMENT_CHECKLIST.md) for the evidence and remaining phases.
