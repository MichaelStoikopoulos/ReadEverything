# Development checklist

Checked items have evidence below. Combined items remain open when a component still needs verification.

## Phase 0 — Setup
- [x] Read spec, AGENTS.md, design guide, roadmap and both screenshots.
- [x] Record stack, Windows prerequisites, dependency/license decisions and genuine RAR support plan.
- [x] Scaffold app; configure build, formatting, lint, strict typing and tests.
- [x] Establish offline and scoped filesystem permission policy.

## Phase 1 — Core
- [ ] First-run native folder picker; multiple roots supported.
- [x] Recursive scan and natural numerical ordering; nested folders retained.
- [x] Real extracted covers, folder cover stacks, breadcrumbs and responsive grid.
- [ ] Handle empty, missing, unreadable and corrupt files; no destructive actions.
- [x] Genuine CBZ and CBR pages display in correct order; record RAR variants.
- [x] Real multipage PDF rendering; local worker/assets.
- [x] End-to-end open/read/close; basic sideways page navigation.
- [x] Build/test commands pass (or document environmental blockers).

## Phase 1.5 — Reliability and Windows distribution
- [x] Read solid RAR4 and RAR5 with the alternate decoder when the primary helper is unavailable.
- [x] Persist versioned thumbnails locally and reject stale cover writes.
- [x] Read PDFs in bounded ranges and navigate a 128 MiB document.
- [x] Recover a cover and navigate past a damaged first comic page.
- [x] Test stable release selection, unexpected URLs, SHA-256 mismatch and overwrite protection.
- [x] Verify in-place updates with the packaged Windows launcher and release ZIP.
- [x] Verify a live in-place upgrade between two published versions on Windows.

## Phase 2 — Reader
- [x] Pure black canvas independent of interface theme; no geometry jumps.
- [ ] Wheel down/up, trackpad, arrow keys, space/shift-space, Home/End, Escape.
- [ ] One turn per intended gesture; rapid input remains deterministic.
- [ ] Smooth interruptible horizontal transitions; no flashes; adjacent-page preload.
- [x] Left-click toggles overlays; overlay controls don't trigger accidental turns.
- [x] Title, pages/percentage, working slider, page thumbnail scrubbing, next/previous.
- [x] Single, double, separate-cover, automatic layouts; odd page counts, wide spreads, RTL.
- [x] Fit height/width/whole page, original size, custom zoom, pan, alignment, gap/margins.
- [ ] Fullscreen and cursor/control idle hiding; no focus traps.
- [x] Persist and restore exact location; mode switch doesn't lose reading location.
- [x] Reduce/disable motion.
- [ ] Test resizing and Windows scaling; manual wheel/trackpad/keyboard checks.

- [x] Exercise keyboard shortcuts, wheel and synthetic gesture gating, rapid alternating turns, fullscreen exit and idle hiding in automated checks.
- [ ] Verify sustained smoothness, physical gestures and keyboard focus across Windows hardware.

## Phase 3 — Library
- [x] Watch create/rename/move/remove and debounce noisy events.
- [x] Handle partially copied files; reconcile missed events; manual rescan.
- [x] Preserve location, scroll and progress when updating; best-effort move recognition.
- [x] Thumbnail cache; lazy and virtualized covers; bounded memory and cancellation.
- [x] Search and sort by title/add date/recently read/progress.
- [x] Unread/reading/completed/favorite filters; grid size control.
- [x] Favorites, bookmarks, read/unread, history and Continue reading across restarts.
- [x] Drop a local comic, use context actions and hand the verified original path to the OS reveal command.
- [ ] Manually verify Explorer selection and folder drops from the Windows desktop.
- [x] Profile a generated 1,000-book library with real compressed CBZ files.
- [ ] Benchmark a large mixed collection on user hardware.

## Phase 4 — Formats and polish
- [x] EPUB pagination, typography, optional continuous mode and exact location persistence.
- [x] Actual CB7, CBT, ZIP, RAR support with genuine fixtures.
- [x] JPEG, PNG, WebP and practical GIF support; natural archive ordering.
- [x] Encrypted/corrupt, untrusted, oversized and unsafe archive cases fail gracefully.
- [x] Light/dark/system appearance; independent reader brightness; accent and cover size.
- [x] Default and per-book reading settings, scroll sensitivity, transition and auto-resume.
- [x] Reader calibration rotation and optional whitespace crop; preserve source.
- [x] Library root management, watcher toggle, rescan, cache management.
- [x] Shortcut reference and remapping.
- [ ] Accessibility: keyboard, focus, contrast, labels, reduced-motion.
- [ ] Offline launch and reading; no accounts or telemetry.
- [x] Actual Windows desktop build/package verification.
- [x] README contains supported variants, setup/build/test steps and known limitations.

## Phase 5 — Library redesign
- [x] Home with local cover artwork, explicit resume, recent additions and folder shortcuts.
- [x] Collapsible sidebar, favorites, reading history, scoped search and preserved folder navigation.
- [x] Book details, background toggle, packaged typography and responsive compact layout.
- [ ] Check Windows display scaling and contrast with a varied personal collection.

## Phase 5.1 — Display titles
- [x] Automatic issue and volume labels with manual edit and reset in Book details.
- [x] Preserve original file names, reading progress, search and bookmarks.
- [x] Keep Continue reading, its controls and the folder row stable across different title lengths.

## Phase 6.1 — Advanced reading for comics and PDFs
- [x] Hold the right mouse button to magnify the page without changing zoom.
- [x] Browse thumbnail batches and jump to a page or cancel.
- [x] Remember reading profiles by folder and format with per-book overrides.
- [x] Offer next volume, reread and return actions after the final turn.
- [x] Support optional automatic continuation within the folder in natural filename order.

## Reader bookmarks
- [x] Jump to a saved page from a progress marker or the bookmark count.
- [x] Remove one bookmark without losing another and return to an EPUB passage after reflow.

## Phase 6.2 — Reading lists and startup
- [x] Open the Windows app visible and maximized with fullscreen off.
- [x] Create and rename local lists, reorder books and retain the sequence across reload.
- [x] Follow list order across folders, stop at the end and preserve normal folder navigation outside the list.
- [x] Remove list entries and delete lists without modifying books.

## Reading list choices
- [x] Offer both list and folder destinations when they differ, including from Library search.
- [x] Pause auto-open for a choice, merge duplicate destinations and stop at unavailable list entries.

## Pre-v1 — Performance, reliability and guided reading
- [x] Batch file checks in natural order and avoid grid updates within the same visible rows.
- [x] Bound speculative canvas memory and preload in the direction of travel.
- [x] Create and reopen a compact local catalog snapshot with progress and bookmarks.
- [x] Use Manrope for titles and maintain the Continue reading layout across title lengths.
- [x] Offer opt-in local panel reading with backward navigation, manga order and full-page fallback.
- [ ] Evaluate split accuracy on a varied personal collection and measure sustained memory use on Windows.

## Selida 1.0
- [x] Display the new name and gold Σ book in the app, preserving the existing Folio profile and local origin.
- [x] Highlight the current panel on a clickable page map with controls visible.
- [x] Exercise light and dark gutters, manga order, direct jumps and whole-page fallback.

## Validation log
| Date / milestone | Command or manual scenario | Result | Notes |
| --- | --- | --- | --- |
| Selida 1.0 Windows x64 | [Release workflow](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51615355911) | Passed | 33 tests, three packaged suites, icon verification, both ZIPs, staged migration from 0.9.0, alias removal and live public upgrade from 0.3.2 followed by the new updater check. |
| Selida 1.0 Linux x64 | `npm run check`, `npm test`, `xvfb-run -a npm run package` | Passed | 33 tests and three desktop suites. Also opened the same isolated account with packaged Folio 0.9.0 then Selida 1.0.0, verifying the list, page 3 and bookmark persisted. |
| v0.9.0 Windows x64 | [Release workflow](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51612270130) | Passed | 33 tests and three packaged desktop suites, ZIP integrity and public in-place upgrade from v0.3.2 to v0.9.0. |
| v0.9.0 Linux x64 | `npm run check`, `npm test`, `xvfb-run -a npm run package` | Passed | 33 tests and three packaged suites. Verified panel pixels on generated CBZ pages, wheel and keyboard traversal, opt-in on reopen, font and layout checks. |
| Repeat scan Linux x64 | Seven timed Library.scan() calls after one initial scan of 1,000 three-page generated CBZs on local temporary storage, in-memory SQLite | Measured | Median 102 ms before and 56 ms after batching. Excludes file generation, thumbnails, presentation and watcher delays. |
| Reading list choices Windows x64 and Linux x64 | [Release workflow](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51576243466), npm run check, npm test, xvfb-run -a npm run package | Passed | 31 tests and all three desktop suites including both end-screen choices with auto-open enabled. Verified public Windows upgrade from v0.3.2 to v0.8.1. |
| Reading lists Windows x64 | [Release workflow](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51572952950) | Passed | Maximized startup, 31 tests, all three packaged desktop suites, ZIP integrity and public in-place upgrade from v0.3.2 to v0.8.0. |
| Reading lists Linux x64 | `npm run check`, `npm test`, `xvfb-run -a npm run package` | Passed | 31 tests and all three desktop suites including cross-folder CBZ continuation, reload and original byte comparison. Xvfb does not verify Windows window state. |
| Bookmark controls Windows x64 | [Release workflow](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51569086614) | Passed | 31 tests, all three packaged desktop suites, ZIP integrity and public in-place upgrade from v0.3.2 to v0.7.1. |
| Bookmark controls Linux x64 | `npm run check`, `npm test`, `xvfb-run -a npm run package` | Passed | 31 tests and all three desktop suites. Checked CBZ markers, list selection, removal and EPUB position after text resizing and switching to continuous mode. |
| Advanced reading Windows x64 | [Release workflow](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51567717878) | Passed | 31 tests, all three packaged desktop suites, ZIP integrity and public in-place upgrade from v0.3.2 to v0.7.0. |
| Advanced reading Linux x64 | `npm run check`, `npm test`, `xvfb-run -a npm run package` | Passed | 31 tests and all three packaged suites including rapid page changes, magnification, overview, profiles and volume transitions. |
| Numbered releases Windows x64 | [Release workflow](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51563804714) | Passed | Both packaged suites, ZIP, update integration and public upgrade from v0.3.2 to v0.6.2. |
| Numbered releases Linux x64 | npm run check, npm test, xvfb-run -a npm run package | Passed | 30 tests plus packaged suites. Opened an actual ZIP comic with a dotted T01 filename, checked both search forms and stable Home geometry, and verified unchanged bytes. Repeated the desktop test with a 640 × 480 archive grid after adding explicit cover scrolling. |
| Display titles Windows x64 | [Release workflow](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51561787887) | Passed | Packaged desktop suites including the three layout widths, ZIP and public in-place update from v0.3.2 to v0.6.1. |
| Display titles Linux x64 | npm run check, npm test, xvfb-run -a npm run package | Passed | 29 tests plus both packaged desktop suites. Compared short, structured and long titles at 480, 960 and 1920 px. Verified editing, search, reset, unchanged CBR bytes and persistence across a supported move. |
| Phase 5 Windows x64 | [Release workflow](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51422650640) | Passed | Packaged Folio.exe, both desktop suites, ZIP, in-place update integration and live upgrade from v0.3.2 to public v0.6.0. |
| Phase 5 Linux x64 | npm run check, npm test, xvfb-run -a npm run package | Passed | 28 tests and both desktop suites. Verified backdrop pixels, reading position, font loading, details, sidebar and 480/1280 layouts. Supplemental offline Chromium reload with long title, nested folders, compact sidebar persistence and favorites at 480/1400. |
| Gold book icon v0.5.1 | [Windows packaging and public upgrade](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51420976150), Linux packaged suites | Passed | Verified the saved Windows icon images, welcome artwork, both desktop suites and live upgrade from v0.3.2. Visual taskbar and pin-cache behavior remain manual checks. |
| Phase 4 Windows x64 | [Release workflow](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51414980634) | Passed | Both packaged suites, ZIP and updater checks passed. Published unsigned v0.5.0. The v0.3.2 updater installed the public build in place and left no staging files. |
| Phase 4 Linux x64 | npm run check, npm test, xvfb-run -a npm run package | Passed | 23 core and 5 updater tests. Both packaged suites passed, including EPUB position after reflow and reopen, restricted resources, real archives, per-book crop and rotation, shortcuts, cache clearing and folder removal. |
| Phase 4 supplemental | Packaged Linux app with offline Chromium context and reload, separate archive size checks | Passed | Light, dark and emulated system theme, accent, reader background, sensitivity setting and resume off. Rejected a 32 MiB + 1 byte image and 2 MiB + 1 byte XHTML chapter. Disconnected Windows startup and manual accessibility checks remain open. |
| Linux x64 / setup | npm run check and npm run build | Passed | Strict TS, ESLint, Prettier, Vite, PDF assets and native process build. See README for stack and licensing. |
| Core | npm test | 8 passed | Generated deflated CBZ, stored RAR4 and RAR5 with PNG pages, natural order, corrupt and unsafe cases, multiple roots, Unicode hierarchy, missing root, SQLite reopening, keys and synthetic gesture bursts. |
| Desktop | xvfb-run -a npm run smoke | Passed | Real Electron with picker result supplied by Playwright. Four readable books including multipage PDF. Pixel order, navigation, reopen and unchanged original bytes. |
| Extended desktop checks | tsc then xvfb-run -a node dist/tests/smoke.js | Passed | Cover stacks, breadcrumb traversal, 520×460 and 1280×800 library overflow checks, overlay geometry and hiding, slider keys, arrows, Space, Home/End, wheel, Escape and reduced motion. |
| Solid CBR fix on Linux x64 | npm test, xvfb-run -a npm run smoke, npm run check | 11 core tests, desktop and static checks passed | Solid RAR4 and RAR5 covers, exact PNG bytes in natural order, navigation, reopen and unchanged originals. Verified separate errors for encrypted entries, encrypted headers and missing volumes. |
| v0.1.1 Linux x64 | npm test, npm run check, xvfb-run -a npm run smoke | Passed | 11 core tests, visible version, broken-cover tooltip, reader error and all six readable books. Windows launcher unverified. |
| v0.1.2 Linux x64 | npm run check, npm test, xvfb-run -a npm run smoke | 14 tests and desktop checks passed | Ten readable books including ZIP, 7z and PDF with CBR extensions and RAR5 named CBZ. Verified covers, turns, reopen and unchanged bytes. Separate generated 500 MiB ZIP named CBR with padded PNG entries returned pages 1, 250 and 500 through the library service. |
| v0.2.0 Linux x64 | npm run check, npm test, xvfb-run -a npm run smoke, xvfb-run -a node packaging/build.mjs | Passed | 16 core and 2 updater tests. Source and staged app exercised real archive pages, damaged page recovery, 128 MiB PDF with padding stream, navigation, reopening and original file checks. |
| v0.2.0 [Windows x64 CI](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51221611834) | Start Folio.cmd --install-only, npm run check, npm test, npm run package | Passed | 18 tests, Playwright against staged Folio.exe including solid RAR4/5, mislabeled ZIP, PDF and damaged page navigation, then 7-Zip archive integrity check. Picker result supplied by test. |
| v0.3.0 Linux x64 and [Windows x64 CI](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51328524342) | npm run check, npm test, npm run package (Linux under Xvfb) | Passed | 18 core tests and two updater tests. Packaged reader exercised wide pages, RTL, saved spread anchor, fit-width wheel and drag panning, slider thumbnail and delayed seek, fast reversals, idle hiding and F11/Escape. Windows ZIP integrity passed. |
| v0.3.0 Linux x64 | xvfb-run -a node dist/tests/smoke.js after tsc and build | Passed | Checked rendered dimensions for height, original size and custom zoom, alignment, gap, margins, automatic pairing and resize from 1280×800 to 520×700. |
| v0.3.1 Linux x64 and [Windows x64 CI](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51330312939) | npm run check, npm test and packaged Electron smoke | Passed | Verified switch dimensions, speed limits, 0.5× persistence across reopen, 640 ms animation, instant turns with animations off and reset to 1×. Visually inspected settings on Linux. |
| v0.3.2 Linux x64 and [Windows x64 CI](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51332273539) | npm run check, npm test and npm run package | Passed | 23 tests including rollback on a simulated move failure, file preservation and conflict detection. Windows ran the batch launcher on a disposable installation with local GitHub responses and the built ZIP. Verified updated files, unchanged personal file and no leftover update directory. |
| v0.4.0 Linux x64 | npm run check, npm test, xvfb-run -a npm run package | Passed | 21 core and five updater tests. Watch events, partial writes, rename into a subfolder, deletion, favorite, bookmark jump, mark read/unread, search, resume and real file drop. Version 2 database migration and sorting tested. |
| v0.4.0 Linux x64 | Packaged library profile and separate Electron restart probe | Passed | 1,000 tiny three-page CBZ files at 1152×800. 24 tiles mounted initially. 8.23 s in the final run including fixture writes, watcher delay, first cover, scroll and last cover. Scroll held on rename. Confirmed history, resume, favorites and bookmarks after relaunch. Intercepted OS reveal call to verify its path and tested folder drop, manual refresh, missing root recovery, cover resizing, file creation during reading and 10 immediate PDF resumes. |
| v0.4.0 [Windows x64 CI](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51336252805) | npm run check, npm test, npm run package | Passed | 26 tests, packaged reading and library checks including 1,000 generated books, archive verification and disposable upgrade using local responses. |
| v0.4.0 [Live Windows upgrade](https://github.com/MichaelStoikopoulos/ReadEverything/actions/runs/51336252805/job/158597463431) | Released v0.3.2 Update Folio.cmd against GitHub Releases | Passed | Verified installed version 0.4.0 at the original path and absence of leftover staging directories. |
| Pending | Windows and hardware checks in README | Unverified | Native picker, sandboxed interactive launch, non-solid compressed RAR from WinRAR, access-denied paths, physical trackpad, scaling, long-session performance, clean-PC extraction. |

## Optional after core is polished
- [x] Subtle optional darkened cover-derived background on Home.
- [ ] Additional formats only after dependency, security and fixture verification.
