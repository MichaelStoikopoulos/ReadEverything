import type { Book } from "../shared.js";

type Source = Pick<Book, "name" | "customTitle">;

// Parse only explicit numbering conventions. A bare number may be part
// of the title (e.g. 1984 or Blade Runner 2049), not an issue number.
export function bookTitle({ name, customTitle }: Source) {
  if (customTitle)
    return { title: customTitle, subtitle: "", label: customTitle };
  const clean = name.replace(/_+/g, " ").replace(/\s+/g, " ").trim() || name;
  const match =
    /^(.+?)(?:\s*---+\s*|\s*#\s*|\s+(issue|vol(?:ume)?|tome)\.?\s*)(\d{1,4}(?:\.\d+)?)(?:\s+\(([^()]+)\))?$/i.exec(
      clean,
    );
  if (!match) return { title: clean, subtitle: "", label: clean };
  const [, prefix, kind, number, note] = match;
  // A leading year and sequence number are common in event reading orders.
  const order = /^((?:19|20)\d{2}) \d{1,4}\s*---+\s*(.+)$/.exec(prefix);
  const series = (order?.[2] ?? prefix).replace(/\s+-$/, "").trim();
  const title = series.replace(
    /\b[A-Z]{5,}\b/g,
    (word) => word[0] + word.slice(1).toLowerCase(),
  );
  const type = kind?.toLowerCase();
  const unit =
    type === "tome" ? "Tome" : type?.startsWith("vol") ? "Volume" : "Issue";
  const sequence = unit + " " + number;
  return {
    title,
    subtitle: [sequence, note, order?.[1]].filter(Boolean).join(" · "),
    label: title + " · " + sequence,
  };
}
