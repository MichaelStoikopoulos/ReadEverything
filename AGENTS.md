# Codex project instructions

## Source of truth
Read PROJECT_SPEC.md first, then UI_UX_GUIDE.md, TECHNICAL_ROADMAP.md and DEVELOPMENT_CHECKLIST.md. Inspect both images in references/. They convey layout/behavior intent, not a design to trace. These files are requirements and guidance; preserve user intent and explain material departures. Follow explicit user changes over the original specification.

## Work in usable increments
- Inspect the repository and existing instructions before editing. This starter is intentionally documentation-only.
- Choose and document a viable Windows-first, offline desktop stack. Tauri 2 + React/TypeScript + Rust is preferred, not mandatory. Verify real native CBR support and build compatibility early.
- Start Phase 1 now; do not stop after a plan. Get to an end-to-end vertical slice (select folder → see covers and folders → open a real document → turn pages). Establish horizontal navigation early so the core is testable.
- Complete and validate one coherent milestone before moving to the next. Maintain DEVELOPMENT_CHECKLIST.md honestly; mark items only when verified.
- Keep scope focused. No unrelated refactors, invented features, fake data in production, placeholder controls or mock-only implementations.
- Make sensible reversible decisions without asking. Ask only for significant changes to scope, architecture or user data risk, or when a required capability is genuinely blocked.

## Engineering
- Separate native storage/filesystem/archive operations from frontend views and rendering adapters.
- Use strict TypeScript, typed native requests/results, reusable components, small modules and explicit error states.
- Prefer async/background work; cancellation, bounded caches, natural sorting and stable IDs matter.
- Prevent unsafe archive extraction (path traversal, symlinks, excessive decompression, resource bombs). Treat ebook content as untrusted. Do not enable remote ebook resources, arbitrary scripts or unnecessary native permissions.
- Never alter original ebooks, even on rename/deletion events. No telemetry, cloud dependency or hidden network calls.
- Store preferences, progress and thumbnails in application-owned local data; use schema migrations and atomic persistence where appropriate.
- Do not claim format support without testing a genuine format fixture. Record dependency versions and license/distribution considerations. Use permitted/generated testing fixtures, never download unauthorized copyrighted books.
- Write maintainable tests; validate pure reader logic, archive sorting, spreads, state, indexing and progress persistence.

## UI quality
- Covers first, pages first. Dark neutral shell; calm typography; original visual design.
- The library preserves actual folder hierarchy. The reading canvas is visually stable and black by default.
- In the fixed-layout reader, wheel down advances, wheel up goes back; arrows follow reading direction; overlays are shown/hidden by left-click on the canvas.
- No flashes, unintentional jumps, stretch, visual clutter or focus traps. Respect reduced motion, keyboard navigation, readable focus states and accessible labels.
- Test click, wheel, trackpad and keyboard behavior separately. Overlay interactions must not turn pages; zoom and pan must not inadvertently navigate.
- Use the reference images only for collection structure and control behavior.

## Validation and handoff
At each milestone:
1. Run applicable formatting, lint, type-check, unit tests and native build/tests.
2. Run the application if the environment supports desktop UI and exercise the milestone using permitted fixtures.
3. Check layout at common window sizes, light/dark settings and reader transitions when relevant.
4. Distinguish tests actually run from tests blocked or planned. Explain remaining limitations and exact reproduction commands.
5. Update README (actual setup instructions and status) and checklist; summarize changed files, decisions and next step.

If native builds or the UI cannot be tested in this environment, proceed with portable code and tests where possible, clearly disclose what requires a real Windows desktop, and provide exact commands for verification there. Do not pretend to have launched a desktop app.
