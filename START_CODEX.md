# Initial Codex prompt

Copy the text below into Codex after opening this extracted project folder.

---

Read AGENTS.md and PROJECT_SPEC.md in their entirety, then UI_UX_GUIDE.md, TECHNICAL_ROADMAP.md and DEVELOPMENT_CHECKLIST.md. Inspect both original screenshots in references/ for the intended folder-based library and immersive reader controls. Make an original, sober and clean design, not an exact reproduction.

This is a new local-first ebook/comic desktop application. The folder currently contains specifications rather than source code. My priority is an exceptionally fluid reading experience and effortless local library management, especially for CBZ, CBR and PDF.

Inspect the repository and development environment. Briefly establish the architecture, stack, design system and implementation milestones, including how genuine CBR/RAR support and Windows compatibility will be verified. Then begin implementing Phase 1 immediately; do not stop at planning. Aim for a functioning vertical slice: choose a local library folder, see the preserved hierarchy with real covers, open real books and navigate pages horizontally. Prefer Tauri 2, React/TypeScript and Rust if viable; document important alternatives.

Use the specifications as the source of truth. Implement and verify one coherent milestone at a time; update DEVELOPMENT_CHECKLIST.md only for completed, verified work. Never use mock data or placeholder buttons as substitutes for working local-library or reader features. Preserve original books, keep all user data local, and design nonblocking background operations from the beginning.

Test your work as you progress, and update the README with actual setup/run/test commands, supported formats and limitations. If the environment cannot run or verify the desktop app, say exactly what remains to be verified on Windows. Do not claim you tested something you did not test.

Make sensible reversible technical decisions autonomously and ask me only when a consequential choice or blocker genuinely requires my input. Prioritize quality, readability, responsiveness and smoothness over rushing extra features.

---
