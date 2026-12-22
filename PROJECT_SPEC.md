# Project — Modern Ebook & Comic Reader

Build a premium, local-first desktop application for reading comics, manga, graphic novels and ebooks. Working title: Folio (changeable).

The main priorities are exceptional UI/UX, smoothness and responsiveness, minimalist art direction, effortless library management, immersive reading, performance and reliability. Build a genuinely functional application, not just a visual mockup.

## 1. Technology and architecture

Use a modern, maintainable stack. Suggested: Tauri 2 for the desktop shell, React and TypeScript for frontend, Rust for native filesystem operations, SQLite for local library data and reading progress, PDF.js for PDF rendering, EPUB.js or equivalent for EPUB support. Alternatives are acceptable when they improve performance, reliability or compatibility. Validate dependencies and document choices before committing to them. Use a lightweight animation solution (CSS transitions or Motion) and consistent minimalist icons (such as Lucide).

The installed application should function entirely offline, without an account, internet connection or external server. Prioritize Windows compatibility while keeping the architecture cross-platform where possible.

## 2. Art direction and visual identity

Feel sober, elegant, modern and premium. Use both supplied reference screenshots as inspiration for structure and interaction, not as interfaces to copy exactly. Create an original visual identity.

Design principles:
- Dark, near-black backgrounds by default; neutral charcoal surfaces.
- Clean readable typography, generous but balanced spacing, thin subtle borders.
- Consistent minimalist icons, restrained accent colors, subtle shadows as appropriate.
- Smooth transitions and strong visual hierarchy.
- Comic covers and pages are the main visual attraction.

Avoid excessive gradients, glassmorphism, bright distracting colors, oversized rounded cards, unnecessary text, cluttered toolbars, excessive animations and generic admin-dashboard aesthetics. Every visual element should have a purpose. It should feel like a carefully designed native consumer application rather than a generic website.

## 3. Supported file formats

Implement actual support for CBZ, CBR, PDF, EPUB, CB7, CBT, ZIP archives containing comic pages and RAR archives containing comic pages. Prioritize CBZ, CBR and PDF in phase 1; add the remaining formats in phase 4. Support JPEG, PNG, WebP and GIF images where practical. Build a modular format-handling system to enable additional formats later. Use reliable archive libraries and confirm genuine CBR/RAR compatibility (not just ZIP files renamed to CBR). Gracefully handle corrupt, encrypted and unsupported files without crashing. Do not claim support until tested.

## 4. Local library

Automatically build a library from one or multiple local folders selected by the user. On first launch, show a minimal welcome screen for selecting a library folder. Recursively scan the selected folders and display all supported ebooks.

### Folder hierarchy

Preserve the filesystem's hierarchy inside the library:

```text
Comics/
├── Marvel/
│   ├── Avengers/
│   │   ├── Avengers 01.cbz
│   │   └── Avengers 02.cbz
│   └── Infinity.cbr
├── DC/
│   └── Batman.cbz
└── Invincible.cbz
```

Show Marvel and DC as navigable collections alongside Invincible. Opening Marvel reveals Avengers and Infinity. Do not flatten the library into a single grid. Use breadcrumb navigation.

### Library appearance

Display ebooks in a responsive cover grid. Each ebook has extracted cover artwork, title, discreet reading progress indicator and optional unread/completed status. Each folder has a representative cover or layered stack of comic covers, its name and number of ebooks it contains. The first reference screenshot illustrates cover-based collections. Allow adjustment of cover grid size.

Include search; sorting by title, date added, recently read and reading progress; filters for unread, reading, completed and favorites; natural numerical sorting; Recently read and Continue reading sections. Keep secondary information hidden until needed.

### Automatic library updates

Use native filesystem watchers to monitor selected library folders. When an ebook is added, renamed, moved or removed, automatically update the library without manual refresh or reloading the entire interface. Preserve reading progress whenever possible and generate new thumbnails in the background. Debounce events; handle partially copied files; reconcile missed events; provide a manual rescan. Never modify or delete the user's original files without explicit permission.

## 5. Reading experience

The reader is the most important part. Clicking a comic cover smoothly transitions from library to reader; resume the last read page when reopening. Default to an immersive pure-black background. Hide unnecessary UI while reading.

### Page navigation

Fixed-layout comics and documents advance horizontally, never as a long vertical scrolling document by default:
- Scroll wheel down: next page; up: previous page.
- Right arrow: next page; left arrow: previous page (in LTR mode).
- Spacebar: next page; Shift+Spacebar: previous page.
- Home: first page; End: last page.
- Escape: exit fullscreen or return to the library.

Support trackpads; prevent one continuous scroll gesture from accidentally skipping multiple pages. Keep scroll down = next in RTL as well, while reversing horizontal arrow navigation and page placement for right-to-left manga reading. When zoomed, support natural panning without accidental page turns. EPUB and other reflowable ebooks should offer paginated reading with adjustable typography and optional continuous scrolling.

### Page transition animations

Use short, smooth horizontal slide transitions on each page change. The outgoing page moves out as the next enters. Target approximately 150–220 ms, obey the navigation direction, never block subsequent navigation, avoid flickering/blank frames, and make animation interruptible during rapid navigation. Offer reduced/disabled animations.

## 6. Reader overlay and controls

Use the second reference screenshot as inspiration for control placement. Left-click the reading area to show minimal top and bottom overlays; click the page again to hide. Animate with a subtle fade/slide. Do not resize or shift the comic when controls appear.

Top toolbar: Back to library, current title, bookmarks, favorite, reading settings, page fitting mode, single/double page mode, manga mode, fullscreen. Use compact icons with tooltips.

Bottom toolbar: Current page number, total pages, reading percentage, interactive progress slider, previous/next buttons, and thumbnail preview when hovering or dragging the slider. Seek to any page on the progress bar. Automatically hide the mouse cursor and optionally hide overlays after inactivity. Do not hide while interacting with controls, using keyboard focus or an open menu.

## 7. Page layout and calibration

Display modes: single page; double page; double page with separate cover; automatic layout.

Fit options: fit height, fit width, fit entire page, original size, custom zoom. Calibration: page alignment, adjustable page margins, adjustable double-page gap, automatic wide-spread detection, optional white-border cropping, page rotation.

Preserve original aspect ratios; never stretch/distort artwork. Store preferred settings globally and optionally override per ebook. In double-page mode, show correct page ordering, handle odd page counts and wide spreads as standalone pages, and preserve the current reading location when switching modes.

## 8. Settings and personalization

Dedicated minimalist settings interface.

Appearance:
- Dark mode toggle, light mode, follow system theme.
- Pure-black reader background; reader brightness/color slider from black to lighter gray independent of application theme.
- Optional accent color, library cover size, interface animation intensity.

Reading: Default layout and fit, reading direction, scroll sensitivity, transition speed, enable/disable animations, auto-resume, auto-hide controls.

Library: Add/remove library folders, enable/disable monitoring, manual rescan, manage thumbnail cache.

Keyboard shortcuts: Display all shortcuts and allow customization of important ones.

## 9. Additional quality-of-life features

Automatic reading-progress saving; resume exact page; favorites; page bookmarks; mark read/unread; reading history; Continue reading across application restarts; fullscreen; drag-and-drop ebook opening; right-click context menus; open file location in system explorer; keyboard shortcut for library. Consider an optional heavily darkened cover-derived background that never distracts. All preferences and reading data are local.

## 10. Performance and smoothness

Remain responsive with thousands of ebooks.
- Lazy-loaded covers, virtualized grids, persistent thumbnail cache.
- Background library indexing, incremental library updates.
- Async archive extraction and PDF rendering.
- Preload upcoming and prior pages, memory-efficient bounded image cache.
- Cancel unnecessary background tasks.

Never extract a whole large comic into memory unnecessarily or block the UI thread scanning/extracting/rendering. Target smooth 60 FPS animations where hardware allows. Opening an indexed comic should feel nearly instantaneous. Navigation should feel immediate with cached pages, without white flashes, layout shifts or visible loading delays.

## 11. Micro-interactions

Use slight cover lift on hover, smooth navigation into folders, subtle open/close transitions, gentle fade-in for loaded thumbnails, smooth reader controls, responsive button feedback, animated toggles and natural slider interactions. Keep short/purposeful: alive, not overanimated.

## 12. Application structure

Three primary views: Library, Reader, Settings. Consistent design system. Avoid extra pages, dashboards or complicated navigation. Library easy to access; reader occupies the full application window when an ebook is open.

## 13. Development approach

Inspect existing repository if any, propose concise architecture and implementation plan, then implement.

### Phase 1 — Core application
Desktop setup; design system; local folder selection; library scanning; folder hierarchy; cover extraction; functional CBZ, CBR and PDF reading.

### Phase 2 — Reading experience
Horizontal navigation; smooth page transitions; overlays; progress slider; single/double-page layouts; fitting and zoom; fullscreen; reading-progress persistence.

### Phase 3 — Library intelligence
Filesystem monitoring; automatic updates; search/sorting; favorites; bookmarks; Continue reading; thumbnail caching.

### Phase 4 — Extended formats and polish
EPUB and additional archives; personalization; shortcut customization; performance optimization; error handling; accessibility; final UI/UX refinement.

Prioritize a fully functional core reading experience before secondary features. Do not create placeholder buttons or pretend unimplemented functionality works. Use reusable components, strict TypeScript and a maintainable structure. Test real ebook loading, navigation, persistence, monitoring and error handling. Provide README with installation, development commands, supported formats and known limitations.

## Final design objective

A premium modern media player specifically for comics and ebooks. Effortless opening, browsing and reading. The UI disappears during reading and reappears naturally when needed. Every interaction is intentional, fast, fluid and consistent. When choosing between adding another feature and improving the quality of an existing interaction, prioritize quality. Make simplicity, performance and polish the defining characteristics.
