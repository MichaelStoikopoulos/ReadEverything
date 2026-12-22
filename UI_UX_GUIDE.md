# UI / UX design guide

## Direction
Folio is a working name, not a fixed brand. Aim for a sober, premium, native-feeling reading app. Original cover-first design; no copy of a proprietary reader. The references illustrate how the user expects folders and reading controls to work.

### Suggested starting design tokens (adjust during implementation)

| Token | Dark default | Light alternative |
| --- | --- | --- |
| App background | #111214 | #F5F5F4 |
| Panel | #191A1D | #FFFFFF |
| Elevated surface | #222429 | #EEEEED |
| Border | #303137 | #D9D9D7 |
| Primary text | #F0F1F2 | #1E1F22 |
| Secondary text | #A6A9B0 | #53565D |
| Accent | #A6B6CE | #475B79 |
| Reader canvas | #000000 | #000000 (independent) |

Use system UI fonts, 13–14 px body, 15–16 px section labels and 22–26 px major headings as starting points. Use a 4/8 px spacing rhythm, moderate corner radii (4–8 px on controls/covers), understated icons, and clearly visible focus. Confirm contrast in both themes. Avoid overly decorative badges, redundant copy and excessive card containers.

## Library
- A compact header with Library, search, sort, view/cover size and Settings. Breadcrumb shows actual navigation path; support keyboard back.
- On first launch, explain local-only storage in one short sentence and provide 'Choose folder'.
- Show folder collections as a layered stack of up to a few covers, labeled with name and count; do not flatten nested folders.
- Each book gets a consistent cover slot and readable title, with unobtrusive progress beneath. Preserve cover ratio, center inside container, support long titles gracefully.
- Recently read and Continue reading may be compact sections at library root, not repeated in each collection.
- Loading: stable placeholder dimensions and incremental cover appearance; empty library and no-results states provide a helpful action. Missing or corrupt files show actionable errors, not a crash.
- Update covers incrementally; preserve scroll, selection, and folder position on watcher events.

## Reader
- Opening a title takes over the window; back returns to the same folder and scroll position.
- Default canvas is pure black and unobstructed. Center the page, preserve aspect ratio, no stretching. Fit entire page as a safe default; user overrides persist.
- Pages slide horizontally, not vertically. Down wheel = forward, up wheel = back. In LTR next enters from right; RTL next enters from left. Arrows follow reading direction. Keep gestures gated to one intentional turn, then allow the next.
- When zoomed, panning has priority; define clear behavior for turning while zoomed. Do not swallow controls or shortcuts when inputs are focused.
- Left-click canvas toggles overlay, not page navigation. Top bar: back, title, compact settings, bookmark, favorite, display mode, manga direction and fullscreen (group lesser options in accessible menus if needed). Bottom bar: previous/next, page count, real progress slider with page thumbnail preview.
- Overlays float without altering page geometry. Disable auto-hide while slider/menu/focus is active; cursor hide only after idle. Keyboard users must be able to reveal and operate controls.
- Single/double/separate-cover/automatic modes; standalone wide spreads, optional cropping, rotation, gap/margins. Display original content without changing the source file. Do not skip/duplicate pages when switching modes.
- Use true progress based on page or EPUB location, not animation state.

## Motion
Cover hover: subtle 1–2 px lift or equally restrained emphasis; 120–180 ms. Overlay: 120–180 ms fade/short slide. Page turn: 150–220 ms horizontal slide, tuned after real tests. Use compositor-friendly transforms/opacity; avoid layout-triggering animations. Preload adjacent pages and keep outgoing frame visible if incoming image is not ready. Interrupt or coalesce rapid navigation to a deterministic target. Honor reduced motion.

## Settings
Group into Appearance, Reading, Library, and Keyboard shortcuts. Use clear labels and previews where useful. Theme choice and independent reader-background brightness slider are distinct. Changes should be immediate and persistent; include reset for calibration if practical.

## Review checklist
Check at small and maximized windows and common Windows display scales. No clipped titles, unreadable overlays, inaccessible controls, unwanted horizontal overflow, stretched pages, blank flashes or unexpected scrolling. Use keyboard, mouse and trackpad. Do not substitute screenshots for actual functional testing.
