# Technical roadmap

Proposed architecture, not a mandate to keep a bad dependency. Confirm capabilities in the actual development environment before installing dependencies. Record decisions and exact build prerequisites in README. Prioritize a verified, Windows-first desktop experience over breadth. No implementation exists in this starter.

## Suggested technical architecture

| Layer | Responsibility |
| --- | --- |
| Tauri 2 native shell | Folder picker, window/fullscreen, scoped native commands |
| Rust services | Recursive scanning, file watchers, archive adapter, safe page access, thumbnail jobs |
| SQLite local data | Library roots, file records, reading progress, preferences, bookmarks/favorites/history |
| React + TypeScript | Library, reader, settings, overlays, typed state and navigation |
| Rendering adapters | Comic image pages, PDF.js local PDF worker, EPUB renderer for reflowable content |
| Cache | Disk thumbnails; bounded in-memory decoded page cache; cancellable neighbor prefetch |

Evaluate actual CBR decoding on Windows before finalizing archive dependencies; test genuine RAR4 and RAR5 and document unsupported variants, licensing/distribution constraints, and alternative choices. CBZ/ZIP, CB7, CBT, RAR/CBR are different archive containers. Do not rely on filename alone; validate content. Use a single logical adapter API for fixed-layout readers. Reflowable EPUB uses a separate location-based adapter.

Suggested interface boundaries:
- Library service: select roots, scan, query children/search, watch and reconcile, retrieve metadata and cover.
- Document service: probe/open/close, return metadata and page manifest, request individual pages or renderable bytes, cancel work.
- Reader state: logical location, layout-derived spreads, zoom/fit/alignment, direction, transition state, overlay visibility.
- Persistence: library root availability, file identity, stable relative paths, content metadata, position/EPUB locator, per-book overrides, timestamps, settings.

Use stable identities and best-effort rename/move detection (file identity/fingerprint as practical); don't conflate unrelated duplicate titles. A missing root is not permission to erase user progress. Watchers should debounce and wait for file stability, then refresh affected paths. Avoid following symlink loops; handle unreadable paths gracefully.

## Phase 1 — Core application
**Build:** scaffolding and native permissions; original dark design system; folder picker and recursive scan; folder hierarchy and breadcrumb; natural page/file sorting; real cover thumbnails; genuine CBZ/CBR/PDF opening, basic horizontal page display; error handling.

**Verify:** use small generated or licensed fixtures for ZIP/CBZ and real RAR/CBR, a multipage PDF, nested directories, mixed-case extensions, numbers 1/2/10, unusual names and corrupt archives. Verify the app builds and opens on Windows where possible. Ensure originals are unchanged.

**Exit gate:** open a folder, navigate collections, see real covers, select and read each of CBZ/CBR/PDF with at least keyboard and basic page navigation. Unsupported variants report errors. No mock reader.

## Phase 2 — Reader quality
**Build:** wheel/trackpad gesture handling, arrows and shortcuts, logical page/spread model, LTR/RTL, preload/cache, interruptible horizontal animation, overlays, real progress scrubbing/thumbnail preview, display modes, fit/zoom, calibration, fullscreen and progress persistence.

**Verify:** pages never stretch or flash white; rapid alternating input ends at deterministic location; one continuous gesture does not skip unintended pages. Check single/double/cover/separate wide page/odd count, mode switch, RTL, zoom/pan, overlay clicks, reduced motion, reopening at saved position.

**Exit gate:** a long session feels stable and smooth, overlays never shift content, layout switches retain logical page, and closing/reopening restores progress.

## Phase 3 — Library intelligence
**Build:** native folder watchers, event debouncing and reconciliation; partial-file retry; incremental thumbnail jobs and disk cache; search/sort/filter; favorites, bookmarks, history, Continue reading; context menus and local drag-and-drop.

**Verify:** add, rename, move and delete fixture files while app is open. Handle temporarily unavailable roots and partial transfers. Confirm no full UI reload, preserve navigation state/progress where possible. Profile a large library using generated fixture metadata/books, with virtualized cover rendering and cancellation.

**Exit gate:** library self-refreshes and updates incrementally, original files remain untouched, reading progress survives restart and supported moves.

## Phase 4 — Extended formats and polish
**Build:** EPUB with paginated default, typography and selectable continuous mode; CB7/CBT and raw archive extensions; per-book/global preferences; theme and reader brightness; shortcut remapping; optional cropping, rotation and remaining calibration; accessibility, recovery, cache control and packaging.

**Verify:** genuine fixtures for every claimed format; malformed/encrypted archives; EPUB local resources/sanitization, no remote access; keyboard-only navigation, contrast, screen scaling, reduced motion; installation and offline use on Windows.

**Exit gate:** publish documented supported variants, dependencies and known limitations; all claimed functionality covered by tests or explicit manual test records.

## Performance checks
Treat these as design goals, not guaranteed metrics: responsive UI at thousands of files; target 60 FPS transitions on capable hardware; 150–220 ms transitions; instant-feeling cached turns. Measure representative datasets on real hardware. Track cold/warm opening, index duration, memory, scroll/frame responsiveness, cache reuse and cancellation. Avoid promising timings before profiling.

## Security / reliability
Confine archive reads to permitted library roots and native commands; avoid extraction entirely when practical. Reject traversal/unsafe links on extraction; cap unreasonable file counts or decompressed sizes. Treat PDF/EPUB metadata and HTML as untrusted; sanitize content and prevent ebook scripts or remote loads. Never run files merely because they occur in an archive. Preserve local reading data transactionally and degrade gracefully on I/O failures. No telemetry or account dependency.

## Delivery discipline
Each phase should have a runnable increment, fixture tests, README status and checklist update. If a capability is blocked, report the exact issue and practical alternative rather than silently faking it. Implement core features first; optional polish can follow after the reader is reliable.
