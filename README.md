# Selida

An offline desktop reader for comics, PDFs and reflowable EPUBs. Selida 1.0.0 is the new name for Folio. It adds a numbered panel map, dark gutter detection and a gold Σ book icon. Selida opens maximized. Use Restore Down for a smaller window or F11 in the reader for fullscreen.

Selida uses the gold open book in the library, window and Windows executable. If a pinned shortcut keeps the old icon after updating, close Selida, unpin the shortcut, launch the updated Selida.exe and pin it again.

## Windows x64 quick start

1. Download [Selida-Windows-x64.zip](https://github.com/MichaelStoikopoulos/ReadEverything/releases/latest/download/Selida-Windows-x64.zip) from [GitHub Releases](https://github.com/MichaelStoikopoulos/ReadEverything/releases/latest). The portable build includes its runtime. No Node.js or administrator installation is required.
2. Close Selida. Use **Extract All** into a new folder under your user account. Keep the files together. The build is unsigned and Windows SmartScreen may display a warning.
3. Double-click **Selida.exe**. The version appears beside Settings in the expanded sidebar or on the welcome screen. The existing library and reading positions use the same local profile as the source build on the same Windows account.

### Updating

**From Folio v0.3.2 through v0.9.0** — Close the reader and run **Update Folio.cmd** once. When it finishes, open **Selida.exe** in that same folder and repin it. The old updater's final message still says Folio. Use **Update Selida.cmd** for all future releases. The compatibility ZIP adds the new names and keeps two old launchers for that one migration. Both executables run the same Selida build. Leave those files in place until the next in-place update removes them. New installations only need the Selida ZIP.

**From older releases or a fresh download** — Extract the Selida ZIP into a new folder. The internal package name, local origin and profile path remain `folio` to preserve your SQLite library, reading lists and preferences on the same account.

**From Selida** — Close the app and double-click **Update Selida.cmd**. No update check runs while reading.

The updater downloads the full newer ZIP from GitHub into temporary space inside this writable folder. It compares SHA-256 with GitHub release metadata, checks the package version and validates the installed and incoming files against their respective manifests. The checksum verifies file integrity and does not provide publisher signing. Allow room for the archive, extracted app and temporary runtime.

Selida replaces managed components in place and removes its temporary backup after success. Personal files alongside Selida are left alone. Keep books outside managed subfolders such as `resources`, `locales` and `notices`. Changes inside a managed component block the update. Settings, library and progress remain in the local user profile.

If a file move fails, the updater tries to reverse completed moves. A power loss or forced termination can interrupt recovery. Keep any reported recovery folder and extract a fresh full ZIP to a clean directory if needed. A future release that changes the batch launcher itself also requires manual extraction.

## Run from source

Use Node.js 24 LTS (tested with 24.22.3), npm and a graphical desktop. On Windows start with x64 Windows 10 or 11 and run these commands in PowerShell at the repository root. No separately installed RAR utility, Rust toolchain or web server is required.

```sh
npm ci
npm start
```

Installation and the initial Electron binary download need internet access to npm and Electron's GitHub releases. To prepare the runtime before going offline, run `node node_modules/electron/install.js` after installation. Once built, `npx --no-install electron .` launches the existing build. Linux requires Electron's GTK/NSS libraries and a working Chromium sandbox.

On Windows, **Start Selida.cmd** is the source launcher. Keep it beside both package manifests in the complete checkout.

## Home and navigation

Home features your most recently read unfinished book. Use the arrows to switch between unfinished books. **Resume reading** explicitly opens the saved position even when automatic resume is off. With no unfinished books, Home features recent additions instead. The backdrop enlarges, blurs and darkens the local cover. Its framing varies by book. No extra artwork is fetched or generated. Turn it off in **Settings → Appearance → Home cover background**.

Home includes up to eight folder shortcuts and twelve recent additions. With one library root, its immediate subfolders appear as shortcuts when available. Choose **Library** for the complete original hierarchy. Use **Favorites** and **History** across all folders, or select the Selida logo to collapse the sidebar on wide windows. Windows up to 900 pixels wide use the compact layout automatically. Open a book’s **… → Book details** for its cover, format and progress.

## Display titles

Selida shows `2013_10---INFINITY---01 (Jonathan Hickman)` as **Infinity** with **Issue 01 · Jonathan Hickman · 2013** on Home. It recognizes explicit issue numbers (`#01`, `---01`, `Issue 01`) and volume or chapter markers (`V03`, `Vol.`, `Volume`, `T01`, `Tome`, `Ch.`, `Chapter`). For example, `Choujin.X.T01.FRENCH.CBZ.eBook-Paprika+` displays as **Choujin X · Tome 01**. Selida only removes recognized trailing release tags when it finds a numbered title. Ambiguous names may still need manual editing. Bare numbers stay in the title. Long headings use up to two lines. Hover over the heading to see the original name.

Choose **… → Book details → Edit title** to replace the entire display label for one book. Choose **Use automatic title** to reset it. Overrides live in the local SQLite catalog. You can search by the displayed label or original filename stem. The original files and their natural folder order stay unchanged.

## Library

Choose one or more folders or drop folders into the library. Selida shows the original hierarchy. Use the breadcrumbs, Backspace or Escape to go up. Cover size is saved automatically. Drop a supported book to open it and list it under **Individual books** if it is outside your existing folders. Dropping several files adds them together. Only dropped files and chosen folders are indexed.

- Press **Ctrl+F** to search by title within the current folder and its descendants. Search at Library to include all roots. Use the first menu for unread, reading, completed, favorite and bookmarked books. **Clear** restores the folder view.
- Sort by natural title, newest addition, recent reading or progress. In the folder view, collections stay first and use their highest matching book value. Existing files discovered together have the same date added.
- **Continue reading** shows unfinished titles. **Recently read** shows books opened since upgrading, ordered by the last displayed page time. Opening the final page sets Completed. Reading an earlier page resumes Reading.
- Right-click a book or use its **…** button to open it, toggle favorites, mark read or unread, jump to bookmarks or show the original in its folder. Mark unread resets the resume page. It keeps bookmarks, favorites and history.
- In the reader, click the heart to favorite the book and the bookmark icon to save or remove the current page. A gold marker appears above the progress bar. Click it to jump back, or use the gold bookmark count beside the bar to choose from all saved positions, even when markers overlap. Comics and PDFs show page numbers. EPUBs show percentages and remember the passage across font changes. **Reading settings → Bookmarks** also works.

With watching enabled, native filesystem watchers wait for 850 ms of quiet before a background scan. A periodic 90-second scan and the manual refresh button reconcile missed changes. A partial file may show a temporary error until another write triggers a retry. Changes received while reading are applied on return to the shelf. During a scan the worker checks the selected trees again. Only nearby tiles and changed covers need rendering. Large collections (over 80 items) use a window of rows around the viewport.

## Reading lists

Right-click a book or use **… → Add to reading list**. Choose an existing list or enter a name and click **Create and add**. Open **Reading lists** in the sidebar to switch lists, reorder books with the arrows, rename a list or remove entries. Deleting a list keeps your files, progress and bookmarks. Selida stores names and catalog IDs in local app storage. A temporarily missing book keeps its place.

After the last page of a comic or PDF, turn forward once more. **Continue reading list** shows the list name and the next book, even if you opened the current book from Home, search or Library. **Next volume** follows folder order. Each distinct destination appears once. Selida checks every list containing the book and never skips over a missing entry.

If several destinations are available, Selida waits for your choice even with auto-open enabled. With one destination, auto-open follows the route you started on. At the end of a list, switching to folder order requires a click. EPUBs can be listed and opened, but leaving an EPUB for the next entry still requires returning to the list.

## Settings

Open the gear in the library. Changes save locally.

- **Appearance** controls the light, dark or system theme, accent, cover size and interface animations. Reader background brightness changes the area around the page and leaves the artwork untouched.
- **Reading** sets comic and PDF layout, fit, manga direction and turn animation. You can also adjust wheel sensitivity, idle controls and resume behavior.
- **Library** lists sources. Add a folder, rescan, switch automatic watching on or off, or clear cached covers. Use the trash icon and confirm **Remove** to forget a source. Its files and reading history stay on disk. Covers regenerate on demand.
- **Shortcuts** lets you assign an extra letter to next page, previous page, fullscreen or return to library. Standard keys remain available.

## Reading EPUBs

Open **Reading settings** for typeface, size, line spacing and chapter navigation. The default Pages mode reflows text into horizontal pages. Choose Continuous to scroll vertically. Bookmarks and resume use text positions so the same passage can be found after changing the font or window size.

Selida reads a subset of DRM-free EPUB with UTF-8 XML and XHTML. It rebuilds headings, paragraphs and local raster images in a simplified layout. Author styles, scripts, remote content, fixed layouts, vector drawings and interactive elements are unsupported. Some books may have no usable cover. Limits include 512 spine items, 2 MiB per XML or chapter file and 8 MiB total text input.

## Reading comics and PDFs

Click a book to open it. Click the page to show or hide controls. Enter reveals them from the reading canvas.

| Action | Input |
| --- | --- |
| Next / previous | Wheel down / up, Right / Left, Space / Shift+Space |
| Magnify | Hold the right mouse button over the page and move the pointer. Release to return to the same view. |
| Page overview | Click the grid icon on the reader toolbar. Choose a thumbnail or press Escape to cancel. |
| Jump | Home, End or the page slider |
| Preview / jump | Hover or drag the page slider. Release to jump |
| Fullscreen | F11 or the expand button |
| Return to the same shelf | Back arrow, or Escape after exiting fullscreen and closing settings |

The circular lens magnifies the currently rendered image 2.5×. Resolution depends on the source and page render. Overview renders 12 previews per batch from local pages. Use the arrows to browse, or the range slider for books longer than 24 pages. Switching batches leaves your reading position unchanged. Previews respect rotation, crop and manga direction. Solid RAR files can be slower to preview.

### Guided reading (optional)

In a comic or PDF, click the page to reveal the toolbar, then click **Guided reading** beside Page overview. With controls visible, the page map in the lower right marks the current panel in gold. Click a numbered region to jump there, or click the main page to hide the controls and map. The footer shows the panel number or **Full page**. Use normal turns (wheel, arrows, Space or footer buttons) to advance through panels and across pages. Backward turns land on the previous page’s last panel. Manga mode reads columns right to left within a tier. Toggle the same button to restore the previous layout. Changing layout, alignment, margin or fit also exits guided mode.

Guided reading starts off each time a book opens. Resume, bookmarks, previews and the slider use whole pages. Panel changes are instant, without animated zoom. Analysis runs locally on a reduced copy of the calibrated page. It looks for straight light gutters, then dark gutters if no light split was found, separating dense artwork, with a maximum of 16 panels. When no split is found Selida shows the whole page. Overlapping panels, mixed gutter colors, lettering and irregular artwork can cause missed or incorrect cuts. Toggle off to check the original layout.

### Finishing a volume

Turn forward once more after reaching the final page or spread. Choose **Continue reading list**, **Next volume**, **Read again** or **Return to library**. Close the dialog to stay on the last page. For hands-free continuation after that final turn, enable **Settings → Reading → Auto-open next volume**. This is off by default. Opening the next book respects your resume setting and keeps fullscreen active.

For **Next volume**, Selida uses the next file in natural filename order within the same folder, regardless of search or shelf ordering. It continues between comic archives or between PDFs. It stops at a different format category, an EPUB, the end of the folder or an individually dropped book. Selida does not infer series boundaries inside a mixed folder. Automatic continuation works best with one series per folder.

### Reader settings

Click the page or press Enter on the canvas to reveal the controls. Open the sliders icon for **Reading settings**. **Reading profile** lets you choose Default, Comics, Manga or PDF. Default retains your existing shared settings. Each named profile stores its own layout, fit, direction, page-turn animation and calibration. Manga starts right-to-left. Selida remembers the selected profile separately for comics and PDFs in a folder, or per title for individually dropped files. Changes affect all books using that profile. **Only this book** takes precedence. Turn it off to switch profiles. **Reset reading settings** restores single page, whole-page fit and the profile’s initial direction. Controls and cursor hide after 3.5 seconds of inactivity unless a menu, focus or interaction keeps them visible.

- **Double** pairs pages 1–2, 3–4 and so on. **Separate cover** starts with page 1 alone. **Automatic** uses the separate-cover layout when the window is at least 1.25 times as wide as it is tall and single pages otherwise. If either page is landscape or unreadable, its pair splits into individual turns. Switching layouts keeps the selected page, including the second page of a pair.
- **Manga mode** reverses page placement, horizontal arrows and slide direction. Wheel down and Space still advance. The page slider follows numerical order. Progress tracks the selected page within a spread.
- Choose whole page, height, width, original size or custom zoom (25–400% of natural dimensions). Adjust alignment, margins and the gap between pages. Drag the artwork to pan. Custom zoom or overflowing artwork reserves wheel input for panning. Use arrow keys, Space or the footer buttons to turn. Raster resolution is capped at 3,072 pixels on the long edge, so high zoom can look soft.
- **Page turn speed** controls a short 16-pixel slide with a fade. Start at 1× (320 ms), move left to slow down (0.5×, 640 ms) or right to speed up (2×, 160 ms). The speed is saved locally. Switching **Animate turns** off keeps the selected speed for later and makes turns instant. The system reduced-motion setting always takes priority. Enable **Only this book** before making changes to keep them specific to that title. Turning it off restores shared settings.
- **Rotation** turns pages in 90° increments. **Trim white edges** estimates near-white borders and crops up to 20% per edge for display. Turn it off if pale content is clipped. Neither option rewrites the book.

The current page is saved after it renders. Roots, reading state, bookmarks and cached thumbnails live in `library.sqlite` in Electron's userData directory (normally `%APPDATA%\folio` on Windows). Existing path-based positions are imported on discovery. Open your original library once after upgrading before moving books. On supported filesystems Selida uses device, file ID and birth time to recognize same-volume moves within indexed folders. Hard links or missing identifiers fall back to paths. Copies, cross-drive moves, replaced files, moved roots and individual files moved outside watched folders may lose their association. Missing roots retain their records.

### Local catalog backups

After an edit or reading-position save, the library worker schedules a backup check after three seconds, at most hourly. When the latest backup is at least 24 hours old (or none exists), it writes a new SQLite catalog, checks it and replaces the older of two slots beside the live database. These are **library.sqlite.backup-1** and **library.sqlite.backup-2**. They include folder paths, catalog titles, progress, favorites, bookmarks, history and watcher settings. They omit regenerable covers, books, reading lists and interface preferences. They are local recovery copies on the same drive. A short session, disk error or abrupt exit can leave the latest changes outside the snapshots.

To restore, close Selida, copy the entire app data folder somewhere safe and move the live `library.sqlite` and any associated `-wal`, `-shm` or `-journal` files out of that folder. Copy the desired backup into the app data folder as `library.sqlite` and reopen Selida. Keep the originals until you have checked your library.

## Format evidence and limits

| Extension | Exercised on Windows CI and Linux x64 |
| --- | --- |
| CBZ | Deflated ZIP with PNG pages stored in 10, 2, 1 order and read as 1, 2, 10 |
| CBR | Single-volume RAR4 and RAR5 with both stored and solid-compressed PNG pages. |
| CB7, CBT, ZIP | 7z, uncompressed TAR with a ustar header and ZIP with JPEG, WebP and GIF pages |
| RAR | Single-volume solid RAR5 with PNG pages |
| EPUB | Two-chapter reflowable EPUB 3 with local JPEG, bookmarks, reflow and continuous scrolling |
| PDF | Three-page PDFs including a 128 MiB fixture with an unused padding stream |

Selida lists files by extension and selects the decoder from their contents. A ZIP comic named `.cbr` uses the ZIP reader, and a RAR named `.cbz` uses the RAR reader. The library label still reflects the filename. A 7z archive or PDF with a comic extension can also open. Selida leaves the file and its name unchanged. Unknown headers produce an error showing the first eight bytes in hexadecimal.

Encrypted and multipart archives are unsupported. Solid RAR files can be slower to seek because 7-Zip may need to decode earlier entries before returning the requested page. GIF pages display as still images. Complex PDFs, embedded fonts, very large files and damaged documents need broader testing.

- Native 7-Zip reads individual members without a shell or disk extraction. For RAR decoder failures, unrar-async 3.1.0 provides a local UnRAR worker fallback. Limits include a 4 MiB listing, 10,000 entries, 32 MiB per image, 4 GiB total declared member bytes, 40 megapixels per image and 15 seconds per command. These checks do not provide full isolation against hostile decoders or concurrent filesystem changes.
- PDFs must be smaller than 2 GiB. PDF.js requests data on demand via reads of up to 1 MiB per IPC call. Complex documents can still consume substantial memory. No PDF scripting, links or interactive forms. PDF.js worker, character maps, fonts, color profiles and decoder assets ship locally.
- Covers are generated near the viewport from the first decodable page among the first three. SQLite retains up to 4,096 thumbnails of at most 256 KiB each. Rescan if a change is missed. If a page fails, use the arrows to continue. The index is rescanned at launch. Manage saved roots in Settings.

## Architecture and distribution

Electron 42.11.18 provides the native picker and a consistent Chromium renderer. React 19.3.1, strict TypeScript 5.9.3 and Vite 7.3.8 power the interface. This environment lacked Cargo, WebKitGTK development libraries and administrator access. Electron made desktop testing possible here at the cost of a larger runtime. Tauri 2 with Rust and Windows WebView2 remains an alternative behind the typed bridge in `shared.ts`.

- `native/main.ts` serves only bundled assets, permits fullscreen for the local window, blocks other permission requests, navigation, popups and network loads, and checks IPC senders. An isolated preload exposes typed library and reading operations. The renderer cannot supply arbitrary filesystem paths.
- `native/worker.ts` runs scans, Node SQLite persistence and archive requests off the window thread. The library skips symbolic links and checks resolved paths before reads. The application never writes to the original books.
- `ui/document.ts` adapts comics and PDFs to a common page interface. The grid skips redundant row updates and the library checks up to 16 file stats per directory batch. The reader prioritizes the current spread and preloads nearby pages, including up to two pages in the direction of single-page travel. Its 96 MiB pixel budget covers cached page canvases only. Transitions, panel crops, temporary decodes and runtime memory are additional. `ui/layout.ts` calculates page pairs and dimensions. `ui/stage.ts` keeps the outgoing frame until the replacement is ready. A charcoal shelf, pale blue accents, compact Lucide controls and a separate black reading surface keep artwork central. Reference screenshots are design guidance only.

The library uses bundled Manrope (Fontsource Variable 5.3.2) for headings and controls. The portable package includes its SIL Open Font License 1.1 under notices.

The Windows packaging step uses resedit 3.1.1 (MIT, build only) to embed the ten sizes in `branding/selida.ico` into the staged Selida.exe. It checks the saved resources before packaging. The window and library use `branding/selida.png` from the same vector artwork in `branding/selida.svg`.

Exact dependencies are locked in `package-lock.json`. Electron and React use MIT terms, Chromium includes third-party notices, Lucide uses ISC and inherited icon notices, PDF.js 6.5.438 uses Apache-2.0 with separate bundled asset licenses. The MIT wrapper `7zip-bin-full` 26.6.0 supplies 7-Zip 26.06. Its binaries carry LGPL, BSD and unRAR restrictions including restrictions on recreating RAR compression. The Windows package includes notices, matching 7-Zip sources, the executable and DLL. UnRAR restrictions also apply to the fallback decoder. A ZIP-only library would not decode CBR.

## Verification

```sh
npm run check
npm test
npm run build
npm run smoke
npm run fixtures
```

The check runs strict type checking, ESLint and Prettier. Core tests cover real archive bytes, natural order, library scope, restart persistence and input logic. The build produces `dist/`. The Playwright smoke test rebuilds, launches Electron with an isolated profile, substitutes only the OS picker result, and checks real files, covers, page colors, navigation, reopening, overlays, reduced motion, corrupt input and unchanged originals. It also checks watcher updates, bookmark navigation, search and filtering, drag-and-drop, and scrolling a collection of 1,000 generated three-page CBZ files. A second desktop suite checks extended archives, EPUB resource isolation and navigation, settings, per-book rotation and cropping, shortcut assignment and source removal. The advanced suite exercises lens pixels, thumbnail navigation, keyboard focus, profile isolation, fullscreen continuation, rereading and PDF previews. On headless Linux use `xvfb-run -a npm run smoke`. Playwright's Linux launch disables Chromium sandboxing for this generated-fixture test. Normal startup retains sandboxing. The cloud machine lacked a configured sandbox helper, so a normal interactive launch remains unverified.

### Packaging

Run `npm run package` on Windows x64 after `npm ci`. This requires network access to retrieve the Electron runtime and pinned 7-Zip sources. It builds and smoke-tests the staged executable, then creates and tests `out/Selida-Windows-x64.zip`. Windows integration tests exercise the clean Selida launcher, migration from the pinned Folio 0.9.0 ZIP and removal of compatibility aliases on the following Selida update. They use disposable copies and local substitutes for the release responses. The migration ZIP is named `Folio-Windows-x64.zip` for older updaters. On Linux x64, `xvfb-run -a npm run package` tests the staged Linux app only. For maintainers, manually dispatch Windows desktop checks on main with the publish option after bumping the version to publish the tested ZIP. Ordinary pushes run checks only. After publication, a separate Windows job downloads the pinned v0.3.2 ZIP, verifies its checksum and runs its real updater against the latest release.

### Windows acceptance

1. [Windows CI](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51615355911) passed the launcher install, static checks, 33 tests, maximized startup, all three packaged Selida.exe desktop suites, ZIP integrity check and in-place update test for v1.0.0. The [live Windows upgrade](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51615355911/job/159539896931) from the published v0.3.2 also passed. The remaining steps require manual verification.
2. Run `npm run fixtures` and copy the printed temporary folder path. Run `npm start`. Cancel the real picker, reopen it, select that folder and another root. Follow the nested Unicode folders. Books 1 and 2 are stored RAR4 and RAR5, Books 4 and 5 are solid-compressed RAR4 and RAR5, Book 6 is ZIP named CBR, Book 7 is 7z named CBR, Book 8 is RAR5 named CBZ, Book 10 is CBZ, and Print and Print copy are PDFs with different extensions. Expect red, green, blue in sequence. Broken should show a recoverable error. The desktop suite also creates a five-page CBZ with a wide third page for spread tests.
3. Repeat with permitted compressed non-solid RAR4 and RAR5 comics created with WinRAR. Verify the archive type and compression method independently, confirm page order, and check distinct encrypted and multipart errors. Compare source hashes with PowerShell `Get-FileHash` before and after.
4. Disconnect the network, restart, verify exact resume and test physical mouse and precision trackpad input, rapid reversals, slider focus, keyboard-only use and reduced motion. Check small and maximized windows at 100%, 125%, 150% and 200% scaling. Profile long sessions and large libraries on real hardware before making frame-rate claims.
5. Test extraction on a clean Windows PC. Drag a folder from Explorer, try **Show in folder** and confirm the correct file is selected. Signing and an installer remain future work.

6. Open a local EPUB and a comic. Check keyboard focus, contrast and controls at 100%, 150% and 200% scaling, including the system theme and reduced motion.

See [the checklist](DEVELOPMENT_CHECKLIST.md) for the evidence and remaining phases.
