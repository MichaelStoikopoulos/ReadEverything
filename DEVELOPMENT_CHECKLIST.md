# Development checklist

All items start unchecked because this is a specification package, not an implemented app. Mark only after verifying; record commands, fixture variants and any blocked manual checks.

## Phase 0 — Setup
- [ ] Read spec, AGENTS.md, design guide, roadmap and both screenshots.
- [ ] Record stack, Windows prerequisites, dependency/license decisions and genuine RAR support plan.
- [ ] Scaffold app; configure build, formatting, lint, strict typing and tests.
- [ ] Establish offline and scoped filesystem permission policy.

## Phase 1 — Core
- [ ] First-run native folder picker; multiple roots supported.
- [ ] Recursive scan and natural numerical ordering; nested folders retained.
- [ ] Real extracted covers, folder cover stacks, breadcrumbs and responsive grid.
- [ ] Handle empty, missing, unreadable and corrupt files; no destructive actions.
- [ ] Genuine CBZ and CBR pages display in correct order; record RAR variants.
- [ ] Real multipage PDF rendering; local worker/assets.
- [ ] End-to-end open/read/close; basic sideways page navigation.
- [ ] Build/test commands pass (or document environmental blockers).

## Phase 2 — Reader
- [ ] Pure black canvas independent of interface theme; no geometry jumps.
- [ ] Wheel down/up, trackpad, arrow keys, space/shift-space, Home/End, Escape.
- [ ] One turn per intended gesture; rapid input remains deterministic.
- [ ] Smooth interruptible horizontal transitions; no flashes; adjacent-page preload.
- [ ] Left-click toggles overlays; overlay controls don't trigger accidental turns.
- [ ] Title, pages/percentage, working slider, page thumbnail scrubbing, next/previous.
- [ ] Single, double, separate-cover, automatic layouts; odd page counts, wide spreads, RTL.
- [ ] Fit height/width/whole page, original size, custom zoom, pan, alignment, gap/margins.
- [ ] Fullscreen and cursor/control idle hiding; no focus traps.
- [ ] Persist and restore exact location; mode switch doesn't lose reading location.
- [ ] Reduce/disable motion.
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
- [ ] README contains supported variants, setup/build/test steps and known limitations.

## Validation log
| Date / milestone | Command or manual scenario | Result | Notes |
| --- | --- | --- | --- |
| | | Not run | Starter package only |

## Optional after core is polished
- [ ] Subtle optional darkened cover-derived background.
- [ ] Additional formats only after dependency, security and fixture verification.
