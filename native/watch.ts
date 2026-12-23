import { watch, type FSWatcher } from "node:fs";
import { stat, realpath } from "node:fs/promises";

// Watchers are hints. A quiet-period scan catches copies and renames together.
// Periodic reconciliation also retries missing roots and exhausted watch limits.
export class Watchers {
  private handles = new Map<string, FSWatcher>();
  private timer?: ReturnType<typeof setTimeout>;
  constructor(private notify: () => void) {}
  private schedule = () => {
    clearTimeout(this.timer);
    this.timer = setTimeout(this.notify, 850);
  };
  async sync(paths: string[]) {
    for (const path of paths) {
      if (this.handles.has(path)) continue;
      try {
        if ((await realpath(path)) !== path) continue;
        const recursive = (await stat(path)).isDirectory();
        const handle = watch(
          path,
          { recursive, persistent: false },
          this.schedule,
        );
        this.handles.set(path, handle);
        handle.on("error", () => {
          handle.close();
          this.handles.delete(path);
          this.schedule();
        });
      } catch {
        /* The periodic scan will try again. */
      }
    }
  }
  close() {
    clearTimeout(this.timer);
    for (const handle of this.handles.values()) handle.close();
    this.handles.clear();
  }
}
