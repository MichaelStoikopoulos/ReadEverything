import { useEffect, useRef, useState } from "react";
import { X, Trash2 } from "lucide-react";
import type { Management, Sources } from "../shared.js";
import { loadPrefs, standard, type Preferences } from "./preferences.js";
import { preferences, type Settings } from "./layout.js";

export function appearance(p: Preferences) {
  const root = document.documentElement;
  root.dataset.theme = p.theme;
  root.dataset.motion = String(p.motion);
  root.style.setProperty("--blue", p.accent);
  root.style.setProperty(
    "--paper-bg",
    "rgb(" + [p.brightness, p.brightness, p.brightness].join(",") + ")",
  );
}
const commands = [
  ["next", "Next page", "Space"],
  ["previous", "Previous page", "Shift + Space"],
  ["fullscreen", "Fullscreen", "F11"],
  ["library", "Library", "Esc"],
] as const;
export function SettingsPanel({
  close,
  scan,
  size,
  resize,
}: {
  close: () => void;
  scan: (mode: "add" | "refresh") => Promise<void>;
  size: number;
  resize: (value: number) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, select] = useState("Appearance");
  const [p, set] = useState(() => loadPrefs());
  const [fixed, setFixed] = useState(() => preferences());
  const [sources, info] = useState<Sources>();
  const [error, fail] = useState("");
  const [confirm, ask] = useState("");
  function patch(part: Partial<Preferences>) {
    const value = { ...p, ...part };
    localStorage.setItem("preferences", JSON.stringify(value));
    appearance(value);
    set(value);
  }
  function defaults(part: Partial<Settings>) {
    const value = { ...fixed, ...part };
    localStorage.setItem("reader.v1", JSON.stringify(value));
    setFixed(value);
  }
  async function manage(request: Management) {
    try {
      fail("");
      const result = await window.folio.manage(request);
      info(result);
      if (
        request.kind === "remove" ||
        (request.kind === "watch" && request.enabled)
      )
        await scan("refresh");
    } catch {
      fail("Library settings could not be updated.");
    }
  }
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    void manage({ kind: "list" });
    return () => dialog.close();
  }, []);
  function toggle(
    label: string,
    checked: boolean,
    action: (value: boolean) => void,
  ) {
    return (
      <label className="motion-toggle">
        {label}
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => action(e.target.checked)}
        />
      </label>
    );
  }
  function range(
    label: string,
    n: number,
    min: number,
    max: number,
    action: (n: number) => void,
    unit = "",
  ) {
    return (
      <label>
        {label}
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          value={n}
          onChange={(e) => action(+e.target.value)}
        />
        <span>
          {n}
          {unit}
        </span>
      </label>
    );
  }
  return (
    <dialog
      className="settings"
      ref={ref}
      aria-label="Settings"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="settings-title">
        <h2>Settings</h2>
        <button aria-label="Close settings" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <div className="tabs">
        {["Appearance", "Reading", "Library", "Shortcuts"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => select(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="settings-body">
        {tab === "Appearance" && (
          <>
            <label>
              Theme
              <select
                aria-label="Theme"
                value={p.theme}
                onChange={(e) => patch({ theme: e.target.value })}
              >
                <option>Dark</option>
                <option>Light</option>
                <option>System</option>
              </select>
            </label>
            <div className="swatches">
              Accent <div className="space" />
              {Object.entries({
                Sky: "#b7cde6",
                Mint: "#97dec3",
                Lilac: "#c8b7ef",
                Sand: "#e8c395",
                Rose: "#f3b8c5",
              }).map(([name, value]) => (
                <button
                  aria-label={name}
                  title={name}
                  key={name}
                  aria-pressed={p.accent === value}
                  style={{ background: value }}
                  onClick={() => patch({ accent: value })}
                />
              ))}
            </div>
            {range("Reader background", p.brightness, 0, 96, (n) =>
              patch({ brightness: n }),
            )}
            {range("Cover size", size, 112, 240, resize, " px")}
            {toggle("Home cover background", p.backdrop, (backdrop) =>
              patch({ backdrop }),
            )}
            {toggle("Interface animations", p.motion, (motion) =>
              patch({ motion }),
            )}
          </>
        )}
        {tab === "Reading" && (
          <>
            <label>
              Default layout
              <select
                aria-label="Default layout"
                value={fixed.layout}
                onChange={(e) =>
                  defaults({ layout: e.target.value as Settings["layout"] })
                }
              >
                {["Single", "Double", "Separate cover", "Automatic"].map(
                  (v) => (
                    <option key={v}>{v}</option>
                  ),
                )}
              </select>
            </label>
            <label>
              Default fit
              <select
                aria-label="Default fit"
                value={fixed.fit}
                onChange={(e) =>
                  defaults({ fit: e.target.value as Settings["fit"] })
                }
              >
                {["Whole page", "Height", "Width", "Original", "Custom"].map(
                  (v) => (
                    <option key={v}>{v}</option>
                  ),
                )}
              </select>
            </label>
            {toggle("Manga direction", fixed.rtl, (rtl) => defaults({ rtl }))}
            {toggle("Resume last position", p.resume, (resume) =>
              patch({ resume }),
            )}
            {toggle("Auto-open next volume", p.autoNext, (autoNext) =>
              patch({ autoNext }),
            )}
            <p>
              Turn past the final page to open the next comic or PDF in the same
              folder. Disable this to choose at the end of each book.
            </p>
            {toggle("Hide controls when idle", p.hide, (hide) =>
              patch({ hide }),
            )}
            {range(
              "Wheel sensitivity",
              p.sensitivity,
              25,
              200,
              (n) => patch({ sensitivity: n }),
              "%",
            )}
            {toggle("Animate page turns", fixed.animate, (animate) =>
              defaults({ animate }),
            )}
            {range(
              "Page turn speed",
              Math.round(100 * fixed.turnSpeed),
              50,
              200,
              (n) => defaults({ turnSpeed: n / 100 }),
              "%",
            )}
            <p>
              Layout and fit apply to comics and PDFs. Use Reading settings
              inside a book for typography and individual overrides.
            </p>
          </>
        )}
        {tab === "Library" && sources && (
          <>
            {toggle(
              "Watch library for changes",
              sources.watch,
              (enabled) => void manage({ kind: "watch", enabled }),
            )}
            <div className="library-tools">
              <button
                onClick={async () => {
                  await scan("add");
                  await manage({ kind: "list" });
                }}
              >
                Add folder
              </button>
              <button onClick={() => void scan("refresh")}>Rescan</button>
              <button onClick={() => void manage({ kind: "clear" })}>
                Clear covers ({sources.covers})
              </button>
            </div>
            <p>
              Removing a source leaves its files and reading history on this
              device.
            </p>
            {sources.paths.map((source) => (
              <div className="source" key={source.id}>
                <span>{source.name}</span>
                {confirm === source.id ? (
                  <>
                    <button
                      onClick={() => {
                        ask("");
                        void manage({ kind: "remove", id: source.id });
                      }}
                    >
                      Remove
                    </button>
                    <button onClick={() => ask("")}>Cancel</button>
                  </>
                ) : (
                  <button
                    aria-label={"Remove " + source.name}
                    onClick={() => ask(source.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))}
          </>
        )}
        {tab === "Shortcuts" && (
          <>
            <p>
              Choose an extra reader key for each action. The standard keys stay
              available.
            </p>
            {commands.map(([id, label, keys]) => (
              <label key={id}>
                {label}
                <kbd>{keys}</kbd>
                <select
                  aria-label={label + " shortcut"}
                  value={p[id]}
                  onChange={(e) => patch({ [id]: e.target.value })}
                >
                  <option value="">None</option>
                  {"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((k) => (
                    <option
                      key={k}
                      disabled={commands.some(
                        ([other]) => other !== id && p[other] === k,
                      )}
                    >
                      {k}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button
              onClick={() =>
                patch({
                  next: standard.next,
                  previous: "",
                  fullscreen: "",
                  library: "",
                })
              }
            >
              Reset shortcuts
            </button>
            <p>
              ← / → Turn pages · Home / End First / last · Enter or Tab Show
              controls · Ctrl + F Search library · Backspace Up a folder · Esc
              Close menu or exit fullscreen first
            </p>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </dialog>
  );
}
