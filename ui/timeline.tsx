import { Bookmark } from "lucide-react";
import type { ReactNode } from "react";

export function Timeline({
  marks,
  count,
  label,
  jump,
  children,
}: {
  marks: number[];
  count: number;
  label: (position: number) => string;
  jump: (position: number) => void;
  children: ReactNode;
}) {
  const saved = marks.filter((n) => n >= 0 && n < count);
  return (
    <>
      <div className="timeline">
        {children}
        {saved.length > 0 && (
          <div className="mark-rail">
            {saved.map((n) => (
              <button
                key={n}
                tabIndex={-1}
                title={"Go to " + label(n)}
                aria-label={"Go to " + label(n)}
                style={{
                  left: (count === 1 ? 50 : (100 * n) / (count - 1)) + "%",
                }}
                onClick={() => jump(n)}
              >
                <Bookmark fill="currentColor" />
              </button>
            ))}
          </div>
        )}
      </div>
      {saved.length > 0 && (
        <label className="mark-list" title="Jump to bookmark">
          <Bookmark fill="currentColor" />
          {saved.length}
          <select
            aria-label="Jump to bookmark"
            value=""
            onChange={(e) => jump(Number(e.target.value))}
          >
            <option value="" disabled>
              Jump to bookmark
            </option>
            {saved.map((n, i) => (
              <option value={n} key={n}>
                {i + 1} · {label(n)}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
