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

## Phase 2 — Reader
- [ ] Pure black canvas independent of interface theme; no geometry jumps.
- [ ] Wheel down/up, trackpad, arrow keys, space/shift-space, Home/End, Escape.
- [ ] One turn per intended gesture; rapid input remains deterministic.
- [ ] Smooth interruptible horizontal transitions; no flashes; adjacent-page preload.
- [x] Left-click toggles overlays; overlay controls don't trigger accidental turns.
- [ ] Title, pages/percentage, working slider, page thumbnail scrubbing, next/previous.
- [ ] Single, double, separate-cover, automatic layouts; odd page counts, wide spreads, RTL.
- [ ] Fit height/width/whole page, original size, custom zoom, pan, alignment, gap/margins.
- [ ] Fullscreen and cursor/control idle hiding; no focus traps.
- [ ] Persist and restore exact location; mode switch doesn't lose reading location.
- [x] Reduce/disable motion.
- [ ] Test resizing and Windows scaling; manual wheel/trackpad/keyboard checks.

## Phase 3 — Library
- [ ] Watch create/rename/move/remove and debounce noisy events.
- [ ] Handle partially copied files; reconcile missed events; manual rescan.
- [ ] Preserve location, scroll and progress when updating; best-effort move recognition.
- [ ] Thumbnail cache; lazy and virtualized covers; bounded memory and cancellation.
- [ ] Search and sort by title/add date/recently read/progress.
- [ ] Unread/reading/completed/favorite filters; grid size control.
- [ ] Favorites, bookmarks, read/unread, history and Continue reading across restarts.
- [ ] Drag/drop, context actions, reveal original in file explorer.
- [ ] Profile realistic large fixture library.

## Phase 4 — Formats and polish
- [ ] EPUB pagination, typography, optional continuous mode and exact location persistence.
- [ ] Actual CB7, CBT, ZIP, RAR support with genuine fixtures.
- [ ] JPEG, PNG, WebP and practical GIF support; natural archive ordering.
- [ ] Encrypted/corrupt, untrusted, oversized and unsafe archive cases fail gracefully.
- [ ] Light/dark/system appearance; independent reader brightness; accent and cover size.
- [ ] Default and per-book reading settings, scroll sensitivity, transition and auto-resume.
- [ ] Reader calibration rotation and optional whitespace crop; preserve source.
- [ ] Library root management, watcher toggle, rescan, cache management.
- [ ] Shortcut reference and remapping.
- [ ] Accessibility: keyboard, focus, contrast, labels, reduced-motion.
- [ ] Offline launch and reading; no accounts or telemetry.
- [ ] Actual Windows desktop build/package verification.
- [x] README contains supported variants, setup/build/test steps and known limitations.

## Validation log
| Date / milestone | Command or manual scenario | Result | Notes |
| --- | --- | --- | --- |
| Linux x64 / setup | npm run check and npm run build | Passed | Strict TS, ESLint, Prettier, Vite, PDF assets and native process build. See README for stack and licensing. |
| Core | npm test | 8 passed | Generated deflated CBZ, stored RAR4 and RAR5 with PNG pages, natural order, corrupt and unsafe cases, multiple roots, Unicode hierarchy, missing root, SQLite reopening, keys and synthetic gesture bursts. |
| Desktop | xvfb-run -a npm run smoke | Passed | Real Electron with picker result supplied by Playwright. Four readable books including multipage PDF. Pixel order, navigation, reopen and unchanged original bytes. |
| Extended desktop checks | tsc then xvfb-run -a node dist/tests/smoke.js | Passed | Cover stacks, breadcrumb traversal, 520×460 and 1280×800 library overflow checks, overlay geometry and hiding, slider keys, arrows, Space, Home/End, wheel, Escape and reduced motion. |
| Solid CBR fix on Linux x64 | npm test, xvfb-run -a npm run smoke, npm run check | 11 core tests, desktop and static checks passed | Solid RAR4 and RAR5 covers, exact PNG bytes in natural order, navigation, reopen and unchanged originals. Verified separate errors for encrypted entries, encrypted headers and missing volumes. |
| v0.1.1 Linux x64 | npm test, npm run check, xvfb-run -a npm run smoke | Passed | 11 core tests, visible version, broken-cover tooltip, reader error and all six readable books. Windows launcher unverified. |
| v0.1.2 Linux x64 | npm run check, npm test, xvfb-run -a npm run smoke | 14 tests and desktop checks passed | Ten readable books including ZIP, 7z and PDF with CBR extensions and RAR5 named CBZ. Verified covers, turns, reopen and unchanged bytes. Separate generated 500 MiB ZIP named CBR with padded PNG entries returned pages 1, 250 and 500 through the library service. |
| Pending | Windows and hardware checks in README | Unverified | Native picker, sandboxed interactive launch, Windows builds and compressed RAR on Windows, access-denied paths, physical trackpad, scaling, long-session performance and packaging. |

## Optional after core is polished
- [ ] Subtle optional darkened cover-derived background.
- [ ] Additional formats only after dependency, security and fixture verification.
